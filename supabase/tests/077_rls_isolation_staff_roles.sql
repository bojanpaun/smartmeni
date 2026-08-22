-- ============================================================================
-- DB test: staff_roles RLS izolacija + tenant-poklapanje role
-- ----------------------------------------------------------------------------
-- staff_roles je od 2026-08 dio AUTH putanje: PlatformContext iz nje računa
-- permisije osoblja, pa njena RLS odlučuje šta zaposleni vidi u panelu.
-- Pokrivamo: izolaciju između tenanata, zabranu pisanja u tuđi red i
-- zabranu dodjele role iz DRUGOG tenanta (migracija 20260822120000).
-- Pokretanje: supabase test db   (BEGIN ... ROLLBACK)
-- ============================================================================

BEGIN;
SELECT plan(6);

SELECT tests.create_supabase_user('owner_sr_a');
SELECT tests.create_supabase_user('owner_sr_b');

INSERT INTO restaurants (id, user_id, name, slug) VALUES
  ('11111111-1111-1111-1111-1111111111a1', tests.get_supabase_uid('owner_sr_a'), 'Tenant A', 'tenant-a-sr'),
  ('22222222-2222-2222-2222-2222222222b2', tests.get_supabase_uid('owner_sr_b'), 'Tenant B', 'tenant-b-sr');

INSERT INTO roles (id, restaurant_id, name, permissions) VALUES
  ('33333333-3333-3333-3333-3333333333a3', '11111111-1111-1111-1111-1111111111a1', 'Rola A', '{view_orders}'),
  ('44444444-4444-4444-4444-4444444444b4', '22222222-2222-2222-2222-2222222222b2', 'Rola B', '{view_orders}');

INSERT INTO staff (id, restaurant_id, email) VALUES
  ('55555555-5555-5555-5555-5555555555a5', '11111111-1111-1111-1111-1111111111a1', 'a@tenant-a-sr.test'),
  ('66666666-6666-6666-6666-6666666666b6', '22222222-2222-2222-2222-2222222222b2', 'b@tenant-b-sr.test');

INSERT INTO staff_roles (staff_id, role_id) VALUES
  ('55555555-5555-5555-5555-5555555555a5', '33333333-3333-3333-3333-3333333333a3'),
  ('66666666-6666-6666-6666-6666666666b6', '44444444-4444-4444-4444-4444444444b4');

SELECT tests.rls_enabled('public', 'staff_roles');

SELECT tests.authenticate_as('owner_sr_a');

SELECT results_eq(
  'SELECT count(*)::int FROM staff_roles',
  ARRAY[1],
  'Vlasnik A vidi tačno svoj 1 red dodjele role'
);

SELECT is_empty(
  $$ SELECT 1 FROM staff_roles WHERE staff_id = '66666666-6666-6666-6666-6666666666b6' $$,
  'Vlasnik A NE vidi dodjele tenanta B'
);

SELECT throws_ok(
  $$ INSERT INTO staff_roles (staff_id, role_id)
     VALUES ('66666666-6666-6666-6666-6666666666b6', '44444444-4444-4444-4444-4444444444b4') $$,
  '42501', NULL,
  'Vlasnik A NE može dodijeliti rolu zaposlenom tenanta B'
);

-- Jezgro migracije 20260822120000: svoj staff, ALI tuđa rola.
-- Prije popravke je ovo prolazilo i pravilo red sa praznim permisijama.
SELECT throws_ok(
  $$ INSERT INTO staff_roles (staff_id, role_id)
     VALUES ('55555555-5555-5555-5555-5555555555a5', '44444444-4444-4444-4444-4444444444b4') $$,
  '42501', NULL,
  'Vlasnik A NE može svom zaposlenom dodijeliti rolu IZ DRUGOG tenanta'
);

-- Ispravna dodjela unutar tenanta i dalje prolazi (politika nije prestroga)
INSERT INTO roles (id, restaurant_id, name, permissions)
  VALUES ('77777777-7777-7777-7777-7777777777a7', '11111111-1111-1111-1111-1111111111a1', 'Rola A2', '{view_tables}');

SELECT lives_ok(
  $$ INSERT INTO staff_roles (staff_id, role_id)
     VALUES ('55555555-5555-5555-5555-5555555555a5', '77777777-7777-7777-7777-7777777777a7') $$,
  'Vlasnik A MOŽE dodijeliti svoju drugu rolu svom zaposlenom'
);

SELECT * FROM finish();
ROLLBACK;
