-- =====================================================================
-- CHII authentication: Executive-only role (7 December 2026)
-- 'EXEC' opens the Executive dashboard only. ALU staff and interns who are not
-- yet in Supabase get this role (and an account) the first time they sign in
-- with their ALU email alone. 'admin' still opens Executive, HEMP, HENT and HECO.
-- Safe to run again.
-- =====================================================================
begin;

alter table profiles drop constraint if exists profiles_role_check;
alter table profiles add constraint profiles_role_check
  check (role in ('admin', 'EXEC', 'HEMP', 'HENT', 'HECO', 'HM'));

commit;
