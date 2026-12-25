-- UniAtlas Migration 0002: Async Chat Messages + Pre-Created Master Accounts Guide
-- Run this AFTER 0001_initial_schema.sql in your Supabase SQL Editor.

-- 1. Async Messages Table (User A <-> User B, persisted & delivered live via Realtime)
create table if not exists public.circle_messages (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) > 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_circle_messages_circle_time
  on public.circle_messages(circle_id, created_at asc);

alter table public.circle_messages enable row level security;

create policy "Members can read workspace messages"
  on public.circle_messages for select
  using (public.is_circle_member(circle_id));

create policy "Members can send messages as themselves"
  on public.circle_messages for insert
  with check (public.is_circle_member(circle_id) and user_id = auth.uid());

-- Enable Realtime so messages appear instantaneously when both are online
-- and remain saved when one logs in later at their own timing!
alter publication supabase_realtime add table public.circle_messages;

-- ============================================================================
-- 2. ONE-TIME SETUP: Pre-create Master Accounts for User A & User B
-- ============================================================================
-- Step A: Go to Supabase Dashboard -> Authentication -> Users -> "Add user":
--   1. Create User A (e.g. email: usera@yourdomain.com, password: <choose>, auto-confirm ON)
--   2. Create User B (e.g. email: userb@yourdomain.com, password: <choose>, auto-confirm ON)
--   (Copy both User UUIDs from the Users table.)
--
-- Step B: Replace the two UUIDs and emails below, then run:
/*
do $$
declare
  v_circle_id uuid;
  v_user_a uuid := 'PASTE-USER-A-UUID-HERE';
  v_user_b uuid := 'PASTE-USER-B-UUID-HERE';
begin
  insert into public.circles (name, created_by)
  values ('Higher Studies Hub', v_user_a)
  returning id into v_circle_id;

  insert into public.circle_members (circle_id, user_id, display_name, email, token_color, initials, role)
  values
    (v_circle_id, v_user_a, 'Yuvraj', 'yuvraj@yourdomain.com', '#2563eb', 'Y', 'owner'),
    (v_circle_id, v_user_b, 'Hunny', 'hunny@yourdomain.com', '#f97316', 'H', 'member')
  on conflict (circle_id, user_id) do nothing;
end $$;
*/
--
-- Step C: Add these env vars to .env.local (or Vercel Environment Variables):
--   VITE_SUPABASE_URL=...
--   VITE_SUPABASE_ANON_KEY=...
--   VITE_MASTER_USER_A_EMAIL=usera@yourdomain.com
--   VITE_MASTER_USER_B_EMAIL=userb@yourdomain.com
