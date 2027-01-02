Status: written by /setup, brought up to date by T-0161

# Constraints: what the repo already does

## Dependencies
- Runtime dependencies are listed in `package.json` (react, react-dom, @libsql/client, @libsql/kysely-libsql, better-auth, lucide-react, @fontsource-variable/geist); adding or removing one needs the owner's yes. No UI library, router or state library. `package-lock.json` is committed and installs with `npm ci`.
- Third-party design skills are pinned in `skills-lock.json` and kept out of git. The skills cards name are in `skills/`.

## Errors
- The sync client (`src/lib/sync.ts`) turns a failed `/api/state` or `/api/sync` call into a status of `error` with a message; it does not throw to the UI.
- `api/state.ts`, `api/sync.ts` and `api/unlock.ts` answer with a JSON `error` field and an HTTP status.

## Tests
- Vitest, `environment: node`, files `src/**/*.test.ts`. Most cover the logic in `src/lib/`; `src/lib/api.test.ts` covers the server routes, and `src/ui/kit.test.ts` the shared parts' markup and the colour contrast. Screens are tested by the full check, not by component tests.
- The full check in a real browser is `node e2e/check.mjs` (`npm run e2e`); `--only <area>` runs part of it. It starts the app itself on a temporary `file:` database and never reads `.env.local`. One file per area in `e2e/areas/`. `e2e/known/<area>.json` names checks that fail today and the card that fixes each.
- Gate: `npm run check` = lint, unused code (knip), types, tests, build. CI (`.github/workflows/ci.yml`) also runs a secret scan, a code scan, the full check and a dependency audit.

## Types
- `tsconfig.json` has `strict`, `noUnusedLocals` and `noUnusedParameters` on; it covers `src` and `api`.
- Lint is oxlint (`.oxlintrc.json`), because typescript-eslint doesn't support TypeScript 7. Unused code is knip (`knip.json`). `npm run lint` runs both. No formatter or pre-commit hook.

## Must not change
- **Nothing logged on any device is ever lost.** History and weigh-ins from two phones are joined (`src/lib/merge.ts`), settings follow the newest edit, and a custom week follows its own newest edit.
- The live database (Turso) is never touched by a check, a test or a card. No table or column is dropped or renamed; new ones are new files in `migrations/`, which the owner runs. `workstep_state` stays, with its rows.
- The saved shape (`AppState` in `src/types.ts`) only grows by optional fields, so an older app on another phone still works. `src/lib/saved.ts` checks it on the way in.
- Until the overhaul is merged, `days/2026-12-26.md` says what may change in `api/sync.ts` and the merge rules; a card has to name the file.
- The sync key is hashed on the server and never stored. The Turso token stays on the server. `.env*` files are never committed or read by a check.

## Slop

Defaults from the direction kit, for you to edit for this repo: delete a line that
doesn't apply here and add any this repo needs. The `deslop` skill removes what this list
names from a card's diff.

- comments that restate the code, or narrate the change ("added", "now we", "fix")
- try/catch that only logs, rethrows or swallows
- null and type checks on values the types already guarantee
- a helper, wrapper or abstraction used once
- unused exports, parameters, variables and branches; leftover debug logging
- `any`, casts and suppressions used to quiet the type checker or linter
- logic that duplicates an existing utility (search before writing)
- fallbacks, flags and compatibility shims nobody asked for
- renaming or reformatting lines the card didn't need to touch
- a new dependency for something small
- tests that assert the mock or the implementation, not the behaviour
- docs, READMEs, banners and emoji nobody asked for
