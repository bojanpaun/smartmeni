import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'

const EMPTY = {
  waiter: 0, kitchen: 0, bar: 0,
  waiterReq: 0, housekeeping: 0, maintOpen: 0,
  hotelInquiry: 0, hotelFrontDesk: 0,
  spaToday: 0, rentalToday: 0, resToday: 0, lowStock: 0,
}

/**
 * Operativne brojke tenanta — jedan RPC poziv, ne devet count-upita.
 *
 * `opts` gejtuje SAMO realtime pretplate, ne i brojke: RPC ionako vraća sve
 * (nule za ono što tenant nema), pa nema smisla plaćati kanal za modul koji
 * tenant ne koristi. Kanal po vertikali/addonu, ne po tenantu „za svaki slučaj".
 *
 * Preduslov za svaku tabelu ovdje: mora biti u `supabase_realtime` publikaciji
 * (§7). orders, waiter_requests, housekeeping_tasks, maintenance_requests,
 * hotel_reservations, spa_appointments i rental_bookings jesu.
 */
export default function useKitchenCounts(restaurantId, opts = {}) {
  const { hotel = false, spa = false, rental = false } = opts
  const [counts, setCounts] = useState(EMPTY)

  const loadCounts = useCallback(async () => {
    if (!restaurantId) return
    const { data } = await supabase.rpc('get_admin_overview', { p_restaurant_id: restaurantId })
    if (!data) return
    setCounts({
      waiter:         data.waiter        || 0,
      kitchen:        data.kitchen       || 0,
      bar:            data.bar           || 0,
      waiterReq:      data.waiter_req    || 0,
      housekeeping:   data.housekeeping  || 0,
      maintOpen:      data.maint_open    || 0,
      hotelInquiry:   data.hotel_inquiry || 0,
      hotelFrontDesk: (data.hotel_arrivals || 0) + (data.hotel_departures || 0),
      // K8 — brojke za režim „Rad": šta se danas dešava, ne šta tenant ima.
      spaToday:       data.spa_today          || 0,
      rentalToday:    (data.rental_arrivals || 0) + (data.rental_departures || 0),
      resToday:       data.reservations_today || 0,
      lowStock:       data.low_stock          || 0,
    })
  }, [restaurantId])

  useEffect(() => {
    if (!restaurantId) return

    loadCounts()

    let ch = supabase.channel(`kc-${restaurantId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders',
        filter: `restaurant_id=eq.${restaurantId}` }, loadCounts)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'waiter_requests',
        filter: `restaurant_id=eq.${restaurantId}` }, loadCounts)
    if (hotel) {
      ch = ch
        .on('postgres_changes', { event: '*', schema: 'public', table: 'housekeeping_tasks',
          filter: `restaurant_id=eq.${restaurantId}` }, loadCounts)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'maintenance_requests',
          filter: `restaurant_id=eq.${restaurantId}` }, loadCounts)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'hotel_reservations',
          filter: `restaurant_id=eq.${restaurantId}` }, loadCounts)
    }
    if (spa) {
      ch = ch.on('postgres_changes', { event: '*', schema: 'public', table: 'spa_appointments',
        filter: `restaurant_id=eq.${restaurantId}` }, loadCounts)
    }
    if (rental) {
      ch = ch.on('postgres_changes', { event: '*', schema: 'public', table: 'rental_bookings',
        filter: `restaurant_id=eq.${restaurantId}` }, loadCounts)
    }
    ch.subscribe()

    return () => supabase.removeChannel(ch)
  }, [restaurantId, hotel, spa, rental, loadCounts])

  return { counts, refresh: loadCounts }
}
