// ▶ Zamijeniti: src/layouts/AdminLayout.jsx

import { useState, useEffect, useRef, createContext, useContext } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { usePlatform } from '../context/PlatformContext'
import { supabase } from '../lib/supabase'
import styles from './AdminLayout.module.css'
import TrialBanner from '../platform/admin/TrialBanner'
import ThemeToggle from '../components/ThemeToggle'
import LanguageSwitcher from '../i18n/LanguageSwitcher'
import useKitchenCounts from '../hooks/useKitchenCounts'
import ModuleSwitcher from './ModuleSwitcher'
import SearchOverlay from './SearchOverlay'
import { useAnnouncements } from '../context/AnnouncementsContext'
import { useSupport } from '../context/SupportContext'
const SEV_BANNER = {
  important: { bg: 'var(--c-danger-bg)',  border: 'var(--c-danger-border)',  text: 'var(--c-danger)',  icon: '⚠️' },
  update:    { bg: 'var(--c-success-bg)', border: 'var(--c-success-border)', text: 'var(--c-success)', icon: '✨' },
  info:      { bg: 'var(--c-info-bg)',    border: 'var(--c-info-border)',    text: 'var(--c-info)',    icon: '📣' },
}

// Banner ispod headera za nepročitane platform najave (jedna po jedna, može da se ugasi)
function AnnouncementBanner() {
  const { t } = useTranslation('admin')
  const { bannerUnread, dismissBanner } = useAnnouncements()
  const navigate = useNavigate()
  if (!bannerUnread?.length) return null
  const a = bannerUnread[0]
  const c = SEV_BANNER[a.severity] || SEV_BANNER.info
  return (
    <div style={{ margin: '14px 20px 0', background: c.bg, border: `1px solid ${c.border}`, borderRadius: 12, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
      <span style={{ fontSize: 16 }}>{c.icon}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <span style={{ fontWeight: 700, color: c.text }}>{a.title}</span>
        {a.body && <span style={{ color: c.text, opacity: 0.85, fontSize: 13, marginLeft: 8 }}>{a.body}</span>}
      </div>
      <button onClick={() => navigate('/admin/notifications')} style={{ background: 'none', border: `1px solid ${c.border}`, color: c.text, borderRadius: 7, padding: '4px 10px', fontSize: 12, fontWeight: 600, cursor: 'pointer', flexShrink: 0 }}>{t('bannerDetails')}</button>
      <button onClick={() => dismissBanner(a.id)} title={t('close')} style={{ background: 'none', border: 'none', color: c.text, fontSize: 18, cursor: 'pointer', flexShrink: 0, lineHeight: 1 }}>✕</button>
    </div>
  )
}

// Context za proslijeđivanje refresh funkcije dashboard komponentama
export const AdminBadgeContext = createContext({ refreshCounts: () => {} })
export const useAdminBadgeRefresh = () => useContext(AdminBadgeContext)

// Nav config — labelKey/descKey se rješavaju kroz t('admin:…') u renderu (Faza 2).
// MODULES je export (čita ga i ControlPanel) — i tamo se labelKey/descKey rješava t-om.
export const MODULES = [
  {
    key: 'menu',
    labelKey: 'modMenu',
    icon: '🍽️',
    descKey: 'descMenu',
    path: '/admin/menu',
    active: true,
    perm: 'view_menu',
    interactive: {
      labelKey: 'modMenu',
      links: [
        { labelKey: 'navOrders', icon: '🧾', path: '/admin/orders',  perm: 'view_orders' },
        { labelKey: 'navWaiterReq', icon: '🔔', path: '/admin/waiter',  perm: 'view_waiter_req' },
        { labelKey: 'navKitchen',  icon: '🧑‍🍳', path: '/admin/kitchen', perm: 'view_kitchen_orders' },
        { labelKey: 'navBar',      icon: '🍷', path: '/admin/bar',     perm: 'view_bar_orders' },
      ],
    },
    admin: {
      labelKey: 'segMenuAdmin',
      links: [
        { labelKey: 'navAnalytics',         icon: '📊', path: '/admin/menu/analytics' },
        { labelKey: 'navMenuEdit', icon: '🍽️', path: '/admin/menu',           exact: true },
        { labelKey: 'navMenuSettings',   icon: '⚙️', path: '/admin/menu/settings' },
        { labelKey: 'navRestaurantSite',    icon: '🌐', path: '/admin/menu/landing' },
        { labelKey: 'navQr',            icon: '📱', path: '/admin/menu/qr' },
      ],
    },
  },
  {
    key: 'tables',
    labelKey: 'modTables',
    icon: '🪑',
    descKey: 'descTables',
    path: '/admin/tables',
    active: true,
    perm: 'view_tables',
    interactive: {
      labelKey: 'segTablesInteractive',
      links: [
        { labelKey: 'navTablesView', icon: '👁',  path: '/admin/tables/view' },
        { labelKey: 'navReservations',     icon: '📅', path: '/admin/reservations' },
        { labelKey: 'navEvents',           icon: '🎉', path: '/admin/tables/events' },
      ],
    },
    admin: {
      labelKey: 'segTablesAdmin',
      links: [
        { labelKey: 'navTableAssignments', icon: '👥', path: '/admin/tables/assignments' },
        { labelKey: 'navAnalytics',        icon: '📊', path: '/admin/tables/analytics' },
        { labelKey: 'navTablesSettings', icon: '🗺️', path: '/admin/tables', exact: true },
      ],
    },
  },
  {
    key: 'inventory',
    labelKey: 'modInventory',
    icon: '📦',
    descKey: 'descInventory',
    path: '/admin/inventory',
    active: true,
    perm: 'view_inventory',
    interactive: null,
    admin: {
      labelKey: 'segInventoryAdmin',
      links: [
        // addonId na linku: modul `inventory` nije iza addona, ali ovi ekrani jesu
        // (AddonGuard u App.jsx). Bez toga ih pretraga nudi tenantu bez addona.
        { labelKey: 'navAnalytics',       icon: '📊', path: '/admin/inventory/analytics', addonId: 'inventory_pro' },
        { labelKey: 'navInventoryList',        icon: '📦', path: '/admin/inventory',             exact: true },
        { labelKey: 'navStockMovements', icon: '📋', path: '/admin/inventory/movements' },
        { labelKey: 'navSuppliers',     icon: '🚚', path: '/admin/inventory/suppliers', addonId: 'inventory_pro' },
        { labelKey: 'navPurchaseOrders', icon: '🧾', path: '/admin/inventory/orders', addonId: 'inventory_pro' },
        { labelKey: 'navStockTake',     icon: '🧮', path: '/admin/inventory/stocktake', addonId: 'inventory_pro' },
        { labelKey: 'navRecipes',       icon: '🧪', path: '/admin/inventory/recipes', addonId: 'inventory_pro' },
      ],
    },
  },
  {
    key: 'hr',
    labelKey: 'modHr',
    icon: '👥',
    descKey: 'descHr',
    path: '/admin/hr',
    active: true,
    perm: 'view_hr',
    interactive: {
      labelKey: 'modHr',
      links: [
        { labelKey: 'navAttendance', icon: '🕐', path: '/admin/hr/attendance' },
      ],
    },
    admin: {
      labelKey: 'segHrAdmin',
      links: [
        { labelKey: 'navAnalytics', icon: '📊', path: '/admin/hr/reports', addonId: 'hr_pro' },
        { labelKey: 'navStaff',  icon: '👤', path: '/admin/hr/staff' },
        { labelKey: 'navSchedule',  icon: '📅', path: '/admin/hr/schedule' },
        { labelKey: 'navPayroll',    icon: '💰', path: '/admin/hr/payroll', addonId: 'hr_pro' },
        { labelKey: 'navStaffPortal', icon: '📱', path: '/admin/hr/staff-portal-info' },
      ],
    },
  },
  {
    key: 'guests',
    labelKey: 'modGuests',
    icon: '🎟️',
    descKey: 'descGuests',
    path: '/admin/guests',
    active: true,
    perm: 'view_analytics',
    interactive: null,
    admin: {
      labelKey: 'modGuests',
      links: [
        { labelKey: 'navGuestList', icon: '👤', path: '/admin/guests', exact: true },
      ],
    },
  },
  {
    key: 'analytics',
    labelKey: 'modAnalytics',
    icon: '📊',
    descKey: 'descAnalytics',
    path: '/admin/analytics',
    active: true,
    perm: 'view_analytics',
    interactive: null,
    admin: {
      labelKey: 'modAnalytics',
      links: [
        { labelKey: 'navOverview', icon: '📊', path: '/admin/analytics', exact: true },
      ],
    },
  },
  {
    key: 'hotel',
    labelKey: 'modHotel',
    icon: '🏨',
    descKey: 'descHotel',
    path: '/admin/hotel',
    active: true,
    addonId: 'hotel_core',
    perm: null,
    interactive: {
      labelKey: 'segHotelInteractive',
      links: [
        { labelKey: 'navFrontDesk',   icon: '🛎️', path: '/admin/hotel/frontdesk' },
        { labelKey: 'navReservations', icon: '📅', path: '/admin/hotel/reservations' },
        { labelKey: 'navRooms',        icon: '🛏️', path: '/admin/hotel/rooms' },
        { labelKey: 'navHousekeeping', icon: '🧹', path: '/admin/hotel/housekeeping' },
        { labelKey: 'navMinibar',     icon: '🥤', path: '/admin/hotel/minibar' },
        { labelKey: 'navBreakfast',     icon: '🍳', path: '/admin/hotel/breakfast' },
        { labelKey: 'navNightAudit', icon: '🌙', path: '/admin/hotel/night-audit' },
      ],
    },
    admin: {
      labelKey: 'segHotelAdmin',
      links: [
        { labelKey: 'navDashboard',             icon: '📊', path: '/admin/hotel',                   exact: true },
        { labelKey: 'navRevenue', icon: '💹', path: '/admin/hotel/revenue' },
        { labelKey: 'navRoomTypes',           icon: '🪑', path: '/admin/hotel/room-types' },
        { labelKey: 'navRatePlans',      icon: '🏷️', path: '/admin/hotel/rate-plans' },
        { labelKey: 'navOnlineBooking',        icon: '🔗', path: '/admin/hotel/booking-settings' },
        { labelKey: 'navPayments',              icon: '💳', path: '/admin/hotel/payment' },
        { labelKey: 'navHotelSite',           icon: '🌐', path: '/admin/hotel/landing' },
      ],
    },
  },
  {
    key: 'spa',
    labelKey: 'modSpa',
    icon: '💆',
    descKey: 'descSpa',
    path: '/admin/spa',
    active: true,
    addonId: 'spa_wellness',
    perm: null,
    interactive: {
      labelKey: 'segSpaInteractive',
      links: [
        { labelKey: 'navCalendar',    icon: '📅', path: '/admin/spa/calendar' },
        { labelKey: 'navAppointments',     icon: '🗓️', path: '/admin/spa/appointments' },
      ],
    },
    admin: {
      labelKey: 'segSpaAdmin',
      links: [
        { labelKey: 'navDashboard',   icon: '📊', path: '/admin/spa',              exact: true },
        { labelKey: 'navTreatments',    icon: '💆', path: '/admin/spa/services' },
        { labelKey: 'navTherapists',   icon: '👤', path: '/admin/spa/therapists' },
        { labelKey: 'navCabins',      icon: '🚪', path: '/admin/spa/rooms' },
        { labelKey: 'navRetail',      icon: '🛍️', path: '/admin/spa/retail' },
        { labelKey: 'navPackages',      icon: '🎁', path: '/admin/spa/packages' },
        { labelKey: 'navAnalytics',   icon: '📊', path: '/admin/spa/analytics' },
        { labelKey: 'navSettings',    icon: '⚙️', path: '/admin/spa/settings' },
      ],
    },
  },
  {
    key: 'rental',
    labelKey: 'modRental',
    icon: '🏖️',
    descKey: 'descRental',
    path: '/admin/rental',
    active: true,
    addonId: 'rental_core',
    perm: null,
    interactive: {
      labelKey: 'segRentalOps',
      links: [
        { labelKey: 'rcTitle', icon: '📅', path: '/admin/rental/calendar' },
        { labelKey: 'rbTitle', icon: '🧾', path: '/admin/rental/bookings' },
      ],
    },
    admin: {
      labelKey: 'segRentalAdmin',
      links: [
        { labelKey: 'navDashboard', icon: '📊', path: '/admin/rental', exact: true },
        { labelKey: 'rdAssets',     icon: '🏠', path: '/admin/rental/assets' },
        { labelKey: 'rpTitle',      icon: '🏷️', path: '/admin/rental/pricing' },
        { labelKey: 'navRentalSite', icon: '🌐', path: '/admin/rental/site' },
        { labelKey: 'navSettings',  icon: '⚙️', path: '/admin/rental/settings' },
      ],
    },
  },
  {
    key: 'settings',
    labelKey: 'modSettings',
    icon: '⚙️',
    adminOnly: true,
    descKey: 'descSettings',
    path: '/admin/settings',
    active: true,
    perm: null,
    interactive: null,
    admin: {
      labelKey: 'segSettingsAdmin',
      links: [
        { labelKey: 'navBrand',          icon: '🖼️', path: '/admin/settings/brand' },
        { labelKey: 'navGeneral', icon: '📋', path: '/admin/settings/general' },
        { labelKey: 'navFiscalization', icon: '🧾', path: '/admin/settings/fiscalization', addonId: 'fiscalization' },
        { labelKey: 'navTheme',  icon: '🎨', path: '/admin/settings/theme' },
        { labelKey: 'navHardware', icon: '🖨️', path: '/admin/settings/hardware' },
        { labelKey: 'navAuditLog', icon: '📜', path: '/admin/settings/audit-log' },
        { labelKey: 'navSubscription',      icon: '💳', path: '/admin/billing' },
      ],
    },
  },
  {
    // Nije kategorisan (RESTAURANT/HOTEL/UPRAVLJANJE/adminOnly) → ne renderuje se kao
    // dashboard kartica; služi da sidebar prikaže linkove kad si na /admin/notifications.
    key: 'notifications',
    labelKey: 'modNotifications',
    icon: '📣',
    descKey: 'descNotifications',
    path: '/admin/notifications',
    active: true,
    perm: null,
    noHelp: true,
    interactive: null,
    admin: {
      labelKey: 'modNotifications',
      links: [
        { labelKey: 'navPlatformAnnounce', icon: '📣', path: '/admin/notifications/najave' },
        { labelKey: 'navBulletinBoard',    icon: '📌', path: '/admin/notifications/tabla' },
      ],
    },
  },
  {
    // Podrška — sidebar Poruke | Česta pitanja. Nije dashboard kartica (postoji Sistem kartica).
    key: 'support',
    labelKey: 'modSupport',
    icon: '💬',
    descKey: 'descSupport',
    path: '/admin/support',
    active: true,
    perm: null,
    noHelp: true,
    interactive: null,
    admin: {
      labelKey: 'modSupport',
      links: [
        { labelKey: 'navMessages', icon: '💬', path: '/admin/support', exact: true },
        { labelKey: 'navFaq',    icon: '📖', path: '/admin/support/faq' },
      ],
    },
  },
  {
    // Superadmin — kompletna navigacija u sidebar-u (na /superadmin* aktivno). Nije dashboard kartica.
    key: 'superadmin',
    labelKey: 'modSuperadmin',
    icon: '🔧',
    descKey: 'descSuperadmin',
    path: '/superadmin',
    active: true,
    perm: null,
    noHelp: true,
    interactive: null,
    admin: {
      labelKey: 'modSuperadmin',
      links: [
        { labelKey: 'navRestaurants',          icon: '🏢', path: '/superadmin', exact: true },
        { labelKey: 'navDashboardConfig',      icon: '🧭', path: '/superadmin/dashboard' },
        { labelKey: 'navSupport',            icon: '💬', path: '/superadmin/podrska' },
        { labelKey: 'navKnowledgeBase',  icon: '📖', path: '/superadmin/faq' },
        { labelKey: 'navNotifications',       icon: '📣', path: '/superadmin/obavestenja' },
        { labelKey: 'navBillingPrices',   icon: '💶', path: '/superadmin/billing' },
        { labelKey: 'navAuditLog',          icon: '📜', path: '/superadmin/audit-log' },
        { labelKey: 'navCustomPalettes',      icon: '🎨', path: '/superadmin/theme' },
        { labelKey: 'navLibraries',         icon: '📚', path: '/superadmin/libraries' },
      ],
    },
  },
]

// ── Donja traka (samo mobilni, ≤768px) ────────────────────────────────────────
// Zamjenjuje povratak na hub kao jedini način prelaza između modula. Traka NIJE
// fiksna lista: sastavlja se iz aktivnih vertikala, addona i permisija tenanta,
// istim gejtovanjem kao kartice na hubu (ControlPanel) — restoran bez hotela
// nikad ne vidi Front Desk.
//
// Najviše 5 mjesta: Početna + do 3 operacije + „Više". Na 375px šest ikona daje
// 62px po stavci i duže labele se lome — zato tvrdi limit, ne „koliko stane".
const BOTTOM_NAV_OPS = [
  { path: '/admin/orders',             labelKey: 'navOrders',       icon: '🧾',   vertical: 'restaurant', perm: 'view_orders' },
  { path: '/admin/hotel/frontdesk',    labelKey: 'navFrontDesk',    icon: '🛎️',  vertical: 'hotel',      addon: 'hotel_core' },
  { path: '/admin/hotel/housekeeping', labelKey: 'navHousekeeping', icon: '🧹',   vertical: 'hotel',      addon: 'hotel_core' },
  { path: '/admin/waiter',             labelKey: 'navWaiterReq',    icon: '🔔',   vertical: 'restaurant', perm: 'view_waiter_req' },
  { path: '/admin/kitchen',            labelKey: 'navKitchen',      icon: '🧑‍🍳', vertical: 'restaurant', perm: 'view_kitchen_orders' },
  { path: '/admin/rental/bookings',    labelKey: 'rbTitle',         icon: '🧾',   vertical: 'rental',     addon: 'rental_core' },
  // vertical:'hotel' je OBAVEZAN uz addon: dok je beta_free_mode ON, hasAddon()
  // propušta sve, pa bi restoran-only tenant bez ovoga dobio spa kalendar u traci.
  // Prekidač modula spa ionako svrstava pod hotel vertikalu — ovdje je bio raskorak.
  { path: '/admin/spa/calendar',       labelKey: 'navCalendar',     icon: '📅',   vertical: 'hotel',      addon: 'spa_wellness' },
  { path: '/admin/tables/view',        labelKey: 'navTablesView',   icon: '🪑',   vertical: 'restaurant', perm: 'view_tables' },
]

// Prva 3 kandidata koja prođu gejtove. Redoslijed u BOTTOM_NAV_OPS JESTE prioritet
// — namjerno fiksan po tenantu, a ne „najčešće korišćeno": traka se uči napamet,
// pa je predvidljivost vrednija od pogađanja namjere.
export function buildBottomNavOps({ hasVertical, hasAddon, canAccess }) {
  return BOTTOM_NAV_OPS.filter(op =>
    (!op.vertical || hasVertical(op.vertical)) &&
    (!op.addon || hasAddon(op.addon)) &&
    canAccess(op.perm),
  ).slice(0, 3)
}

// ── Prekidač modula (K3) ──────────────────────────────────────────────────────
// Peto mjesto trake („Više") vodi ovdje. Grupe i redoslijed su ISTI kao sekcije
// na hubu (ControlPanel) — ko je naučio hub, prepoznaje list bez učenja iznova.
// Vrijednosti se NE uvoze iz ControlPanel-a (on uvozi MODULES odavde → kružna
// zavisnost); duplirane su svjesno, po cijenu dva mjesta za održavanje.
const SWITCHER_GROUPS = [
  { key: 'restaurant', emoji: '🍽️', titleKey: 'liveRestaurant', vertical: 'restaurant', keys: ['menu', 'tables'] },
  { key: 'hotel',      emoji: '🏨', titleKey: 'modHotel',        vertical: 'hotel',      keys: ['hotel', 'spa'] },
  { key: 'rental',     emoji: '🏖️', titleKey: 'modRental',       vertical: 'rental',     keys: ['rental'] },
  { key: 'manage',     emoji: '📋', titleKey: 'vertManage',                              keys: ['hr', 'inventory', 'guests', 'analytics'] },
  // Sistem je na hubu cio iza owner/superadmin gejta — ista granica i ovdje.
  { key: 'system',     emoji: '⚙️', titleKey: 'sysTitle',        adminish: true,
    keys: ['settings', 'notifications', 'support'], superKeys: ['superadmin'] },
]

// Za razliku od huba, list pokazuje SAMO module do kojih se zaista može doći:
// bez permisije ili sa isključenim addonom stavka bi bila slijepa ulica.
// Upsell („Aktiviraj addon") ostaje na hubu.
export function buildSwitcherGroups({ hasVertical, hasAddon, canAccess, isAdminish, isSuper }) {
  return SWITCHER_GROUPS
    .filter(g => (!g.vertical || hasVertical(g.vertical)) && (!g.adminish || isAdminish))
    .map(g => ({
      key: g.key,
      emoji: g.emoji,
      titleKey: g.titleKey,
      mods: [...g.keys, ...(isSuper ? (g.superKeys || []) : [])]
        .map(k => MODULES.find(m => m.key === k))
        .filter(m => m?.active && canAccess(m.perm) && (!m.addonId || hasAddon(m.addonId))),
    }))
    .filter(g => g.mods.length > 0)
}

// ── Indeks globalne pretrage (K4) ─────────────────────────────────────────────
// Kurirani zadaci (dashboard_tasks) pokrivaju česte ciljeve, ali ih ima dvadesetak
// na sedamdesetak destinacija — pa „domaćinstvo" ne nađe stranicu ako niko nije
// napravio zadatak za nju. Ovdje se indeksu dodaju SVI nav linkovi kroz iste gejtove.
//
// Uz svako odredište ide i modul kojem pripada: pet modula ima podstranicu
// „Analitika" i tri „Postavke" — bez konteksta su rezultati nerazlučivi, a i sam
// naziv modula postaje pretraživ („hotel" nađe sve hotelske stranice).
export function buildSearchDestinations(gates) {
  const seen = new Set()
  const out = []
  for (const g of buildSwitcherGroups(gates)) {
    for (const m of g.mods) {
      const links = [...(m.interactive?.links || []), ...(m.admin?.links || [])]
      for (const l of links) {
        // Uz permisiju se provjerava i addon SAMOG LINKA — modul može biti otvoren
        // a pojedini ekran iza addona (Zalihe/HR/Fiskalizacija). Bez ovoga pretraga
        // nudi upsell zid, što je suprotno tvrdnji iz komentara iznad.
        if (seen.has(l.path) || !gates.canAccess(l.perm)) continue
        if (l.addonId && !gates.hasAddon(l.addonId)) continue
        seen.add(l.path)
        out.push({ path: l.path, labelKey: l.labelKey, icon: l.icon, moduleLabelKey: m.labelKey })
      }
      // Korijen modula samo ako ga neki link već ne pokriva (npr. /admin/hotel je
      // istovremeno i „Dashboard" link) — inače isti put daje dva rezultata.
      if (!seen.has(m.path)) {
        seen.add(m.path)
        out.push({ path: m.path, labelKey: m.labelKey, icon: m.icon, moduleLabelKey: m.labelKey })
      }
    }
  }
  return out
}

export default function AdminLayout({ children }) {
  const { t } = useTranslation('admin')
  const { restaurant, logout, isOwner, isSuperAdmin, hasPermission, hasAddon, hasVertical } = usePlatform()
  const location = useLocation()
  const navigate = useNavigate()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [switcherOpen, setSwitcherOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  // K5 — sklopiva sekcija podešavanja u fioci. Kreće zatvorena; ostaje kako je
  // korisnik ostavio dok je ljuska montirana (ko podešava, obično podešava više stvari).
  const [setupOpen, setSetupOpen] = useState(false)
  const setupRef = useRef(null)

  // Fioka je viša od ekrana (hotel: 7 operacija + 7 podešavanja), pa sekcija koja
  // se otvara na dnu izlazi ispod pregiba — dodir na „otvori" izgleda kao da se
  // ništa nije desilo. Zato se otvorena sekcija dovuče na vrh vidljivog dijela.
  useEffect(() => {
    if (!setupOpen) return
    setupRef.current?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start',
    })
  }, [setupOpen])

  const isHub = location.pathname === '/admin'

  const activeModule = MODULES.find(m => {
    if (location.pathname === m.path) return true
    if (location.pathname.startsWith(m.path + '/')) return true
    const allLinks = [...(m.interactive?.links || []), ...(m.admin?.links || [])]
    return allLinks.some(l => l.exact ? location.pathname === l.path : location.pathname.startsWith(l.path + '/'))
  }) || (
    ['/admin/orders', '/admin/waiter', '/admin/kitchen', '/admin/bar'].some(p => location.pathname.startsWith(p))
      ? MODULES.find(m => m.key === 'menu')
      : ['/admin/settings', '/admin/billing'].some(p => location.pathname.startsWith(p))
      ? MODULES.find(m => m.key === 'settings')
      : ['/admin/reservations'].some(p => location.pathname.startsWith(p))
      ? MODULES.find(m => m.key === 'tables')
      : location.pathname.startsWith('/admin/hotel')
      ? MODULES.find(m => m.key === 'hotel')
      : location.pathname.startsWith('/admin/staff')
      ? { key: 'staff', labelKey: 'modStaff', path: '/admin/staff', icon: '👤',
          interactive: null,
          admin: { labelKey: 'segStaffAdmin', links: [
            { labelKey: 'navRolesPerms', icon: '🔑', path: '/admin/staff/roles', exact: true },
            { labelKey: 'navStaffPortal', icon: '📱', path: '/admin/staff/portal', exact: true },
          ]}}
      : null
  )

  const { counts: kitchenCounts, refresh: refreshCounts } = useKitchenCounts(restaurant?.id, hasVertical('hotel'))
  const { openCount: supportOpen, superOpenCount: supportSuperOpen } = useSupport()
  const badges = {
    '/admin/orders':              kitchenCounts.waiter        || 0,
    '/admin/waiter':              kitchenCounts.waiterReq     || 0,
    '/admin/kitchen':             kitchenCounts.kitchen       || 0,
    '/admin/bar':                 kitchenCounts.bar           || 0,
    '/admin/hotel/housekeeping':  (kitchenCounts.housekeeping || 0) + (kitchenCounts.maintOpen || 0),
    '/admin/hotel/reservations':  kitchenCounts.hotelInquiry  || 0,
    '/admin/hotel/frontdesk':     kitchenCounts.hotelFrontDesk || 0,
    '/admin/support':             supportOpen      || 0,  // vlasnikovi neriješeni tiketi
    '/superadmin/podrska':        supportSuperOpen || 0,  // svi otvoreni tiketi (superadmin)
  }

  const handleLogout = async () => { await logout(); navigate('/') }

  const isActive = (path, exact = false) => exact ? location.pathname === path : location.pathname.startsWith(path)

  const canAccess = (perm) => !perm || isOwner() || isSuperAdmin() || hasPermission(perm)

  // Filter nad 8 kandidata — bez useMemo namjerno: jeftinije je od poređenja
  // zavisnosti, a gejt funkcije se ionako prave iznova na svaki render.
  const bottomNavOps = buildBottomNavOps({ hasVertical, hasAddon, canAccess })
  const switcherGroups = buildSwitcherGroups({
    hasVertical, hasAddon, canAccess,
    isAdminish: isOwner() || isSuperAdmin(),
    isSuper: isSuperAdmin(),
  })

  // Značka modula = zbir značaka njegovih linkova (npr. Digitalni meni skuplja
  // narudžbe + zov konobara + kuhinju + bar). Bez ovoga bi list sakrio jedini
  // razlog zbog kojeg se prelazi u drugi modul.
  const moduleBadge = (mod) => [
    mod.path,
    ...(mod.interactive?.links || []).map(l => l.path),
    ...(mod.admin?.links || []).map(l => l.path),
  ].reduce((n, p) => n + (badges[p] || 0), 0)

  // Indeks pretrage se gradi samo kad je pretraga otvorena — inače bi se sedamdeset
  // odredišta mapiralo na svakom renderu svake admin stranice, bez ijednog čitaoca.
  const searchDestinations = searchOpen
    ? buildSearchDestinations({
        hasVertical, hasAddon, canAccess,
        isAdminish: isOwner() || isSuperAdmin(),
        isSuper: isSuperAdmin(),
      })
    : []

  const openSwitcher = () => { setMobileMenuOpen(false); setSwitcherOpen(true) }
  const goModule = (path) => { setSwitcherOpen(false); navigate(path) }

  const restName = restaurant?.name || t('adminFallback')
  const restRole = isSuperAdmin() ? t('modSuperadmin') : isOwner() ? t('roleOwner') : t('roleStaff')

  const visibleLinksOf = (segment) => segment ? segment.links.filter(l => canAccess(l.perm)) : []

  const renderSegment = (segment, forceExpanded = false, onLinkClick = null, hideTitle = false) => {
    if (!segment) return null
    const visibleLinks = visibleLinksOf(segment)
    if (!visibleLinks.length) return null
    const expanded = forceExpanded || !collapsed
    return (
      <div className={styles.navSegment}>
        {expanded && !hideTitle && (
          <div className={styles.navSegmentTitle}>{t(segment.labelKey)}</div>
        )}
        {visibleLinks.map((link, i) => {
          const badge = badges[link.path] || 0
          return (
            <Link
              key={i}
              to={link.path}
              className={`${styles.navItem} ${isActive(link.path, link.exact) ? styles.navItemActive : ''}`}
              title={t(link.labelKey)}
              onClick={onLinkClick}
            >
              <span className={styles.navIcon}>{link.icon}</span>
              {expanded && <span className={styles.navLinkLabel}>{t(link.labelKey)}</span>}
              {badge > 0 && (
                <span className={styles.navBadge}>{badge}</span>
              )}
            </Link>
          )
        })}
      </div>
    )
  }

  // K5 — podešavanja u fioci nemaju istu težinu kao operacije. Operacije stoje
  // otvorene na vrhu, podešavanja se sklapaju: modul poput hotela ima 7 operativnih
  // i 7 administrativnih linkova, pa je pola fioke bilo ono što se dira jednom.
  //
  // Sklapa se SAMO ako modul uopšte ima operacija. Zalihe, Gosti i Analitika nemaju
  // interactive segment — tamo su podešavanja jedini sadržaj, pa bi sklopljena
  // sekcija ostavila praznu fioku sa jednim dugmetom.
  const renderDrawerSetup = (segment, onLinkClick) => {
    const links = visibleLinksOf(segment)
    if (!links.length) return null

    const hasOps = visibleLinksOf(activeModule?.interactive).length > 0
    if (!hasOps) return renderSegment(segment, true, onLinkClick)

    return (
      <div className={styles.drawerSetup} ref={setupRef}>
        <button
          type="button"
          className={styles.drawerSetupToggle}
          onClick={() => setSetupOpen(o => !o)}
          aria-expanded={setupOpen}
        >
          <span className={styles.navIcon}>⚙️</span>
          <span className={styles.drawerSetupLabel}>{t(segment.labelKey)}</span>
          {/* Broj stavki: da se vidi šta je unutra i bez otvaranja. */}
          <span className={styles.drawerSetupCount}>{links.length}</span>
          <span className={`${styles.drawerSetupChevron} ${setupOpen ? styles.drawerSetupChevronOpen : ''}`} aria-hidden="true">▾</span>
        </button>
        {setupOpen && renderSegment(segment, true, onLinkClick, true)}
      </div>
    )
  }

  // Donja traka — renderuje se u OBA grananja (hub i modul); CSS je krije iznad 768px.
  // Peto mjesto („Više") je isto i na hubu i u modulu: traka se uči napamet, pa ne
  // smije mijenjati oblik od stranice do stranice.
  const renderBottomNav = () => (
    <nav className={styles.bottomNav} aria-label={t('navMore')}>
      <Link
        to="/admin"
        className={`${styles.bottomNavItem} ${isActive('/admin', true) ? styles.bottomNavItemActive : ''}`}
      >
        <span className={styles.bottomNavIcon}>⊞</span>
        <span className={styles.bottomNavLabel}>{t('navHome')}</span>
      </Link>

      {bottomNavOps.map(op => {
        const badge = badges[op.path] || 0
        return (
          <Link
            key={op.path}
            to={op.path}
            className={`${styles.bottomNavItem} ${isActive(op.path) ? styles.bottomNavItemActive : ''}`}
          >
            <span className={styles.bottomNavIcon}>{op.icon}</span>
            <span className={styles.bottomNavLabel}>{t(op.labelKey)}</span>
            {badge > 0 && (
              <span className={styles.bottomNavBadge}>{badge > 9 ? '9+' : badge}</span>
            )}
          </Link>
        )
      })}

      <button
        type="button"
        className={`${styles.bottomNavItem} ${switcherOpen ? styles.bottomNavItemActive : ''}`}
        onClick={openSwitcher}
        aria-expanded={switcherOpen}
      >
        <span className={styles.bottomNavIcon}>☰</span>
        <span className={styles.bottomNavLabel}>{t('navMore')}</span>
      </button>
    </nav>
  )

  const renderSearch = () => searchOpen && (
    <SearchOverlay destinations={searchDestinations} onClose={() => setSearchOpen(false)} />
  )

  const renderSwitcher = () => switcherOpen && (
    <ModuleSwitcher
      groups={switcherGroups}
      activeKey={activeModule?.key}
      moduleBadge={moduleBadge}
      onNavigate={goModule}
      onClose={() => setSwitcherOpen(false)}
    />
  )

  if (isHub) {
    return (
      <div className={styles.hubLayout}>
        <header className={styles.hubHeader}>
          <div className={styles.hubRestName}>{restName}</div>
          <div className={styles.hubHeaderRight}>
            {restaurant && hasVertical('restaurant') && (
              <a href={`/${restaurant.slug}`} target="_blank" rel="noreferrer" className={styles.hubLiveBtn}>
                👁 {t('liveRestaurant')}
              </a>
            )}
            {restaurant && hasVertical('hotel') && (
              <a href={`/${restaurant.slug}/hotel`} target="_blank" rel="noreferrer" className={styles.hubLiveBtn}>
                🏨 {t('liveHotelSite')}
              </a>
            )}
            <div className={styles.hubRestIcon}>
              {restaurant?.logo_url
                ? <img src={restaurant.logo_url} alt={restName} className={styles.hubRestLogo} />
                : restName[0]}
            </div>
            <span className={styles.hubRole}>{restRole}</span>
            <LanguageSwitcher variant="dark" />
            <ThemeToggle variant="dark" />
            <button className={styles.hubLogoutBtn} onClick={handleLogout}>{t('logout')}</button>
          </div>
        </header>
        <AnnouncementBanner />
        <main className={styles.hubMain}>
          <AdminBadgeContext.Provider value={{ refreshCounts }}>
            {children}
          </AdminBadgeContext.Provider>
        </main>
        <footer className={styles.hubFooter}>
          <a href="/" className={styles.hubBrand}>rest.by<span className={styles.green}>.me</span></a>
        </footer>
        {renderBottomNav()}
        {renderSwitcher()}
      </div>
    )
  }

  return (
    <div className={`${styles.layout} ${collapsed ? styles.layoutCollapsed : ''}`}>

      <aside className={`${styles.sidebar} ${collapsed ? styles.sidebarCollapsed : ''}`}>
        <div className={styles.sbTop}>
          {!collapsed && <Link to="/admin" className={styles.sbRestTitle}>{restName}</Link>}
          <button className={styles.collapseBtn} onClick={() => setCollapsed(c => !c)}
            title={collapsed ? t('openSidebar') : t('closeSidebar')}>
            {collapsed ? '›' : '‹'}
          </button>
        </div>

        {!collapsed && (
          <div className={styles.sbRole}>
            <div className={styles.sbRoleIcon}>
              {restaurant?.logo_url
                ? <img src={restaurant.logo_url} alt={restName} className={styles.sbRoleLogoImg} />
                : restName[0]}
            </div>
            <div>
              <div className={styles.sbRoleName}>{restName}</div>
              <div className={styles.sbRoleLabel}>{restRole}</div>
            </div>
          </div>
        )}

        <nav className={styles.nav}>
          <Link to="/admin" className={styles.navBackItem} title={t('controlPanel')}>
            <span className={styles.navIcon}>←</span>
            {!collapsed && <span>{t('controlPanel')}</span>}
          </Link>

          <div className={styles.navDivider} />

          {activeModule?.interactive && (
            <>
              {renderSegment(activeModule.interactive)}
              <div className={styles.navDivider} />
            </>
          )}

          {renderSegment(activeModule?.admin)}

          {activeModule && !activeModule.noHelp && (
            <>
              <div className={styles.navDivider} />
              <Link
                to={`${activeModule.path}/help`}
                className={`${styles.navItem} ${isActive(`${activeModule.path}/help`) ? styles.navItemActive : ''}`}
                title={t('help')}
              >
                <span className={styles.navIcon}>❓</span>
                {!collapsed && <span>{t('help')}</span>}
              </Link>
            </>
          )}

          {isSuperAdmin() && (
            <>
              <div className={styles.navDivider} />
              <Link to="/superadmin"
                className={`${styles.navItem} ${isActive('/superadmin') ? styles.navItemActive : ''}`}
                title={t('modSuperadmin')}>
                <span className={styles.navIcon}>🔧</span>
                {!collapsed && <span>{t('modSuperadmin')}</span>}
              </Link>
            </>
          )}
        </nav>

        <div className={styles.sbBottom}>
          {restaurant && !collapsed && (
            <a href={`/${restaurant.slug}`} target="_blank" rel="noreferrer" className={styles.viewMenuBtn}>
              👁 {t('liveRestaurant')}
            </a>
          )}
          {restaurant && !collapsed && hasAddon('hotel_core') && (
            <a href={`/${restaurant.slug}/hotel`} target="_blank" rel="noreferrer" className={styles.viewMenuBtn}>
              🏨 {t('liveHotelSite')}
            </a>
          )}
          <Link to="/admin/account"
            className={`${styles.navItem} ${isActive('/admin/account') ? styles.navItemActive : ''}`}
            title={t('myAccount')}>
            <span className={styles.navIcon}>👤</span>
            {!collapsed && <span>{t('myAccount')}</span>}
          </Link>
          <button className={styles.logoutBtn} onClick={handleLogout} title={t('logout')}>
            {collapsed ? '↩' : t('logout')}
          </button>
          {!collapsed && <a href="/" className={styles.sbBrand}>rest.by.me</a>}
        </div>
      </aside>

      <div className={styles.mainWrap}>
        <header className={styles.topbar}>
          {/* Desktop breadcrumb */}
          <div className={styles.breadcrumbDesktop}>
            <Link to="/admin" className={styles.breadcrumbLink}>{t('controlPanel')}</Link>
            <span className={styles.breadcrumbSep}>/</span>
            <span className={styles.breadcrumbCurrent}>{activeModule ? t(activeModule.labelKey) : t('adminFallback')}</span>
          </div>

          {/* Mobile topbar */}
          <div className={styles.mobileTopbar}>
            {/* Bilo „← Nazad": povratak na hub sad pokriva „Početna" u donjoj traci
                (K1), pa se to mjesto isplati dati pretrazi — jedinom ulazu koji
                preskače i hub i prekidač modula. */}
            <button
              type="button"
              className={styles.mobileSearchBtn}
              onClick={() => setSearchOpen(true)}
              aria-label={t('openSearch')}
            >
              🔎
            </button>
            <span className={styles.mobileModuleTitle}>{activeModule ? t(activeModule.labelKey) : t('adminFallback')}</span>
            <button
              className={styles.hamburger}
              onClick={() => setMobileMenuOpen(true)}
              aria-label={t('openMenu')}
            >
              ☰
            </button>
          </div>

          <div className={styles.topbarRight}>
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </header>
        <TrialBanner />
        <main className={styles.main}>
          <AdminBadgeContext.Provider value={{ refreshCounts }}>
            {children}
          </AdminBadgeContext.Provider>
        </main>
        <footer className={styles.pageFooter}>
          <a href="/" className={styles.pageBrand}>rest.by<span className={styles.green}>.me</span></a>
        </footer>
      </div>

      {/* MOBILE DRAWER */}
      {mobileMenuOpen && (
        <div className={styles.mobileOverlay} onClick={() => setMobileMenuOpen(false)}>
          <aside className={styles.mobileDrawer} onClick={e => e.stopPropagation()}>
            <div className={styles.mobileDrawerTop}>
              {!collapsed && <Link to="/admin" className={styles.sbRestTitle} onClick={() => setMobileMenuOpen(false)}>{restName}</Link>}
              <button className={styles.mobileDrawerClose} onClick={() => setMobileMenuOpen(false)}>✕</button>
            </div>

            <div className={styles.sbRole} style={{ padding: '12px 16px' }}>
              <div className={styles.sbRoleIcon}>
                {restaurant?.logo_url
                  ? <img src={restaurant.logo_url} alt={restName} className={styles.sbRoleLogoImg} />
                  : restName[0]}
              </div>
              <div>
                <div className={styles.sbRoleName}>{restName}</div>
                <div className={styles.sbRoleLabel}>{restRole}</div>
              </div>
            </div>

            <nav className={styles.nav} style={{ flex: 1, overflowY: 'auto' }}>
              <Link to="/admin" className={styles.navBackItem} onClick={() => setMobileMenuOpen(false)}>
                <span className={styles.navIcon}>←</span>
                <span>{t('controlPanel')}</span>
              </Link>
              <div className={styles.navDivider} />

              {activeModule?.interactive && (
                <>
                  {renderSegment(activeModule.interactive, true, () => setMobileMenuOpen(false))}
                  <div className={styles.navDivider} />
                </>
              )}
              {renderDrawerSetup(activeModule?.admin, () => setMobileMenuOpen(false))}

              {activeModule && !activeModule.noHelp && (
                <>
                  <div className={styles.navDivider} />
                  <Link to={`${activeModule.path}/help`} className={styles.navItem} onClick={() => setMobileMenuOpen(false)}>
                    <span className={styles.navIcon}>❓</span>
                    <span>{t('help')}</span>
                  </Link>
                </>
              )}
              {isSuperAdmin() && (
                <>
                  <div className={styles.navDivider} />
                  <Link to="/superadmin" className={styles.navItem} onClick={() => setMobileMenuOpen(false)}>
                    <span className={styles.navIcon}>🔧</span>
                    <span>{t('modSuperadmin')}</span>
                  </Link>
                </>
              )}
            </nav>

            <div className={styles.sbBottom}>
              {restaurant && (
                <a href={`/${restaurant.slug}`} target="_blank" rel="noreferrer" className={styles.viewMenuBtn}>
                  👁 {t('liveMenu')}
                </a>
              )}
              <LanguageSwitcher variant="dark" />
              <ThemeToggle variant="dark" />
              <button className={styles.logoutBtn} onClick={handleLogout}>{t('logout')}</button>
              <a href="/" className={styles.sbBrand}>rest.by.me</a>
            </div>
          </aside>
        </div>
      )}

      {renderBottomNav()}
      {renderSwitcher()}
      {renderSearch()}
    </div>
  )
}
