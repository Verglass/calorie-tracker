# 🔥 Calorie Tracker

A personal calorie tracking web app built with Vue 3, Tailwind CSS, and Supabase.

## Features

- **Email/password auth** — single account, sign-ups disabled
- **Personal food database** — custom icons, fixed calories or calories/gram, search, archive instead of delete
- **Daily tracking** — pick foods, set quantity or weight, see progress against your goal
- **Edit any day** — navigate to any past day and add, edit, move, or delete its entries
- **Per-day goals** — each day keeps the goal that applied at the time; History never re-labels itself
- **History** — 30/90/365-day ranges with color-coded status, averages, and per-day detail
- **Dark mode** — auto-detects system preference, manual toggle, no flash on load
- **Mobile-first** — bottom tab bar, bottom-sheet dialogs, 16px inputs (no iOS zoom), installable to the home screen
- **Accessible** — keyboard-navigable food combobox, focus-trapped modals, toasts, undo
- **Tested** — Vitest unit tests for the date, calorie, and day-state logic

## Quick Start

```bash
npm install
cp .env.example .env.local   # fill in your Supabase credentials
npm run dev
```

The app validates its environment on startup and fails with a clear message if
`VITE_SUPABASE_URL` or `VITE_SUPABASE_ANON_KEY` is missing.

## Setup

### 1. Create a Supabase project

Go to [supabase.com](https://supabase.com), create a project, then copy the
**Project URL** and **anon/public key** from **Project Settings → API**.

### 2. Configure environment

```bash
cp .env.example .env.local
```

### 3. Set up the database

Pick the path that matches your project:

| Situation                      | What to run                                                                             |
| ------------------------------ | --------------------------------------------------------------------------------------- |
| **Brand new project**          | The entire contents of [`supabase-schema.sql`](supabase-schema.sql) in the SQL Editor   |
| **Existing project with data** | The scripts in [`supabase/migrations/`](supabase/migrations) **in order**, each in full |

Run the migration scripts **before** deploying the updated client — the client
reads `foods.is_archived`, `foods.icon_path`, `entries.updated_at`, and
`day_goals`, which the migrations add. Both migrations are additive and
idempotent, so the old client keeps working in the meantime.

### 4. Create the storage bucket

**Storage → New Bucket**, name it `food-icons`, tick **Public**, create it.
The bucket stays public so `getPublicUrl()` works; the migrations scope upload,
overwrite, and delete to each user's own `user_<uid>/` folder.

### 5. Lock down auth (single user)

There is no sign-up page. Create your account in **Authentication → Users →
Add user**, then turn off **Allow new users to sign up** under
**Authentication → Sign In / Providers**. The anon key ships in the public
bundle, so with sign-ups left on anyone could create an account against your
project (and upload images to the public `food-icons` bucket).

Also set the `food-icons` bucket's **file size limit** to 2 MB and its
**allowed MIME types** to `image/png, image/jpeg, image/webp, image/gif,
image/avif`: the client checks these too, but only the bucket settings are
enforced.

## Data model

| Object         | Purpose                                                                                                                                     |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `profiles`     | Per-user settings; `daily_goal` is the **default** goal                                                                                     |
| `foods`        | Personal food list. Exactly one of `calories` / `calories_per_gram`. `is_archived` is a soft delete, `icon_path` is the storage object path |
| `entries`      | One logged food on one day. `food_id` is `ON DELETE RESTRICT` so deleting a food cannot erase history                                       |
| `day_goals`    | Optional per-day goal override, keyed `(user_id, date)`                                                                                     |
| `daily_totals` | View: one row per logged day with `total_calories`, `entry_count`, and the goal that applied that day                                       |

### Two rules worth knowing

**Dates are local calendar dates.** Every day key is `YYYY-MM-DD` derived from
local wall-clock time (`src/lib/date.js`), never from
`new Date().toISOString()`. `entries.date` deliberately has no server default —
a server-side `current_date` is UTC and would file evening entries under tomorrow.

**Goals are pinned per day.** The first entry added to a day copies the current
default goal into `day_goals`, so changing your default later does not rewrite
History. Editing the goal while viewing **today** changes the default (and
today's pin); editing it on any other day creates or clears an override for that
day only.

> Running `0002_day_goals.sql` backfills days that already had entries with the
> **current** default goal, because no earlier value was ever recorded. Only the
> beginning of your history is approximated; from then on every day is pinned
> automatically.

## Project structure

```
├── supabase-schema.sql            ← consolidated schema (fresh installs)
├── supabase/migrations/           ← incremental scripts (existing projects)
│   ├── 0001_hardening.sql
│   └── 0002_day_goals.sql
├── src/
│   ├── lib/                       ← pure, unit-tested logic
│   │   ├── date.js                ← local calendar dates, formatting
│   │   ├── calories.js            ← calorie math, day-status rules
│   │   └── errors.js              ← Supabase error normalisation
│   ├── composables/
│   │   ├── useAuth.js             ← session restore, sign in/out
│   │   ├── useProfile.js          ← cached profile + default goal
│   │   ├── useFoods.js            ← cached food database + CRUD
│   │   ├── useDay.js              ← per-day state + mutations (the core)
│   │   ├── useLocalToday.js       ← date ref that rolls over at midnight
│   │   ├── useToast.js            ← toast queue
│   │   ├── useConfirm.js          ← promise-based confirm dialog
│   │   └── useTheme.js            ← dark mode
│   ├── supabase/client.js         ← client, env validation, icon upload
│   ├── views/
│   │   ├── DayView.vue            ← /day/:date — summary, picker, entries
│   │   ├── Foods.vue              ← food database (search, archive)
│   │   ├── History.vue            ← ranges + stats, links into DayView
│   │   ├── Login.vue
│   └── components/
│       ├── AppHeader.vue  AppModal.vue  ToastHost.vue  ConfirmHost.vue
│       ├── DaySummary.vue EntriesList.vue  EntryRow.vue
│       └── FoodPicker.vue FoodForm.vue     FoodListItem.vue  HistoryDay.vue
```

## Scripts

| Command              | What it does                                      |
| -------------------- | ------------------------------------------------- |
| `npm run dev`        | Vite dev server                                   |
| `npm run build`      | Production build into `dist/`                     |
| `npm run preview`    | Serve the production build                        |
| `npm run lint`       | ESLint (flat config: Vue 3 + Prettier-compatible) |
| `npm run lint:fix`   | ESLint with `--fix`                               |
| `npm run format`     | Prettier over the repo                            |
| `npm run test`       | Vitest, single run                                |
| `npm run test:watch` | Vitest in watch mode                              |
| `npm run check`      | lint → test → build (use this before committing)  |

## Testing

```bash
npm run test
```

- `src/lib/date.test.js` runs under `TZ=America/Los_Angeles` and proves the local
  date differs from the UTC date, then covers month/year/DST/leap boundaries.
- `src/lib/calories.test.js` covers both food types, string coercion from
  PostgREST, incomplete data, and the goal thresholds.
- `src/composables/useDay.test.js` drives `useDay` against a fake PostgREST
  builder: goal resolution with and without an override, day totals, moving an
  entry between days, undo payloads, and error propagation.

## Security notes

- **RLS is the only authorization layer.** Every table has explicit per-command
  policies for the `authenticated` role using the cached `(select auth.uid())`
  form.
- **`daily_totals` is created `WITH (security_invoker = true)`.** Without it the
  view runs with its owner's privileges and RLS is _not_ applied, letting any
  signed-in user read every other user's log. Do not drop that clause.
- **Storage is folder-scoped.** Users can only write under `user_<uid>/`.
- **Icons are validated** for MIME type and a 2 MB limit before upload, and the
  file extension is derived from the MIME type, not the filename.

### Verifying isolation (optional, two accounts)

```bash
# 1. Sign in as user B and capture the access token
curl -s "$VITE_SUPABASE_URL/auth/v1/token?grant_type=password" \
  -H "apikey: $VITE_SUPABASE_ANON_KEY" -H "Content-Type: application/json" \
  -d '{"email":"b@example.com","password":"YOUR_PASSWORD"}' | jq -r .access_token

# 2. Query the view as user B — only B's days should come back
curl -s "$VITE_SUPABASE_URL/rest/v1/daily_totals?select=date,total_calories" \
  -H "apikey: $VITE_SUPABASE_ANON_KEY" -H "Authorization: Bearer $B_TOKEN"
```

Also check **Database → Advisors**: there should be no `security_definer_view`
or `function_search_path_mutable` findings.

## Troubleshooting

| Symptom                                      | Cause / fix                                                                                                        |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| "Missing Supabase environment variable…"     | `.env.local` is absent or incomplete; restart `npm run dev` after editing it                                       |
| `function uuid_generate_v4() does not exist` | Old schema on a project without `uuid-ossp`. The current schema uses `gen_random_uuid()`; run `0001_hardening.sql` |
| Food delete says it has logged entries       | Expected: `entries.food_id` is `ON DELETE RESTRICT`. **Archive** the food instead — its history is preserved       |
| "column foods.is_archived does not exist"    | Migrations have not been run. Run `0001` then `0002`                                                               |
| History goals all show today's goal          | `0002_day_goals.sql` has not been run, or the day predates it (see the backfill note)                              |
| Entries land on the wrong day                | The client was using a UTC date. Confirm `src/lib/date.js` is the only source of day keys                          |

## Deployment

`npm run build` emits static files to `dist/`. Upload that folder to any static
host (GitHub Pages, Netlify, Cloudflare Pages, Vercel). The app uses hash URLs
(`/#/day/2026-12-02`) and relative asset paths, so it needs no rewrite rules and
works from a sub-path.

On a phone, use **Add to Home Screen** (Safari share menu / Chrome menu): the
included web manifest and icons make it open full-screen like an app. If the host builds for you, set `VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY` in its build environment; never put the
`service_role` key there.

## Not built (yet)

Deliberately deferred, with the reason:

- **Per-entry calorie snapshots** — the same class of drift as the goal, but it
  changes the totals model, so it needs its own backfill.
- **Cross-tab/device live sync** (Supabase Realtime), **meal categories**,
  **macro/weight tracking**, **PWA/offline**, **i18n**, **bulk entry edits**.
