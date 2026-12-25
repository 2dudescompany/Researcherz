-- UniAtlas — Scalable Multi-User Higher Studies Map Schema
-- Run this SQL in your Supabase SQL Editor to enable live multi-user sync.

-- 1. Extensions
create extension if not exists "pgcrypto";

-- 2. Study Circles / Workspaces (supports 2 friends today, unlimited circles & users later)
create table if not exists public.circles (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Higher Studies Hub',
  invite_code text unique not null default encode(gen_random_bytes(5), 'hex'),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 3. Circle Members (each member gets their own distinct map token color)
create table if not exists public.circle_members (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  email text,
  token_color text not null default '#0ea5e9',
  initials text not null default 'U',
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  unique(circle_id, user_id)
);

-- 4. Canonical Universities (one physical coordinate/pin per campus per circle)
create table if not exists public.universities (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles(id) on delete cascade,
  name text not null,
  city text not null default '',
  country text not null default '',
  address text not null default '',
  latitude double precision not null,
  longitude double precision not null,
  place_key text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_universities_circle on public.universities(circle_id);
create index if not exists idx_universities_place_key on public.universities(circle_id, place_key);

-- 5. User University Entries (independent research per user per university!)
-- Two friends eyeing the same university each have their own row here,
-- so the map automatically merges them into a dual-colored shared token!
create table if not exists public.university_entries (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles(id) on delete cascade,
  university_id uuid not null references public.universities(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'eyeing'
    check (status in ('eyeing', 'shortlisted', 'applied', 'admitted', 'declined')),
  courses jsonb not null default '[]'::jsonb,
  requirements jsonb not null default '{}'::jsonb,
  funding jsonb not null default '{}'::jsonb,
  extra_notes text not null default '',
  pasted_blocks jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(university_id, user_id)
);

create index if not exists idx_entries_circle on public.university_entries(circle_id);
create index if not exists idx_entries_university on public.university_entries(university_id);
create index if not exists idx_entries_user on public.university_entries(user_id);

-- 6. Auto-update updated_at trigger
create or replace function public.handle_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_university_entries_updated_at on public.university_entries;
create trigger set_university_entries_updated_at
  before update on public.university_entries
  for each row execute function public.handle_updated_at();

-- 7. Helper function for RLS: check if current user belongs to a circle
create or replace function public.is_circle_member(target_circle_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1
    from public.circle_members
    where circle_id = target_circle_id
      and user_id = auth.uid()
  );
$$;

-- 8. Row Level Security (RLS)
alter table public.circles enable row level security;
alter table public.circle_members enable row level security;
alter table public.universities enable row level security;
alter table public.university_entries enable row level security;

-- Circles policies
create policy "Members can view their circles"
  on public.circles for select
  using (public.is_circle_member(id) or created_by = auth.uid());

create policy "Authenticated users can create circles"
  on public.circles for insert
  with check (auth.uid() = created_by);

create policy "Owners can update their circle"
  on public.circles for update
  using (exists (
    select 1 from public.circle_members
    where circle_id = circles.id and user_id = auth.uid() and role = 'owner'
  ));

-- Circle lookup & join RPC by invite code (keeps circle list private)
create or replace function public.join_circle_by_code(
  p_invite_code text,
  p_display_name text,
  p_token_color text default '#f97316'
)
returns uuid
language plpgsql
security definer
as $$
declare
  v_circle_id uuid;
  v_initials text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select id into v_circle_id
  from public.circles
  where lower(invite_code) = lower(trim(p_invite_code));

  if v_circle_id is null then
    raise exception 'Invalid invite code';
  end if;

  v_initials := upper(left(regexp_replace(trim(p_display_name), '[^A-Za-z0-9 ]', '', 'g'), 1));
  if v_initials = '' then
    v_initials := 'U';
  end if;

  insert into public.circle_members (circle_id, user_id, display_name, email, token_color, initials, role)
  values (
    v_circle_id,
    auth.uid(),
    trim(p_display_name),
    (select email from auth.users where id = auth.uid()),
    p_token_color,
    v_initials,
    'member'
  )
  on conflict (circle_id, user_id) do nothing;

  return v_circle_id;
end;
$$;

-- Circle members policies
create policy "Members can see everyone in their circle"
  on public.circle_members for select
  using (public.is_circle_member(circle_id));

create policy "Users can insert their own membership when creating a circle"
  on public.circle_members for insert
  with check (user_id = auth.uid());

create policy "Users can update their own profile & token color"
  on public.circle_members for update
  using (user_id = auth.uid());

-- Universities policies
create policy "Members can view circle universities"
  on public.universities for select
  using (public.is_circle_member(circle_id));

create policy "Members can add universities"
  on public.universities for insert
  with check (public.is_circle_member(circle_id));

create policy "Members can update universities"
  on public.universities for update
  using (public.is_circle_member(circle_id));

create policy "Creator can delete university"
  on public.universities for delete
  using (public.is_circle_member(circle_id));

-- Entries policies (everyone in circle can READ all friends' entries;
-- each user can only CREATE/EDIT/DELETE their own entries!)
create policy "Members can view all entries in their circle"
  on public.university_entries for select
  using (public.is_circle_member(circle_id));

create policy "Users can create their own entry"
  on public.university_entries for insert
  with check (public.is_circle_member(circle_id) and user_id = auth.uid());

create policy "Users can update their own entry"
  on public.university_entries for update
  using (user_id = auth.uid());

create policy "Users can delete their own entry"
  on public.university_entries for delete
  using (user_id = auth.uid());

-- 9. Enable Supabase Realtime so User A & User B see map tokens appear live!
alter publication supabase_realtime add table public.circle_members;
alter publication supabase_realtime add table public.universities;
alter publication supabase_realtime add table public.university_entries;
