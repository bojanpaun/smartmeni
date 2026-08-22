-- ============================================================================
-- SIGURNOSNA POPRAVKA: definer viewovi su bili pisivi / čitljivi anonu
-- ----------------------------------------------------------------------------
-- Zajednički uzrok za sva tri viewa u `public`: Supabase default privilegije
-- daju `ALL` rolama `anon` i `authenticated` na SVE objekte u šemi. Kod tabela
-- to je bezopasno — RLS je stvarna brana. Kod **definer viewova RLS ne važi**
-- (view se izvršava kao vlasnik, `postgres`), pa je grant JEDINA brana. `GRANT
-- SELECT` ništa ne sužava jer prava već postoje; mora se prvo `REVOKE ALL`.
--
-- 1) tenant_entitlements (uvedeno 20260822140000, isti dan)
--    View je auto-updatable, pa je `authenticated` mogao pisati KROZ njega
--    pravo u `subscriptions`, zaobilazeći RLS te tabele. Reprodukovano lokalno:
--    zaposleni (ne vlasnik) je uspješno izvršio
--      UPDATE tenant_entitlements SET plan='enterprise', addons='[...]'
--    → eskalacija unutar tenanta (konobar mijenja pretplatu) i besplatno
--    otključavanje addona mimo AddonGuard-a i webhookova. INSERT za TUĐI
--    restaurant_id takođe prolazi (WHERE viewa se ne primjenjuje na upis).
--    View MORA ostati definer — to mu je svrha (osoblje ne smije čitati
--    `subscriptions` zbog billing identifikatora) — pa je ispravka u pravima.
--
-- 2) hotel_daily_revenue i spa_analytics_monthly (zatečeni, stariji)
--    Definer + `ALL` za `anon`, a u tijelu NEMA tenant filtera (grupišu po
--    restaurant_id preko SVIH tenanata). Anon ključ je javan — nalazi se u
--    frontend bundle-u. Provjereno lokalno: `SET ROLE anon; SELECT * FROM
--    hotel_daily_revenue` vraća redove. Oba viewa se NE koriste nigdje u
--    `src/` ni u edge funkcijama, pa prelazak na `security_invoker` ne može
--    ništa pokvariti — a čini ih ispravnim ako ih neko kasnije upotrijebi:
--    RLS matične tabele tada filtrira po pozivaocu.
--
-- security_barrier: sprječava da planer gurne korisnički WHERE (kroz „leaky"
-- funkciju) ispod filtera viewa i tako izvuče redove koje view ne pokazuje.
-- ============================================================================

-- ── 1) tenant_entitlements — samo čitanje, i to samo prijavljenima ──────────
REVOKE ALL ON public.tenant_entitlements FROM PUBLIC;
REVOKE ALL ON public.tenant_entitlements FROM anon;
REVOKE ALL ON public.tenant_entitlements FROM authenticated;
GRANT SELECT ON public.tenant_entitlements TO authenticated;
ALTER VIEW public.tenant_entitlements SET (security_barrier = true);

-- ── 2) analitički viewovi — neka RLS matične tabele radi svoj posao ─────────
ALTER VIEW public.hotel_daily_revenue   SET (security_invoker = true, security_barrier = true);
ALTER VIEW public.spa_analytics_monthly SET (security_invoker = true, security_barrier = true);

REVOKE ALL ON public.hotel_daily_revenue FROM PUBLIC;
REVOKE ALL ON public.hotel_daily_revenue FROM anon;
REVOKE ALL ON public.hotel_daily_revenue FROM authenticated;
GRANT SELECT ON public.hotel_daily_revenue TO authenticated;

REVOKE ALL ON public.spa_analytics_monthly FROM PUBLIC;
REVOKE ALL ON public.spa_analytics_monthly FROM anon;
REVOKE ALL ON public.spa_analytics_monthly FROM authenticated;
GRANT SELECT ON public.spa_analytics_monthly TO authenticated;

COMMENT ON VIEW public.tenant_entitlements IS
  'Otključane vertikale/addoni tenanta, čitljivo vlasniku I aktivnom osoblju. Namjerno BEZ billing identifikatora (stripe/paypal). Definer view jer RLS ne zna kolone; pristup ograničen WHERE klauzulom na auth.uid(). SAMO SELECT za authenticated — definer view je auto-updatable, pa bi write grant značio pisanje u subscriptions mimo RLS-a.';
