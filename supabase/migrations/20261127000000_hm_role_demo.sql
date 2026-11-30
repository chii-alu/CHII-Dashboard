-- =====================================================================
-- CHII authentication: HM (Health Missions) role (27 November 2026)
-- Adds the 'HM' role, which opens the HM dashboard only, and gives the
-- HM demo account (hm.demo@alueducation.com) that role.
-- The demo user itself is created in Supabase Authentication (password: the
-- demo password in src/lib/auth-rules.ts). Safe to run again.
-- =====================================================================
begin;

alter table profiles drop constraint if exists profiles_role_check;
alter table profiles add constraint profiles_role_check
  check (role in ('admin', 'HEMP', 'HENT', 'HECO', 'HM'));

insert into profiles (id, role)
select id, 'HM' from auth.users where email = 'hm.demo@alueducation.com'
on conflict (id) do update set role = excluded.role;

commit;

-- Check: the HM demo account and its role
select u.email, p.role from auth.users u join profiles p on p.id = u.id
where u.email = 'hm.demo@alueducation.com';
