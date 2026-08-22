import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'

// Keš na nivou modula. Do K4 se hook zvao samo na admin početnoj, pa je jedan upit
// po posjeti bio u redu. Otkad pretraga stoji u ljusci (🔍 u mobilnom topbaru), hook
// se montira na svako otvaranje pretrage — bez keša bi to bio upit po otvaranju, na
// svakoj admin stranici. Lista je globalna (ista za sve tenante) i mijenja je samo
// superadmin, pa keš po sesiji ne može prikazati tuđe ni zastarjelo stanje.
let cache = null
let inflight = null

function loadTasks() {
  if (cache) return Promise.resolve(cache)
  if (inflight) return inflight
  inflight = supabase
    .from('dashboard_tasks')
    .select('id, icon, label, path, vertical, perm, addon, sort_order')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
    .then(({ data }) => {
      cache = data ?? []
      inflight = null
      return cache
    })
    .catch(() => { inflight = null; return [] })
  return inflight
}

// Učitava globalnu listu konfigurabilnih zadataka task trake (dashboard_tasks).
// Lista je ista za sve tenante (superadmin je kurira na /superadmin/dashboard);
// gating po stavci (vertical/perm/addon) radi TaskBar na frontendu. Specificirane
// kolone (ne select('*')) — §9. Vraća { tasks, loading }.
export function useDashboardTasks() {
  const [tasks, setTasks] = useState(() => cache ?? [])
  const [loading, setLoading] = useState(() => !cache)

  useEffect(() => {
    if (cache) return
    let cancelled = false
    loadTasks().then(data => {
      if (cancelled) return
      setTasks(data)
      setLoading(false)
    })
    return () => { cancelled = true }
  }, [])

  return { tasks, loading }
}
