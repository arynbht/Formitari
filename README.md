# Formitari

A strength app for phones that decides today's workout from your goal, experience, gear, time and history, then tells you what to lift and why. React 19 + TypeScript + Vite, with Better Auth and Turso on the server.

It was called WorkStep until December 2026. The repository, the keys the phone saves under (`workstep-v1` and the rest), the `workstep_state` table and the calendar events' `UID`s keep that name on purpose: changing them would lose people's data or double their reminders.

## Run

```bash
npm install
npm run migrate    # creates the tables; needs TURSO_DATABASE_URL set in the shell
npm run dev        # http://localhost:5173
```

The app opens on sign-in, so it needs the server settings below (`vite dev` also reads them from `.env.local`). A `file:` database URL works locally with no token.

| Command | What it does |
| --- | --- |
| `npm run dev` | the app and its `/api` routes, for development |
| `npm run build` | type check and production build |
| `npm run preview` | serves the built files (no `/api`) |
| `npm test` | unit tests (Vitest) |
| `npm run typecheck` | TypeScript |
| `npm run lint` | oxlint, then knip for unused code |
| `npm run check` | lint, unused code, types, unit tests and build |
| `npm run e2e` | the full check in a real browser: starts the app itself, on a throwaway database. `node e2e/check.mjs --list` names its areas, `--only today,plan` runs some of them, `--shots <folder>` saves pictures |
| `npm run migrate` | applies `migrations/*.sql` |

The full check looks for Edge, Chrome or Chromium where each is usually installed; put another path in `CHECK_BROWSER`.

## What it does

- **Workouts:** a plan of Push/Pull/Legs, Upper/Lower or Full body days, fitted to the session length, that says Ready, Limited or Not enough equipment. Main lifts hold for a 4-session block, accessories rotate, and every sixth week is a planned deload.
- **Goals:** Build Muscle, Get Stronger, Lose Fat and General Fitness each have their own sets, reps and rest.
- **Progression:** double progression with starting-weight estimates, strength carried between similar exercises, reps in reserve, added load for bodyweight moves, comeback after a break, stalls and deloads. Every number says why.
- **Stretch and circuit:** timed sessions picked from Today.
- **In the gym:** set logging, rest timer, supersets, warm-up ramps, plate maths, swaps, skips, notes, PR targets, finisher and cool-down. A session can be put away and come back to.
- **Plan:** Auto (Formitari picks) or Custom (you build Monday to Sunday), an exercise library with more, less and never, and program codes.
- **Progress:** weekly sets per muscle, strength over time, history, records, streak and logged cardio.
- **Body:** weigh-ins, waist, and a weight-loss plan with a calorie floor, checked against your real trend.
- **Settings:** training, schedule, tight spots, gear, units, calendar reminders (.ics), account, backup and restore, CSV import, reset.

## Where things are

| Path | What is in it |
| --- | --- |
| `src/lib/` | the rules: generator, progression, schedule, the store, sync and merge |
| `src/ui/` | the screens, the shared parts (`src/ui/kit.tsx`) and their CSS |
| `src/data/` | the exercise and stretch libraries |
| `src/types.ts` | the saved data's shape |
| `api/` | server functions; files starting with `_` are not routes |
| `migrations/` | database tables, added to and never dropped |
| `scripts/` | the migration runner and the icon maker |
| `public/` | the web app manifest, icons and offline shell (`public/sw.js`) |
| `e2e/` | the full check |

`docs/system-check.md` lists every feature with the check that proves it, what is not built yet and what can only be tried on a real phone. `docs/engine-changes.md` shows what the workout engine does for ten example people.

## Server

Set these on the server (see `.env.example`); none reaches the browser:

- `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`: the database.
- `BETTER_AUTH_SECRET`: a random string of 32 or more characters, kept the same across deploys.
- `BETTER_AUTH_URL`: the site's public URL.

`npm run migrate` applies `migrations/*.sql` in name order and skips files already recorded in `_migrations`.

| Route | File | What it does |
| --- | --- | --- |
| `/api/auth/*` | `api/auth/[...all].ts` | email and password accounts (`api/_auth.ts`); a sign-in lasts 24 hours |
| `/api/state` | `api/state.ts` | the account's copy of the data, in `account_state` |
| `/api/unlock` | `api/unlock.ts` | programs unlocked with a code, in `program_unlock` |
| `/api/sync` | `api/sync.ts` | the older sync by private key, in `workstep_state` |

The phone keeps its own copy and works offline until the sign-in ends. Devices merge: workouts and weigh-ins are joined, settings come from the newest edit, and a custom week follows its own newest edit. The sync key is shown in Settings only when there is no account session; it is hashed on the server and never stored.

## Design

`PRODUCT.md` describes the product and `DESIGN.md` the look and the shared parts. Third-party design skills are pinned in `skills-lock.json` and kept out of git.

Dev only: open `/?demo` for a seeded profile and history, or `/?noauth` to skip sign-in, and add `#plan`, `#progress`, `#body` or `#settings` to jump to a tab. These are compiled out of production builds. The privacy page is at `#privacy`.
