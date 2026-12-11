# ClassPulse

Fast attendance and classroom notes for teachers, offline-first, in Arabic and English.

**[Live demo →](https://classpulse-pi-ivory.vercel.app)** No account needed: guest mode works straight away and keeps your data in the browser.

| Attendance roster | Student profile |
| --- | --- |
| ![Attendance roster with present, absent and late statuses](docs/screenshots/roster.png) | ![Student profile drawer with attendance rate, notes and seat assignment](docs/screenshots/student-profile.png) |
| **Reports** | **Arabic (RTL)** |
| ![Reports page with attendance metrics and per-student summary](docs/screenshots/reports.png) | ![Attendance roster in Arabic with right-to-left layout](docs/screenshots/roster-arabic.png) |

<p align="center">
  <img src="docs/screenshots/roster-mobile.png" alt="Attendance roster on a phone" width="260">
</p>

## Features

- **One-tap attendance.** Mark students present, absent, late (with 5/10/15-minute presets) or excused, or mark the whole class present at once. Search the roster or switch to a seating-chart view.
- **Classroom notes and tags.** Private notes per student, reusable positive and follow-up behavior tags, and per-session lesson notes.
- **Student profiles.** Attendance rate, late and absence counts, parent contact, seat assignment and a history of recent notes and tags.
- **Reports.** Overall attendance, repeated absences and tardiness, CSV export and an Arabic-aware print layout for saving as PDF.
- **Parent summaries.** A ready-to-send Arabic or English summary copied to the clipboard (for WhatsApp, SMS or email).
- **Arabic and English.** Switching language updates `lang` and `dir` live, and the layout mirrors fully for right-to-left text.
- **Offline-first.** Every change is saved locally first and synced when a connection is available. The installable PWA shell reopens offline after the first visit.
- **Guest mode.** Use the app without signing up. When you sign in, your guest data moves to your account.

## Tech stack

| Layer | Technology |
| --- | --- |
| Framework | [Next.js](https://nextjs.org) (App Router) with [React](https://react.dev) 19 |
| Language | [TypeScript](https://www.typescriptlang.org) |
| Styling | [Tailwind CSS](https://tailwindcss.com) and custom CSS with RTL-aware layout |
| Auth | [Supabase Auth](https://supabase.com/auth) (email, with Google ready to enable) |
| Database | [Supabase Postgres](https://supabase.com/database) with Row Level Security |
| Validation | [Zod](https://zod.dev) on the client plus `CHECK` constraints in Postgres |
| Offline | PWA manifest, a service worker shell cache, and a localStorage workspace and mutation queue |

## How offline sync works

ClassPulse treats the browser as the primary copy while the teacher works, and the server as the durable copy.

1. **Local workspace snapshot.** Classes, students, sessions, attendance, tags and notes are kept in a per-user snapshot in `localStorage` (`classpulse-workspace-v2:<userId>`). The UI reads and writes this snapshot, so every tap is instant whether you are online or not.
2. **Ordered, coalescing mutation queue.** Each write is also appended to a per-user queue (`classpulse-sync-queue-v2:<userId>`) as an upsert, or as a delete for tags. Writes to the same record replace the earlier queued entry instead of piling up. For example, an attendance log is keyed by `session + student`, so flipping a student from *late* to *present* five times sends a single upsert. Order is otherwise preserved, so parents (classes, sessions) are sent before their children (students, attendance).
3. **Replay when online.** On load, on the browser's `online` event, on a 15-second retry timer while changes are pending, and on manual *Sync now*, the queue is flushed in order with idempotent upserts. Entries are removed only after Supabase confirms them, and a failure stops the flush so it can resume from the same point later. Only one flush per user runs at a time.
4. **Guest to account.** Guests use a `guest` queue. When they sign in, queued guest changes are rewritten with the new owner's `teacher_id`, merged into the account queue using the same coalescing keys, and synced.

The code lives in [`src/lib/offline-queue.ts`](src/lib/offline-queue.ts) and [`src/lib/classpulse-data.ts`](src/lib/classpulse-data.ts).

## Security

- **Row Level Security on every table:** organizations, profiles, classes, students, sessions, attendance logs, behavior tags and student notes. Teachers can only read and write rows they own, through classes they own.
- **Locked-down profile updates.** The `authenticated` role is granted `UPDATE` only on `full_name`, `preferred_locale` and `school_name`. `role`, `plan_tier` and `organization_id` are excluded, so a user cannot promote themselves or change their plan from the client. New profiles are created by an Auth trigger as free teachers.
- **Read-only organization admins.** An admin can read data only for teachers whose profiles share the same non-null `organization_id`. The admin policies are `SELECT`-only, so admins cannot modify a teacher's rows.
- **Defensive constraints.** Text length limits, late-minute and seat-number ranges, and soft archiving for classes are enforced in the database as well as in the UI.
- Only the public anon key is used in the browser. No service-role key is needed or shipped.

## Run locally

Requirements: Node.js 20.9+ and a Supabase project (the free tier is fine).

```bash
git clone https://github.com/itsjix1/classpulse.git
cd classpulse
npm install
cp .env.example .env.local   # add your Supabase URL and anon key
npm run dev                  # http://localhost:3000
```

Guest mode works without any Supabase setup. To enable accounts and sync:

1. Apply the migrations in `supabase/migrations/` in order, either with `supabase link --project-ref <ref>` and `supabase db push`, or by running them in the Supabase SQL editor.
2. Copy the project URL and anon key from **Project Settings → API** into `.env.local`.
3. In **Authentication → URL Configuration**, add `http://localhost:3000/auth/callback` (and your production callback) to the allowed redirect URLs. Set `NEXT_PUBLIC_SITE_URL` when you deploy.
4. Optional: to load sample data (3 classes, 46 students, bilingual tags), set the `demo_teacher` UUID in `supabase/seed.sql` to your user's Auth UUID and run it in the SQL editor.

Other scripts: `npm run build` for a production build and `npm run lint` for type checking.

## License

[MIT](LICENSE) © 2026 Taha Ammar
