// ▶ Zamijeniti: src/layouts/AdminLayout.jsx

import { useState, useEffect, useRef, useMemo, createContext, useContext } from 'react'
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
import { useHubMode, HUB_MODE_WORK } from '../platform/admin/useHubMode'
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
// DVA konteksta, namjerno. Stranice modula traže samo `refreshCounts` (stabilna
// useCallback referenca). Da su brojke u istoj vrijednosti, svaka promjena brojača
// bi ih re-renderovala — a otkad K8 sluša i spa_appointments i rental_bookings,
// brojke se mijenjaju znatno češće nego prije. Pet stranica (FrontDesk,
// Housekeeping, Rooms, Kitchen, Waiter) plaćalo bi re-render za događaje koji ih
// se uopšte ne tiču.
export const AdminBadgeContext = createContext({ refreshCounts: () => {} })
export const useAdminBadgeRefresh = () => useContext(AdminBadgeContext)

// K8 — hub čita ISTE brojke koje ljuska već ima, bez drugog RPC poziva.
export const AdminBadgesContext = createContext({})
export const useAdminBadges = () => useContext(AdminBadgesContext)

import {
  MODULES,
  buildBottomNavOps,
  buildSwitcherGroups,
  buildSearchDestinations,
} from './navModel'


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
  // Prva stavka trake prati režim početne: ako se hub otvara na „Rad", i traka to
  // kaže. Inače dugme obećava jedno a otvara drugo.
  const [hubMode] = useHubMode(restaurant?.id)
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

  const { counts: kitchenCounts, refresh: refreshCounts } = useKitchenCounts(restaurant?.id, {
    hotel: hasVertical('hotel'),
    spa: hasAddon('spa_wellness'),
    rental: hasVertical('rental'),
  })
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
    // K8 — operacije koje do sada nisu imale brojku nigdje u ljusci
    '/admin/spa/calendar':        kitchenCounts.spaToday    || 0,
    '/admin/spa/appointments':    kitchenCounts.spaToday    || 0,
    '/admin/rental/bookings':     kitchenCounts.rentalToday || 0,
    '/admin/rental/calendar':     kitchenCounts.rentalToday || 0,
    '/admin/reservations':        kitchenCounts.resToday    || 0,
    '/admin/inventory':           kitchenCounts.lowStock    || 0,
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

  // Stabilna referenca: mijenja se samo ako se promijeni sama funkcija.
  const refreshValue = useMemo(() => ({ refreshCounts }), [refreshCounts])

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
              {/* K9 — „lakše na računaru". Oznaka, ne blokada; CSS je krije iznad 768px. */}
              {expanded && link.desktopBetter && (
                <span className={styles.desktopBetter} title={t('desktopBetterMark')} aria-label={t('desktopBetterMark')}>🖥</span>
              )}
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
        <span className={styles.bottomNavLabel}>
          {hubMode === HUB_MODE_WORK ? t('navWork') : t('navHome')}
        </span>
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
          <AdminBadgeContext.Provider value={refreshValue}>
            <AdminBadgesContext.Provider value={badges}>
            {children}
          </AdminBadgesContext.Provider>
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
          <AdminBadgeContext.Provider value={refreshValue}>
            <AdminBadgesContext.Provider value={badges}>
            {children}
          </AdminBadgesContext.Provider>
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
