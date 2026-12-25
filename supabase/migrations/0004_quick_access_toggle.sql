-- =============================================================================
-- UniAtlas Migration 0004: Passwordless Quick Access for Yuvraj & Hunny
-- =============================================================================
-- Lets Yuvraj & Hunny use Supabase LIVE without logging in or creating passwords.
--
-- SECURITY NOTE: While this migration is active, anyone who has the public app URL
-- and anon key can read/edit this workspace. Use an unshared link while it is just
-- for the two of you. When you're done and want strict email/password Auth only:
--   1. Set VITE_QUICK_ACCESS_MODE=false in .env.local / Vercel and redeploy.
--   2. Run the "LOCKDOWN" block at the bottom of this file in Supabase SQL Editor.
-- =============================================================================

-- 1. Allow quick-access workspace member IDs without requiring auth.users rows
alter table public.circle_members
  drop constraint if exists circle_members_user_id_fkey;

alter table public.university_entries
  drop constraint if exists university_entries_user_id_fkey;

alter table public.circle_messages
  drop constraint if exists circle_messages_user_id_fkey;

-- 2. Seed the shared quick-access workspace with fixed UUIDs for Yuvraj & Hunny
insert into public.circles (id, name, invite_code)
values ('00000000-0000-4000-8000-000000000001', 'Higher Studies Hub', 'ATLAS-YH')
on conflict (id) do nothing;

insert into public.circle_members (circle_id, user_id, display_name, token_color, initials, role)
values
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 'Yuvraj', '#2563eb', 'Y', 'owner'),
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000b', 'Hunny',  '#f97316', 'H', 'member')
on conflict (circle_id, user_id) do nothing;

-- 3. Add clearly-named reversible quick-access RLS policies scoped ONLY to that circle
drop policy if exists "quick_access_circles_read" on public.circles;
create policy "quick_access_circles_read"
  on public.circles for select
  using (id = '00000000-0000-4000-8000-000000000001');

drop policy if exists "quick_access_members_all" on public.circle_members;
create policy "quick_access_members_all"
  on public.circle_members for all
  using (circle_id = '00000000-0000-4000-8000-000000000001')
  with check (circle_id = '00000000-0000-4000-8000-000000000001');

drop policy if exists "quick_access_universities_all" on public.universities;
create policy "quick_access_universities_all"
  on public.universities for all
  using (circle_id = '00000000-0000-4000-8000-000000000001')
  with check (circle_id = '00000000-0000-4000-8000-000000000001');

drop policy if exists "quick_access_entries_all" on public.university_entries;
create policy "quick_access_entries_all"
  on public.university_entries for all
  using (circle_id = '00000000-0000-4000-8000-000000000001')
  with check (circle_id = '00000000-0000-4000-8000-000000000001');

drop policy if exists "quick_access_messages_all" on public.circle_messages;
create policy "quick_access_messages_all"
  on public.circle_messages for all
  using (circle_id = '00000000-0000-4000-8000-000000000001')
  with check (circle_id = '00000000-0000-4000-8000-000000000001');

-- Note: universities.created_by references auth.users(id); allow nullable on quick-access inserts
alter table public.universities
  drop constraint if exists universities_created_by_fkey;

-- =============================================================================
-- TO REMOVE QUICK ACCESS LATER (LOCKDOWN FOR EMAIL/PASSWORD USERS ONLY):
-- Uncomment and run the 5 lines below, then set VITE_QUICK_ACCESS_MODE=false:
-- =============================================================================
/*
drop policy if exists "quick_access_circles_read" on public.circles;
drop policy if exists "quick_access_members_all" on public.circle_members;
drop policy if exists "quick_access_universities_all" on public.universities;
drop policy if exists "quick_access_entries_all" on public.university_entries;
drop policy if exists "quick_access_messages_all" on public.circle_messages;
*/
