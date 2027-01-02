# Formitari

A strength app for your phone that decides today's workout, then tells you what to lift and why.

![Three phone screens: today's leg workout with each lift numbered on the muscle it works, a set being logged as the muscle fills up, and a drawing of how the lift is done](docs/pictures/workout.png)

You tell it your goal, your gear, how long you have and what hurts. It looks at what you lifted last time
and picks the exercises, the sets and the weight. Ask any number why, and it says.

- **Today.** A workout that fits the time you have and the gear in front of you. More time never means
  fewer exercises. When your gear can't cover a day, it says so.
- **Lift.** Big numbers you can change with one hand. It keeps the rest timer, the plates, warm-ups and
  supersets, and every exercise has a moving drawing. Is the machine taken? Swap it.
- **Get stronger.** The weight goes up when you earn it, eases off every sixth week, and comes back gently
  after a break. Your main lifts stay for a block so you can see them move; the small ones change.
- **Plan.** Let it run the week, or build your own Monday to Sunday and it only suggests the weight.
- **Progress.** Sets per muscle each week, your strength over time, records, and every workout you've done.
- **Body.** Weigh-ins and, if you want one, a weight-loss plan checked against your real trend. It won't go
  under a safe number of calories.

![Three phone screens: the week drawn as seven small bodies, sets per muscle for the week, and the estimated best shoulder press rising over six workouts](docs/pictures/week.png)

There are stretch days and timed circuits too. Once you've signed in for the day it works with no
signal in a basement gym, and your other phone catches up later.

Formitari is a planning tool, not medical advice. If something hurts, stop and ask someone who can look at it.

## Try it

You need [Node](https://nodejs.org) 22.12 or newer. This opens a made-up person with three weeks of made-up
workouts. It needs no account and no database.

```bash
npm install
```

```bash
npm run dev
```

Then open <http://localhost:5173/?demo>, in a narrow window or your browser's phone view: it is made for
phones only. `/?demo=session` opens a workout that has started.

## How it is built

React, TypeScript and Vite on the phone, with Better Auth and a Turso database behind it. The phone keeps its
own copy and works from that.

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

The full check looks for Edge, Chrome or Chromium where each is usually installed; put another path in
`CHECK_BROWSER`. [docs/system-check.md](docs/system-check.md) lists every feature with the check that proves it,
what is not built yet and what can only be tried on a real phone.
[docs/engine-changes.md](docs/engine-changes.md) shows what the workout engine does for ten example people.
[PRODUCT.md](PRODUCT.md) says what it is for, and [DESIGN.md](DESIGN.md) how it should look.

## Run it with accounts

The app itself opens on sign-in, so it needs a database. A `file:` address works on your own machine, with no token.

Set these on the server, or in `.env.local` for `npm run dev` (see `.env.example`). None reaches the browser:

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

Dev only: `/?noauth` skips sign-in, and `#plan`, `#progress`, `#body` or `#settings` after either address opens
that tab. These are left out of production builds.

It was called WorkStep until December 2026. The repository, the keys the phone saves under (`workstep-v1` and
the rest), the `workstep_state` table and the calendar events' `UID`s keep that name on purpose: changing them
would lose people's data or double their reminders.

Built by [Aryan Bhatia](https://github.com/arynbht) with
[Operatari](https://github.com/arynbht/Operatari), which plans the work as small cards, builds each one and has
it reviewed.
