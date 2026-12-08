# Engine audit against the replication spec

Audited: branch `plan/engine-spec` (from origin/develop), 2026-12-08.
Spec: `docs/original-spec.md`. Planning only: nothing under `src/`, `e2e/`, `api/` or config was changed.

How this was derived: by reading `src/lib/*.ts`, `src/data/exercises*.ts`, `src/types.ts`, the three test files,
`PRODUCT.md`, `README.md`. Claims marked VERIFIED were also confirmed by running the real code in a scratch copy
(`...\scratchpad\ws`, `src/` copied from this worktree, dependencies reached through a junction to the setup
worktree's `node_modules`; nothing run inside the repo, no dev server, no e2e). Claims marked READ are from reading
only. Claims marked UNVERIFIED depend on something not run (UI behaviour, a rendered screen).

Status words: PRESENT, PARTIAL, MISSING, DIFFERENT-BY-DESIGN (WorkStep chose another way and it is fine).

## Baseline

`vitest run` (unit only, run once in the scratch copy): 3 files, 42 tests, all passed. `npm run typecheck`, `npm run build`
and `npm run e2e` were NOT run (UNTESTED here; no `node_modules` in this worktree, and no e2e by instruction).

Important detail found while running: `generator.test.ts` and `features.test.ts` use `today = 2026-02-10` with
`startedOn = 2026-01-05`, which is a planned **deload week** (`generator.ts:41`, week 5). Many of the existing
generator assertions therefore run in a deload week (every non-lead exercise capped at 2 sets, lead at 4). Normal-week
set counts (lead 5, compounds 3) are not covered by any test. See card T-0102.

## Summary

| Spec section | Status | One line on what differs |
|---|---|---|
| 1 Domain model | PARTIAL | Finer muscle taxonomy (Side/Rear Delts split), `tier`/`family`/`famRatio`/`bw` added; no gym stations list, no Ab wheel, no `pattern` secondary list, no `plyometric`, no `pullover` pattern |
| 2 Onboarding / setup | PARTIAL | Goal, experience, days, minutes, units, kit, dumbbell list, weekdays present; no "My gym" station list; no Home/Gym toggle semantics (presets only) |
| 3 Catalog | PARTIAL | 188 ids (spec 190), only 117 ids match exactly; most others are renames; counts differ (see "Catalog") |
| 3 rule tables (incompatible groups, never-lead, ranges) | DIFFERENT-BY-DESIGN | One `family` field replaces INCOMPATIBLE_GROUPS/SAME_PRIMARY; `range` and `hold` on the row replace RANGE_BY_ID/holdSeconds; tier replaces MAIN_LIFTS ranking |
| 4.1 Splits | PRESENT | `plan.ts:121` identical day counts and names; focus lists differ slightly |
| 4.2 Coverage per day | DIFFERENT-BY-DESIGN | Required slot specs per template (`plan.ts:25-116`) instead of a name-keyed table; primary pattern only (F6 fixed) |
| 4.3 Cursor sequencing | PARTIAL | Cursor advances only on finish with a done set (`store.ts:129-135`), skip = `cursor+1` (no `slotSkips` record), no "switch to any later slot" UI beyond the recovery offer |
| 4.4 Recovery offer | PARTIAL | 48 h flag + freshest day within 2 slots (`recovery.ts`); offer is not gated on a broken order; still never feeds selection (F2) |
| 4.5 Weekly rotation | DIFFERENT-BY-DESIGN | Not rebuilt on purpose; `schedule.ts` derives the week from the real split (F3 fixed) |
| 5.1 Constants | PARTIAL | MAX 6/8/8 (+1 at 75 min) and MIN 3 present (`time.ts:12`, `generator.ts:161`); per-muscle/pattern caps replaced by slot templates; no third-exercise-for-focus rule |
| 5.2 Selection | DIFFERENT-BY-DESIGN | Slot templates scored by tier/preference/variety/volume (`generator.ts:55-110`) replace passes 1-5 |
| 5.3 Lead and order | PARTIAL | Lead = `spec.lead` slot, run order lead/compound/isolation/core present; lead preference is weak (a machine press can lead) |
| 5.4 Prescriptions | PRESENT | `goals.ts` `paramsFor` + `prescribe` |
| 5.5 Fitting to length | PARTIAL | One monotonic ladder at all lengths (F5 fixed, VERIFIED); transition 75 s not 90 s; never adds a 4th set or a third exercise, so 75/90 min sessions use ~66 min (VERIFIED) |
| 5.6 Supersets | PARTIAL | Isolation neighbours, no shared muscle, Int/Adv, <=45 min, 30 s switch present; "different regions" rule missing; swap/skip does not unpair |
| 5.7 Feasibility output | PARTIAL | ok/limited/infeasible with "Allow X" and "Add <capability>"; no "Add <station>" |
| 5.8 Real outputs | PRESENT (VERIFIED) | Triceps present on every Push/Upper, no pullover on Push at gym, goals differ, monotonic (see F-list) |
| 6 Sets/reps/rest/warm-up | PARTIAL | Table matches for Build Muscle; goals add their own (better); <=30 min rest x0.75 not the spec numbers; ramps start at 30 kg not 15 kg |
| 7 Progression (tree) | PRESENT | Steps 1-7 all present (`progression.ts:38-106`) plus estimate/transfer/easy-jump/added-load |
| 7 Too-much feedback | PRESENT | `progression.ts:110-114` |
| 7 Comeback | PRESENT, improved | Scaled 5/10/20 % by gap length (`progression.ts:114-122`) (P7 fixed) |
| 7 Travel rack (hotel) | PARTIAL | Hotel dumbbell list applies (`kit.ts:5-9`); no "rack-top +1 rep" basis (holds at max reps) |
| 7 Increments | PARTIAL | BB 2.5, DB 2 (spec 2.5), KB 4, Machine 5, Cable 2.5 (`kit.ts:26-44`); lb users get 5/10 lb |
| 8 Today-only length | DIFFERENT-BY-DESIGN | `todayMinutes` regenerates at that length (`store.ts:64`); no `adaptWorkout` trim path |
| 8 Today-only setup | PARTIAL | home/hotel/bodyweight present; no bands |
| 8 Described day (sore areas, free text) | MISSING | No avoid/focus input anywhere in `generateWorkout` or `GenInput` |
| 8 Switch day | PARTIAL | `skipDay`, `jumpTo` (`store.ts:67,138`); no presets or body-part day |
| 9.1 Start | PRESENT | `store.ts:69-76` (pairs/extras copied) |
| 9.2 Log set, carry-forward, rest clock | PRESENT | `store.ts:81-93`; rest clock in `ui/Session.tsx:96` (UNVERIFIED in browser) |
| 9.3 Edit/add/remove sets | PARTIAL | add/remove present; no "set all remaining to..." |
| 9.4 Skip exercise | PRESENT | `store.ts:107` |
| 9.5 Swap | PARTIAL | Ranked replacements present (`generator.ts:228`); **a swapped lift can still earn a progression step and the old half stays paired** (VERIFIED, see T-0100) |
| 9.6 Idle | PARTIAL | 6 h / midnight auto-save without advancing (`store.ts:140-147`) present; the 10 min "suspended" state is missing |
| 9.7 Finish/early finish/cancel | PRESENT | `store.ts:129-136` |
| 9.8 Feedback | PRESENT | `ui/Session.tsx:130`, used by `progression.ts:110` |
| 9.9 Notes | PRESENT | 120 chars, shown next time (`store.ts:110`, `stats.ts:109`, `ui/Today.tsx:108`) |
| 9.10 PR line | PARTIAL | `pr.ts` + `ui/Today.tsx:107`; no deload/pull-back exclusion |
| 9 recap, streak, weekly review, body log | PRESENT | `stats.ts:80`, `review.ts`, `store.ts:148`; recap UI UNVERIFIED |
| Appendix B constants | PARTIAL | see "Appendix B" below |

Counts of the 39 rows above: PRESENT 13, PARTIAL 20, MISSING 1, DIFFERENT-BY-DESIGN 5. The one MISSING is the described day (section 8); the load-limit check in Appendix B is also missing but is trivial.

## Flaws F1-F10, P1-P8, T1-T3, A1-A6

| Flaw | Status | Evidence |
|---|---|---|
| F1 no variety | FIXED (VERIFIED) | Seed is `block`/`occurrence` of this day in history, not date (`generator.ts:59,83-85`); mains hold 4 sessions then rotate, accessories rotate and avoid the last 3 sessions (`generator.ts:62`). Ran 8 weeks of Upper A: lead flips from machine-chest-press to barbell-bench-press at session 5, accessories change weekly. Note: with **empty history** the result is identical on any date (VERIFIED), which is by design |
| F2 no recovery/volume in selection | PARTIAL (VERIFIED by reading) | `weeklyVolume` primary 1 / secondary 0.5 (`stats.ts:53`) feeds accessory score and drop order only (`generator.ts:69,143`); targets are flat 8/12/14 by experience, not by goal/muscle (`stats.ts:67`); recovery (`recovery.ts`) is not used by selection; slot sizes never change with deficits. See T-0104 |
| F3 two schedules | FIXED | One cursor + weekdays (`schedule.ts:19-39`); reminders use `trainingDays` (`ics.ts:11`) |
| F4 goals do nothing | FIXED (VERIFIED) | `goals.ts:7-12` per-goal sets/reps/rest; test `generator.test.ts:90`; ran Lose Fat: lead 4x10, compounds 3x12, same exercise count as Build Muscle; Lose Fat also gets finisher + cool-down (`extras.ts:23`) |
| F5 non-monotonic fitting | FIXED (VERIFIED) | One ladder at all lengths (`generator.ts:147-180`). Ran every experience x split x slot x [20,30,45,60,90]: 0 decreases. Beginner home Push is 5/6/6 exercises at 30/45/60 |
| F6 secondary-pattern coverage | FIXED (VERIFIED) | Specs name `muscles`+`patterns` of the primary (`plan.ts:25`); catalog has a single `muscle` field plus `secondary` used for volume only (`types.ts:20-34`). Every Push/Upper day has a Triceps exercise at 60 min (`generator.test.ts:36`) |
| F7 tagging errors | MOSTLY FIXED | Flyes are `chest_fly` (`exercises.ts:35`, test `features.test.ts:186`), upright rows have `upright_row` and never fill a pull slot (test `features.test.ts:192`), `plyometric` removed, delts split into Side/Rear. STILL PRESENT: bent-arm pullovers are `chest_fly` on Chest so they can appear as the chest accessory on Push (VERIFIED: 2 of 24 home-dumbbell Push sessions, 0 of 24 at the gym, niche tier mitigates); knee_extension has 2 exercises, knee_flexion 4; no traps/forearms/adductors/lower back/obliques |
| F8 accessory quality | PARTIAL (VERIFIED) | `tier` staple/variant/niche scores 30/18/6 (`generator.ts:48`). But the hash noise is up to 20 points on stable slots and the lead bonus is only +10 for a barbell, so a **machine chest press led Upper A for 4 sessions with barbell and rack available** (VERIFIED). No per-exercise effectiveness score. See T-0101 |
| F9 slot templates | FIXED | `plan.ts:25-116` |
| F10 `muscles[0]` counting | FIXED | Single explicit `muscle` field; no list order dependence (`types.ts:22`) |
| P1 starting weight | FIXED (VERIFIED) | `startingEstimate` from bodyweight x ratio x experience (`progression.ts:19-24`), test `generator.test.ts:123` |
| P2 variant transfer | FIXED | `familyTransfer` (`stats.ts:39`) and cross-setup transfer (`progression.ts:40-48`), test `generator.test.ts:141`. Not applied to bodyweight families |
| P3 no RIR | PARTIAL | RIR input per set (`ui/Session.tsx:89`, `types.ts:62`); progression reads only the **last set** RIR >= 3 for an early load jump (`progression.ts:78,88`). No target RIR, no RIR 0 / grind handling, no use of RIR on other sets. See T-0103 |
| P4 brittle double progression | STILL PRESENT (partly mitigated) | Planned deload every 6th week from `startedOn` (`generator.ts:41`), stall after 2 unfinished sessions (`progression.ts:64-69`) unchanged; a time-trimmed session still counts as unfinished; no top-set/back-off. Left out of the cards on purpose (needs a design decision) |
| P5 bodyweight progression | PARTIAL | `added-load` basis adds a flat 2.5 kg (`progression.ts:101-103`), test `generator.test.ts:149`. No harder-variant ladder (incline push-up to push-up...) |
| P6 load steps | PARTIAL | Plate calculator exists (`plates.ts`), pound steps are 5/10 lb (`kit.ts:26-44`), dumbbell list supported; machine 5 kg, no per-equipment inventories, hotel rack hardcoded (`kit.ts:5`) |
| P7 blunt comeback | FIXED (VERIFIED) | 5/10/20 % by gap (`progression.ts:118`), test `generator.test.ts:135` |
| P8 range churn by role | STILL PRESENT (mitigated) | Lead 4-6 vs compound 6-10 (`goals.ts:8`); a lift that changes role is re-set from its e1RM instead of churning (`progression.ts:83-86`); leads hold 4-session blocks |
| T1 fixed time constants | STILL PRESENT | `time.ts:1-3`: 35 s/set, 75 s transition, fixed warm-up; logged `startedAt`/`endedAt` never calibrate. See T-0105 |
| T2 supersets only / no circuits | PARTIAL | Supersets present; Lose Fat / fat-loss plan adds a finisher and mobility cool-down (`extras.ts`); no circuits, dropsets, EMOM. Left out |
| T3 bands, timed holds | STILL PRESENT | Setup has no bands (`types.ts:41`); `hold` only on plank (`exercises.ts:120`). Left out |
| A1 patch-layer complexity | NOT APPLICABLE | `src/lib` is ~1.9k lines; the generator is 240 lines with no issue-number patches |
| A2 leftover fixture | NOT APPLICABLE | No `flagship.ts`; `grep` for it finds nothing |
| A3 two exercise lists | FIXED by omission | One catalog; there is no 670-row library or exercise search. Whether a search/log-any-exercise feature is wanted is a product question, not an engine defect |
| A4 "no server" not true | DIFFERENT-BY-DESIGN | `api/sync.ts` + Turso optional sync exists on purpose (`CONSTRAINTS.md`) |
| A5 storage | PARTIAL | Cloud sync + merge exist (`merge.ts`); history still grows unbounded in one localStorage blob. A completed record is ~3 KB (VERIFIED), so ~1,600 sessions fit in 5 MB (about 8 years at 4/week): not urgent. Left out |
| A6 performance | FIXED (VERIFIED) | Test asserts < 25 ms per generation (`store.test.ts:97`); Plan screen does not regenerate every day (READ of `ui/Plan.tsx`, UNVERIFIED in browser) |

Tally (27 flaws): FIXED 12 (F1, F3, F4, F5, F6, F9, F10, P1, P2, P7, A6, A3), MOSTLY FIXED 1 (F7), PARTIAL 7 (F2, F8, P3, P5, P6, T2, A5), STILL PRESENT 4 (P4, P8, T1, T3), NOT APPLICABLE 2 (A1, A2), DIFFERENT-BY-DESIGN 1 (A4).

## Catalog (VERIFIED by script)

- WorkStep: 188 exercises, 188 unique ids. Spec: 190.
- Exact id matches: 117 of 190. 73 spec ids are absent from WorkStep, 71 WorkStep ids are not in the spec. Most of the 73
  are renames or de-duplicated near-variants (examples: `crunches`/`crunch`, `three-quarter-sit-up`/`3-4-sit-up`,
  `smith-machine-calf-raise`/`smith-calf-raise`, `lateral-raise`/`dumbbell-lateral-raise`). The name-by-name mapping was
  not done; it is UNVERIFIED which of the 73 are real drops rather than renames. Candidates that look like real drops:
  `lunge-pass-through`, `cable-chest-press`, `one-arm-long-bar-row`, `shotgun-row`, `kneeling-high-pulley-row`
  (and its single-arm form). Cheaper to ignore: none of them blocks a lifter.
- WorkStep ids that are additions with no spec counterpart include `assisted-pull-up`, `machine-row`,
  `chest-supported-dumbbell-row`, `inverted-row`, `concentration-curl`, `pike-push-up`, `pec-deck`, `triceps-dip`.
- Equipment, WorkStep vs spec: Dumbbell 45/51, Barbell 34/35, Cable 32/35, Bodyweight 34/30, Machine 29/21, Kettlebell 14/18.
- Primary muscle (different taxonomy): Chest 27 (spec 27), Back 22 (32), Shoulders 16 + Side Delts 10 + Rear Delts 11 (spec Shoulders 30),
  Triceps 21 (20), Biceps 16 (17), Quads 22 (22), Hamstrings 12 (12), Glutes 9 (9), Calves 10 (9), Core 12 (12).
  Back is the one clearly thinner group: 22 vs 32.
- Pattern: horizontal_push 17 (spec 30), incline_push 5 (new), chest_fly 7 (new), vertical_push 16 (15), lateral_raise 5 (new),
  rear_delt 11 (new), upright_row 5 (new), elbow_extension 19 (16), elbow_flexion 16 (16), vertical_pull 9 (7), horizontal_pull 13 (23),
  squat 11 (12), lunge 10 (11), hinge 10 (11), hip_extension 6 (6), knee_extension 2 (2), knee_flexion 4 (3), calf_raise 10 (9),
  core_flexion 9 (9), core_stability 3 (3). No `pullover`, `shoulder_abduction`, `plyometric` patterns.
- Tiers: staple 37, variant 66, niche 85. 95 compound. 47 families. 34 bodyweight rows with `bw = 0`.
- Every pattern named by a slot template has at least one exercise (VERIFIED: no empty pattern).

## Appendix B constants

| Constant | Spec | WorkStep | Status |
|---|---|---|---|
| MAX_EXERCISES | 6/8/8 | 6/8/8, +1 at >=75 min (`time.ts:12`) | PRESENT |
| MIN_EXERCISES | 3 | 3 (`generator.ts:162`) | PRESENT |
| Per-muscle cap | 2 (3 for focus) | slot templates | DIFFERENT-BY-DESIGN |
| Short session | < 45 min, 3 sets | non-lead capped 3 at all lengths (`generator.ts:159`) | DIFFERENT-BY-DESIGN |
| Work / transition | 35 / 90 | 35 / 75 (`time.ts:1-2`) | DIFFERENT (undocumented) |
| Warm-up | 300 / 180 | 300 / 180 (`time.ts:3`) | PRESENT |
| Rest lead/strength/compound/iso/core | 150/180/120/75/60 | 150/180/120/75/60 for Build Muscle/Get Stronger (`goals.ts:8-9`) | PRESENT |
| Rest at <=30 min | 120/150/90/60/45 | all x0.75 (`goals.ts:29`) | DIFFERENT |
| Rep ranges | see 6 | match for Build Muscle; goal-specific others | PRESENT |
| DB/KB lead | 6-10, strength 5-8 | `goals.ts:25` | PRESENT |
| Increments (kg) | BB 2.5, DB 2.5, KB 4, Machine 5, Cable 2.5 | DB 2 | DIFFERENT (minor) |
| lb grid | 5 lb | 5 lb / 10 lb machines, kettlebells | DIFFERENT |
| Stall | 2 sessions | 2 sessions (`progression.ts:64-69`) | PRESENT |
| Comeback | gap > max(2 x median, 14 d) | same threshold, scaled step | PRESENT |
| Recovery | 48 h (body map 72 h) | 48 h | PRESENT |
| Supersets | Int/Adv, <=45 min, 30 s | same (`generator.ts:151`, `supersets.ts:4`) | PRESENT |
| Ramp sets | 50% x 8, 75% x 3, none under 15 kg | same rows, none under 30 kg (`warmup.ts:7`) | PARTIAL |
| Idle | suspend 10 min, expire 6 h/midnight | expire only | PARTIAL |
| Load limit | 2000 kg / 1000 reps | no limit check anywhere (READ) | MISSING |
| Hotel rack | 10, 15, 18, 22, 25 | same (`kit.ts:5`) | PRESENT |
| Streak keep | days >= daysPerWeek - 1 | same, minimum 1 (`stats.ts:87`) | PRESENT |

## Real defects found beyond the spec's list (VERIFIED unless noted)

1. **Swap earns a progression step** (spec 9.5 says it never should). `store.ts:115-121` truncates the old half's `planned`
   to the done sets, and the new half's `planned` to the owed sets, so both look "finished" to `prescribe`. Ran it: 1 of 3
   sets done at top reps, swap, finish: the old half is next prescribed `load-increase`. Also the old half keeps its `pair`
   id when the other half is gone/replaced (READ). This is T-0100.
2. **Existing tests run in a deload week** (see Baseline). Normal-week set counts are untested. T-0102.
3. **Long sessions waste time**: Intermediate Upper A at 75 and 90 minutes plans 66 minutes (lead 5 sets, everything else 3,
   no extra set, no third exercise), because the cap is 8 exercises and sets never exceed 3. T-0102.
4. **A machine can lead** an Intermediate gym day when a barbell is available (F8 above). T-0101.

## What is solid and should not be touched

Cursor sequencing, immutable planned/performed split, carry-forward, per-setup history, capability model with honest
ready/limited/infeasible reporting, monotonic fitting, tier-based accessory choice, weekly deload, family transfer, estimates.
All have tests or were VERIFIED by running.
