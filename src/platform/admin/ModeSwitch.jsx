import { useTranslation } from 'react-i18next'
import { HUB_MODE_WORK, HUB_MODE_SETUP } from './useHubMode'
import styles from './ModeSwitch.module.css'

/**
 * K7 — prekidač režima početne.
 *
 * Dvije stvari koje se na hubu miješaju imaju različit ritam: operacije se rade
 * desetak puta dnevno, podešavanja jednom mjesečno. Do sada su stajale u istoj
 * listi iste težine. Ovdje se biraju, umjesto da se pretražuju.
 *
 * Segmentna kontrola, ne tabovi: dva su stanja, oba su ravnopravna, i korisnik
 * treba da vidi oba naziva odjednom da bi shvatio da izbor postoji.
 */
export default function ModeSwitch({ mode, onChange, opsCount }) {
  const { t } = useTranslation('admin')

  const opt = (value, label, count) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === value}
      className={`${styles.opt} ${mode === value ? styles.optActive : ''}`}
      onClick={() => onChange(value)}
    >
      {label}
      {count > 0 && <span className={styles.count}>{count}</span>}
    </button>
  )

  return (
    <div className={styles.wrap} role="tablist" aria-label={t('modeLabel')}>
      {opt(HUB_MODE_WORK, t('modeWork'), opsCount)}
      {opt(HUB_MODE_SETUP, t('modeSetup'), 0)}
    </div>
  )
}
