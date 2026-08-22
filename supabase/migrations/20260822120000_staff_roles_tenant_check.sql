-- ============================================================================
-- staff_roles: dodjela role mora ostati unutar ISTOG tenanta
-- ----------------------------------------------------------------------------
-- Zašto: politika `owner_manages_staff_roles` (20260531000009) validira samo
-- `staff_id`. `role_id` nije provjeravan, pa je vlasnik tenanta A mogao ubaciti
-- red (svoj staff, rola tenanta B) — potvrđeno izvršavanjem nad lokalnom bazom.
-- Nije eskalacija (RLS na `roles` blokira čitanje tuđe role, pa embed vrati NULL),
-- ali ostavlja tihe „mrtve" redove: UI pokaže dodijeljenu rolu, a osoblje dobije
-- prazan skup permisija i niko ne zna zašto.
--
-- Invariant koji ova politika štiti: red u staff_roles smije postojati samo ako
-- staff i rola pripadaju istom restoranu, i to restoranu koji pripada pozivaocu.
-- ============================================================================

DROP POLICY IF EXISTS owner_manages_staff_roles ON staff_roles;

CREATE POLICY owner_manages_staff_roles ON staff_roles
  FOR ALL
  USING (
    staff_id IN (
      SELECT s.id FROM staff s
      WHERE s.restaurant_id IN (
        SELECT r.id FROM restaurants r WHERE r.user_id = auth.uid()
      )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM staff s
      JOIN roles ro ON ro.id = staff_roles.role_id
      JOIN restaurants r ON r.id = s.restaurant_id
      WHERE s.id = staff_roles.staff_id
        AND r.user_id = auth.uid()
        -- obje strane isti tenant: bez ovoga prolazi (moj staff, tuđa rola)
        AND ro.restaurant_id = s.restaurant_id
    )
  );

COMMENT ON TABLE staff_roles IS
  'Više rola po zaposlenom (junction). RLS: vlasnik upravlja SVOJIM redovima, a WITH CHECK traži da staff i rola budu iz istog restorana — inače nastaju redovi sa praznim permisijama.';
