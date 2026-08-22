import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { hasAddon } from '../lib/planUtils'

const PlatformContext = createContext(null)

// 2b/Faza 2: account/billing polja su izvor istine u `tenants`. Spajamo ih na
// `restaurant` objekat koji app već koristi (restaurant.plan, isPro(restaurant)…),
// pa komponente ostaju nepromijenjene dok izvor postaje tenant.
const ACCOUNT_FIELDS = [
  'plan', 'trial_ends_at', 'plan_expires_at', 'suspended_at',
  'is_complimentary', 'complimentary_note', 'admin_theme', 'admin_language',
  'onboarding_completed', 'subscription_id', 'paypal_customer_id',
]
function withTenant(rest, tenant) {
  if (!rest || !tenant) return rest
  const merged = { ...rest }
  for (const f of ACCOUNT_FIELDS) merged[f] = tenant[f]
  return merged
}

// Globalni billing config (beta + addon katalog + planovi) je isti za sve i rijetko
// se mijenja → keširamo ga u localStorage da bude instant ispravan (bez flash-a) i
// da NE blokira loadProfile/prvi paint. Osvježava se u pozadini pri svakom učitavanju.
const GLOBAL_CFG_KEY = 'rbm_global_cfg_v1'
function readGlobalCfg() {
  try { return JSON.parse(localStorage.getItem(GLOBAL_CFG_KEY)) || null } catch { return null }
}
function writeGlobalCfg(cfg) {
  try { localStorage.setItem(GLOBAL_CFG_KEY, JSON.stringify(cfg)) } catch { /* quota/private mode */ }
}

export function PlatformProvider({ children }) {
  const [user, setUser] = useState(null)
  const [restaurant, setRestaurant] = useState(null)
  const [tenant, setTenant] = useState(null)
  const [subscription, setSubscription] = useState(null)
  const [staffProfile, setStaffProfile] = useState(null)
  const [permissions, setPermissions] = useState([])
  const [loading, setLoading] = useState(true)
  // Billing/beta: globalni "beta-free" prekidač + addon katalog (cijene + per-addon
  // beta_free) + plan cijene — izvor istine je DB (superadmin ih uređuje na
  // /superadmin/billing). Dok je beta aktivna, gating (checkAddon) propušta sve
  // besplatno; vertikale (hasVertical) i dalje ograničavaju ŠTA tenant vidi.
  // Init iz keša (instant), pa background refresh u loadGlobalConfig.
  const [betaGlobal, setBetaGlobal] = useState(() => readGlobalCfg()?.beta_free_mode ?? false)
  const [addonCatalog, setAddonCatalog] = useState(() => readGlobalCfg()?.addonCatalog ?? [])
  const [plans, setPlans] = useState(() => readGlobalCfg()?.plans ?? [])
  // Custom palete (superadmin definisao kroz app) — primjenjuje useTheme.
  const [palettes, setPalettes] = useState(() => readGlobalCfg()?.palettes ?? [])
  // Spriječi višestruko pokretanje loadProfile-a: getSession + INITIAL_SESSION se
  // oboje okidaju na startu, a SIGNED_IN se re-fira na fokus taba. Učitaj profil
  // tačno jednom po korisniku (8 upita po pozivu — inače se gomilaju).
  const loadedUserIdRef = useRef(null)

  useEffect(() => {
    // Učitaj profil samo ako se korisnik promijenio u odnosu na zadnji put.
    const maybeLoad = (session) => {
      const uid = session?.user?.id
      if (!uid) return
      if (loadedUserIdRef.current === uid) return // već učitano za ovog korisnika
      loadedUserIdRef.current = uid
      setUser(session.user)
      loadProfile(session.user)
    }

    supabase.auth.getSession().then(({ data }) => {
      if (data.session) maybeLoad(data.session)
      else setLoading(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') {
        if (session) maybeLoad(session)
      } else if (event === 'SIGNED_OUT') {
        loadedUserIdRef.current = null
        setUser(null)
        setRestaurant(null)
        setTenant(null)
        setSubscription(null)
        setStaffProfile(null)
        setPermissions([])
        // betaGlobal/addonCatalog/plans su globalni (ne user-specific) → ne resetuju
        // se na logout; ostaju iz keša, osvježe se pri sljedećem loadGlobalConfig.
        setLoading(false)
      }
      // TOKEN_REFRESHED i ponovni SIGNED_IN za istog korisnika (fokus taba) se ignorišu.
    })

    return () => listener.subscription.unsubscribe()
  }, [])

  // Globalni billing config — osvježi u pozadini (ne blokira prvi paint; stanje je
  // već iz keša). Piše i u localStorage za sljedeći put.
  const loadGlobalConfig = async () => {
    const [{ data: settings }, { data: addonRows }, { data: planRows }, { data: paletteRows }] = await Promise.all([
      supabase.from('platform_settings').select('beta_free_mode').limit(1).maybeSingle(),
      supabase.from('addon_catalog').select('id, name, category, description, features, price_monthly, price_yearly, beta_free, beta_restricted'),
      supabase.from('plans').select('id, name, description, features, color, includes, is_popular, coming_soon, price_monthly, price_annual_per_month, price_annual_total, is_active, sort_order, paypal_plan_id'),
      supabase.from('theme_palettes').select('key, name, light, dark'),
    ])
    if (settings) setBetaGlobal(!!settings.beta_free_mode)
    if (addonRows) setAddonCatalog(addonRows)
    if (planRows) setPlans(planRows)
    if (paletteRows) setPalettes(paletteRows)
    if (settings && addonRows && planRows) {
      writeGlobalCfg({ beta_free_mode: !!settings.beta_free_mode, addonCatalog: addonRows, plans: planRows, palettes: paletteRows ?? [] })
    }
  }

  const loadProfile = async (user) => {
    // Globalni config ne blokira — pali se paralelno, prvi paint ga ne čeka.
    loadGlobalConfig()

    // Samo user-specifični upiti gate-uju prvi paint (5 umjesto 8).
    const [{ data: profile }, { data: ownerRest }, { data: staff }, { data: ownerSub }, { data: ownerTenant }] = await Promise.all([
      supabase.from('user_profiles').select('*').eq('id', user.id).maybeSingle(),
      supabase.from('restaurants').select('*').eq('user_id', user.id).maybeSingle(),
      // roles!role_id — BEZ toga je embed dvosmislen (staff.role_id FK + staff_roles
      // junction) i PostgREST vraća PGRST201, pa upit tiho vrati null i osoblje
      // završi na onboarding ekranu umjesto u panelu.
      supabase.from('staff').select('*, role:roles!role_id(*)').eq('user_id', user.id).eq('is_active', true).maybeSingle(),
      supabase.from('subscriptions').select('*, restaurants!inner(user_id)').eq('restaurants.user_id', user.id).maybeSingle(),
      supabase.from('tenants').select('*').eq('user_id', user.id).maybeSingle(),
    ])

    if (profile?.is_superadmin) {
      setStaffProfile({ ...profile, role: 'superadmin' })
      setPermissions(['*'])
      if (ownerRest) {
        setTenant(ownerTenant ?? null)
        setRestaurant(withTenant(ownerRest, ownerTenant))
        setSubscription(ownerSub ?? null)
      }
      setLoading(false)
      return
    }

    if (ownerRest) {
      setTenant(ownerTenant ?? null)
      setRestaurant(withTenant(ownerRest, ownerTenant))
      setPermissions(['*'])
      setSubscription(ownerSub ?? null)
      setLoading(false)
      return
    }

    if (staff) {
      setStaffProfile(staff)
      // Restaurant, subscription i uloge za staffa — paralelno (bez waterfalla, §9).
      // Uloge se čitaju iz staff_roles junction tabele JER ih StaffProfilePage tamo
      // dodjeljuje; staff.role_id je naslijeđen i kod novijeg osoblja zna biti prazan.
      // Uzimaju se obje i spajaju — isti račun kao u StaffPortal-u.
      const [{ data: staffRest }, { data: sub }, { data: extraRoles }] = await Promise.all([
        supabase.from('restaurants').select('*').eq('id', staff.restaurant_id).maybeSingle(),
        // tenant_entitlements, ne subscriptions: tabela je čitljiva samo vlasniku,
        // pa je ovaj upit za osoblje vraćao NULL i gasio SVE addone (konobar u
        // hotelu sa plaćenim hotel_core nije vidio nijedan hotelski modul).
        // View nosi samo šta je otključano, bez billing identifikatora.
        supabase.from('tenant_entitlements').select('plan, addons, addon_trials').eq('restaurant_id', staff.restaurant_id).maybeSingle(),
        supabase.from('staff_roles').select('role:roles!role_id(permissions)').eq('staff_id', staff.id),
      ])
      setPermissions([...new Set([
        ...(extraRoles?.flatMap(r => r.role?.permissions || []) || []),
        ...(staff.role?.permissions || []),
      ])])
      setRestaurant(staffRest)
      setSubscription(sub ?? null)
    }

    setLoading(false)
  }

  const hasPermission = (perm) => {
    if (permissions.includes('*')) return true
    return permissions.includes(perm)
  }

  const isSuperAdmin = () => staffProfile?.role === 'superadmin'
  const isOwner = () => !staffProfile && !!restaurant
  const isStaff = () => !!staffProfile && staffProfile.role !== 'superadmin'
  // Demo objekat (javni „Isprobaj demo") — komponente gejtuju osjetljive/izlazne akcije.
  const isDemo = !!restaurant?.is_demo

  const logout = async () => {
    await supabase.auth.signOut()
    window.location.href = '/login'
  }

  // Gating addona: globalni beta otključava sve OSIM modula označenih beta_restricted
  // (njih vide samo tenanti s eksplicitnim grantom); per-addon beta_free uvijek
  // otključava. (Server-side ogledalo: public.is_beta_free() — isti rezultat u DB RPC-ovima.)
  const isBetaFree = (addonId) => {
    const a = addonCatalog.find((x) => x.id === addonId)
    return (betaGlobal && !a?.beta_restricted) || !!a?.beta_free
  }
  // Uključenja plana: izvor je DB `plans.includes` (omogućava superadmin-kreirane
  // planove). Fallback na konstantu ako plans nije učitan (vidi hasAddon).
  const checkAddon = (addonId) => {
    if (isBetaFree(addonId)) return true
    const map = plans.length
      ? Object.fromEntries(plans.map((p) => [p.id, p.includes ?? null]))
      : null
    return hasAddon(subscription, addonId, map)
  }

  // Cijena addona iz DB kataloga (za UpgradePrompt). Fallback na prosljeđenu cijenu.
  const addonPrice = (addonId, fallback = null) =>
    addonCatalog.find((a) => a.id === addonId)?.price_yearly ?? fallback

  // 2b/Faza 4c: koje vertikale tenant koristi — izvor je restaurants.active_verticals
  // (javno čitljiv → radi i za staff i za guest sajt). Fallback ['restaurant'].
  const hasVertical = (v) => (restaurant?.active_verticals ?? ['restaurant']).includes(v)

  return (
    <PlatformContext.Provider value={{
      user, restaurant, setRestaurant,
      tenant, setTenant,
      subscription, setSubscription,
      staffProfile, permissions,
      loading, hasPermission,
      isSuperAdmin, isOwner, isStaff, isDemo,
      hasAddon: checkAddon,
      betaMode: betaGlobal,
      addonCatalog, addonPrice, plans,
      palettes,
      hasVertical,
      logout, loadProfile
    }}>
      {children}
    </PlatformContext.Provider>
  )
}

export const usePlatform = () => {
  const ctx = useContext(PlatformContext)
  if (!ctx) throw new Error('usePlatform must be used inside PlatformProvider')
  return ctx
}
