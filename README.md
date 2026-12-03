# ClassPulse

Quick attendance and classroom notes for teachers. ClassPulse uses Supabase Auth, PostgreSQL, and row-level security. Attendance and classroom changes are stored locally when offline and retried against Supabase when the connection returns.

## Run locally

1. Install Node.js 20.9 or newer.
2. Open a terminal in this folder and run `npm install`.
3. Copy `.env.example` to `.env.local` and enter your Supabase project URL and anon key.
4. Run `npm run dev`, then open `http://localhost:3000`.

Visitors can use ClassPulse without an account; their workspace and queued changes are kept in this browser. Use “Sign in to save data” to create an account or sign in. On successful authentication, queued guest changes are moved into the account queue and synced to Supabase automatically. Configure Supabase Authentication email confirmation and add `http://localhost:3000/auth/callback` to the allowed redirect URLs. For deployment, set `NEXT_PUBLIC_SITE_URL` and add the matching production callback URL.

## Supabase database

1. Create a Supabase project and install the Supabase CLI (`npm install -g supabase`).
2. From this project folder, link your project with `supabase link --project-ref YOUR_PROJECT_REF`.
3. Apply both SQL migrations using `supabase db push` (or run both migration files in order in the Supabase SQL editor).
4. Copy the project URL and anon key from **Project Settings → API** into `.env.local`.
5. Start the app and create an account. The Auth trigger creates a free teacher profile automatically. Google sign-in can be enabled later by activating Google in Supabase Authentication providers; the button is already wired.
6. To load sample records, update the `demo_teacher` UUID in `supabase/seed.sql` to your new user's Auth UUID, then run the seed in the SQL editor.

The migrations enable RLS on every application table. Teachers can manage their own class data. An admin can read data only for teachers whose profiles share the same non-null `organization_id`; admins cannot modify a teacher's rows through the admin read policy. Assign organizations and admin roles only through a trusted server or the Supabase dashboard, never from a public client. The profile update grant deliberately excludes `role`, `plan_tier`, and `organization_id`.

The schema includes the requested entities and indexes, attendance update timestamps, organization membership, soft class archiving, and defensive constraints. Seed data includes 3 classes, 46 students, bilingual tags, and example sessions and notes. For repeatable seeding, remove the existing sample classes/tags first or reset the local database.

## Features in this starter

- English and Arabic interface with live `lang` and `dir` switching and RTL-aware responsive layout.
- Attendance roster with search, one-tap present/absent/late/excused status, bulk present, seating grid, notes, and quick tags.
- Student attendance profiles, class summaries, alerts, and report overview.
- CSV download and an Arabic-aware print layout; choose **Save as PDF** in the browser print dialog to create the PDF.
- Parent-ready Arabic or English summary copied to the clipboard.
- User-scoped browser-local workspace snapshots and an ordered, coalescing mutation queue for classes, students, sessions, attendance, behavior tags, and student notes.
- Installable PWA shell with cached app resources for reopening the dashboard offline after the first online visit.
- Free, Pro, and School plan-limit helpers in `src/lib/plan-limits.ts`.
- Supabase typed client factory, RLS migration, seed, input validation, and reusable offline change queue.

Before launch, configure account recovery, monitoring, backups, email delivery, HTTPS, and school privacy requirements in the Supabase project.
