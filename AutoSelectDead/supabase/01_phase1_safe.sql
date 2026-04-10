-- Phase 1: safe improvements that should not break the current frontend flow.
-- This file does NOT enable RLS.
-- Run in Supabase SQL Editor.

-- Team names used by the current UI.
alter table public.draft_rooms
add column if not exists blue_name text,
add column if not exists red_name text;

update public.draft_rooms
set
  blue_name = coalesce(blue_name, 'Arquimae'),
  red_name = coalesce(red_name, 'Rei Oculto')
where blue_name is null
   or red_name is null;

-- Helpful indexes for room lookup and turn ownership checks.
create index if not exists draft_rooms_code_idx
  on public.draft_rooms (code);

create index if not exists draft_rooms_spectator_code_idx
  on public.draft_rooms (spectator_code);

create index if not exists draft_rooms_blue_player_id_idx
  on public.draft_rooms (blue_player_id);

create index if not exists draft_rooms_red_player_id_idx
  on public.draft_rooms (red_player_id);

-- Optional audit columns for future hardening.
alter table public.draft_rooms
add column if not exists created_at timestamptz not null default now(),
add column if not exists updated_at timestamptz not null default now();

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists draft_rooms_set_updated_at on public.draft_rooms;

create trigger draft_rooms_set_updated_at
before update on public.draft_rooms
for each row
execute function public.set_updated_at();

-- Important:
-- Do not enable RLS here yet.
-- The current browser-only client would need auth/policies or server functions first.
