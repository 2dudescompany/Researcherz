-- UniAtlas Safety Patch 0003 (idempotent — safe to run even if 0001 & 0002 already ran)
-- 1. Ensure pasted_blocks column exists for freeform research pasteboards
alter table public.university_entries
  add column if not exists pasted_blocks jsonb not null default '[]'::jsonb;

-- 2. Fix Owners can update their circle RLS policy (qualify circles.id)
drop policy if exists "Owners can update their circle" on public.circles;
create policy "Owners can update their circle"
  on public.circles for update
  using (exists (
    select 1 from public.circle_members
    where circle_id = circles.id and user_id = auth.uid() and role = 'owner'
  ));
