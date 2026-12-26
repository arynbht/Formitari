# WorkStep

A local-first strength app that decides today's workout from your goal, experience, gear, time and history, then tells you exactly what to lift and why. React 19 + TypeScript + Vite.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run check      # typecheck + unit tests + production build
npm run e2e        # the full check in a real browser: starts the app itself, on a throwaway database
```

## What it does

- **Generator**: slot templates per day (Push/Pull/Legs, Upper/Lower, Full Body), one time-fitting ladder for every session length, honest Ready / Limited / Not-enough-equipment reporting, staple/variant/niche ranking, variety (main lifts hold for a 4-session block, accessories rotate), per-muscle weekly volume, planned deload every 6th week.
- **Goals**: Build Muscle, Get Stronger, Lose Fat and General Fitness each have their own sets, reps and rest.
- **Progression**: double progression with starting-weight estimates, strength transfer between variants, RIR, added load for bodyweight moves, graded comeback, stalls and deloads. Every number explains itself.
- **In the gym**: set logging with carry-forward, rest timer, supersets, warm-up ramps, plate maths, swaps, skips, notes, PR targets, finisher and cool-down.
- **Plan and progress**: one scheduler, week strip, recovery "fresher day" offer, weekly review, strength by muscle, calendar reminders (.ics), CSV import from other apps.
- **Body**: weigh-in log and a weight-loss plan (calories, protein, steps, pace) with safety limits and a check-in against your real trend.

## Cloud sync (optional)

`api/sync.ts` is a serverless function backed by Turso. Set `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` (see `.env.example`) on the server; the token never reaches the browser. In Settings you enter a private sync key (16+ characters); it is hashed server-side into a row id. Devices merge: history and weigh-ins are unions, settings come from the newest edit. Only the `workstep_state` table is used.

## Accounts

Email and password accounts use Better Auth (`api/_auth.ts`) on the same Turso database. Set `BETTER_AUTH_SECRET` (a random string of 32+ characters, kept the same across deploys) and `BETTER_AUTH_URL` (the site's public URL) on the server, next to `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`. Create the tables once with `npm run migrate`, which applies `migrations/*.sql` in name order and skips files already recorded in `_migrations`. It only adds tables and never touches `workstep_state`. A `file:` database URL (for example `file:.scratch/auth.db`) works locally with no token.

## Design

`PRODUCT.md` and `DESIGN.md` describe the product and visual system. The design skills (Impeccable, taste, Emil Kowalski) are pinned in `skills-lock.json` and kept out of git.

Dev-only: open `/?demo` for a seeded profile and history, and `#plan`, `#progress`, `#body`, `#settings` to jump to a tab. These are compiled out of production builds.
