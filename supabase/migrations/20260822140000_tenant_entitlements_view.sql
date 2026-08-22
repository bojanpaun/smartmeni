-- ============================================================================
-- tenant_entitlements — šta je tenantu otključano, čitljivo i OSOBLJU
-- ----------------------------------------------------------------------------
-- Problem: `subscriptions` je čitljiv samo vlasniku i superadminu. PlatformContext
-- za osoblje čita pretplatu da bi izračunao hasAddon() — upit vrati NULL, pa je za
-- svakog zaposlenog svaki addon isključen. Konobar u hotelu sa plaćenim hotel_core
-- ne vidi nijedan hotelski modul. (Danas to maskira beta_free_mode=ON, koji
-- otključava sve; čim beta padne, osoblje ostaje bez pola panela.)
--
-- Zašto view a ne nova RLS politika na `subscriptions`: RLS je row-level, ne
-- column-level. Politika bi osoblju dala CIJELI red — uključujući
-- stripe_customer_id, stripe_subscription_id i paypal_subscription_id. Osoblju
-- treba samo ŠTA je otključano, ne i čime je plaćeno.
--
-- security_invoker = false (definer) je ovdje NAMJERNO i jedini način da se izloži
-- podskup kolona: view mora vidjeti `subscriptions` da bi filtrirao. Kontrola
-- pristupa je u WHERE klauzuli i vezana je za auth.uid() — view ne može vratiti red
-- tenanta kojem pozivalac ne pripada. Nije shortcut oko RLS-a nego sužavanje.
-- ============================================================================

CREATE OR REPLACE VIEW public.tenant_entitlements
WITH (security_invoker = false) AS
SELECT
  s.restaurant_id,
  s.plan,
  s.addons,
  s.addon_trials,
  s.status,
  s.trial_ends_at
FROM public.subscriptions s
WHERE
  -- vlasnik tenanta
  s.restaurant_id IN (
    SELECT r.id FROM public.restaurants r WHERE r.user_id = auth.uid()
  )
  -- ili aktivan zaposleni tog tenanta
  OR s.restaurant_id IN (
    SELECT st.restaurant_id FROM public.staff st
    WHERE st.user_id = auth.uid() AND st.is_active
  );

REVOKE ALL ON public.tenant_entitlements FROM anon;
GRANT SELECT ON public.tenant_entitlements TO authenticated;

COMMENT ON VIEW public.tenant_entitlements IS
  'Otključane vertikale/addoni tenanta, čitljivo vlasniku I aktivnom osoblju. Namjerno BEZ billing identifikatora (stripe/paypal) — osoblju treba šta je otključano, ne čime je plaćeno. Definer view jer RLS ne zna kolone; pristup ograničen WHERE klauzulom na auth.uid().';
