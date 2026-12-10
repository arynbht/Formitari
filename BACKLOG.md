# Backlog

Two lists. I order "Next up". Sessions park into their card's "Parked" and never edit this file; the merger appends those lines to "Parked" here on the integration branch.

## Next up

Ordered. The top line becomes the next `CARD.md`.

1. Add a linter (eslint) with unused-code, complexity and max-lines rules at error, a lint script, and run it in CI · from CHECKLIST dev.linter.configured
2. Add a formatter and .editorconfig · from CHECKLIST dev.formatter.configured
3. Add LICENSE, CODEOWNERS (owner on api/** and .env*), SECURITY.md · from CHECKLIST hygiene
4. Pin the Node version (.nvmrc or engines) · from CHECKLIST repo.toolchain-pinned
5. Add knip and a pre-commit hook with a secret scan · from CHECKLIST quality and security
6. Add npm audit and a build step to CI · from CHECKLIST sec.dependency-scan.ci
7. Apply branch rules once develop and staging exist (run branches.mjs for real, on the owner's yes) · from CHECKLIST repo.branch-protection

## Parked

Anything noticed while working on something else. One line, no fixing.
Format: `- YYYY-MM-DD [product|tool|checklist] <what> · seen on T-NNNN · <file or command>`
A `[checklist]` line proposes a line for `CHECKLIST.md`.

- 2026-11-24 [product] Example: top bar overlaps title at 961px · seen on T-0021 · `src/components/TopBar.tsx`
- 2026-11-24 [tool] Example: shell Now view names a command that doesn't exist · seen on T-0021 · `Now.tsx:656`
- 2026-12-10 [product] Rename `prone-incline-curl` so a search for "spider curl" finds it · seen on T-0042 · src/data/exercises2.ts
- 2026-12-10 [product] The `twist` and `ytw` families have a bodyweight reference, so a loaded member's ratio means nothing against it (harmless while stats.ts skips bodyweight sources) · seen on T-0042 · src/data/exercises-db.ts
- 2026-12-10 [product] No front-raise, side-bend or rotation pattern: front raises borrow `lateral_raise`, side bends and woodchops borrow `core_flexion` · seen on T-0042 · src/types.ts
- 2026-12-10 [product] No cable woodchop or cable side bend to give the `twist` and `side-bend` families a gym reference · seen on T-0042 · src/data/exercises-db.ts
- 2026-12-10 [product] The `!base.length` no-match branch in freeWeightOptions has no test now that the leg-extension case reaches no-match through the kit filter · seen on T-0042 · src/lib/freeweight.test.ts:37
- 2026-12-10 [product] Dumbbell leg extension and lying leg curl start at 10 kg on the hotel rack (its smallest dumbbell), heavy for a beginner holding it between the feet · seen on T-0042 · src/data/exercises-db.ts:42
- 2026-12-10 [tool] gh on AB_Rouge defaulted to the work account, which cannot see arynbht/WorkStep (switched to arynbht by the owner) · seen on T-0042 · gh pr create
- 2026-12-10 [product] Conditioning and carry rows have ordinary primary muscles, so they show up in swap lists and the gear-limited top-up; circuits/emphasis may want to exclude them · seen on T-0041 · src/data/exercises3.ts
- 2026-12-10 [product] Progress copy "Hard sets per muscle against your weekly target" doesn't say traps, forearms, adductors and abductors have no target · seen on T-0041 · src/ui/Progress.tsx
- 2026-12-10 [product] The generator trims every exercise to 2 sets before it drops one, so extra ordinary slots cost the main lifts sets in short sessions (fill-ins avoid it) · seen on T-0041 · src/lib/generator.ts
- 2026-12-10 [product] On bodyweight Pull days the traps fill-in has no option: prone Y raise shares the `ytw` family with the Y-T-W raise the rear-delt slot takes · seen on T-0041 · src/data/exercises3.ts
- 2026-12-10 [product] Copenhagen plank has no `needs` but its cue needs a bench or chair; consider tagging it `bn` · seen on T-0041 · src/data/exercises3.ts:35
- 2026-12-10 [tool] e2e/shots.mjs has no device-scale option and can't open the collapsed "Sets per muscle" list · seen on T-0041 · e2e/shots.mjs
