-- ============================================================================
-- DB test: get_admin_overview — operativne brojke najma (K8)
-- ----------------------------------------------------------------------------
-- Režim „Rad" na početnoj čita ove brojke da bi rekao gdje danas ima posla.
-- Pokrivamo: dolasci/odlasci/u-objektu se broje po statusu I datumu, otkazane
-- rezervacije se NE broje, i tenant B ne vidi brojke tenanta A.
-- Pokretanje: supabase test db   (BEGIN ... ROLLBACK)
-- ============================================================================

BEGIN;
SELECT plan(5);

SELECT tests.create_supabase_user('rc_owner_a');
SELECT tests.create_supabase_user('rc_owner_b');

INSERT INTO restaurants (id, user_id, name, slug) VALUES
  ('aaaaaaaa-7777-7777-7777-777777777777', tests.get_supabase_uid('rc_owner_a'), 'RC A', 'rc-a'),
  ('bbbbbbbb-7777-7777-7777-777777777777', tests.get_supabase_uid('rc_owner_b'), 'RC B', 'rc-b');

INSERT INTO rental_assets (id, restaurant_id, name) VALUES
  ('cccccccc-7777-7777-7777-777777777771', 'aaaaaaaa-7777-7777-7777-777777777777', 'Vila A1'),
  ('cccccccc-7777-7777-7777-777777777772', 'aaaaaaaa-7777-7777-7777-777777777777', 'Vila A2'),
  ('cccccccc-7777-7777-7777-777777777773', 'aaaaaaaa-7777-7777-7777-777777777777', 'Vila A3'),
  ('cccccccc-7777-7777-7777-777777777774', 'aaaaaaaa-7777-7777-7777-777777777777', 'Vila A4');

-- Datumi se računaju od UTC „danas" — isto kao v_today u RPC-u.
INSERT INTO rental_bookings (restaurant_id, asset_id, start_date, end_date, status, guest_name) VALUES
  -- dolazak danas
  ('aaaaaaaa-7777-7777-7777-777777777777', 'cccccccc-7777-7777-7777-777777777771',
   (now() AT TIME ZONE 'UTC')::date, (now() AT TIME ZONE 'UTC')::date + 3, 'confirmed', 'Dolazi danas'),
  -- odlazak danas (već prijavljen)
  ('aaaaaaaa-7777-7777-7777-777777777777', 'cccccccc-7777-7777-7777-777777777772',
   (now() AT TIME ZONE 'UTC')::date - 2, (now() AT TIME ZONE 'UTC')::date, 'checked_in', 'Odlazi danas'),
  -- u objektu, ali ne odlazi danas
  ('aaaaaaaa-7777-7777-7777-777777777777', 'cccccccc-7777-7777-7777-777777777773',
   (now() AT TIME ZONE 'UTC')::date - 1, (now() AT TIME ZONE 'UTC')::date + 5, 'checked_in', 'Ostaje'),
  -- otkazan dolazak danas — ne smije se brojati
  ('aaaaaaaa-7777-7777-7777-777777777777', 'cccccccc-7777-7777-7777-777777777774',
   (now() AT TIME ZONE 'UTC')::date, (now() AT TIME ZONE 'UTC')::date + 1, 'cancelled', 'Otkazan');

SELECT tests.authenticate_as('rc_owner_a');

SELECT is(
  (public.get_admin_overview('aaaaaaaa-7777-7777-7777-777777777777')->>'rental_arrivals')::int,
  1,
  'rental_arrivals = 1 (otkazan dolazak se ne broji)');

SELECT is(
  (public.get_admin_overview('aaaaaaaa-7777-7777-7777-777777777777')->>'rental_departures')::int,
  1,
  'rental_departures = 1 (samo checked_in koji danas ističe)');

SELECT is(
  (public.get_admin_overview('aaaaaaaa-7777-7777-7777-777777777777')->>'rental_inhouse')::int,
  2,
  'rental_inhouse = 2 (oba checked_in, bez obzira na datum odlaska)');

-- Stara brojka za „Početne korake" mora ostati netaknuta.
SELECT is(
  (public.get_admin_overview('aaaaaaaa-7777-7777-7777-777777777777')->>'rental_assets_count')::int,
  4,
  'rental_assets_count i dalje broji SVE smještaje, ne samo aktivne rezervacije');

-- Tenant B nema nijednu rezervaciju → nule, ne tuđe brojke.
SELECT tests.authenticate_as('rc_owner_b');
SELECT is(
  (public.get_admin_overview('bbbbbbbb-7777-7777-7777-777777777777')->>'rental_arrivals')::int,
  0,
  'tenant B ne vidi dolaske tenanta A');

SELECT * FROM finish();
ROLLBACK;
