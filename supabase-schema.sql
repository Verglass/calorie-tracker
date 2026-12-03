-- ============================================================
-- Supabase Schema for Calorie Tracker  (target state)
--
-- FRESH PROJECT: run this entire file in
--   Supabase Dashboard -> SQL Editor
--
-- EXISTING PROJECT: do NOT run this file. Run the incremental
-- scripts in supabase/migrations/ in order instead:
--   0001_hardening.sql
--   0002_day_goals.sql
--
-- Creates:
--   profiles, foods, entries, day_goals
--   daily_totals view (security_invoker — RLS applies to the caller)
--   Row Level Security policies for every table
--   Storage policies for the `food-icons` bucket
--   Automatic profile creation on sign-up
--   Automatic per-day goal pinning on first entry of a day
--
-- After running this file you still need to create the storage
-- bucket `food-icons` (Public) in Dashboard -> Storage.
-- ============================================================

-- gen_random_uuid() is built into Postgres 13+ (Supabase ships 15+), so no
-- extension is required.

-- ------------------------------------------------------------
-- Profiles: per-user settings
-- ------------------------------------------------------------
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  daily_goal integer not null default 2000 check (daily_goal > 0),
  created_at timestamptz not null default now()
);

-- Automatically create a profile row when a user signs up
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

-- ------------------------------------------------------------
-- Foods: each user's personal list of foods
--   is_archived = soft delete; entries keep working, history survives
--   icon_path   = exact storage object path, so icons can be deleted
-- ------------------------------------------------------------
create table if not exists public.foods (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users (id) on delete cascade,
  name               text not null,
  icon_url           text,
  icon_path          text,
  calories           integer check (calories > 0),
  calories_per_gram  numeric(6,2) check (calories_per_gram > 0),
  is_archived        boolean not null default false,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint foods_must_have_calorie_source check (
    (calories is not null and calories_per_gram is null) or
    (calories is null and calories_per_gram is not null)
  )
);

-- ------------------------------------------------------------
-- Entries: what the user ate on a given day
--   `date` is a LOCAL calendar date supplied by the client.
--   It deliberately has no default: a server-side default would be UTC.
--   food_id is ON DELETE RESTRICT so deleting a food cannot erase history.
-- ------------------------------------------------------------
create table if not exists public.entries (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  food_id      uuid not null references public.foods (id) on delete restrict,
  date         date not null,
  quantity     integer not null default 1 check (quantity > 0),
  weight_grams integer check (weight_grams > 0),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ------------------------------------------------------------
-- Day goals: the calorie goal in effect for one specific day.
--   Missing row -> falls back to profiles.daily_goal.
-- ------------------------------------------------------------
create table if not exists public.day_goals (
  user_id    uuid not null references auth.users (id) on delete cascade,
  date       date not null,
  goal       integer not null check (goal > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);

-- ------------------------------------------------------------
-- Indexes for common queries
-- ------------------------------------------------------------
create index if not exists entries_user_date_idx on public.entries (user_id, date desc);
create index if not exists entries_food_id_idx   on public.entries (food_id);
create index if not exists foods_user_idx        on public.foods (user_id);
create index if not exists foods_user_active_idx on public.foods (user_id, name)
  where is_archived = false;

-- ------------------------------------------------------------
-- Triggers: auto-update updated_at
-- ------------------------------------------------------------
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
create trigger foods_updated_at
  before update on public.foods
  for each row
  execute function public.set_updated_at();

drop trigger if exists entries_updated_at on public.entries;
create trigger entries_updated_at
  before update on public.entries
  for each row
  execute function public.set_updated_at();

drop trigger if exists day_goals_updated_at on public.day_goals;
create trigger day_goals_updated_at
  before update on public.day_goals
  for each row
  execute function public.set_updated_at();

-- ------------------------------------------------------------
-- Pin a day's goal the first time that day gets an entry, so a later
-- change to the default goal cannot rewrite History.
-- ------------------------------------------------------------
create or replace function public.pin_day_goal()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  insert into public.day_goals (user_id, date, goal)
  select new.user_id, new.date, p.daily_goal
  from public.profiles p
  where p.id = new.user_id
  on conflict (user_id, date) do nothing;
  return new;
end;
$$;

revoke all on function public.pin_day_goal() from public, anon, authenticated;

drop trigger if exists entries_pin_day_goal on public.entries;
create trigger entries_pin_day_goal
  after insert on public.entries
  for each row
  execute function public.pin_day_goal();

-- ============================================================
-- Row Level Security
-- ============================================================

alter table public.profiles  enable row level security;
alter table public.foods     enable row level security;
alter table public.entries   enable row level security;
alter table public.day_goals enable row level security;

drop policy if exists "Users own profile" on public.profiles;
drop policy if exists "Users own foods"   on public.foods;
drop policy if exists "Users own entries" on public.entries;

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
drop policy if exists day_goals_select_own on public.day_goals;
drop policy if exists day_goals_insert_own on public.day_goals;
drop policy if exists day_goals_update_own on public.day_goals;
drop policy if exists day_goals_delete_own on public.day_goals;

-- Explicit, per-command, role-scoped policies using the cached
-- (select auth.uid()) form so it is evaluated once per statement.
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

create policy day_goals_select_own on public.day_goals
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy day_goals_insert_own on public.day_goals
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy day_goals_update_own on public.day_goals
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy day_goals_delete_own on public.day_goals
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================
-- Helper view: daily totals with the goal that applied that day
--
-- security_invoker = true is REQUIRED. Without it the view runs with the
-- owner's permissions and RLS is not applied, leaking every user's log to
-- every authenticated user.
-- https://supabase.com/docs/guides/database/views
-- ============================================================
drop view if exists public.daily_totals;

create view public.daily_totals
with (security_invoker = true)
as
select
  e.user_id,
  e.date,
  coalesce(dg.goal, p.daily_goal) as daily_goal,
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
left join public.day_goals dg
  on dg.user_id = e.user_id
 and dg.date = e.date
group by e.user_id, e.date, dg.goal, p.daily_goal;

grant select on public.daily_totals to authenticated;

-- ============================================================
-- Storage bucket for food icons
-- Run this AFTER creating the 'food-icons' bucket (Public) in the dashboard.
-- Each user is confined to their own `user_<uid>/` prefix.
-- ============================================================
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
