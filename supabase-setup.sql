-- ============================================================================
-- STORMFALL · ACCOUNTS — STEP 1 (Supabase Auth + one profile row per player)
--
-- Run this once in Supabase → SQL Editor. It is safe to run again.
--
-- Then, before anyone signs up:
--   Authentication → Providers → Email
--     · Email sign-ups: ENABLED
--     · Confirm email: OFF
--
-- Accounts sign in as <username>@stormfall.invalid — a domain that cannot
-- receive mail, so nothing is ever sent. With confirmation ON a new account is
-- created without a session and can never be used.
--
-- This file only ADDS objects. The old sf_register / sf_login / sf_save
-- functions are left alone: nothing in the game calls them any more.
-- ============================================================================

-- One row per account, keyed by the Supabase Auth user. ----------------------
create table if not exists public.sf_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null,
  profile jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint sf_profiles_username_len check (char_length(username) between 3 and 16)
);

-- A username is one account, whatever its capitalisation. Sign-in already
-- lower-cases the address, so this is the backstop.
create unique index if not exists sf_profiles_username_ci
  on public.sf_profiles (lower(username));

alter table public.sf_profiles enable row level security;

-- A signed-in player can read and write exactly their own row. --------------
drop policy if exists sf_profiles_own_select on public.sf_profiles;
create policy sf_profiles_own_select on public.sf_profiles
  for select to authenticated
  using (id = auth.uid());

drop policy if exists sf_profiles_own_insert on public.sf_profiles;
create policy sf_profiles_own_insert on public.sf_profiles
  for insert to authenticated
  with check (id = auth.uid());

drop policy if exists sf_profiles_own_update on public.sf_profiles;
create policy sf_profiles_own_update on public.sf_profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- No anonymous access at all, and only the columns the game uses. -----------
revoke all on public.sf_profiles from anon;
revoke all on public.sf_profiles from authenticated;
grant select on public.sf_profiles to authenticated;
grant insert (id, username, profile) on public.sf_profiles to authenticated;
-- id and username are in the grant so an upsert can name them, but the guard
-- trigger below pins both to the existing row: nothing can be moved or renamed.
grant update (id, username, profile) on public.sf_profiles to authenticated;

-- Timestamps, an immutable identity, and the V-Buck ceiling. ----------------
-- Step 2 replaces this with server-side reward checks; for now it at least
-- stops a hand-edited save carrying more than the 3,000 cap into an account.
create or replace function public.sf_profiles_guard()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();

  if tg_op = 'UPDATE' then
    new.id := old.id;
    new.username := old.username;
  end if;

  if jsonb_typeof(new.profile -> 'vbucks') = 'number' then
    new.profile := jsonb_set(new.profile, '{vbucks}',
      to_jsonb(least(3000, greatest(0, floor((new.profile ->> 'vbucks')::numeric)))));
  end if;

  -- per-device, never synced
  new.profile := new.profile - 'spritePicked';

  return new;
end;
$$;

drop trigger if exists sf_profiles_guard on public.sf_profiles;
create trigger sf_profiles_guard
  before insert or update on public.sf_profiles
  for each row execute function public.sf_profiles_guard();

-- Check it afterwards: this should list one table and its policies.
--   select * from public.sf_profiles;   -- empty, one row per account
-- ============================================================================
