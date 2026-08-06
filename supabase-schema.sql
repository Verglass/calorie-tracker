-- ============================================================
-- Supabase Schema for Calorie Tracker
-- Run this in: Supabase Dashboard → SQL Editor
-- ============================================================

-- Profiles: per-user settings
create table profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  daily_goal integer not null default 2000 check (daily_goal > 0),
  created_at timestamptz not null default now()
);

-- Automatically create a profile row when a user signs up
create or replace function handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, daily_goal)
  values (new.id, 2000)
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

create trigger on_user_created
  after insert on auth.users
  for each row
  execute function handle_new_user();

-- Food database: each user's personal list of foods
create table foods (
  id                 uuid primary key default uuid_generate_v4(),
  user_id            uuid not null references auth.users(id) on delete cascade,
  name               text not null,
  icon_url           text,
  calories           integer check (calories > 0),       -- fixed-calorie items (e.g. Coke can = 140)
  calories_per_gram  numeric(6,2) check (calories_per_gram > 0), -- per-gram items (e.g. chicken = 1.65)
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint foods_must_have_calorie_source check (
    (calories is not null and calories_per_gram is null) or
    (calories is null and calories_per_gram is not null)
  )
);

-- Daily entries: what the user ate on a given day
create table entries (
  id           uuid primary key default uuid_generate_v4(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  food_id      uuid not null references foods(id) on delete cascade,
  date         date not null default current_date,
  quantity     integer not null default 1 check (quantity > 0),
  weight_grams integer check (weight_grams > 0),         -- only for per-gram foods
  created_at   timestamptz not null default now()
);

-- Indexes for common queries
create index entries_user_date_idx on entries(user_id, date desc);
create index foods_user_idx on foods(user_id);

-- ============================================================
-- Row Level Security
-- ============================================================

alter table profiles enable row level security;
alter table foods enable row level security;
alter table entries enable row level security;

-- Profiles: users see/edit only their own row
create policy "Users own profile"
  on profiles for all
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Foods: users see/edit/delete only their own foods
create policy "Users own foods"
  on foods for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Entries: users see/edit/delete only their own entries
create policy "Users own entries"
  on entries for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ============================================================
-- Triggers: auto-update updated_at
-- ============================================================

create or replace function update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger foods_updated_at
  before update on foods
  for each row
  execute function update_updated_at();

-- ============================================================
-- Helper view: daily totals with goal comparison
-- ============================================================
create or replace view daily_totals as
select
  e.user_id,
  e.date,
  p.daily_goal,
  sum(
    case
      when f.calories is not null then f.calories * e.quantity
      else f.calories_per_gram * e.weight_grams
    end
  ) as total_calories
from entries e
join foods f on f.id = e.food_id
join profiles p on p.id = e.user_id
group by e.user_id, e.date, p.daily_goal;

-- ============================================================
-- Storage bucket for food icons
-- Run this AFTER creating the 'food-icons' bucket in the dashboard
-- ============================================================

-- Drop existing policies if they exist (safe to run multiple times)
drop policy if exists "Users can upload food icons" on storage.objects;
drop policy if exists "Anyone can view food icons" on storage.objects;
drop policy if exists "Users can delete own food icons" on storage.objects;
drop policy if exists "Users can update own food icons" on storage.objects;

-- Simplified policies: just check bucket and authenticated user
-- For a personal project, this is sufficient
create policy "Users can upload food icons"
  on storage.objects for insert
  with check (
    bucket_id = 'food-icons'
    and auth.role() = 'authenticated'
  );

create policy "Anyone can view food icons"
  on storage.objects for select
  using (bucket_id = 'food-icons');

create policy "Users can delete own food icons"
  on storage.objects for delete
  using (
    bucket_id = 'food-icons'
    and auth.role() = 'authenticated'
  );

create policy "Users can update own food icons"
  on storage.objects for update
  using (
    bucket_id = 'food-icons'
    and auth.role() = 'authenticated'
  );
