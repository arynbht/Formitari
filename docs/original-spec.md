# Workout generator: replication spec, with gaps and flaws

Reference document supplied by the owner (2026-12-08). Reverse-engineered from `fitbod-main.zip` (the
source repo called itself "Home Strength": a Fitbod-style, local-first strength app, React 19 + TypeScript +
Vite). It describes the logic to rebuild (data model, setup, catalog, split and sequencing, generator,
prescriptions, progression, today-only changes, in-session flow) and what is broken or missing there.
"#123" references are the source repo's issue numbers. File paths below are the SOURCE repo's, not WorkStep's.
Appendix A in this copy lists exercise ids only; the full 190-row table (muscles, equipment, pattern,
secondary patterns, needs, stations) stays with the owner and is summarised in section 3 and flaw F7.

## 0. Map of the source code that matters

| Concern | Source files |
|---|---|
| Domain types | `src/types.ts` |
| Exercise catalog (190) | `src/data/exercises.ts` |
| Equipment to capabilities | `src/lib/capabilities.ts`, `src/data/gymItems.ts` |
| Splits + workout generator | `src/lib/generator.ts` |
| Day coverage requirements + Ready/Limited | `src/lib/feasibility.ts` |
| Sets / reps / rest / progression | `src/lib/progression.ts`, `src/lib/sessionTime.ts` |
| Plan sequence (slot cursor, skips, revisions) | `src/lib/sequence.ts`, `src/lib/switchDay.ts` |
| Today-only changes | `src/lib/adapt.ts`, `constraints.ts`, `todayTalk.ts`, `planToday.ts`, `areas.ts` |
| Live numbers shown | `src/lib/liveProgression.ts` |
| Logging, swap, skip, finish, idle expiry | `src/lib/session.ts`, `src/lib/replacements.ts` |
| Supersets | `src/lib/supersets.ts` |
| Warm-up ramp sets | `src/lib/warmUp.ts` |
| Recovery "fresher day" offer | `src/lib/recovery.ts` |
| Weekly rotation strip (separate system) | `src/lib/weekRotation.ts`, `muscleStatus.ts` |
| Leftover fixture program | `src/data/flagship.ts` |
| Units / pound grid / weight steppers | `units.ts`, `lbGrid.ts`, `weightSteps.ts` |
| Stats: streak, weekly review, PR line, body log | `weeklyStreak.ts`, `weeklyReview.ts`, `prTarget.ts`, `bodyLog.ts` |
| Storage | `storage.ts`, `validate.ts` (localStorage, one JSON envelope) |

## 1. Domain model

### Taxonomies
- **MuscleGroup** (10): Chest, Back, Shoulders, Biceps, Triceps, Quads, Hamstrings, Glutes, Calves, Core. No rear/side
  delts, traps, forearms, adductors, abductors, lower back or obliques.
- **Equipment** (primary family, 6): Barbell, Dumbbell, Machine, Cable, Kettlebell, Bodyweight.
- **SupportEquipment** (6): Bench, Rack, Pull-up bar, Dip bars, Box, Ab wheel. Kept separate on purpose: owning
  dumbbells does not imply a bench, owning a barbell does not imply a rack.
- **Capability** (11): lower-cased union of the two lists minus Bodyweight. An exercise lists every capability it
  `needs`. A profile resolves to the set it can provide. `canPerform = needs subset of caps` (plus the station check).
- **MovementPattern** (19): horizontal_push, vertical_push, horizontal_pull, vertical_pull, squat, lunge, hinge,
  hip_extension, knee_extension, knee_flexion, calf_raise, elbow_flexion, elbow_extension, shoulder_abduction,
  shoulder_horizontal_abduction, core_flexion, core_stability, pullover, plyometric.
- **GymItemId** (24 stations, "My gym"): leg-press, leg-extension, leg-curl, hip-thrust-machine, calf-raise-machine,
  hack-squat, smith-machine, chest-press, pec-deck, shoulder-press-machine, lat-pulldown, seated-row,
  assisted-pull-up, cable-stack, cable-crossover, dumbbells, barbell, kettlebells, squat-rack, bench, pull-up-bar,
  dip-bars, box, ab-wheel. A machine/cable exercise may list `stations`; if the user saved a gym list the
  exercise is only usable when one of its stations is on it.

### Exercise
```ts
{ id, name,
  muscles: MuscleGroup[]          // ORDER MATTERS: muscles[0] is "primary" and drives almost everything
  equipment: Equipment,
  pattern: MovementPattern,       // primary pattern
  secondaryPatterns?: MovementPattern[],  // also counts for day coverage (flaw F6)
  needs: Capability[],
  stations?: GymItemId[],
  instructions: string }
```
Derived: **compound** = pattern in {h/v push, h/v pull, squat, lunge, hinge, hip_extension, pullover} AND
`muscles.length >= 2`. **canLead** = compound AND not Bodyweight AND not pullover AND not in `NEVER_LEAD`
(kettlebell-swing, dumbbell-pullover).

### Profile (the user setup)
```ts
{ goal: 'Build Muscle'|'Lose Fat'|'Get Stronger'|'General Fitness',
  experience: 'Beginner'|'Intermediate'|'Advanced',
  daysPerWeek: 2..6,
  equipment: Equipment[], support: SupportEquipment[],
  exclusions: string[],                        // exercise ids never to program
  loads: Partial<Record<Equipment, number[]>>, // owned loads in kg (UI only fills Dumbbell)
  name?, unit?: 'kg'|'lb', sessionMinutes?,    // default 35 if missing
  preferences?: Record<exerciseId, 'more'|'less'>,
  pairExercises?: boolean,                     // supersets, absent = on
  gymItems?: GymItemId[] }
```

### Workout records
- `PlannedSet {weight, reps}`: the prescription. Never mutated after the session starts.
- `PerformedSet {weight, reps, done, completedAt}`: starts as a copy of planned.
- `WorkoutExercise {exerciseId, name, planned[], performed[], originalPlannedSets?, swappedFrom?, skipped?, setup?, pair?, note?}`
- `WorkoutRecord {id, date, name, dayIndex, slotId?, slotSeq?, planRevision?, status: active|completed, completedEarly,
  endedAt, feedback?: 'too-much'|'about-right'|'too-little', durationMin, pause/rest timer fields, lastActiveAt, exercises[]}`
- Weights are ALWAYS stored in kg and converted for display. A timed hold stores its seconds in the `reps` field.

### AppState (one localStorage key)
`profile, plan: PlanDay[], history: WorkoutRecord[] (newest first), current (open workout), todayOverride,
planRevision, programCursor {revision, seq}, slotSkips[], weekPlan, bodyLog[], lastBackupAt, ...`

## 2. User setup / onboarding

Four steps:

| Step | Fields | Defaults |
|---|---|---|
| 1 | Name, units (lb/kg), goal (4 choices) | name "Athlete", lb, Build Muscle |
| 2 | Experience | Beginner |
| 3 | Days per week (2-6), session length (20/30/45/60) | 3 days, 45 min |
| 4 | "Where do you train?" Gym / Home, equipment chips, support chips, optional dumbbell list, optional "My gym" station list | Gym = every equipment and support item ticked. Home = Dumbbell only, no support. |

- The dumbbell list ("10, 15, 20") is only asked for at home with Dumbbell ticked; parsed in the chosen unit,
  stored in kg as `loads.Dumbbell`. A gym kit (barbell plus machine/cable, or any gym list with machine/cable)
  ignores stored loads entirely (`isGymKit` / `ownedLoads`).
- Exclusions and more/less preferences are set later, in the Library screen.
- Saving creates `plan = buildPlan(profile)`, `planRevision`, and a cursor at slot 0.
- Later edits: `updateProfile` starts a NEW plan revision (cursor resets to slot 0) only if the slot list changes
  (days per week). Goal, gear, minutes and loads change prescriptions but keep the cursor.
- The goal blurbs say "Lose fat: Higher reps" and "General fitness: Balanced". Neither is implemented (flaw F4).

## 3. Exercise catalog

190 planner exercises: 62 originals plus 128 added from free-exercise-db. Separately 670 free-exercise-db rows
can be searched and logged but are never used by the planner.

Counts: by equipment: Dumbbell 51, Barbell 35, Cable 35, Bodyweight 30, Machine 21, Kettlebell 18. By primary
muscle: Back 32, Shoulders 30, Chest 27, Quads 22, Triceps 20, Biceps 17, Hamstrings 12, Core 12, Calves 9,
Glutes 9. By pattern: horizontal_push 30, horizontal_pull 23, elbow_flexion 16, elbow_extension 16, vertical_push 15,
squat 12, hinge 11, lunge 11, calf_raise 9, core_flexion 9, shoulder_horizontal_abduction 9, vertical_pull 7,
hip_extension 6, shoulder_abduction 5, pullover 3, knee_flexion 3, core_stability 3, knee_extension 2, plyometric 0.

Rule tables:
- **INCOMPATIBLE_GROUPS**: near-duplicate variants that never share a day and are never offered as each other's swap
  (push-up / diamond / wide push-up; DB floor press / DB bench; deadlift / RDL / DB RDL; all overhead-press variants;
  goblet / KB goblet / bodyweight squat; the 4 upright rows; the barbell bench angle/grip variants; the Smith bench variants).
- **SAME_PRIMARY_GROUPS**: pull-up and chin-up count as the same primary for swaps.
- **ACCESSORY_ONLY**: `prone-y-t-w-raise`: never leads, never stands in for a main lift, can never be the only thing
  that keeps a day alive.
- Generator `NO_LOAD_BACK` = door-frame-row and prone-y-t-w-raise: allowed only when no loaded Back-primary row is available.
- Per-id overrides (brittle): `RANGE_BY_ID`: nordic-curl 3-6, kettlebell-swing 12-20, dumbbell-pullover 8-12,
  door-frame-row 10-15, prone-y-t-w-raise 12-20, deadlift 4-6. `HARD_BODYWEIGHT`: pull-up, chin-up, dip. `NEVER_LEAD`.
  `MAIN_LIFTS` (below). The only `holdSeconds` source is plank = 45 s.

## 4. Program structure

### 4.1 Splits by days per week (`SPLITS`; the first focus muscle is the day's lead muscle)

| Days | Slots (focus muscles) |
|---|---|
| 2 | Full Body A (Chest, Back, Quads, Hamstrings, Shoulders, Core), Full Body B (Back, Chest, Glutes, Hamstrings, Biceps, Triceps, Calves) |
| 3 | Push (Chest, Shoulders, Triceps), Pull (Back, Biceps, Core), Legs (Quads, Hamstrings, Glutes, Calves, Core) |
| 4 | Upper A, Lower A, Upper B, Lower B (Upper = Chest, Back, Shoulders, Biceps, Triceps; Lower = Quads/Hamstrings first, Glutes, Calves, Core) |
| 5 | Push, Pull, Legs, Upper, Lower |
| 6 | Push A, Pull A, Legs A, Push B (Shoulders first), Pull B, Legs B (Hamstrings first) |

### 4.2 Coverage requirements per day (keyed by day name)

| Day name prefix | Must cover |
|---|---|
| Push | Pressing (h/v push) + Triceps extension (elbow_extension) |
| Pull | Pulling (h/v pull) + Biceps curls (elbow_flexion) |
| Legs / Lower | Squat or lunge + Hip hinge (hinge/hip_extension) + Calf |
| Upper | Pressing + Pulling + Triceps extension |
| Full Body A | Pressing + Pulling + Squat + Hinge |
| Full Body B | Pressing + Pulling + Hinge |
| other (described days) | derived from focus muscles |

A requirement is met when ANY pattern of an exercise, primary or secondary, is in the family.

### 4.3 Sequencing: a cursor, not a calendar
- Slots cycle A, B, C, A... `programCursor.seq` only moves on an explicit finish with at least 1 done set
  (`advanceAfterFinish`) or an explicit skip (`skipCurrentSlot`, recorded in `slotSkips`, never as a workout).
  Dates passing do nothing.
- "Switch day" jumps forward N slots by recording N skips.
- A today-only "described day" has no slot link, so finishing it does not advance the plan.
- Changing days per week bumps `planRevision` and resets to slot 0.

### 4.4 Recovery "fresher day" offer
- A muscle is "recovering" if a completed session in the last 48 h worked it. "Worked" = the first 2 listed muscles;
  on a hinge, all listed muscles; a trailing Core never counts; arms only count when listed first.
- The offer only appears after the split order was already broken (a skip, or a described day, in the last 48 h).
  It then suggests the freshest day at most 2 slots ahead if the next day repeats its lead muscle or 2+ areas, and
  the alternative repeats at most half as many.
- It is an offer only. Recovery never feeds exercise selection.

### 4.5 Weekly rotation: a second, disconnected schedule
- Fixed Mon-Sun template `Upper, Lower, Rest, Upper, Lower, Full, Rest`. Monday swaps with Tuesday if last week ended
  on the same type. If Core hasn't been trained in 7+ days, the last Rest becomes "Abs". Today's soreness/focus input can
  retype today only.
- Used by the split screen, the Plan week strip and push reminders. It ignores `daysPerWeek` and the real split (flaw F3).

## 5. Workout generation (`generateWorkout`)

Inputs: `profile, day {name, focus, everyMuscle?}, dayIndex, history, targetCountOverride?, setup`.
Output: ordered `WorkoutExercise[]` with planned sets, plus `feasibility` and `targetCount`.

### 5.1 Constants
- `MAX_EXERCISES`: Beginner 6, Intermediate 8, Advanced 8. `MIN_EXERCISES` = 3.
- Per-muscle cap (counted by `muscles[0]` only): 2 exercises. A third is allowed for a focus muscle when the session
  is 45+ min AND (Advanced, or Intermediate at 60+ min); it must be a new movement, loaded where the kit allows, and
  only fills leftover time.
- Per-pattern cap: normally 1 per pattern in the main passes, up to 2 in the "variation" pass. Core patterns: max 1.
- Pull day (focus[0] = Back): max one curl.
- Split days whose focus has Core after other muscles (Pull, Legs, Lower...): core capped to 1 exercise x at most 3
  sets. A second core pick is replaced by another exercise for the day's first muscle.
- **MAIN_LIFTS** ranking (best first per pattern): back-squat, front-squat, leg-press, goblet-squat,
  kettlebell-goblet-squat, deadlift, romanian-deadlift, hip-thrust, barbell-bench-press, incline-dumbbell-press,
  dumbbell-bench-press, machine-chest-press, dumbbell-floor-press, push-up, overhead-press, dumbbell-shoulder-press,
  arnold-press, barbell-row, pull-up, seated-cable-row, lat-pulldown, dumbbell-row, chin-up. Beginners get RDL ranked
  before deadlift. Everything else is an "accessory" ordered by a seeded hash.

### 5.2 Selection (`selectExercises`)
1. **Eligible pool** = `canPerform` (needs + stations) AND not excluded AND relevant to the day. Relevant means
   `muscles[0]` in `day.focus`. Any hinge is relevant only on days that require Hinge. A `'more'`-preferred exercise is
   also allowed if its primary is in focus. Special gates: pullovers only when the day needs a vertical pull and the kit
   has none, or as a chest accessory on a Chest day; no-load back moves only when no loaded row exists.
2. **Ordering**: `seededOrder(pool, seed = 7 + dayIndex*13)` (stable FNV-style hash per seed and id; no date, week or
   history input, so the same slot gives the same order forever). Then a stable sort by preference (more=0, neutral=1,
   less=2), then MAIN_LIFTS rank. `compoundFirst` re-sorts by muscle count (desc), then main pattern before accessory.
   Repeat-day rule (non-beginners): if an earlier slot this week has the same requirement set (Lower B after Lower A),
   each movement's #1 main lift is swapped for its #2 (deadlift to RDL, back squat to front squat).
3. **Passes**: Pass 1 cover requirements (best = multi-muscle first, then preference, then, for a described day, a muscle
   not yet trained, then MAIN_LIFTS rank, then focus order). Pass 1a: `'more'` exercises claim slots. Pass 1b: each focus
   muscle without an exercise gets one. Pass 2: fill with `compoundFirst`, new patterns only. Pass 3 ("variation"): fill
   allowing a 2nd of a pattern (subject to the per-muscle cap). Pass 4: swap out the extra core on capped days. Pass 5:
   collect "thirds" separately. Stop at `target` (= MAX_EXERCISES or an override).
4. **Infeasible** if the day has requirements and none are covered, or the only non-core work is accessory-only. The result
   is then empty and the session can't start.

### 5.3 Lead and order
- Lead = among `canLead` picks: barbell first, lunge last, then earliest focus muscle (`pickLead`).
- Cut priority (what goes first when time is short): lead (kept), then the first compound of each movement, then everything
  else. Within a tier, earliest focus muscle wins.
- Run order: lead, compounds (barbell squat/hinge, then other barbell, then non-barbell, then lunges), isolation, core.
  An accessory-only move is never first.

### 5.4 Prescriptions
`prescribeExercise(...)` gives sets, reps and weight (sections 6 and 7). Rests come from `restSecondsFor` (section 6).

### 5.5 Fitting to session length (`sessionTime.ts`)
```
exerciseSeconds(sets, rest) = sets*35 + (sets-1)*rest + 90      // 35 s/set work, 90 s transition
sessionSeconds = warmUp (300 s; 180 s if 30 min or less) + sum of exerciseSeconds
```
**Under 45 min** (`fitSets`): (1) cap every movement at 3 sets; if over budget drop all to their floor (2 sets; 1 for
holds; lead 3, or 2 under 30 min). (2) Still over: drop whole movements from the end, never a "held" one (the lead or a
requirement's only cover) and never below 3 exercises; a day that pulls keeps at most 2 presses. (3) Hand sets back
round-robin while it fits, never above the lead's count.

**45 min and over**: (1) drop whole exercises from the end (not held) while over budget, down to 3 exercises. (2) Then thin
sets from the end (floor 2, lead 3). (3) Then, if still over when rounded to minutes, take the last ones to 1 set. (4) If every
candidate is used and at least one more exercise's time (a 3-set isolation, about 6 min) remains, add a 4th set in priority
order, lead first; core is capped at 3. (5) Add "thirds" only if they fit.

`targetCount` (used for "Limited: 4 of 6") is recomputed against what an unrestricted kit could hold. A gap is only reported
when gear or exclusions caused it.

### 5.6 Supersets
- On for Intermediate/Advanced, `pairExercises !== false`, session 45 min or less. Beginners never.
- Generator: only isolation-tier neighbours get paired. The lead never pairs. Barbell squat/hinge never pair. A pair must work
  different regions and share no muscle.
- Pair time = 90 s transition + per round (A work + 30 s switch + B work) + the longer of the two rests between rounds.
- Pairs are written onto the record at start (`pair: n`). Swapping or skipping one half unpairs both.

### 5.7 Feasibility output
- `infeasible`: nothing selected ("Not enough equipment").
- `limited`: a requirement is unmet; or fewer than target; or a focus muscle has no performable exercise at all. The reason names the gap.
- `ok`: "Full session".
- `alternatives` (max 5), never auto-applied: "Allow X" (an excluded exercise that would fill a gap); "Add <station>" (a gym
  item that unlocks the gap); "Add <capability>" (a single missing capability that unlocks at least one relevant exercise).

### 5.8 Real outputs (source repo, empty history)
```
Gym, Intermediate, Build Muscle, 4 days, 60 min
 Upper A [ok] barbell-bench-press 5x6, barbell-row 3x8, overhead-press 3x8, chin-up 3x8, face-pull 3x14,
              cable-seated-lateral-raise 3x12, overhead-cable-curl 3x12          <- no triceps isolation
 Lower A [ok] back-squat 5x6, deadlift 3x6, hip-thrust 3x8, lunge-pass-through 3x8, leg-extension 3x12,
              rocking-standing-calf-raise 3x14, hanging-leg-raise 3x12
 Lower B [ok] romanian-deadlift 5x6, front-squat 3x8, hip-thrust 3x8, lunge-pass-through 3x8, ...
Same profile, goal = Lose Fat -> no heavy lead, compounds 4 sets, one FEWER exercise; no higher reps.
Home, dumbbells + bench, Beginner, 3 days
 Push 30 min: incline-DB-press 3, bent-arm-pullover 3, DB-shoulder-press 2, DB-upright-row 2, DB-triceps-ext 2
 Push 45 min: incline-DB-press 4, bent-arm-pullover 4, DB-shoulder-press 4      <- 3 exercises, fewer than at 30 min
 Push 60 min: + upright row 4, triceps ext 3
Bodyweight only, 30 min
 Push [limited] push-up, incline-push-up-wide, body-tricep-press   (no shoulder work possible)
 Pull [limited] door-frame-row, prone-y-t-w-raise, russian-twist   (no bar: no vertical pull, no biceps)
Gym, Advanced, Get Stronger, 6 days, 45 min
 Push A [ok] bench 5x5, OHP 3x8, upright-barbell-row 3x8, bent-arm-pullover 3x8  <- no triceps, pullover on Push
```

## 6. Sets, reps, rest (`roleTarget`, `sessionTime.ts`)

"Heavy" = experience is not Beginner AND goal in {Build Muscle, Get Stronger}.

| Role | Sets | Rep range |
|---|---|---|
| Lead, heavy, Build Muscle | 5 | 4-6 (barbell/machine/cable), 6-10 (DB/KB) |
| Lead, heavy, Get Stronger | 5 | 3-5, 5-8 (DB/KB) |
| Lead, Beginner | 4 | 8-10 |
| Lead otherwise (Int/Adv + Lose Fat/General) | 4 | compound 6-10 |
| Other compound | 3 behind a heavy lead, else 4 | 6-10 |
| Isolation | 3 | 10-15 |
| Small-muscle isolation (calf, rear delt) | 3 | 12-20 |
| Bodyweight limb moves (not pull-up/chin-up/dip) | as above | 10-20 |
| Core | 3 | 10-15 (plank: 45 s hold) |
| Per-id overrides | | see section 3 |

First-time target reps = `catalogMin + 2`, clamped to the role range.

**Rest** (s): lead 150 (Get Stronger 180), compound 120, isolation 75, core 60. At 30 min or less: 120/150/90/60/45.

**Warm-up**: a general 5 min (3 min if 30 or less) is counted in time. Every heavy compound that hasn't started gets 2 ramp rows:
50% x 8 and 75% x 3 of the working load, rounded to rack/plate steps, with the empty bar (20 kg / 45 lb) as the floor. No ramps
under 15 kg / 30 lb. Ramp rows are not stored.

## 7. Progression (`prescribeExercise` / `prescribeOn`)

Pure double progression, judged on the most recent completed session of that exact exercise id on the same setup (home vs
hotel/bodyweight/bands are tracked separately; a today-only setup falls back to the more recent of its own and home's history).

Decision tree (`last` = that previous session; `done` = sets marked done):
1. No history: weight 0 (user enters it), reps = catalogMin+2. Basis `first-time`.
2. History but 0 done sets: repeat last planned weight/reps (`repeat`).
3. Unfinished (done < required sets, where the required count survives swaps): repeat planned weight and reps. If the last plan
   was 0 kg, the logged weight becomes the baseline. If this is the 2nd+ unfinished session in a row at the same load: step down
   one increment, reps = min (`stalled`).
4. Finished but sets at different loads: hold at the lowest load, reps = lowest (`mixed-load`).
5. Same role, and the range moved above the last planned reps: Epley-estimate a lighter load for the new min (`range-reset`).
6. Lowest set's reps below range max: same load, reps = lowest+1 (`rep-increase`).
7. All sets at max: Dumbbell/Kettlebell with no owned rack, or lifted above it: "use your next one up", the user picks
   (`go-heavier`). Else next load: the owned list's next value (at least half a step up), or weight + increment rounded to the grid
   (pound users with no rack use a 5 lb grid); reps reset to min (`load-increase`). No heavier load exists (bodyweight, rack top,
   2000 kg limit): hold at max reps (`hold`).

Post-adjustments, in order:
- **Too-much feedback**: if the last workout was marked "too much" and the basis was a hold/climb: step down one increment from its
  working weight, reps = min (`deload`).
- **Comeback**: if days since last session > max(2 x median of the last (up to 6) gaps, 14 days): step down one increment, reps = min
  (`comeback`). Never applies to bodyweight.
- **Travel rack**: the load is capped to the closest rack weight at or under the target. At the rack top: +1 rep up to max (`rack-top`).

Default increments (kg): Barbell 2.5, Dumbbell 2.5, Kettlebell 4, Machine 5, Cable 2.5, Bodyweight 0. With an owned list, the
increment is the smallest gap in it. Every basis has a one-line explanation (`describePrescription`) and a short coach line
(`coachLine`); copy those for the "why this number" feature.

## 8. Today-only changes (never mutate the saved plan)

Stored as `todayOverride {date, minutes, equipment(choice), focus?, skip?}`; applies only on its calendar date.
- **Length** (15/20/30/45/60/90, clamped 10-120): longer: rebuild the day at that length. Shorter and under 45: rebuild at that length.
  Shorter and 45+: `adaptWorkout` trims the saved day: drop "thirds", then all to floor, then drop whole movements (isolation, then
  compounds, lead last), then refill round-robin.
- **Setup**: home (saved kit) / hotel (`Dumbbell + Bench`, rack 10, 15, 18, 22, 25 kg) / bodyweight / bands. Bands has no catalog
  exercises so it behaves like bodyweight. A non-home setup rebuilds the day from that kit's own pool.
- **Described day** ("Tell me about today"): four questions (time, sore areas, what to train, gear), or free text parsed by a regex
  keyword parser (areas, sore/skip words, minutes, "dumbbells only", spoken numbers). Any pain mention stops the build (with a "check
  with a doctor/physio" line); "it's only soreness" overrides that. Areas: Chest, Back, Shoulders, Arms, Legs, Core. The result is a
  generated day with `focus = train - skip` and `everyMuscle = true`. Exercises that work a skipped muscle are excluded. It doesn't
  advance the plan.
- **Switch day**: pick any later slot (records skips), or a preset (Upper/Lower/Push/Pull/Full body) or body parts (a described day).

## 9. In-session flow

1. **Start**: copy the day's exercises (planned + identical performed), write the superset pairs, link to the slot.
2. **Log set**: `done = true`, stamp `completedAt`, start the rest clock (role rest, or 30 s switch inside a superset round).
   Carry-forward: a logged load fills later sets that have no load; a changed rep count fills later sets still at planned reps. Sets
   the user edited keep their own values.
3. **Edit / add / remove sets**, "set all remaining to...", undo carry, correct history afterwards.
4. **Skip exercise**: pending sets are set aside, never marked done. Unskip restores exactly those sets.
5. **Swap** (top 5 replacements): same primary muscle, performable, not excluded, not already in the day, not incompatible with it,
   within pattern caps. Score: same pattern +4, shares any pattern +2, +1 per shared muscle, same equipment +1. Done sets stay with
   the old exercise; the replacement inherits only the owed pending sets (`swappedFrom`). Both halves keep the original required set
   count, so a swap never earns a progression step.
6. **Idle**: 10 min without a real action: "suspended". 6 h idle, or past local midnight: auto-saved to history (early finish)
   without advancing the plan.
7. **Finish** (or finish early, or cancel): goes into history as `completed`; the cursor advances once if at least 1 set was done.
8. **Feedback** after finish: too much / about right / too little. Only "too much" affects anything (section 7 deload).
9. **Notes**: per exercise, max 120 chars, shown the next time that exercise comes up.
10. **PR line**: "Log 50 x 6 to beat your PR by 1 rep" only when the next set beats the best ever (heaviest load, then reps) and it wasn't a
    deload or a soreness/time pull-back.

After the workout: recap (per-exercise target vs done vs next target, one highlight). Charts use the best completed set per session.
Weekly streak: a week is kept when trained days >= daysPerWeek - 1. A Sunday weekly review covers sessions, sets, PRs, and a "high
volume" flag when sets reach 1.2 x the 4-week average. A body weight/measurement log is kept too.

## 10. GAPS AND FLAWS (in the source repo; ordered by how much they matter)

### A. Generation quality
- **F1. Workouts never vary.** Seed is `7 + dayIndex*13`; no date, week or history. "Push" is the same exercises forever. Only variation:
  Upper/Lower A/B second-choice swap (non-beginners) and manual more/less. Fix: a variety term (penalise exercises done in the last N
  sessions of this slot), or rotate main lifts by mesocycle (stable 4-6 weeks) and accessories weekly.
- **F2. No recovery or fatigue model in selection.** Recovery is a binary 48 h flag used only to offer switching days, only after the
  order is already broken. Secondary muscles don't count toward fatigue. No per-muscle weekly volume tracking ("10-20 hard sets a muscle
  is the guide, not enforced"). Fix: weekly hard sets per muscle (primary 1, secondary 0.5) with a target band per goal/experience; pick
  focus and size each slot from muscles furthest below target and most recovered.
- **F3. Two schedules that disagree.** Generation uses `SPLITS[daysPerWeek]` + slot cursor; the week strip, split screen and push
  reminders use `weekRotation.BASE_WEEK` (5 training days, Upper/Lower/Full/Abs), ignoring `daysPerWeek`. A 3-day PPL user sees an
  Upper/Lower week with 5 training days. Fix: one scheduler (calendar-based or cursor-based, week view derived from it).
- **F4. Two goals do nothing.** "Lose Fat" and "General Fitness" are never read by any logic; they produce the same program as each
  other; the "Higher reps" blurb is false; Lose Fat even gets fewer exercises. Fix: each goal gets its own rep ranges, rest, set counts,
  density (supersets/circuits), optional conditioning finishers.
- **F5. Session length fitting is non-monotonic.** At 45+ min the generator drops whole exercises before thinning sets. Beginner home
  Push: 5 exercises at 30 min but 3 at 45 min. Fix: one fitting algorithm for every length: floor everything first, drop movements last,
  hand sets back.
- **F6. "Covered" through secondary patterns.** Bench press has secondary `elbow_extension`, so Push/Upper days with zero direct triceps
  work report Ready. Same for biceps via rows. Fix: coverage counts the primary pattern only; secondary patterns feed fatigue/volume at a fraction.
- **F7. Catalog tagging errors leak into selection.** All flyes are tagged `horizontal_push` (they count as presses, satisfy "Pressing",
  eat the press cap). Upright rows are `horizontal_pull` with Shoulders primary (satisfy "Pulling" on Upper; appear as the shoulder move on
  Push). Bent-arm pullovers land on Push days as chest work. `plyometric` has zero exercises; only 2 knee-extension, 3 knee-flexion, 7
  vertical pulls. Muscle taxonomy too coarse: no side/rear delt split (lateral raises compete with overhead presses for the Shoulders cap),
  no traps, forearms, adductors, abductors or lower back. Fix: add patterns `chest_fly`, `shoulder_raise`/`upright_row`; split Shoulders
  into front/side/rear; audit every row.
- **F8. Accessory choice is random-quality.** Only main lifts are ranked; accessories come from a hash over 190 variants (you get
  lunge-pass-through, rocking-standing-calf-raise, cable-seated-lateral-raise over staples); lateral raises are rarely chosen because
  `compoundFirst` sorts by muscle count. Fix: `tier` (staple/variant/niche) and an effectiveness score per exercise, rank by it, then variety.
- **F9. No slot templates.** A day's contents emerge from caps and passes plus about 15 id-specific special cases. A draft
  (`docs/specs/slot-based-selection.md`) proposes ordered slot templates (e.g. Push = chest compound, shoulder compound, triceps isolation,
  lateral/rear delt, chest second) and was never built. Recommendation: do this from day 1.
- **F10. Per-muscle counting uses `muscles[0]` only.** Caps, coverage, "worked" and swaps hinge on list order, so a mis-ordered tag
  silently changes programming.

### B. Progression
- **P1. No starting-weight estimate.** First time = 0 kg. Fix: estimate from a related exercise's e1RM (ratio table), or a calibration set
  (work up to an RPE 8 set, compute).
- **P2. No transfer between variants.** History is per exact exerciseId; swapping DB bench to barbell bench, or the A/B variant swap,
  restarts from 0. Fix: e1RM per movement family with variant ratios.
- **P3. No effort input (RPE/RIR).** Progression only reads reps hit. Session-level "too much" is the only autoregulation and applies to
  every exercise of that workout. (Docs are stale: types.ts says feedback is "never a training signal" but `applyTooMuch` uses it.) Fix:
  optional per-set RIR with targets that adjust to it.
- **P4. Strict, brittle double progression.** Every set must hit the top of the range at one identical load; one missed rep or a heavier
  top set freezes the load; no top-set/back-off, no AMRAP, no % programming, no periodisation or planned deload weeks; a stall needs 2
  unfinished sessions and a session cut short by time counts as unfinished.
- **P5. Bodyweight progression stops at the top of the range.** No added-load field, so pull-ups, dips, push-ups sit at max reps forever;
  no harder-variant ladder. Fix: `addedLoad` plus a variant ladder (incline push-up, push-up, deficit, weighted).
- **P6. Load steps are crude.** Only dumbbells can be listed; machines step 5 kg, cables 2.5, kettlebells 4; no plate inventory or plate
  calculator; a gym kit ignores saved loads; the pound grid is a flat 5 lb; hotel rack and home fixture hardcoded.
- **P7. Comeback logic is blunt.** One step down whether the gap was 15 days or 6 months.
- **P8. The same exercise changes range by role.** Lead 5x4-6, elsewhere 3-4x6-10, so a lift that alternates roles gets range-reset churn.

### C. Time model and session
- **T1.** Time constants are fixed (35 s/set, 90 s transition, fixed rests); logged durations never calibrate them.
- **T2.** Supersets only for Int/Adv at 45 min or less, isolation pairs only. No circuits, dropsets, rest-pause, EMOMs, conditioning or cardio.
  Cardio and stretching exist only as untracked library rows.
- **T3.** Bands setup has no exercises. Timed holds exist for plank only; holds store seconds in `reps`.

### D. Architecture and engineering
- **A1. Patch-layer complexity.** About 16k lines of logic; nearly every function carries issue-number comments and one-off rules.
- **A2. A leftover fixture is still live.** `flagship.ts` `FULL_BODY_A` (4 hardcoded exercises) is the fallback program before onboarding, and
  the only source of `holdSeconds` and of the home dumbbell fixture used by `adapt.ts`.
- **A3. Two exercise lists.** 190 planner exercises vs 670 library rows the planner can't use.
- **A4. "No server" isn't fully true.** Firebase admin catalog feed and a Vercel push-reminder API exist.
- **A5. Storage.** Single-device localStorage (about 5 MB), no sync; history grows unbounded in one JSON blob.
- **A6. Performance.** Generation re-runs for every day on the Plan/Switch screens, each run calling `selectExercises` twice.

### E. Missing compared with Fitbod-style apps
Muscle recovery % driving the next workout; per-muscle volume targets; varied exercise rotation; e1RM / strength score per muscle; saved
custom workouts/templates; warm-up/cool-down/mobility blocks; cardio; periodisation / planned deloads; RPE; plate calculator; multi-device
sync; import of other apps' history.

## 11. Suggested rebuild order (for personal use)

1. **Data**: catalog with `{id, name, primaryMuscle (finer taxonomy), secondaryMuscles[], pattern (fixed tags), equipment, needs[], tier,
   isCompound, canLead, repRange override, holdSeconds?, variantFamily, e1RMRatio}`. Start from Appendix A and fix the F7 tags.
2. **Profile**: same fields as section 1, plus weekday availability, per-equipment inventories (plates, DB pairs, machine stacks), and real
   goal parameters (F4).
3. **Scheduler**: one system. Days per week, then slot templates (F9), then weekdays.
4. **Generator**: fill slot templates. Score candidates by priority tier, recency (variety), recovery/volume deficit, preferences. Fit time
   with a single `fitSets`-style pass (F5). Keep the honest Ready/Limited/infeasible reporting and the capability model.
5. **Progression**: copy the double-progression tree in section 7. Add RIR, e1RM per family, a starting-weight estimate, added load for
   bodyweight, and a planned deload every N weeks.
6. **Logging**: copy the immutable planned/performed split, carry-forward, swap-owes-remaining-sets rule and idle expiry.

Worth copying as-is: the capability model (equipment is not support gear), the feasibility/alternatives reporting, immutable prescriptions,
per-setup history, the swap ranking, the time model's structure, and the `describePrescription` explanations.

## Appendix B: constants cheat sheet

| Constant | Value |
|---|---|
| MAX_EXERCISES | Beg 6 / Int 8 / Adv 8 |
| MIN_EXERCISES | 3 |
| Per-muscle cap | 2 (3 for focus: Adv 45+ min, Int 60+ min) |
| Short session threshold | under 45 min, max 3 sets/movement |
| Work / transition | 35 s per set / 90 s per exercise |
| Warm-up | 300 s (180 s if 30 min or less) |
| Rest lead / strength lead / compound / iso / core | 150 / 180 / 120 / 75 / 60 s (30 min or less: 120/150/90/60/45) |
| Rep ranges | lead 4-6, strength 3-5, technique 8-10, compound 6-10, accessory 10-15, small 12-20, bodyweight 10-20 |
| DB/KB lead | 6-10 (strength 5-8) |
| Increments (kg) | BB 2.5, DB 2.5, KB 4, Machine 5, Cable 2.5 |
| lb grid | 5 lb all kit |
| Stall | 2 unfinished sessions at the same load |
| Comeback | gap > max(2 x median of last 6 gaps, 14 d) |
| Recovery window | 48 h (body map 72 h) |
| Supersets | Int/Adv, 45 min or less, 30 s switch |
| Ramp sets | 50% x 8, 75% x 3; none under 15 kg / 30 lb |
| Idle | suspend 10 min, expire 6 h or midnight |
| Load limit | 2000 kg, 1000 reps |
| Hotel rack | 10, 15, 18, 22, 25 kg |
| Weekly streak keep | trained days >= daysPerWeek - 1 |

## Appendix A: planner catalog ids (190, as shipped; tagging errors per F7)

Rows 1-100 then 101-190, in source order. Full columns (muscles, equipment, pattern, secondary, needs, stations) are with the owner.

barbell-bench-press, dumbbell-floor-press, dumbbell-bench-press, incline-dumbbell-press, machine-chest-press, cable-fly, push-up, dip,
deadlift, barbell-row, pull-up, lat-pulldown, seated-cable-row, dumbbell-row, face-pull, overhead-press, dumbbell-shoulder-press,
lateral-raise, rear-delt-fly, arnold-press, barbell-curl, dumbbell-curl, hammer-curl, cable-curl, chin-up, triceps-pushdown,
overhead-triceps-extension, dumbbell-overhead-triceps-extension, skull-crusher, close-grip-bench, diamond-push-up, back-squat,
front-squat, leg-press, bulgarian-split-squat, walking-lunge, leg-extension, goblet-squat, kettlebell-goblet-squat,
dumbbell-romanian-deadlift, dumbbell-calf-raise, dumbbell-pullover, kettlebell-swing, kettlebell-row, kettlebell-press,
bodyweight-squat, bodyweight-lunge, romanian-deadlift, leg-curl, good-morning, nordic-curl, hip-thrust, glute-bridge, cable-kickback,
step-up, standing-calf-raise, seated-calf-raise, plank, hanging-leg-raise, cable-crunch, russian-twist, ab-wheel,
one-arm-kettlebell-floor-press, cable-chest-press, decline-dumbbell-flyes, incline-dumbbell-flyes, one-arm-kettlebell-row,
stiff-leg-barbell-good-morning, one-arm-long-bar-row, dumbbell-incline-row, one-arm-dumbbell-row, bent-over-two-dumbbell-row,
kneeling-high-pulley-row, shotgun-row, kneeling-single-arm-high-pulley-row, cable-shoulder-press, seated-cable-shoulder-press,
cable-rear-delt-fly, cable-seated-lateral-raise, seated-side-lateral-raise, dumbbell-one-arm-shoulder-press, reverse-machine-flyes,
seated-dumbbell-curl, lying-cable-curl, ez-bar-curl, dips-triceps-version, cable-one-arm-tricep-extension,
incline-push-up-close-grip, kettlebell-overhead-triceps-extension, tricep-dumbbell-kickback, barbell-step-ups, dumbbell-lunges,
single-leg-leg-extension, kettlebell-one-legged-deadlift, one-arm-kettlebell-swings, lunge-pass-through,
smith-machine-stiff-legged-deadlift, stiff-legged-barbell-deadlift, stiff-legged-dumbbell-deadlift, single-leg-glute-bridge,
one-legged-cable-kickback, standing-barbell-calf-raise, dumbbell-seated-one-leg-calf-raise, smith-machine-calf-raise,
cable-seated-crunch, dead-bug, alternating-floor-press, decline-barbell-bench-press, wide-grip-barbell-bench-press,
wide-grip-decline-barbell-bench-press, bent-arm-dumbbell-pullover, flat-bench-cable-flyes, incline-cable-flye, dumbbell-flyes,
dumbbell-bench-press-with-neutral-grip, smith-machine-bench-press, smith-machine-decline-press, smith-machine-incline-bench-press,
incline-push-up, incline-push-up-wide, push-up-wide, alternating-renegade-row, two-arm-kettlebell-row, alternating-kettlebell-row,
bent-arm-barbell-pullover, t-bar-row-with-handle, lying-cambered-barbell-row, standing-dumbbell-upright-row, one-arm-lat-pulldown,
straight-arm-pulldown, v-bar-pulldown, upright-cable-row, smith-machine-upright-row, v-bar-pullup, door-frame-row, prone-y-t-w-raise,
alternating-cable-shoulder-press, barbell-rear-delt-row, upright-barbell-row, seated-barbell-military-press, lying-rear-delt-raise,
seated-bent-over-rear-delt-raise, dumbbell-rear-delt-raise-head-on-bench, kettlebell-arnold-press, double-kettlebell-push-press,
one-arm-kettlebell-push-press, two-arm-kettlebell-military-press, dumbbell-lying-rear-lateral-raise, side-laterals-to-front-raise,
smith-machine-overhead-shoulder-press, leverage-shoulder-press, reverse-flyes-with-external-rotation, dumbbell-prone-incline-curl,
cross-body-hammer-curl, incline-dumbbell-curl, cable-preacher-curl, overhead-cable-curl, reverse-cable-curl, close-grip-ez-bar-curl,
drag-curl, preacher-curl, body-tricep-press, cable-lying-triceps-extension, cable-incline-triceps-extension, low-cable-triceps-extension,
incline-barbell-triceps-extension, dumbbell-tricep-extension-pronated-grip, lying-dumbbell-tricep-extension,
decline-dumbbell-triceps-extension, smith-machine-close-grip-bench-press, barbell-lunge, barbell-walking-lunge, smith-machine-squat,
hack-squat, dumbbell-rear-lunge, dumbbell-squat, dumbbell-squat-to-bench, plie-dumbbell-squat, split-squat-with-dumbbells,
standing-leg-curl, glute-kickback, step-up-with-knee-raise, barbell-seated-calf-raise, rocking-standing-calf-raise,
calf-press-on-leg-press-machine, 3-4-sit-up, cross-body-crunch, crunch-hands-overhead, crunches, cable-reverse-crunch.
