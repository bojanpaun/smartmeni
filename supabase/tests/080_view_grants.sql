-- ============================================================================
-- DB test: definer viewovi ne smiju biti pisivi ni čitljivi anonu
-- ----------------------------------------------------------------------------
-- Test 078 je pokrivao samo SELECT putanju `tenant_entitlements` — zato je
-- `npm run check` bio zelen dok je zaposleni kroz taj isti view mogao MIJENJATI
-- pretplatu. Ovdje se čuvaju prava, ne samo vidljivost.
--
-- Zašto prava a ne ponašanje: kod definer viewa RLS ne važi, pa je GRANT jedina
-- brana. Ako neko ubuduće doda view bez REVOKE-a, Supabase default privilegije
-- mu odmah daju ALL za anon i authenticated i rupa se vraća tiho.
-- Pokretanje: supabase test db   (BEGIN ... ROLLBACK)
-- ============================================================================

BEGIN;
SELECT plan(7);

-- ── 1) Nijedan view u `public` ne smije imati pravo pisanja za anon/authenticated ──
SELECT is_empty(
  $$ SELECT g.table_name || ' / ' || g.grantee || ' / ' || g.privilege_type
     FROM information_schema.role_table_grants g
     JOIN pg_class c ON c.relname = g.table_name
     JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
     WHERE c.relkind = 'v'
       AND g.grantee IN ('anon', 'authenticated')
       AND g.privilege_type IN ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE') $$,
  'nijedan view u public nema INSERT/UPDATE/DELETE za anon ili authenticated'
);

-- ── 2) Anon ne smije čitati nijedan view ────────────────────────────────────
SELECT is_empty(
  $$ SELECT g.table_name
     FROM information_schema.role_table_grants g
     JOIN pg_class c ON c.relname = g.table_name
     JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
     WHERE c.relkind = 'v' AND g.grantee = 'anon' $$,
  'anon nema nikakva prava ni nad jednim viewom u public'
);

-- ── 3) tenant_entitlements: authenticated ima TAČNO SELECT ──────────────────
SELECT is(
  (SELECT string_agg(g.privilege_type::text, ',' ORDER BY g.privilege_type::text COLLATE "C")
   FROM information_schema.role_table_grants g
   WHERE g.table_name = 'tenant_entitlements' AND g.grantee = 'authenticated'),
  'SELECT',
  'tenant_entitlements: authenticated ima samo SELECT'
);

-- ── 4) Ponašanje, ne samo prava: zaposleni ne može pisati kroz view ─────────
SELECT tests.create_supabase_user('vg_owner');
SELECT tests.create_supabase_user('vg_staff');

INSERT INTO restaurants (id, user_id, name, slug) VALUES
  ('aaaaaaaa-8888-8888-8888-888888888888', tests.get_supabase_uid('vg_owner'), 'VG A', 'vg-a');

INSERT INTO subscriptions (restaurant_id, plan, addons) VALUES
  ('aaaaaaaa-8888-8888-8888-888888888888', 'starter', '["hotel_core"]'::jsonb);

INSERT INTO staff (restaurant_id, user_id, email, is_active) VALUES
  ('aaaaaaaa-8888-8888-8888-888888888888', tests.get_supabase_uid('vg_staff'), 'vg@staff.test', true);

SELECT tests.authenticate_as('vg_staff');

-- čita — to mu je i svrha
SELECT results_eq(
  $$ SELECT plan::text FROM tenant_entitlements $$,
  ARRAY['starter'],
  'zaposleni ČITA otključano svog tenanta'
);

-- ...ali ne piše. Prije popravke je ovo bio UPDATE 1.
SELECT throws_ok(
  $$ UPDATE tenant_entitlements SET plan = 'enterprise' $$,
  '42501', NULL,
  'zaposleni NE MOŽE promijeniti plan kroz view'
);

SELECT throws_ok(
  $$ INSERT INTO tenant_entitlements (restaurant_id, plan, addons)
     VALUES ('bbbbbbbb-8888-8888-8888-888888888888', 'enterprise', '[]'::jsonb) $$,
  '42501', NULL,
  'zaposleni NE MOŽE ubaciti pretplatu za tuđi tenant'
);

SELECT throws_ok(
  $$ DELETE FROM tenant_entitlements $$,
  '42501', NULL,
  'zaposleni NE MOŽE obrisati pretplatu'
);

SELECT * FROM finish();
ROLLBACK;
