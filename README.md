# 🔥 Calorie Tracker

A personal calorie tracking web app built with Vue 3, Tailwind CSS, and Supabase.

## Features

- **Email/password auth** — multi-user ready, personal data per account
- **Personal food database** — add foods with custom icons, fixed calories or calories/gram
- **Daily tracking** — pick foods from your database, set quantity or weight, see your progress
- **History** — browse past days with color-coded goal status
- **Dark mode** — auto-detects system preference, manual toggle available
- **Responsive** — works on mobile and desktop

## Quick Start

```bash
npm install
npm run dev
```

## Setup

### 1. Create a Supabase Project

1. Go to [supabase.com](https://supabase.com) and create a free project
2. Go to **Project Settings → API** and copy your **Project URL** and **anon/public key**

### 2. Configure Environment

```bash
cp .env.example .env.local
```

Edit `.env.local` with your Supabase credentials.

### 3. Set Up the Database

Open your Supabase dashboard → **SQL Editor** and run the **entire** contents of [`supabase-schema.sql`](supabase-schema.sql). This creates:

- `profiles` table (per-user settings, daily goal)
- `foods` table (your personal food database)
- `entries` table (daily food log)
- `daily_totals` view (pre-aggregated daily stats)
- Row Level Security policies on all tables
- Storage policies for the food-icons bucket
- Automatic profile creation trigger (new users get a profile on sign-up)

### 4. Create the Storage Bucket

In your Supabase dashboard:

1. Go to **Storage** → **New Bucket**
2. Name it `food-icons`
3. Check **Public** so food icons can be displayed
4. Click **Create bucket**

> The storage policies are included in `supabase-schema.sql` — just make sure you run the full file.

### 5. Enable Email Auth

Go to **Authentication → Providers** and enable **Email**.

For a personal project, disable email confirmation:
**Authentication → Email →** uncheck "Confirm email"

## Build for Production

```bash
npm run build
```

The output goes to `dist/` — static HTML/CSS/JS. Deploy anywhere (GitHub Pages, Netlify, Vercel).

## Project Structure

```
├── supabase-schema.sql        ← database schema + RLS + storage policies
├── src/
│   ├── composables/
│   │   ├── useAuth.js         ← auth state, sign in/out, profile
│   │   └── useTheme.js        ← dark mode toggle
│   ├── supabase/
│   │   └── client.js          ← Supabase client + image upload helper
│   ├── views/
│   │   ├── Login.vue          ← email/password sign in
│   │   ├── Register.vue       ← create account
│   │   ├── Dashboard.vue      ← today's tracking
│   │   ├── Foods.vue          ← manage food database
│   │   └── History.vue        ← past days with color coding
│   └── components/
│       ├── DailySummary.vue   ← progress bar + goal editor
│       ├── FoodPicker.vue     ← add entry: pick food, set qty/weight
│       ├── TodayEntries.vue   ← list of today's entries
│       ├── FoodForm.vue       ← add/edit food item
│       ├── FoodListItem.vue   ← food card in database list
│       └── HistoryDay.vue     ← single day in history
```
