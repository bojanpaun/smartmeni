-- ============================================================================
-- DB test: tenant_entitlements — osoblje vidi otključano SVOG tenanta, i ništa više
-- ----------------------------------------------------------------------------
-- View je dio auth putanje: PlatformContext iz njega računa hasAddon() za osoblje.
-- Pokrivamo: vlasnik vidi svoj red, osoblje vidi red SVOG tenanta, niko ne vidi
-- tuđi, i view ne izlaže billing identifikatore.
-- Pokretanje: supabase test db   (BEGIN ... ROLLBACK)
-- ============================================================================

BEGIN;
SELECT plan(7);

SELECT tests.create_supabase_user('ent_owner_a');
SELECT tests.create_supabase_user('ent_owner_b');
SELECT tests.create_supabase_user('ent_staff_a');
SELECT tests.create_supabase_user('ent_stranac');

INSERT INTO restaurants (id, user_id, name, slug) VALUES
  ('11111111-1111-1111-1111-1111111111e1', tests.get_supabase_uid('ent_owner_a'), 'Tenant A', 'tenant-a-ent'),
  ('22222222-2222-2222-2222-2222222222e2', tests.get_supabase_uid('ent_owner_b'), 'Tenant B', 'tenant-b-ent');

INSERT INTO subscriptions (restaurant_id, plan, addons, stripe_customer_id) VALUES
  ('11111111-1111-1111-1111-1111111111e1', 'starter', '["hotel_core"]'::jsonb, 'cus_TAJNA_A'),
  ('22222222-2222-2222-2222-2222222222e2', 'starter', '["spa_wellness"]'::jsonb, 'cus_TAJNA_B');

INSERT INTO staff (id, restaurant_id, user_id, email, is_active) VALUES
  ('55555555-5555-5555-5555-5555555555e5', '11111111-1111-1111-1111-1111111111e1',
   tests.get_supabase_uid('ent_staff_a'), 'staff@tenant-a-ent.test', true);

-- ── Vlasnik A ────────────────────────────────────────────────────────────────
SELECT tests.authenticate_as('ent_owner_a');

SELECT results_eq(
  'SELECT count(*)::int FROM tenant_entitlements',
  ARRAY[1],
  'Vlasnik A vidi tačno svoj 1 red'
);

-- ── Osoblje tenanta A — jezgro migracije ─────────────────────────────────────
SELECT tests.authenticate_as('ent_staff_a');

SELECT results_eq(
  'SELECT count(*)::int FROM tenant_entitlements',
  ARRAY[1],
  'Osoblje A vidi otključano svog tenanta (prije ovoga je dobijalo 0 redova)'
);

SELECT results_eq(
  $$ SELECT addons::text FROM tenant_entitlements $$,
  ARRAY['["hotel_core"]'],
  'Osoblje A vidi tačno addone svog tenanta'
);

SELECT is_empty(
  $$ SELECT 1 FROM tenant_entitlements WHERE restaurant_id = '22222222-2222-2222-2222-2222222222e2' $$,
  'Osoblje A NE vidi otključano tenanta B'
);

-- Osoblje i dalje NE smije do same tabele (tamo su billing identifikatori)
SELECT is_empty(
  $$ SELECT 1 FROM subscriptions $$,
  'Osoblje A NE čita subscriptions tabelu direktno'
);

-- ── Autentifikovan korisnik bez veze sa tenantom ─────────────────────────────
SELECT tests.authenticate_as('ent_stranac');

SELECT is_empty(
  $$ SELECT 1 FROM tenant_entitlements $$,
  'Korisnik bez tenanta ne vidi nijedan red'
);

-- ── View ne smije izlagati billing identifikatore ────────────────────────────
SELECT is_empty(
  $$ SELECT column_name FROM information_schema.columns
     WHERE table_name = 'tenant_entitlements'
       AND column_name IN ('stripe_customer_id', 'stripe_subscription_id', 'paypal_subscription_id') $$,
  'View ne izlaže nijedan billing identifikator'
);

SELECT * FROM finish();
ROLLBACK;
