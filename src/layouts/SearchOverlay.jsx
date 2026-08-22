import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import TaskBar from '../platform/admin/TaskBar'
import styles from './SearchOverlay.module.css'

/**
 * K4 — globalna pretraga (samo mobilni).
 *
 * `TaskBar` je već pretraga po CILJU („dodaj jelo"), ali je do sada živjela samo na
 * hubu — pa se do nje stizalo tek povratkom na hub. Ovdje je ista komponenta, samo
 * dostupna iz ljuske preko 🔍 u mobilnom topbaru.
 *
 * Panel je zakačen za VRH: tastatura na telefonu pojede donju polovinu ekrana, pa
 * bi bottom sheet (kao prekidač modula) gurnuo rezultate van vidljivog dijela.
 */
export default function SearchOverlay({ destinations, onClose }) {
  const { t } = useTranslation('admin')
  const panelRef = useRef(null)

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Fokus u polje stavlja sam TaskBar (autoFocus); ovdje se samo vraća na 🔎.
  // Opener se hvata u renderu (useRef initializer), ne u efektu — efekti djeteta
  // trče PRIJE roditeljskih, pa bi efekat već zatekao fokus u polju.
  const openerRef = useRef(document.activeElement)
  useEffect(() => () => {
    const el = openerRef.current
    if (el instanceof HTMLElement && el.isConnected) el.focus()
  }, [])

  return (
    <div
      className={styles.overlay}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('openSearch')}
    >
      <div className={styles.panel} ref={panelRef} onClick={e => e.stopPropagation()}>
        <div className={styles.head}>
          <span className={styles.title}>{t('openSearch')}</span>
          <button type="button" className={styles.close} onClick={onClose} aria-label={t('close')}>✕</button>
        </div>
        <TaskBar destinations={destinations} autoFocus flat onNavigate={onClose} />
      </div>
    </div>
  )
}
