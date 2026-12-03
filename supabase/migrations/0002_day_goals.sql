-- ============================================================
-- 0002_day_goals.sql
-- Per-day calorie goals, so History shows the goal that applied on that day
-- instead of today's goal re-labelled onto every past day.
--
-- Run AFTER 0001_hardening.sql and BEFORE deploying the updated client.
-- Safe to run multiple times; no rows are destroyed.
--
-- NOTE ON HISTORICAL DATA: days that already had entries are backfilled with
-- the CURRENT profile goal, because no earlier goal value was ever recorded.
-- From now on a day's goal is pinned automatically the first time that day
-- gets an entry, so this drift cannot reappear.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. day_goals
-- ------------------------------------------------------------
create table if not exists public.day_goals (
  user_id    uuid not null references auth.users (id) on delete cascade,
  date       date not null,
  goal       integer not null check (goal > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);

alter table public.day_goals enable row level security;

drop policy if exists day_goals_select_own on public.day_goals;
drop policy if exists day_goals_insert_own on public.day_goals;
drop policy if exists day_goals_update_own on public.day_goals;
drop policy if exists day_goals_delete_own on public.day_goals;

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

grant select, insert, update, delete on public.day_goals to authenticated;

drop trigger if exists day_goals_updated_at on public.day_goals;
create trigger day_goals_updated_at
  before update on public.day_goals
  for each row
  execute function public.set_updated_at();

-- ------------------------------------------------------------
-- 2. Pin a day's goal the first time it receives an entry
--    Plain (invoker) trigger: the inserting role is `authenticated`, its
--    own day_goals_insert_own policy permits the write because
--    new.user_id already passed entries_insert_own.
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

-- ------------------------------------------------------------
-- 3. Backfill existing days (approximated to the current profile goal)
-- ------------------------------------------------------------
insert into public.day_goals (user_id, date, goal)
select e.user_id, e.date, p.daily_goal
from public.entries e
join public.profiles p on p.id = e.user_id
group by e.user_id, e.date, p.daily_goal
on conflict (user_id, date) do nothing;

-- ------------------------------------------------------------
-- 4. daily_totals now resolves the goal per day
--    Still security_invoker = true (see 0001_hardening.sql).
-- ------------------------------------------------------------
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

commit;
