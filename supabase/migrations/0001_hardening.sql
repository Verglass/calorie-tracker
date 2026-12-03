-- ============================================================
-- 0001_hardening.sql
-- Security + data-integrity hardening for the Calorie Tracker.
--
-- Run this BEFORE deploying the updated client.
-- Safe to run multiple times (idempotent) and preserves all rows.
--
-- What it does:
--   1. Switches uuid defaults to gen_random_uuid() (built in on PG13+, no extension)
--   2. Pins search_path on SECURITY DEFINER functions (advisor lint)
--   3. Adds entries.updated_at + entries food_id index
--   4. Removes the UTC `current_date` default from entries.date
--   5. Changes entries.food_id to ON DELETE RESTRICT (history survives)
--   6. Adds foods.is_archived + foods.icon_path (archive + reliable deletes)
--   7. Replaces RLS policies with per-command, role-scoped, cached-auth.uid()
--   8. Recreates daily_totals with security_invoker = true  <-- closes a cross-user read leak
--   9. Scopes storage policies to the caller's own `user_<uid>/` folder
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. UUID defaults
--    gen_random_uuid() is built into Postgres 13+ (Supabase ships 15+), so no
--    extension is needed. The old uuid_generate_v4() silently depended on the
--    uuid-ossp extension and on the `extensions` schema being in search_path.
-- ------------------------------------------------------------
alter table public.foods  alter column id set default gen_random_uuid();
alter table public.entries alter column id set default gen_random_uuid();

-- ------------------------------------------------------------
-- 2. Function search_path + privilege hygiene
-- ------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, daily_goal)
  values (new.id, 2000)
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_user_created on auth.users;
create trigger on_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- Replaces the old update_updated_at() (which had no pinned search_path).
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;

drop trigger if exists foods_updated_at on public.foods;
drop function if exists public.update_updated_at();

create trigger foods_updated_at
  before update on public.foods
  for each row
  execute function public.set_updated_at();

-- ------------------------------------------------------------
-- 3. entries.updated_at (+ trigger) and the food_id index
-- ------------------------------------------------------------
alter table public.entries
  add column if not exists updated_at timestamptz not null default now();

drop trigger if exists entries_updated_at on public.entries;
create trigger entries_updated_at
  before update on public.entries
  for each row
  execute function public.set_updated_at();

-- Postgres does not index foreign keys automatically; the FK check on
-- foods delete/archive scans entries without this.
create index if not exists entries_food_id_idx on public.entries (food_id);

-- ------------------------------------------------------------
-- 4. entries.date default
--    The server default is UTC `current_date`, which is wrong for any
--    client outside UTC. The client always sends an explicit local date,
--    so the default is dangerous rather than helpful.
-- ------------------------------------------------------------
alter table public.entries alter column date drop default;

-- ------------------------------------------------------------
-- 5. Deleting a food must not erase logged history
-- ------------------------------------------------------------
do $$
declare
  c record;
begin
  for c in
    select con.conname
    from pg_constraint con
    join pg_class rel  on rel.oid = con.conrelid
    join pg_class frel on frel.oid = con.confrelid
    join pg_namespace ns on ns.oid = rel.relnamespace
    where ns.nspname = 'public'
      and rel.relname = 'entries'
      and frel.relname = 'foods'
      and con.contype = 'f'
  loop
    execute format('alter table public.entries drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.entries
  add constraint entries_food_id_fkey
  foreign key (food_id) references public.foods (id) on delete restrict;

-- ------------------------------------------------------------
-- 6. foods: archive flag + stored icon path
--    icon_path lets the client delete the exact storage object instead of
--    re-parsing a public URL.
-- ------------------------------------------------------------
alter table public.foods
  add column if not exists is_archived boolean not null default false;

alter table public.foods
  add column if not exists icon_path text;

update public.foods
set icon_path = split_part(icon_url, '/food-icons/', 2)
where icon_url is not null
  and icon_url like '%/food-icons/%'
  and icon_path is null;

create index if not exists foods_user_active_idx
  on public.foods (user_id, name)
  where is_archived = false;

-- ------------------------------------------------------------
-- 7. Row Level Security
--    Explicit per-command policies, scoped to the `authenticated` role and
--    using the cached `(select auth.uid())` form so it is evaluated once per
--    statement instead of once per row.
-- ------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.foods    enable row level security;
alter table public.entries  enable row level security;

-- Drop the old catch-all policies.
drop policy if exists "Users own profile" on public.profiles;
drop policy if exists "Users own foods"   on public.foods;
drop policy if exists "Users own entries" on public.entries;

-- Drop the new ones too, so this file is re-runnable.
drop policy if exists profiles_select_own on public.profiles;
drop policy if exists profiles_insert_own on public.profiles;
drop policy if exists profiles_update_own on public.profiles;
drop policy if exists foods_select_own    on public.foods;
drop policy if exists foods_insert_own    on public.foods;
drop policy if exists foods_update_own    on public.foods;
drop policy if exists foods_delete_own    on public.foods;
drop policy if exists entries_select_own  on public.entries;
drop policy if exists entries_insert_own  on public.entries;
drop policy if exists entries_update_own  on public.entries;
drop policy if exists entries_delete_own  on public.entries;

create policy profiles_select_own on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

create policy profiles_update_own on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy foods_select_own on public.foods
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy foods_insert_own on public.foods
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy foods_update_own on public.foods
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy foods_delete_own on public.foods
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy entries_select_own on public.entries
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy entries_insert_own on public.entries
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy entries_update_own on public.entries
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy entries_delete_own on public.entries
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ------------------------------------------------------------
-- 8. daily_totals
--    SECURITY CRITICAL: without security_invoker the view executes with its
--    owner's permissions and RLS on entries/profiles is NOT applied, so any
--    authenticated user could read every other user's log through it.
--    https://supabase.com/docs/guides/database/views
--    (The per-day goal join is added in 0002_day_goals.sql.)
-- ------------------------------------------------------------
drop view if exists public.daily_totals;

create view public.daily_totals
with (security_invoker = true)
as
select
  e.user_id,
  e.date,
  p.daily_goal,
  sum(
    case
      when f.calories is not null then f.calories * e.quantity
      else f.calories_per_gram * e.weight_grams
    end
  ) as total_calories,
  count(*) as entry_count
from public.entries e
join public.foods f on f.id = e.food_id
join public.profiles p on p.id = e.user_id
group by e.user_id, e.date, p.daily_goal;

grant select on public.daily_totals to authenticated;

-- ------------------------------------------------------------
-- 9. Storage policies for the public `food-icons` bucket
--    Previously ANY authenticated user could overwrite or delete ANY icon.
--    Now each user is confined to their own `user_<uid>/` prefix, which is
--    the path layout the client already uses.
--
--    The bucket stays public, so getPublicUrl() keeps working; these
--    policies govern the Storage API (list/upload/overwrite/delete).
-- ------------------------------------------------------------
drop policy if exists "Users can upload food icons" on storage.objects;
drop policy if exists "Anyone can view food icons" on storage.objects;
drop policy if exists "Users can delete own food icons" on storage.objects;
drop policy if exists "Users can update own food icons" on storage.objects;

drop policy if exists food_icons_select_own on storage.objects;
drop policy if exists food_icons_insert_own on storage.objects;
drop policy if exists food_icons_update_own on storage.objects;
drop policy if exists food_icons_delete_own on storage.objects;

create policy food_icons_select_own on storage.objects
  for select to authenticated
  using (
    bucket_id = 'food-icons'
    and (storage.foldername(name))[1] = 'user_' || (select auth.uid())::text
  );

create policy food_icons_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'food-icons'
    and (storage.foldername(name))[1] = 'user_' || (select auth.uid())::text
  );

create policy food_icons_update_own on storage.objects
  for update to authenticated
  using (
    bucket_id = 'food-icons'
    and (storage.foldername(name))[1] = 'user_' || (select auth.uid())::text
  )
  with check (
    bucket_id = 'food-icons'
    and (storage.foldername(name))[1] = 'user_' || (select auth.uid())::text
  );

create policy food_icons_delete_own on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'food-icons'
    and (storage.foldername(name))[1] = 'user_' || (select auth.uid())::text
  );

commit;
