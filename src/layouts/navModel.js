// ============================================================================
// navModel — model admin navigacije (K6)
// ----------------------------------------------------------------------------
// ČISTE strukture i funkcije, BEZ React-a i BEZ Supabase klijenta. Izdvojeno iz
// AdminLayout.jsx upravo zbog toga: AdminLayout uvozi `lib/supabase`, a taj modul
// izvršava `createClient(URL, KEY)` na import — pa bi svaki Vitest koji dođe do
// MODULES preko njega pukao na CI-ju sa `supabaseUrl is required` (lokalno bi
// prošao, jer .env postoji). Ovdje se testira bez ijednog mocka.
//
// Gejtovi (`hasVertical`, `hasAddon`, `canAccess`) NIKAD se ne uvoze — ulaze kao
// argumenti. Tako funkcije ostaju čiste i testabilne bez PlatformContext-a.
// ============================================================================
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
        // desktopBetter: ekrani sa mrežom, povlačenjem ili širokom tabelom. Nije
        // blokada — korisnik na telefonu i dalje smije unutra, samo unaprijed zna
        // da će mu biti tijesno.
        { labelKey: 'navMenuEdit', icon: '🍽️', path: '/admin/menu',           exact: true, desktopBetter: true },
        { labelKey: 'navMenuSettings',   icon: '⚙️', path: '/admin/menu/settings' },
        { labelKey: 'navRestaurantSite',    icon: '🌐', path: '/admin/menu/landing', desktopBetter: true },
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
        { labelKey: 'navTablesSettings', icon: '🗺️', path: '/admin/tables', exact: true, desktopBetter: true },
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
    // Do sada perm:null — pa je SVAKI zaposleni u hotel tenantu dobijao cijeli
    // hotelski modul, uključujući cjenovnike i ekran za kredencijale naplate.
    // Katalog permisija (lib/permissions.js) sve ovo već ima i preseti rola ih
    // nose; falilo je samo da model bude povezan s njima.
    perm: 'view_rooms',
    interactive: {
      labelKey: 'segHotelInteractive',
      links: [
        { labelKey: 'navFrontDesk',   icon: '🛎️', path: '/admin/hotel/frontdesk',    perm: 'checkin_checkout' },
        { labelKey: 'navReservations', icon: '📅', path: '/admin/hotel/reservations', perm: 'view_reservations_hotel' },
        { labelKey: 'navRooms',        icon: '🛏️', path: '/admin/hotel/rooms',        perm: 'view_rooms' },
        { labelKey: 'navHousekeeping', icon: '🧹', path: '/admin/hotel/housekeeping', perm: 'view_housekeeping' },
        { labelKey: 'navMinibar',     icon: '🥤', path: '/admin/hotel/minibar',      perm: 'manage_folio' },
        { labelKey: 'navBreakfast',     icon: '🍳', path: '/admin/hotel/breakfast',    perm: 'view_reservations_hotel' },
        { labelKey: 'navNightAudit', icon: '🌙', path: '/admin/hotel/night-audit',  perm: 'view_revenue' },
      ],
    },
    admin: {
      labelKey: 'segHotelAdmin',
      links: [
        { labelKey: 'navDashboard',             icon: '📊', path: '/admin/hotel',                   exact: true, perm: 'view_rooms' },
        { labelKey: 'navRevenue', icon: '💹', path: '/admin/hotel/revenue',          perm: 'view_revenue' },
        { labelKey: 'navRoomTypes',           icon: '🪑', path: '/admin/hotel/room-types',       perm: 'manage_rooms' },
        // Konfiguracija koja dira novac i javni nastup — manage_hotel_settings
        // NIJE ni u jednom presetu role, pa je po defaultu samo vlasnik/superadmin.
        { labelKey: 'navRatePlans',      icon: '🏷️', path: '/admin/hotel/rate-plans',       perm: 'manage_hotel_settings', desktopBetter: true },
        { labelKey: 'navOnlineBooking',        icon: '🔗', path: '/admin/hotel/booking-settings', perm: 'manage_hotel_settings' },
        { labelKey: 'navPayments',              icon: '💳', path: '/admin/hotel/payment',           perm: 'manage_hotel_settings' },
        { labelKey: 'navHotelSite',           icon: '🌐', path: '/admin/hotel/landing',           perm: 'manage_hotel_settings', desktopBetter: true },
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
    perm: 'view_appointments',
    interactive: {
      labelKey: 'segSpaInteractive',
      links: [
        { labelKey: 'navCalendar',    icon: '📅', path: '/admin/spa/calendar',     perm: 'view_appointments' },
        { labelKey: 'navAppointments',     icon: '🗓️', path: '/admin/spa/appointments', perm: 'view_appointments' },
      ],
    },
    admin: {
      labelKey: 'segSpaAdmin',
      links: [
        { labelKey: 'navDashboard',   icon: '📊', path: '/admin/spa',              exact: true, perm: 'view_appointments' },
        { labelKey: 'navTreatments',    icon: '💆', path: '/admin/spa/services',    perm: 'view_spa_services' },
        { labelKey: 'navTherapists',   icon: '👤', path: '/admin/spa/therapists',  perm: 'view_therapists' },
        { labelKey: 'navCabins',      icon: '🚪', path: '/admin/spa/rooms',       perm: 'manage_spa_services' },
        { labelKey: 'navRetail',      icon: '🛍️', path: '/admin/spa/retail',      perm: 'manage_spa_services' },
        { labelKey: 'navPackages',      icon: '🎁', path: '/admin/spa/packages',    perm: 'manage_spa_services' },
        { labelKey: 'navAnalytics',   icon: '📊', path: '/admin/spa/analytics',   perm: 'view_spa_analytics' },
        { labelKey: 'navSettings',    icon: '⚙️', path: '/admin/spa/settings',    perm: 'manage_spa_services' },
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
        { labelKey: 'rcTitle', icon: '📅', path: '/admin/rental/calendar', desktopBetter: true },
        { labelKey: 'rbTitle', icon: '🧾', path: '/admin/rental/bookings' },
      ],
    },
    admin: {
      labelKey: 'segRentalAdmin',
      links: [
        { labelKey: 'navDashboard', icon: '📊', path: '/admin/rental', exact: true },
        { labelKey: 'rdAssets',     icon: '🏠', path: '/admin/rental/assets' },
        { labelKey: 'rpTitle',      icon: '🏷️', path: '/admin/rental/pricing', desktopBetter: true },
        { labelKey: 'navRentalSite', icon: '🌐', path: '/admin/rental/site', desktopBetter: true },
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
  { path: '/admin/hotel/frontdesk',    labelKey: 'navFrontDesk',    icon: '🛎️',  vertical: 'hotel',      addon: 'hotel_core', perm: 'checkin_checkout' },
  { path: '/admin/hotel/housekeeping', labelKey: 'navHousekeeping', icon: '🧹',   vertical: 'hotel',      addon: 'hotel_core', perm: 'view_housekeeping' },
  { path: '/admin/waiter',             labelKey: 'navWaiterReq',    icon: '🔔',   vertical: 'restaurant', perm: 'view_waiter_req' },
  { path: '/admin/kitchen',            labelKey: 'navKitchen',      icon: '🧑‍🍳', vertical: 'restaurant', perm: 'view_kitchen_orders' },
  { path: '/admin/rental/bookings',    labelKey: 'rbTitle',         icon: '🧾',   vertical: 'rental',     addon: 'rental_core' },
  // vertical:'hotel' je OBAVEZAN uz addon: dok je beta_free_mode ON, hasAddon()
  // propušta sve, pa bi restoran-only tenant bez ovoga dobio spa kalendar u traci.
  // Prekidač modula spa ionako svrstava pod hotel vertikalu — ovdje je bio raskorak.
  { path: '/admin/spa/calendar',       labelKey: 'navCalendar',     icon: '📅',   vertical: 'hotel',      addon: 'spa_wellness', perm: 'view_appointments' },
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
// Jedini uslov vidljivosti LINKA — permisija + addon samog ekrana. Modul može biti
// otvoren a pojedini ekran iza addona (Zalihe/HR/Fiskalizacija). Držati na JEDNOM
// mjestu: razdvojene kopije ovog uslova su već jednom propustile upsell zid u pretragu.
export function isLinkVisible(gates, link) {
  return gates.canAccess(link.perm) && (!link.addonId || gates.hasAddon(link.addonId))
}

// Spljošti jedan segment (interactive = rad, admin = podešavanje) kroz sve vidljive
// module u ravnu listu. Osnova za Fazu 2 („Rad" / „Podešavanje" režimi) — podjela
// koja u MODULES već postoji, samo podignuta na nivo cijele aplikacije.
function collectSegment(gates, segment) {
  const seen = new Set()
  const out = []
  for (const g of buildSwitcherGroups(gates)) {
    for (const m of g.mods) {
      for (const l of (m[segment]?.links || [])) {
        if (seen.has(l.path) || !isLinkVisible(gates, l)) continue
        seen.add(l.path)
        out.push({
          path: l.path, labelKey: l.labelKey, icon: l.icon,
          moduleKey: m.key, moduleLabelKey: m.labelKey,
          desktopBetter: !!l.desktopBetter,
        })
      }
    }
  }
  return out
}

// Sve OPERACIJE tenanta (ono što se radi svaki dan) kroz sve module.
export const collectOps = (gates) => collectSegment(gates, 'interactive')

// Sva PODEŠAVANJA tenanta (ono što se dira rijetko) kroz sve module.
export const collectSetup = (gates) => collectSegment(gates, 'admin')

export function buildSearchDestinations(gates) {
  const seen = new Set()
  const out = []
  for (const g of buildSwitcherGroups(gates)) {
    for (const m of g.mods) {
      const links = [...(m.interactive?.links || []), ...(m.admin?.links || [])]
      for (const l of links) {
        if (seen.has(l.path) || !isLinkVisible(gates, l)) continue
        seen.add(l.path)
        out.push({ path: l.path, labelKey: l.labelKey, icon: l.icon, moduleLabelKey: m.labelKey, desktopBetter: !!l.desktopBetter })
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
