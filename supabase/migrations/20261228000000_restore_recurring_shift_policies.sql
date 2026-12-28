-- Restore the access rules on the weekly shift templates.
--
-- Found on 2026-12-28: row-level security was on for recurring_shifts and
-- deleted_shift_occurrences but every policy on them was gone, so every read
-- from the app returned nothing. The admin screen then built no shifts from
-- the templates, showed every volunteer as able to take 0 shifts, never loaded
-- the published schedule, and could not save new recurring shifts. Nothing in
-- this repository drops these policies; when and how they disappeared is
-- unknown (logs only reach back one day).
--
-- These are the policies from supabase-recurring-shifts-migration.sql, made
-- idempotent so the file can be re-run safely.

DROP POLICY IF EXISTS "Admins can read all recurring shifts" ON recurring_shifts;
DROP POLICY IF EXISTS "Admins can insert recurring shifts" ON recurring_shifts;
DROP POLICY IF EXISTS "Admins can update recurring shifts" ON recurring_shifts;
DROP POLICY IF EXISTS "Admins can delete recurring shifts" ON recurring_shifts;
DROP POLICY IF EXISTS "Volunteers can read active recurring shifts" ON recurring_shifts;
DROP POLICY IF EXISTS "Admins can manage deleted occurrences" ON deleted_shift_occurrences;

CREATE POLICY "Admins can read all recurring shifts" ON recurring_shifts FOR SELECT USING (is_admin());
CREATE POLICY "Admins can insert recurring shifts" ON recurring_shifts FOR INSERT WITH CHECK (is_admin());
CREATE POLICY "Admins can update recurring shifts" ON recurring_shifts FOR UPDATE USING (is_admin());
CREATE POLICY "Admins can delete recurring shifts" ON recurring_shifts FOR DELETE USING (is_admin());

CREATE POLICY "Volunteers can read active recurring shifts" ON recurring_shifts FOR SELECT USING (
  is_active = true AND EXISTS (SELECT 1 FROM volunteers WHERE user_id = auth.uid())
);

CREATE POLICY "Admins can manage deleted occurrences" ON deleted_shift_occurrences FOR ALL USING (is_admin()) WITH CHECK (is_admin());
