-- ============================================================================
-- STORMFALL · ACCOUNTS — STEPS 1–2 (Supabase Auth + server-written profile)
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

-- No anonymous access. A player may read their own row; every WRITE goes
-- through sf_save_profile() below, so no INSERT or UPDATE privilege is granted
-- to anyone. That is what makes the checks in it unskippable.
revoke all on public.sf_profiles from anon;
revoke all on public.sf_profiles from authenticated;
grant select on public.sf_profiles to authenticated;

-- Timestamps, an immutable identity, and the V-Buck ceiling. ----------------
-- Every write already goes through sf_save_profile() below, so this is the
-- last line of defence: whatever path reaches the table, the wallet is capped,
-- the identity cannot be moved, and the per-device flag is stripped.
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

-- ============================================================================
-- STEP 2 — THE SERVER WRITES THE PROFILE
--
-- The client can no longer write the table. It calls sf_save_profile() with
-- whatever it has, and the server decides what is stored:
--
--   · vbucks is 0–3,000 and one save can add at most a match's worth;
--   · cash is 0–500,000, at most 50,000 a save (the biggest prize is 20,000);
--   · rankRp and reloadRp are 0–200,000, at most 3,000 a save;
--   · owned only ever grows, is de-duplicated, and only holds ids shaped like
--     the game's own ('default', 's10_07', 's10b3' — up to 500 of them);
--   · equipped has to be something owned, or it falls back to 'default';
--   · spritePicked is per-device and stripped.
--
-- This stops a hand-edited save carrying a huge balance into an account. It is
-- not anti-cheat: the client still reports what happened in a match. Deciding
-- rewards on the server needs the match itself to run there (step 4).
-- ============================================================================

-- Reads one number out of a profile, or the fallback when it is missing.
create or replace function public.sf_num(v jsonb, dflt numeric)
returns numeric
language sql
immutable
as $$
  select case
    when v is null then dflt
    when jsonb_typeof(v) = 'number' then (v #>> '{}')::numeric
    else dflt
  end;
$$;

create or replace function public.sf_save_profile(p_profile jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  prev jsonb;
  merged jsonb;
  uname text;
  vb numeric; cash numeric; rp numeric; rr numeric;
  o_vb numeric; o_cash numeric; o_rp numeric; o_rr numeric;
begin
  if uid is null then
    raise exception 'SIGN IN REQUIRED' using errcode = '42501';
  end if;
  if p_profile is null or jsonb_typeof(p_profile) <> 'object' then
    raise exception 'PROFILE MUST BE AN OBJECT' using errcode = '22023';
  end if;
  if octet_length(p_profile::text) > 262144 then
    raise exception 'PROFILE TOO LARGE' using errcode = '22023';
  end if;

  select profile into prev from public.sf_profiles where id = uid;
  prev := coalesce(prev, '{}'::jsonb);
  merged := prev || p_profile;

  o_vb   := greatest(0, least(3000,   sf_num(prev -> 'vbucks',   0)));
  o_cash := greatest(0, least(500000, sf_num(prev -> 'cash',     0)));
  o_rp   := greatest(0, least(200000, sf_num(prev -> 'rankRp',   0)));
  o_rr   := greatest(0, least(200000, sf_num(prev -> 'reloadRp', 0)));

  vb   := greatest(0, least(3000,   sf_num(merged -> 'vbucks',   o_vb)));
  cash := greatest(0, least(500000, sf_num(merged -> 'cash',     o_cash)));
  rp   := greatest(0, least(200000, sf_num(merged -> 'rankRp',   o_rp)));
  rr   := greatest(0, least(200000, sf_num(merged -> 'reloadRp', o_rr)));

  -- One save can add this much and no more. Spending is never held back: the
  -- bounds are on increases.
  vb   := least(3000,   least(vb,   o_vb   + 3000));
  cash := least(500000, least(cash, o_cash + 50000));
  rp   := least(200000, least(rp,   o_rp   + 3000));
  rr   := least(200000, least(rr,   o_rr   + 3000));

  -- Ownership only ever grows, and only with ids the game can produce.
  if jsonb_typeof(merged -> 'owned') = 'array' then
    merged := jsonb_set(merged, '{owned}', coalesce((
      select jsonb_agg(x)
      from (
        select distinct x
        from (
          select jsonb_array_elements_text(
            case when jsonb_typeof(prev -> 'owned') = 'array' then prev -> 'owned' else '[]'::jsonb end
          ) as x
          union all
          select jsonb_array_elements_text(merged -> 'owned') as x
        ) all_ids
        where x ~ '^[A-Za-z0-9_]{1,40}$'
        order by x
        limit 500
      ) kept
    ), '[]'::jsonb));
  end if;

  merged := jsonb_set(merged, '{vbucks}',   to_jsonb(floor(vb)::int));
  merged := jsonb_set(merged, '{cash}',     to_jsonb(floor(cash)::int));
  merged := jsonb_set(merged, '{rankRp}',   to_jsonb(floor(rp)::int));
  merged := jsonb_set(merged, '{reloadRp}', to_jsonb(floor(rr)::int));
  merged := merged - 'spritePicked';

  -- equipped has to be something the account actually owns
  if not coalesce((merged -> 'owned') @> jsonb_build_array(coalesce(merged ->> 'equipped', '')), false) then
    merged := jsonb_set(merged, '{equipped}', to_jsonb('default'::text));
  end if;

  select username into uname from public.sf_profiles where id = uid;
  if uname is null then
    select coalesce(nullif(raw_user_meta_data ->> 'username', ''),
                    split_part(coalesce(email, 'player@stormfall.invalid'), '@', 1),
                    'player')
      into uname
      from auth.users where id = uid;
  end if;
  uname := left(coalesce(uname, 'player'), 16);

  insert into public.sf_profiles (id, username, profile)
  values (uid, uname, merged)
  on conflict (id) do update set profile = excluded.profile;

  select profile into merged from public.sf_profiles where id = uid;
  return merged;
end;
$$;

-- Only a signed-in player may call the saver, and it can only touch their own
-- row (uid comes from the token, never from an argument).
revoke all on function public.sf_save_profile(jsonb) from public;
revoke all on function public.sf_save_profile(jsonb) from anon;
grant execute on function public.sf_save_profile(jsonb) to authenticated;

-- Check it afterwards: one table, one function, and no write privilege.
--   select * from public.sf_profiles;                     -- one row per account
--   select grantee, privilege_type
--     from information_schema.role_table_grants
--    where table_name = 'sf_profiles';                    -- only SELECT

-- ============================================================================
-- STEP 3 — THE ROOM DIRECTORY
--
-- PeerJS carries a match; this only tells signed-in players which rooms are
-- open, so a friend can join with a tap instead of reading six digits out. A
-- room is a heartbeat: the host writes a row when the room opens, refreshes it
-- while it lives, marks it full when a friend connects, and deletes it on
-- leave. The list hides any row that has not beaten in two minutes.
--
-- A host row is written only by sf_room_publish() (the code and the name are
-- never taken from an argument); a host may only touch their own row.
-- ============================================================================

create table if not exists public.sf_rooms (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references auth.users (id) on delete cascade,
  host_name text not null,
  code text not null check (code ~ '^[0-9]{6}$'),
  mode text not null default 'br',
  bots int not null default 20 check (bots between 4 and 40),
  seats int not null default 2 check (seats between 2 and 4),
  taken int not null default 1 check (taken between 1 and 4),
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now()
);

create unique index if not exists sf_rooms_code_key on public.sf_rooms (code);
-- one open room per host: a second CREATE replaces the first
create unique index if not exists sf_rooms_host_key on public.sf_rooms (host_id);
create index if not exists sf_rooms_seen_idx on public.sf_rooms (seen_at desc);

alter table public.sf_rooms enable row level security;

drop policy if exists sf_rooms_read on public.sf_rooms;
create policy sf_rooms_read on public.sf_rooms
  for select to authenticated using (true);

drop policy if exists sf_rooms_update on public.sf_rooms;
create policy sf_rooms_update on public.sf_rooms
  for update to authenticated
  using (host_id = auth.uid())
  with check (host_id = auth.uid());

drop policy if exists sf_rooms_delete on public.sf_rooms;
create policy sf_rooms_delete on public.sf_rooms
  for delete to authenticated using (host_id = auth.uid());

-- A room is listed to any signed-in player, but only its host may change it:
-- the row itself is written by sf_room_publish() below, so no INSERT is granted.
revoke all on public.sf_rooms from anon;
revoke all on public.sf_rooms from authenticated;
grant select on public.sf_rooms to authenticated;
grant update (taken) on public.sf_rooms to authenticated;
grant delete on public.sf_rooms to authenticated;

-- Every change stamps the heartbeat, and the identity of the room cannot move.
create or replace function public.sf_rooms_guard()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' then
    new.host_id := old.host_id;
    new.host_name := old.host_name;
    new.code := old.code;
    new.created_at := old.created_at;
    new.seats := old.seats;
    new.seen_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists sf_rooms_guard on public.sf_rooms;
create trigger sf_rooms_guard
  before insert or update on public.sf_rooms
  for each row execute function public.sf_rooms_guard();

/* Opens (or refreshes) the caller's room. The name comes from the account, and
   the code is checked, so a row cannot claim to be someone else's room. */
create or replace function public.sf_room_publish(p_code text, p_mode text, p_bots int)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  uname text;
begin
  if uid is null then
    raise exception 'SIGN IN REQUIRED' using errcode = '42501';
  end if;
  if p_code is null or p_code !~ '^[0-9]{6}$' then
    raise exception 'ROOM CODE MUST BE SIX DIGITS' using errcode = '22023';
  end if;

  select coalesce(nullif(raw_user_meta_data ->> 'username', ''),
                  split_part(coalesce(email, 'player@stormfall.invalid'), '@', 1),
                  'player')
    into uname
    from auth.users where id = uid;
  uname := left(coalesce(uname, 'player'), 16);

  -- a room left behind by a closed tab can be taken over once it is stale
  delete from public.sf_rooms where code = p_code and seen_at < now() - interval '2 minutes';
  delete from public.sf_rooms where host_id = uid;

  insert into public.sf_rooms (host_id, host_name, code, mode, bots, seats, taken)
  values (uid, uname, p_code, left(coalesce(p_mode, 'br'), 16),
          greatest(4, least(40, coalesce(p_bots, 20))), 2, 1);
end;
$$;

revoke all on function public.sf_room_publish(text, text, int) from public;
revoke all on function public.sf_room_publish(text, text, int) from anon;
grant execute on function public.sf_room_publish(text, text, int) to authenticated;

/* The open rooms: code, host, mode, size and age. Stale rows are not returned,
   so nothing has to sweep them for the list to be right. */
create or replace function public.sf_room_list()
returns table (code text, host_name text, mode text, bots int, taken int, seats int, age int)
language sql
stable
security definer
set search_path = public
as $$
  select r.code, r.host_name, r.mode, r.bots, r.taken, r.seats,
         greatest(0, floor(extract(epoch from (now() - r.created_at))))::int
  from public.sf_rooms r
  where r.seen_at > now() - interval '2 minutes'
  order by r.created_at desc
  limit 24;
$$;

revoke all on function public.sf_room_list() from public;
revoke all on function public.sf_room_list() from anon;
grant execute on function public.sf_room_list() to authenticated;

-- Check it afterwards: an empty list, then one row while you host.
--   select * from public.sf_room_list();
-- ============================================================================
