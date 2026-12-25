# Hand-off, 2026-12-24

For the session that takes over from the owner's Windows PC. This page is the whole
hand-off. `NOW.md` in `arynbht/Rachetari` is out of date (it still says to merge #129).

**The goal:** test and improve Rachetari, using WorkStep as the test app. Rachetari comes
first. The WorkStep work is a phone-only redesign of the whole UI, ending in **one PR into
`develop`** that the owner merges.

**Rachetari is a public repo; this one is private.** Keep WorkStep details, run records and
anything about the owner's PC here.

## Limits the owner set

- Never merge a PR or mark one ready. Never push to `develop` or `main` by hand. The runner
  may merge and push low-risk cards itself ("Runner may push").
- One topic per PR, as a draft, into `develop`. Tell the owner when each is ready.
- Phones only: "There needs to be no consideration for laptop, ipad, or website users."
- Do what was asked and nothing extra. Keep status short, and don't go quiet.
- Never read or copy `.env.local`: it holds the live Turso token. `api/sync.ts` talks to the
  real database, so tests use a local `file:` database only.

## Rachetari: where each piece is

| Where | What | State |
| --- | --- | --- |
| PR #132 | crash handling, from another session | not tested on Windows, see below |
| PR #133 | `rachetari clean`; runs clear merged card branches first | ready for the owner |
| PR #134 | resume retries, `Allow files:` in an answer, push rule | ready for the owner |
| PR #135 | a card that names a migration can run | ready for the owner |
| `fix/shell-live-cards` | the shell shows cards and live runs | pushed, no PR |

- #133, #134 and #135 passed the tests for the changed areas, not the full suite. #132, #133
  and #134 all touch `run.ts` and `index.ts`, so expect small conflicts.
- Shell: 183 unit tests passed before `develop` was merged in. After that the unit run never
  finished, with no failure shown. One window test failed (`tasks.e2e.ts:347`) and that run
  did not finish.
- Still to do: fix F51 (below), add F50 onward to `docs/workstep-trial-findings.md`, and
  rewrite `NOW.md`.

## The redesign

It is on this branch, `feat/mobile-redesign`. The base is PR #59's branch, so this PR will
include #59's work. It also holds the cards that make draft PR #60 out of date. The design
is in `docs/mobile-brief.md`; the cards are `cards/T-0054.md` to `cards/T-0065.md`.

| Card | What | State |
| --- | --- | --- |
| T-0054, 0057, 0058, 0059 | phone-size checks, old styles out, four tabs, the dock | merged here |
| T-0060, T-0062 | Today, Plan | merged here |
| T-0055 | Session: Complete set and the timer in one dock | built, review approved, **not merged**; branch `card/T-0055` |
| T-0064 | Settings: one section at a time | built, **waiting for the owner's answer**; branch `card/T-0064` |
| T-0063, then T-0056 | Progress, then Body | not started |
| T-0061, then T-0065 | leave a workout and return; stretch and circuit | not started; T-0061 needs T-0055 |

- **T-0055** was held by a false alarm (F51 below). Against this branch it changes only its
  card, `src/ui/Session.tsx` and `src/ui/session.css`, all in scope. It already has T-0060
  and T-0062 merged in. Its only failing check was scope.
- **T-0064's question:** may it change `e2e/shots.mjs`, so the check opens each settings
  section just before counting its controls? The new design opens one section at a time and
  the check expects three open. Recommended: yes. The owner has not answered.

### Before running cards on Linux

- `rachetari.json` names `npm.cmd`, which exists only on Windows. On Linux it must be `npm`.
- The runner merges low cards into the repo's integration branch and pushes it. On this repo
  that is the real `develop`. The cards so far ran in a private copy whose only remote was a
  local bare repo, with this branch as its `develop`. Do the same, or use
  `--base feat/mobile-redesign`, which opens a PR per card instead.
- With two runners, pull `develop` in both copies before each card merges (F51).

### To finish it

1. Merge T-0055, get the answer for T-0064, and run the four cards left.
2. Remove `budget.cardUsd: 5` from `rachetari.json`; it was only for this trial.
3. Item 7 of `CLAUDE.md` still says never to push to `develop`. The owner decided the runner
   may; use the wording from Rachetari PR #134.
4. Remove this file and `docs/handoff/`.
5. Run `npm run check` and the phone-size checks in `e2e/`, take before and after
   screenshots, and open one draft PR into `develop`.

UNTESTED so far: the full `e2e/run.mjs`, and a real phone.

## The owner's test list for Rachetari

| Step | State |
| --- | --- |
| 0 setup, 1 dry run, 2 fast lane, 4 card over budget, 6 crash and resume | done. Not seen: setup's question round, the lighter reviewer in a real run, the notification for a hold |
| 3 real run with live status | works; still to see: one run that finishes every card, and its end notification |
| 5 PR delivery | not run. Card ready: `docs/handoff/cards/T-0080.md`. A PR must open, and nothing may be merged into or pushed to its base branch |
| 7 repo with a database | not run. `docs/handoff/cards/` has card T-0071, the setup script and the sandbox's `rachetari.json`. Run with `DATABASE_URL_TEST=file:...` plus decoy `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` values; the tests must see only the first |
| 8 `/pickup`, `/done`, `/park --idea`, `/handoff` | not run; use a throwaway copy |

**Rachetari PR #132 on Windows: not tested.** The owner asked for it before merging. It needs
their PC, so a cloud session can't do it. `docs/handoff/crash-test/` has the throwaway repo
(`app/`) and `crash-test.sh`, which starts a run, tries a second, kills only the runner,
checks `status` and resumes; `read-snaps.mjs` then lists what stayed alive. Neither has run
end to end, and both have this PC's paths in them. The steps the owner gave:

1. With no run going, check out `claude/hopeful-lovelace-mqxzmi`, `pnpm install`, `pnpm build`.
2. In a throwaway repo, start a one-card run. While it builds, start a second: it should refuse.
3. Kill only the runner, not its children. `rachetari status` should say "crashed".
4. At once, `rachetari run --resume --go`: it should say it stopped the leftover processes,
   and only one builder should be running.
5. Report what was seen, including anything it reported but did not stop. Don't change the
   branch.

## Run records

`docs/handoff/runs/`: `run.json` and `events.ndjson` for each run, the terminal output, the
metrics (`cards.ndjson`) and the weekly report. `run1` to `run4`, `run5a` and `run5b` are the
redesign; `step4` is the budget test; `step6a` and `step6b` are before and after the resume.
`run5a` never ended by itself: the session stopped it on purpose after T-0062.

F51, new: the runner merges `origin/<base>` into a card, but takes the card's changed files
from the local `<base>` (`packages/runner/src/pipeline/checks.ts:160`). When another runner
has moved the base, that runner's files count as out of scope and an approved card is held.
Seen on T-0055; not fixed.

## Other branches here

- `plan/day-2026-12-08` and `plan/engine-spec`: older plans that were only on the PC, pushed
  now. Not part of this work.
- `card/T-0023`, `card/T-0031`, `card/T-0040`: unmerged, kept in the clean-up.
- 66 merged branches and worktrees were deleted, with the owner's approval.
