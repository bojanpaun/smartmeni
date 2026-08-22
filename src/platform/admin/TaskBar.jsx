import { useState, useMemo, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { usePlatform } from '../../context/PlatformContext'
import { useLibraryTranslations } from '../../lib/useLibraryTranslations'
import { useDashboardTasks } from './useDashboardTasks'
import styles from './TaskBar.module.css'

// Koliko odredišta prikazati prije nego se ostatak sažme u „+N". Bez granice
// prazna pretraga na hubu izbaci sedamdesetak chipova i pojede stranicu.
const DEST_LIMIT = 12

// Task traka na admin početnoj: korisnik kuca CILJ („dodaj jelo") umjesto da traži
// funkciju u modulu. Lista dolazi iz dashboard_tasks (superadmin kurira); gating po
// stavci je isti kao za dashboard kartice (vertical/perm/addon). Labele se prevode
// kroz library_translations (useLibraryTranslations), fallback na izvor (label).
//
// K4: uz kurirane zadatke pretražuje i SVA nav odredišta (`destinations`) — da
// „domaćinstvo" nađe stranicu i kad niko nije napravio zadatak za nju. Odredišta
// stižu kao prop, ne uvoze se: gradi ih `buildSearchDestinations` u AdminLayout-u,
// a uvoz odande bi napravio kružnu zavisnost (AdminLayout renderuje pretragu).
export default function TaskBar({ destinations = [], autoFocus = false, onNavigate, flat = false }) {
  const { t } = useTranslation('admin')
  const navigate = useNavigate()
  const { hasVertical, hasPermission, hasAddon, isOwner, isSuperAdmin } = usePlatform()
  const lt = useLibraryTranslations()
  const { tasks } = useDashboardTasks()
  const [query, setQuery] = useState('')
  const inputRef = useRef(null)

  useEffect(() => { if (autoFocus) inputRef.current?.focus() }, [autoFocus])

  // Gating identičan dashboard karticama (ControlPanel): vertikala + permisija + addon.
  const canSee = (perm) => !perm || isOwner() || isSuperAdmin() || hasPermission(perm)
  const available = useMemo(() => tasks.filter(task =>
    (!task.vertical || hasVertical(task.vertical)) &&
    canSee(task.perm) &&
    (!task.addon || hasAddon(task.addon)),
  ), [tasks, hasVertical, hasAddon, isOwner, isSuperAdmin, hasPermission])

  // Labela na jeziku panela (prevod ili izvor) — koristi se i za prikaz i za pretragu.
  const labelOf = (task) => lt('dashboard_task', task.id, 'label', task.label)

  const q = query.trim().toLowerCase()

  const filtered = useMemo(() => {
    if (!q) return available
    return available.filter(task => labelOf(task).toLowerCase().includes(q))
  }, [available, q, lt])

  // Odredišta se pokazuju TEK na upit. Prazna pretraga ostaje ono što je i bila:
  // kratka lista kuriranih ciljeva, ne spisak svake stranice u panelu.
  const destHits = useMemo(() => {
    if (!q) return []
    return destinations.filter(d =>
      `${t(d.labelKey)} ${t(d.moduleLabelKey)}`.toLowerCase().includes(q),
    )
  }, [destinations, q, t])

  const go = (path) => { onNavigate?.(); navigate(path) }

  // Sakrij traku samo ako nema BAŠ ničega za ponuditi — ni zadatka ni odredišta.
  if (available.length === 0 && destinations.length === 0) return null

  const shownDest = destHits.slice(0, DEST_LIMIT)
  const restDest = destHits.length - shownDest.length
  const nothing = filtered.length === 0 && destHits.length === 0

  return (
    <div className={flat ? `${styles.bar} ${styles.barFlat}` : styles.bar}>
      <div className={styles.inputWrap}>
        <span className={styles.searchIcon}>🔎</span>
        <input
          ref={inputRef}
          className={styles.input}
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder={t('taskbarPlaceholder')}
          aria-label={t('taskbarPlaceholder')}
        />
      </div>

      {filtered.length > 0 && (
        <div className={styles.chips}>
          {filtered.map(task => (
            <button key={task.id} className={styles.chip} onClick={() => go(task.path)}>
              <span className={styles.chipIcon}>{task.icon}</span>
              <span className={styles.chipLabel}>{labelOf(task)}</span>
            </button>
          ))}
        </div>
      )}

      {shownDest.length > 0 && (
        <div className={styles.destGroup}>
          <div className={styles.destTitle}>{t('taskbarPages')}</div>
          <div className={styles.chips}>
            {shownDest.map(d => (
              <button key={d.path} className={styles.chip} onClick={() => go(d.path)}>
                <span className={styles.chipIcon}>{d.icon}</span>
                <span className={styles.chipLabel}>{t(d.labelKey)}</span>
                <span className={styles.chipModule}>{t(d.moduleLabelKey)}</span>
              </button>
            ))}
          </div>
          {restDest > 0 && (
            <div className={styles.noResults}>{t('taskbarMore', { count: restDest })}</div>
          )}
        </div>
      )}

      {nothing && <div className={styles.noResults}>{t('taskbarNoResults')}</div>}
    </div>
  )
}
