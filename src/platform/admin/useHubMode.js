import { useState, useEffect, useCallback } from 'react'

// K7 — režim početne: „Rad" (ravna lista operacija) vs „Podešavanje" (kartice modula).
//
// Default se bira po širini ekrana, ne po tenantu: na telefonu se panel otvara da bi
// se NEŠTO uradilo, na računaru da bi se nešto podesilo. Ručni izbor nadjačava default
// i pamti se po tenantu — isti korisnik može voditi dva objekta sa različitim navikama.
//
// Ne koristi PlatformContext niti Supabase: režim je čisto lokalna preferenca, ne
// podatak. Zato hook smiju uvoziti i ljuska i hub bez rizika po kritičnu putanju.

export const HUB_MODE_WORK = 'work'
export const HUB_MODE_SETUP = 'setup'

const MOBILE_MAX = 768
const EVT = 'rbm-hub-mode-change'

const key = (restaurantId) => `rbm_hub_mode_${restaurantId || 'anon'}`

function defaultMode() {
  if (typeof window === 'undefined') return HUB_MODE_SETUP
  return window.innerWidth <= MOBILE_MAX ? HUB_MODE_WORK : HUB_MODE_SETUP
}

export function readHubMode(restaurantId) {
  try {
    const v = localStorage.getItem(key(restaurantId))
    if (v === HUB_MODE_WORK || v === HUB_MODE_SETUP) return v
  } catch { /* private mode / quota */ }
  return defaultMode()
}

export function useHubMode(restaurantId) {
  const [mode, setModeState] = useState(() => readHubMode(restaurantId))

  useEffect(() => { setModeState(readHubMode(restaurantId)) }, [restaurantId])

  // Režim mijenja hub, a čita ga i donja traka (prva stavka prati režim). Bez ovog
  // signala bi traka pokazivala stari naziv do sljedeće navigacije — `storage` event
  // se ne okida u kartici koja je sama pisala.
  useEffect(() => {
    const onChange = () => setModeState(readHubMode(restaurantId))
    window.addEventListener(EVT, onChange)
    return () => window.removeEventListener(EVT, onChange)
  }, [restaurantId])

  const setMode = useCallback((next) => {
    try { localStorage.setItem(key(restaurantId), next) } catch { /* private mode */ }
    window.dispatchEvent(new Event(EVT))
  }, [restaurantId])

  return [mode, setMode]
}
