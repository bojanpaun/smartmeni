import { describe, it, expect } from 'vitest'
import {
  MODULES,
  buildBottomNavOps,
  buildSwitcherGroups,
  buildSearchDestinations,
  collectOps,
  collectSetup,
  isLinkVisible,
} from './navModel'

// Gejtovi ulaze kao argumenti, pa se cijeli model testira bez PlatformContext-a,
// bez React-a i bez ijednog mocka. Zato navModel i NE SMIJE uvoziti lib/supabase:
// taj modul zove createClient() na import i pada na CI-ju gdje nema .env fajlova.
const gates = ({ verticals = [], addons = [], perms = null, owner = false, superadmin = false } = {}) => ({
  hasVertical: (v) => verticals.includes(v),
  hasAddon: (a) => addons.includes(a),
  // perms === null znaci "sve" (vlasnik); niz znaci staff sa tacno tim permisijama
  canAccess: (p) => !p || owner || superadmin || perms === null || perms.includes(p),
  isAdminish: owner || superadmin,
  isSuper: superadmin,
})

const OWNER_FULL = gates({
  verticals: ['restaurant', 'hotel', 'rental'],
  addons: ['hotel_core', 'spa_wellness', 'inventory_pro', 'hr_pro', 'rental_core', 'fiscalization'],
  owner: true,
})

const paths = (list) => list.map(x => x.path)

describe('navModel — MODULES', () => {
  it('svaki modul ima key, labelKey i path', () => {
    for (const m of MODULES) {
      expect(m.key, JSON.stringify(m)).toBeTruthy()
      expect(m.labelKey, m.key).toBeTruthy()
      expect(m.path, m.key).toMatch(/^\/(admin|superadmin)/)
    }
  })

  it('nema dva modula sa istim key-em', () => {
    const keys = MODULES.map(m => m.key)
    expect(new Set(keys).size).toBe(keys.length)
  })
})

describe('buildBottomNavOps', () => {
  it('daje najvise 3 operacije', () => {
    expect(buildBottomNavOps(OWNER_FULL).length).toBeLessThanOrEqual(3)
  })

  it('restoran bez hotela ne dobija hotelske operacije', () => {
    const ops = paths(buildBottomNavOps(gates({ verticals: ['restaurant'], addons: ['hotel_core'], owner: true })))
    expect(ops.some(p => p.startsWith('/admin/hotel'))).toBe(false)
  })

  // Regresija (2026-08-22): spa je bio gejtovan SAMO addonom. Dok je beta_free_mode
  // ON, hasAddon() propusta sve — pa je restoran-only tenant dobijao spa kalendar.
  it('spa kalendar trazi hotel vertikalu, ne samo addon', () => {
    const betaSveOtkljucano = {
      ...gates({ verticals: ['restaurant'], owner: true }),
      hasAddon: () => true,
    }
    const ops = paths(buildBottomNavOps(betaSveOtkljucano))
    expect(ops).not.toContain('/admin/spa/calendar')
  })

  it('staff bez view_orders ne dobija Narudzbe', () => {
    const ops = paths(buildBottomNavOps(gates({ verticals: ['restaurant'], perms: ['view_tables'] })))
    expect(ops).not.toContain('/admin/orders')
    expect(ops).toContain('/admin/tables/view')
  })
})

describe('buildSwitcherGroups', () => {
  it('restoran bez hotela nema hotel ni rental grupu', () => {
    const g = buildSwitcherGroups(gates({ verticals: ['restaurant'], addons: ['hotel_core'], owner: true }))
    expect(g.map(x => x.key)).not.toContain('hotel')
    expect(g.map(x => x.key)).not.toContain('rental')
  })

  it('hotel bez spa_wellness addona nema Spa plocicu', () => {
    const g = buildSwitcherGroups(gates({ verticals: ['hotel'], addons: ['hotel_core'], owner: true }))
    const hotel = g.find(x => x.key === 'hotel')
    expect(hotel.mods.map(m => m.key)).toContain('hotel')
    expect(hotel.mods.map(m => m.key)).not.toContain('spa')
  })

  it('staff ne dobija Sistem grupu', () => {
    const g = buildSwitcherGroups(gates({ verticals: ['restaurant'], perms: ['view_orders'] }))
    expect(g.map(x => x.key)).not.toContain('system')
  })

  it('superadmin stavka postoji samo superadminu', () => {
    const vlasnik = buildSwitcherGroups(OWNER_FULL).find(x => x.key === 'system')
    expect(vlasnik.mods.map(m => m.key)).not.toContain('superadmin')

    const sa = gates({ verticals: ['restaurant'], addons: [], superadmin: true })
    const sistem = buildSwitcherGroups(sa).find(x => x.key === 'system')
    expect(sistem.mods.map(m => m.key)).toContain('superadmin')
  })

  it('ne vraca praznu grupu', () => {
    for (const g of buildSwitcherGroups(OWNER_FULL)) expect(g.mods.length).toBeGreaterThan(0)
  })
})

describe('isLinkVisible', () => {
  it('propusta link bez ijednog uslova', () => {
    expect(isLinkVisible(gates({ perms: [] }), { path: '/x' })).toBe(true)
  })

  it('zaustavlja link ciji addon nije ukljucen', () => {
    const g = gates({ addons: [], owner: true })
    expect(isLinkVisible(g, { path: '/x', addonId: 'inventory_pro' })).toBe(false)
  })

  it('zaustavlja link bez permisije', () => {
    const g = gates({ perms: ['view_tables'] })
    expect(isLinkVisible(g, { path: '/x', perm: 'view_orders' })).toBe(false)
  })
})

describe('collectOps / collectSetup', () => {
  it('oba segmenta daju nepraznu listu za punog vlasnika', () => {
    expect(collectOps(OWNER_FULL).length).toBeGreaterThan(5)
    expect(collectSetup(OWNER_FULL).length).toBeGreaterThan(5)
  })

  it('restoran-only tenant ne dobija nijednu hotelsku operaciju', () => {
    const ops = paths(collectOps(gates({ verticals: ['restaurant'], addons: ['hotel_core', 'spa_wellness'], owner: true })))
    expect(ops.some(p => p.startsWith('/admin/hotel'))).toBe(false)
    expect(ops.some(p => p.startsWith('/admin/spa'))).toBe(false)
  })

  it('staff bez view_orders ne dobija Narudzbe u operacijama', () => {
    const ops = paths(collectOps(gates({ verticals: ['restaurant'], perms: ['view_menu', 'view_tables'] })))
    expect(ops).not.toContain('/admin/orders')
  })

  it('podesavanja izostavljaju ekran iza iskljucenog addona', () => {
    const bezInv = gates({ verticals: ['restaurant'], addons: [], owner: true })
    const setup = paths(collectSetup(bezInv))
    expect(setup).not.toContain('/admin/inventory/suppliers')
    // ...ali osnovni ekran modula, koji NIJE iza addona, ostaje dostupan
    expect(setup).toContain('/admin/inventory')
  })

  it('svaka stavka nosi modul kojem pripada', () => {
    for (const item of [...collectOps(OWNER_FULL), ...collectSetup(OWNER_FULL)]) {
      expect(item.moduleKey, item.path).toBeTruthy()
      expect(item.moduleLabelKey, item.path).toBeTruthy()
    }
  })

  it('nema duplikata putanje unutar istog segmenta', () => {
    const ops = paths(collectOps(OWNER_FULL))
    expect(new Set(ops).size).toBe(ops.length)
  })
})

describe('buildSearchDestinations', () => {
  it('ne nudi ekran iza iskljucenog addona (upsell zid)', () => {
    const d = paths(buildSearchDestinations(gates({ verticals: ['restaurant'], addons: [], owner: true })))
    expect(d).not.toContain('/admin/inventory/suppliers')
    expect(d).not.toContain('/admin/hr/payroll')
    expect(d).not.toContain('/admin/settings/fiscalization')
  })

  it('nudi ih kad je addon ukljucen', () => {
    const d = paths(buildSearchDestinations(OWNER_FULL))
    expect(d).toContain('/admin/inventory/suppliers')
    expect(d).toContain('/admin/settings/fiscalization')
  })

  it('nema duplikata putanje', () => {
    const d = paths(buildSearchDestinations(OWNER_FULL))
    expect(new Set(d).size).toBe(d.length)
  })

  it('staff ne dobija superadmin odredista', () => {
    const d = paths(buildSearchDestinations(gates({ verticals: ['restaurant'], perms: ['view_orders'] })))
    expect(d.some(p => p.startsWith('/superadmin'))).toBe(false)
  })
})
