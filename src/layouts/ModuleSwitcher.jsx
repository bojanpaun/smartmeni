import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import styles from './ModuleSwitcher.module.css'

/**
 * K3 — prekidač modula (samo mobilni, ≤768px).
 *
 * Peto mjesto donje trake („Više"). Do sada je otvaralo staru mobilnu fioku, koja
 * pokazuje linkove SAMO aktivnog modula — pa je prelaz Narudžbe → Domaćinstvo i
 * dalje išao preko huba. Ovdje su svi moduli tenanta na jednom dodiru.
 *
 * Namjerno NE uvozi ControlPanel: `ControlPanel` uvozi `MODULES` iz `AdminLayout`,
 * pa bi uvoz nazad napravio kružnu zavisnost i povukao dva čarobnjaka i checklist
 * u ljusku. Grupe stižu kao prop (`buildSwitcherGroups` živi u AdminLayout-u).
 *
 * Prikazuje samo module do kojih se ZAISTA može doći (permisija + addon uključen).
 * Zaključane/upsell kartice ostaju na hubu — ovo je navigacija, ne prodaja.
 */
export default function ModuleSwitcher({ groups, activeKey, moduleBadge, onNavigate, onClose }) {
  const { t } = useTranslation('admin')
  const sheetRef = useRef(null)

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Fokus ulazi u list i vraća se odakle je došao („Više"). Bez ovoga tastatura i
  // čitač ekrana ostanu iza dijaloga — dijalog je otvoren, a Tab i dalje šeta
  // stranicom ispod.
  const openerRef = useRef(document.activeElement)
  useEffect(() => {
    sheetRef.current?.querySelector('[data-tile]')?.focus()
    return () => {
      const el = openerRef.current
      if (el instanceof HTMLElement && el.isConnected) el.focus()
    }
  }, [])

  return (
    <div
      className={styles.overlay}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('switcherTitle')}
    >
      <div className={styles.sheet} ref={sheetRef} onClick={e => e.stopPropagation()}>
        <div className={styles.grip} aria-hidden="true" />
        <div className={styles.head}>
          <span className={styles.title}>{t('switcherTitle')}</span>
          <button type="button" className={styles.close} onClick={onClose} aria-label={t('close')}>✕</button>
        </div>

        <div className={styles.body}>
          {groups.map(g => (
            <div key={g.key} className={styles.group}>
              <div className={styles.groupTitle}>
                <span aria-hidden="true">{g.emoji}</span> {t(g.titleKey)}
              </div>
              <div className={styles.grid}>
                {g.mods.map(m => {
                  const isActive = m.key === activeKey
                  const badge = moduleBadge(m)
                  return (
                    <button
                      key={m.key}
                      type="button"
                      data-tile
                      className={`${styles.tile} ${isActive ? styles.tileActive : ''}`}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => onNavigate(m.path)}
                    >
                      <span className={styles.tileIcon}>{m.icon}</span>
                      <span className={styles.tileLabel}>{t(m.labelKey)}</span>
                      {badge > 0 && (
                        <span className={styles.tileBadge}>{badge > 9 ? '9+' : badge}</span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
