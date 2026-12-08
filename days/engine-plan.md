# Plan · engine against the replication spec

Source: `docs/spec-audit.md` (read it first; every card below cites the audit row it came from).
Cards: `cards/T-0100.md` to `cards/T-0106.md`, all `status: draft`, all valid under `check-card` ("valid, not approved").
Planning only: no card has been started, no branch created.

The audit's headline: WorkStep already fixes most of the spec's flaws (F1, F3, F4, F5, F6, F9, F10, P1, P2, P7; VERIFIED by
running the generator). What is left is small, so the plan is 7 cards over 2 days, not a rebuild. Nothing here is a
rewrite, a catalog expansion or a schema change.

## Budget used

Working budget per day: 800 changed source lines (tests and lockfiles excluded), 5 cards, 45 review minutes.
`plan.mjs size` was run on each day: both `ok`, nothing cut, no card over the per-card limits.

| Day | Cards | Est. lines (incl. tests, helper's number) | Est. source lines only | Review minutes (my estimate) |
|---|---|---|---|---|
| 1 | 5 (T-0100, T-0101, T-0102, T-0106, T-0103) | 410 | about 190 | about 36 (12 for the needs-you card, 6 each for the rest; the helper's flat rate says 24) |
| 2 | 2 (T-0104, T-0105) | 260 | about 130 | about 14 |

Both days are well under the 800-line budget; the 5-card cap and review time, not lines, set the day boundary.

## Cards, in order

| Order | Card | Priority | Risk tier (from `plan.mjs tier`) | Depends on | Files | Est. lines | Day |
|---|---|---|---|---|---|---|---|
| 1 | T-0100 · fix(store): a swapped exercise must not earn a progression step, and unpairs its superset | must | needs-you (`src/lib/store.ts`: personalData) | none | 3 | 80 | 1 |
| 2 | T-0101 · fix(generator): intermediate and advanced lifters lead with a free-weight compound when the kit allows | must | low | none | 2 | 50 | 1 |
| 3 | T-0102 · feat(generator): use the whole session at 75 and 90 minutes, and cover normal-week set counts with tests | should | low | T-0101 | 3 | 110 | 1 |
| 4 | T-0106 · feat(generator): plan a day around muscles to avoid today (engine half of the described day) | should | low by path; needs the owner's yes (public type, see Q6) | T-0102 | 2 | 100 | 1 |
| 5 | T-0103 · feat(progression): use effort (RIR) across the sets, not only the last set | could | low | none | 2 | 70 | 1 |
| 6 | T-0104 · feat(generator): weekly volume targets by goal and a recovery penalty on accessories | could | low | T-0106 | 3 | 130 | 2 |
| 7 | T-0105 · feat(time): calibrate the session time model from the user's logged durations | could | low | T-0104 | 3 | 130 | 2 |

Why this order. The audit found two real defects (T-0100 swap progression, T-0101 weak lead choice) that matter most to a
lifter using it for themself, so they are the musts. T-0102 fixes the next most visible thing (long sessions leave 20+ minutes
unused and normal-week set counts are untested). T-0106 is the only spec feature that is wholly missing. RIR, volume/recovery
and time calibration are refinements and are "could".

Dependencies are mostly file-sequencing: T-0101, T-0102, T-0106, T-0104 and T-0105 all edit `src/lib/generator.ts`, so they
must be built one after another (each rebased on the last), not in parallel. T-0100 and T-0103 are independent of them
and of each other and can run in parallel with the generator chain. Day 2 depends on Day 1 being merged.

## Cut to fit

Nothing was cut by the helper. Deliberately left out of the plan (not drafted), with the audit row:

| Left out | Why |
|---|---|
| Catalog parity with Appendix A (73 ids differ, F7 taxonomy: traps, forearms, adductors, lower back) | Most differing ids are renames or de-duplicated variants (the name-by-name mapping is UNVERIFIED); no lifter-facing defect; a taxonomy change alters the `Muscle` type and stored history |
| Bent-arm pullover appearing as chest work on Push (F7 residue) | Happens 2 of 24 times at home, 0 of 24 at the gym (VERIFIED); a retag changes a pattern type |
| Bodyweight harder-variant ladder (P5 residue) | Added load already covers pull-up and dip; a push-up ladder is a design choice (generator would have to swap exercises), not a bug |
| Planned top-set/back-off, AMRAP, periodisation (P4), time-cut sessions counting as unfinished | Design decisions, not defects; needs an owner call first |
| Per-equipment load inventories, machine stacks, hotel rack settings (P6) | Large; the dumbbell list and plate calculator already cover the common case |
| Bands setup, timed holds beyond plank (T3), circuits and dropsets (T2) | Product scope, not engine defects |
| Idle "suspended" state at 10 minutes (spec 9.6) | UI timer on `src/ui/Session.tsx`, which the UI plan owns |
| "My gym" station list (spec 1, 2), Add-station alternative (5.7) | Product scope; the capability model already gives honest Ready/Limited |
| Described-day free-text parser and pain handling (spec 8) | Product and safety wording; only the engine input is in T-0106 |
| Compacting history in localStorage (A5) | A record is about 3 KB, so roughly 1,600 sessions (about 8 years at 4 per week) fit in 5 MB; and it would change the stored shape |
| Load limit 2000 kg / 1000 reps (Appendix B) | One-line input validation inside `store.ts` or UI forms; not worth a card, parked as a note here |

## Collisions with the UI plan (T-0010+, `src/ui` and styles only)

No engine card edits any file under `src/ui/` or styles, so there is no same-file collision. Touch points to watch:

- T-0100 changes how a swapped record is stored. `src/ui/Session.tsx` must render rows from `performed`; the builder checks this
  read-only and stops if Session needs an edit (collision, UI plan owns it).
- T-0106 adds an engine input only. The screen to use it (`src/ui/Today.tsx`) belongs to the UI plan as a follow-up card.
- T-0104 adds `weeklyTarget` and leaves `WEEKLY_TARGET` alone; `src/ui/Progress.tsx` can adopt it later in the UI plan.
- T-0102 and T-0105 change what the generator returns (more sets, a calibrated length); layouts in `Today.tsx` that assume
  set counts or minutes may need a look after merge (UNVERIFIED).

## Questions for the owner before starting

Batched; each has a recommendation. Answer in the one-approval form: `go`, or `go except T-0104; T-0105: <answer>`.

1. T-0100: is it acceptable for a stored swapped record to have `planned` longer than `performed`? (An unfinished exercise already has this shape.) Recommended: yes; no field is added.
2. T-0101: may an Intermediate/Advanced lifter ever be led by a machine lift when a barbell is available? Recommended: no, except through a `more` preference.
3. T-0102: raise the exercise cap above 8 at 75+ minutes? Recommended: no, add a 4th set only.
4. T-0103: keep the grind rule (RIR 0 below the range maximum: repeat the reps, do not add one)? Recommended: yes, but only when RIR is logged on every set. If you would rather not, drop that criterion; the card still stands.
5. T-0104: use goal multipliers 1.0 / 0.9 / 0.8 / 0.75 (Build Muscle / Lose Fat / Get Stronger / General Fitness) for the weekly volume target? Recommended: yes as a first version (these are my numbers, not the spec's).
6. T-0106: add an optional `avoid` field to the exported `GenInput` (additive, not persisted)? Recommended: yes. Without your yes the card must stop.
7. T-0105: calibrate silently with no setting and no UI? Recommended: yes.
8. Tests: the existing generator tests run in a deload week by accident (see audit Baseline). I add new tests in new files instead of editing them. Should a later card move the existing tests to a normal week? Recommended: not now; that is an existing-test change and would need your sign-off then.
9. Cut list above: confirm nothing in "Left out" should become a card. Recommended: leave all of it out for now; if you pick one, the bodyweight ladder and the idle "suspended" state are the most useful.

## What to run

Baseline before any card: `npm test` was run once in a scratch copy of this worktree's `src/`: 3 files, 42 tests, passed.
`npm run typecheck`, `npm run build` and the e2e suite were not run (UNTESTED here). Each builder runs `npm test`, `npm run typecheck`
and, where its card says so, `npm run build` and pastes the output as evidence. There is no lint script in this repo
(`CHECKLIST.md` lists adding one as backlog), so no card claims a lint pass.
