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
- 2026-12-10 [product] Foundation B `press` has no option without loaded gear (owner accepted the gap) · seen on T-0043 · src/lib/plan.ts
- 2026-12-10 [product] `famRatio` means load for loaded lifts but difficulty step on bodyweight ladders; existing rows mix both (chin-up 1.1, diamond push-up 0.9). T-0044 should read ladders from explicit bodyweight steps · seen on T-0043 · src/data/exercises.ts
- 2026-12-10 [product] Ladder order is debatable in two places: knee push-up (0.5) sits below incline push-up (0.6), and skater squat (0.6) below box pistol (0.75) · seen on T-0043 · src/data/exercises-bw.ts
- 2026-12-10 [product] With any loaded gear, the -60 makes new ladder rows lose to older harder bodyweight rows too: kettlebell-only Beginners get Nordic curls (54/648) instead of walkouts or sliding curls; T-0044 should let ladder steps through on light kits · seen on T-0043 · src/lib/generator.ts:80
- 2026-12-10 [product] Scapular pull-up (level 1, the ladder entry) gets the Beginner pull-up-family penalty like the full pull-up · seen on T-0043 · src/lib/generator.ts:79
- 2026-12-10 [product] demo.ts builds the demo session without warm-up, finisher or cool-down, so ?demo=session and shots.mjs never show them · seen on T-0045 · src/lib/demo.ts
- 2026-12-10 [product] Cool-down and finisher are picked before time-trimming, so a stretch can target a muscle whose exercise was dropped · seen on T-0045 · src/lib/generator.ts
- 2026-12-10 [product] Per-side cool-downs add ~30% cool-down time (~1% fewer lifting sets); 30-min gentle Foundation days already overrun and now by up to 176 s · seen on T-0045 · src/lib/extras.ts
- 2026-12-10 [product] Warm-up drill sets repeat exactly in ~14% of consecutive same-day sessions (no variety rule for warm-ups) · seen on T-0045 · src/lib/mobility.ts
- 2026-12-10 [product] Figure-four stretches list Abductors where the target is mainly glutes and hip rotators · seen on T-0045 · src/data/stretches.ts
- 2026-12-10 [tool] Vite's command lock is per project and worktrees share node_modules, so a second dev server refuses to start; --bypass-lock works around it · seen on T-0045 · npx vite
- 2026-12-10 [tool] After an edit Vite serves modules at a new ?t= URL, so a page-side import() loads a second store · seen on T-0045 · e2e scripts
- 2026-12-10 [tool] e2e/run.mjs cannot run locally without TURSO_DATABASE_URL (no .env.local), so reviewers reproduce its steps from ?demo · seen on T-0045 · e2e/run.mjs
- 2026-12-10 [tool] Reviewer agents left dev servers running (ports 5247, 5263); the session had to stop them · seen on T-0045 · reviewer agent
- 2026-12-10 [product] Stretch sessions should weight tight spots double (T-0050 assumption): pass `tight` into generateMobility once T-0046 is in · seen on T-0050 · src/lib/mobility.ts
- 2026-12-10 [product] Special Circumstance mostly ignores training style (curated only lists): dumbbells 58-61%, bodyweight 11-28% · seen on T-0050 · src/lib/plan.ts
- 2026-12-10 [product] Beginner + bodyweight favor on 6-day PPL lands at 43-48% bodyweight (beginner pull-up/dip penalty) · seen on T-0050 · src/lib/generator.ts
- 2026-12-10 [product] Get Stronger + favor dumbbells gives dumbbell leads (goblet squat, never a barbell squat); by design, but the owner may want Get Stronger to keep barbell leads · seen on T-0050 · src/lib/generator.ts:95
- 2026-12-10 [product] Favoring free weights/bodyweight can cost one exercise in 30-min sessions (compounds outlast isolation in the trim); feasibility unaffected · seen on T-0050 · src/lib/generator.ts
- 2026-12-10 [product] With 3-4 tight spots the cool-down can be all tight-spot stretches and none for the muscles trained · seen on T-0050 · src/lib/mobility.ts
- 2026-12-10 [product] `.chip` has no :disabled style (inline opacity used; hover and pointer cursor still apply); the 4-spot limit message is not in a live region · seen on T-0050 · src/ui/ProfileFields.tsx:137
- 2026-12-10 [product] "Lower back"/"Upper back" chips make a non-exact `Back` button locator ambiguous on the Tight spots step; future e2e should use exact: true · seen on T-0050 · src/ui/ProfileFields.tsx:29
- 2026-12-10 [tool] e2e/shots.mjs can't reach onboarding's optional steps or closed Settings folds · seen on T-0050 · e2e/shots.mjs
- 2026-12-10 [tool] Worktrees without .env.local get 500s from /api/auth (BETTER_AUTH_SECRET) · seen on T-0050 · api/auth
- 2026-12-10 [product] Weekly review counts a stretch session in "sessions" while the streak doesn't, so Progress shows two counts (owner decision) · seen on T-0046 · src/lib/review.ts:24
- 2026-12-10 [product] Week strip maps a date to one record name: a stretch marks a training day "done: Stretch" and shifts the pending lift; fix with T-0047 · seen on T-0046 · src/lib/schedule.ts:25
- 2026-12-10 [product] An older app version counts a synced stretch session in the streak and shows "0 sets" in History · seen on T-0046 · src/lib/stats.ts
- 2026-12-10 [product] Movement.tsx copy says only cardio counts; stretch minutes now count too · seen on T-0046 · src/ui/Movement.tsx
- 2026-12-10 [product] Main JS chunk is 500.48 kB (develop was 490.65 kB), over Vite's 500 kB warning; consider code-splitting · seen on T-0046 · vite build
- 2026-12-10 [tool] Starting a worktree dev server with --bypass-lock re-optimizes the shared node_modules/.vite cache and may reload other worktrees' servers · seen on T-0046 · npx vite
- 2026-12-27 `e2e/controls.mjs` has no way for an area to name the screens it answers for; welcome and setup each filter `window.__control` themselves. · seen on T-0100
- 2026-12-27 `e2e/measure.mjs`: the parts of a screen share a browser context, so earlier pages stay open and share saved data and `page.clock`; `openOn` in `e2e/screens/stretch.mjs` closes them for these two screens. · seen on T-0102
- 2026-12-27 A check running across midnight can fail: the day picked for Today stops being today (seen once while building, at 00:00 UTC). · seen on T-0102
- 2026-12-27 A check that runs across local midnight fails: the app closes a workout left open from the day before. It happened once while building, at 00:00 UTC. · seen on T-0101
- 2026-12-27 `e2e/areas/workout.mjs` checks the +30s button, so T-0123 changes that line when it replaces the button. · seen on T-0101
- 2026-12-27 App bug, for T-0125: the weekday chips in "Split and weekdays" can't change the training days. Each toggle starts from `trainingDays()`, which returns the default days unless exactly the right number is saved, so one tap snaps back. · seen on T-0103
- 2026-12-27 A card that means to change workouts has to record `src/lib/golden.json` again (`npx vitest run src/lib/golden.test.ts -u`), so `golden.json` needs to be in its files in scope. · seen on T-0110
- 2026-12-27 "Too much" feedback followed by a comeback or deload week takes two steps down, though the old comment said never more than one. Behaviour kept and recorded in a test; the comment is gone. · seen on T-0111
- 2026-12-27 bestSetE1RM in src/lib/progression.ts takes an exercise it never uses (void ex). · seen on T-0111
- 2026-12-27 The rest countdown can show one second more than the rest (2:01 for 120 s) until the screen's once-a-second clock ticks. It did before this card too. · seen on T-0114
- 2026-12-27 `days/2026-12-26.md` also asks `docs/engine-changes.md` to say why a workout changed. This card does not ask for it, and the test writes the whole page, so a reason typed in by hand would be overwritten. The engine cards (T-0116 to T-0119) have the page in scope but not `src/lib/ten-people.ts`. · seen on T-0115
- 2026-12-27 App bug: loads carried over from history aren't snapped to the owned dumbbells (`src/lib/progression.ts`): with 12, 27 and 41 lb owned, Today asks for 35, 15 and 10 lb. A visual rebuild of Today alone won't fix it. · seen on T-0104
- 2026-12-27 After a full reset, setup offers no way to import a backup; it has to be finished first. · seen on T-0104
- 2026-12-27 The registration of the offline worker in the built app (src/main.tsx) has no automated check; it is on the by-hand list in docs/system-check.md. · seen on T-0105
- 2026-12-27 Only the time, gear, kind of session and split sheets are checked with Back; the others share the same Sheet part but are not tried one by one. · seen on T-0105
- 2026-12-27 `src/lib/foundation.ts`: bike intervals have a floor of 3 rounds (660 s), more than the 600 s a 30-minute gentle session asks for. · seen on T-0116
- 2026-12-27 Progress does not show the new stretch session count (`src/ui/Progress.tsx`). · seen on T-0120
- 2026-12-27 `e2e/areas/today.mjs` does not assert the movement card text that says stretch minutes count. · seen on T-0120
- 2026-12-27 The swap list (`src/lib/swaps.ts`) can still offer a beginner a level 3 move or a too-heavy dumbbell exercise for the user to choose. · seen on T-0117
- 2026-12-27 No check in `e2e/areas/` drags a sheet down, taps outside it or reads where focus goes; worth adding to `shell.mjs`. · seen on T-0121
- 2026-12-27 `Sentence` and `Body` from DESIGN.md's parts are not built yet. · seen on T-0121
- 2026-12-27 `today.css` still names the removed `m-dock` animation, and `today.css`, `pwa.css` hold hex colours outside the tokens. · seen on T-0121
- 2026-12-27 Today's long start label wraps to two lines beside the tabs; T-0122 or whichever card rebuilds Today can shorten it if the criteria allow. · seen on T-0121
- 2026-12-27 `overhaul` has moved on since this branch started (T-0116, T-0120); not merged here. · seen on T-0121
- 2026-12-27 `incline-push-up`, `incline-push-up-wide` and `incline-push-up-close` say "raised surface" and need no gear. · seen on T-0118
- 2026-12-27 `src/ui/Plan.tsx` search matches names only, so other common names need to be written into the name. · seen on T-0118
- 2026-12-27 `src/ui/motion.css:60` (`.mm-fig .mm-on`) matches nothing now; the figure's own fill transition is in `figure.css`. Remove it. · seen on T-0133
- 2026-12-27 `src/ui/plan.css:59,68` and `src/ui/session.css:19` set a radius on thumbnails that no longer have a tile. · seen on T-0133
- 2026-12-27 `kit.tsx` has no part for the "put away" bar; it is built in `App.tsx` and `shell.css`, and DESIGN.md's parts table doesn't list it. · seen on T-0122
- 2026-12-27 `e2e/controls.mjs` should name frame controls itself instead of going by `.gear`. · seen on T-0122
- 2026-12-27 `Stretch.tsx` and `Circuit.tsx` should share their step and clock, so the bar needn't read the page. · seen on T-0122
- 2026-12-27 `Today.tsx` while a session is away is two lines of text, and says "Open the Workout tab" when the tab is named Stretch or Circuit. · seen on T-0122
- 2026-12-27 `src/lib/today.ts` passes no tight spots to `generateMobility`, so the Stretch session ignores them (row 22 of `docs/engine-notes.md`). · seen on T-0119
- 2026-12-27 The message at the 4 tight-spot limit (`src/ui/ProfileFields.tsx`) is not announced to screen readers. · seen on T-0119
- 2026-12-27 `Row` in `src/ui/kit.tsx` can't set `aria-haspopup`, so library rows no longer say they open a dialog. · seen on T-0125
- 2026-12-27 DESIGN.md's "Sentence" part isn't in the kit; Plan builds its own in `plan.css`. · seen on T-0125
- 2026-12-27 `src/ui/motion.css` still has `.plan-btn` and `.plan-rot li` rules that nothing on Plan needs. · seen on T-0125
- 2026-12-27 `kit.tsx` `Dock`: a workout put away stays in the page, so its dock would narrow the tab bar (`.shell:has(.dock)`) and publish `--dock-h`; the workout has its own `.ss-dock`. · seen on T-0123
- 2026-12-27 `styles.css` and `motion.css` still hold rules for classes the workout no longer uses (`.set-active`, `.ss-dock[role='timer']`, `.ss-hint-chev`). · seen on T-0123
- 2026-12-27 DESIGN.md says an exercise with more than six sets shows a count; this shows five bands that scroll, with the count, so every done set can still be undone. · seen on T-0123
- 2026-12-27 `kit.tsx` has no Sentence part yet; Today builds it in `Today.tsx` and `today.css`. · seen on T-0124
- 2026-12-27 The kit has no non-blocking details panel; `journey.mjs` would need a step change before Today could use `Sheet`. · seen on T-0124
- 2026-12-27 `e2e/areas/shell.mjs` logged one 409 console error in a full run and passed 54/54 alone. · seen on T-0124
- 2026-12-27 `kit.tsx` has no danger button; the discard sheet uses `.btn.danger` directly. · seen on T-0131
- 2026-12-27 `App.tsx` `TimedBar` shows "Circuit" or "Stretch" for a moment before it reads the move's name. · seen on T-0131
- 2026-12-27 At 200% text a long cue runs under the dock until scrolled; the move, the whole time, next, Skip and Pause are on screen. · seen on T-0131
- 2026-12-27 At 200% text the session line and Finish still wrap onto two rows. · seen on T-0131
- 2026-12-27 At 200% text a long "Next" name is cut with an ellipsis. · seen on T-0131
- 2026-12-27 The timers still advance one phase at a time after the phone has been locked, as before. · seen on T-0131
- 2026-12-27 `actions.swap` in `src/lib/store.ts` plans a swapped-in exercise with the automatic rep range, so a swap inside a custom workout loses the user's reps. T-0143 needs swap to work and does not list `store.ts`. · seen on T-0140
- 2026-12-27 `actions.swap` picks "gentle" by day name, and `weekStreak` takes its weekly target from `daysPerWeek`, for custom workouts too. · seen on T-0140
- 2026-12-27 `DESIGN.md`, "Screens", says the workout shows a count past six sets; `SetPanel.tsx` already scrolls and counts past five. · seen on T-0134
- 2026-12-27 The adductors' lower tip on the big legs is too narrow for a label when the muscle fills with many sets. · seen on T-0134
- 2026-12-27 At 200% text the tab bar cuts "Progress" short ("Progre…"). · seen on T-0134
- 2026-12-27 kit.tsx has no "Sentence" part; setup builds its own tappable sentence (.ob-say) in onboarding.css. · seen on T-0128
- 2026-12-27 kit.tsx has no progress marks; setup builds its own (.ob-marks). · seen on T-0128
- 2026-12-27 e2e/check.mjs --shots makes settings "every control is used" fail: the screenshot adds a style to the hidden file inputs, which then count as new controls. · seen on T-0128
- 2026-12-27 onboarding.css still holds the old hero and dock rules for Welcome.tsx. · seen on T-0128
- 2026-12-27 `e2e/check.mjs --only circuit,stretch` fails: "Cannot read properties of undefined (reading 'top')". By reading the code: `BodyFigure.tsx:26` indexes `bands[done - 1]`, and `Stretch.tsx` and `Circuit.tsx` pass `done` as a fraction. None of those files is changed here. · seen on T-0137
- 2026-12-27 `shell: no errors in the browser` failed once on a 409 console message from sync, then passed on the next run. · seen on T-0137
- 2026-12-27 `node e2e/check.mjs --only journey,settings,shell` failed once on "shell: no errors in the browser" (a 409 Conflict in the console) and passed 349 of 349 on the next run, with no change between them. · seen on T-0136
- 2026-12-27 `kit.tsx`: `MainButton` can't submit a form, so the account form uses `btn primary` on its own submit button. · seen on T-0130
- 2026-12-27 `settings` e2e "a stretch day shows on Plan" fails, also before this card's edits; it looks tied to today's date. · seen on T-0130
- 2026-12-27 Signed-in people have no link to the privacy page; Settings could have one (`Settings.tsx` and the settings check are outside this card). · seen on T-0130
- 2026-12-27 There is no way in the app to delete an account or the server's copy, or to export the account records. · seen on T-0130
- 2026-12-27 Bug, needs its own card (CONSTRAINTS.md: nothing logged is ever lost): after Reset everything, finishing setup overwrites the server's copy with an empty history. The push in `startSync` (`src/lib/sync.ts`) doesn't pull first, and `api/state.ts` accepts the newer `updatedAt`. The reviewer reproduced it with an account. Settings' reset wording doesn't warn of it. · seen on T-0130
- 2026-12-27 `src/ui/styles.css` still has `.ss-fin`, `.ss-wrap`, `.pair-tag` and `.ss-card p.set-rir-label` rules; `.ss-wrap` and `.ss-fin` are now unused. · seen on T-0132
- 2026-12-27 `kit.tsx` `Row` can't be a heading or an open/close row, so the workout rows use its classes on their own markup. · seen on T-0132
- 2026-12-27 The phone's Back does not leave the wrap up screen (`backclose.ts` holds one closer, which sheets use). · seen on T-0132
- 2026-12-27 What Today shows while an empty custom week is followed was not checked here (T-0143). · seen on T-0141
- 2026-12-27 The streak's weekly target in `src/ui/Progress.tsx` comes from `daysPerWeek`, also when Custom is followed. · seen on T-0143
- 2026-12-27 The Reminders and Schedule text in `src/ui/Settings.tsx` counts Auto's stretch days and days per week, also when Custom is followed. · seen on T-0143
- 2026-12-27 A calendar file imported before switching between Auto and Custom keeps its old events on weekdays the new file does not have. · seen on T-0143
- 2026-12-27 `App.tsx` could give Progress an `onStart` prop, so the empty state need not press the tab through the DOM. · seen on T-0126
- 2026-12-27 `circuit` and `stretch` fail on this branch with `Cannot read properties of undefined (reading 'top')` in `BodyFigure` when the clock starts. T-0139 (`6a430e8`) fixes it on `overhaul`; it is not in this branch. · seen on T-0126
- 2026-12-27 `settings: every control is used` failed on the hidden file inputs in both runs of six or more areas, and passed alone and beside `progress`. It looks like the check missing a use under load (not confirmed). · seen on T-0126
- 2026-12-27 `EmptyState` in `kit.tsx` has one user left, Progress; the two can go together. · seen on T-0126
- 2026-12-27 The kit has no large-word view switch; Plan and Progress each style `Seg` the same way in their own CSS. · seen on T-0126
- 2026-12-27 A build of this branch from before T-0145 rebuilds the week from `days` and `editedAt` when a day is edited, which drops saved days. No released branch (`origin/main`, `develop`, `staging`) has the custom week; it matters only if a phone runs an earlier preview. · seen on T-0145
- 2026-12-27 Two phones: the week edited last wins whole (`src/lib/merge.ts`), so a day saved on one phone is lost if the other, not yet synced, edits its week later. Joining saved days by id would need deletions to be remembered. · seen on T-0145
- 2026-12-27 `ProfileFields.tsx`: the "Dumbbells you own" field uses a decimal keypad, which on some phones has no way to type the separator between weights (not tried on a phone). · seen on T-0129
- 2026-12-27 `fields.css` (`.st-list .pf`) and `motion.css` (`.st-fold*`) now style nothing. · seen on T-0129
- 2026-12-27 `kit.tsx` has no page head with Back, no switch row and no danger button; this card builds them in its own files. · seen on T-0129
- 2026-12-27 `node e2e/check.mjs --only settings --shots <dir>` fails "every control is used": the screenshot adds a `style` to the hidden file inputs, and `e2e/controls.mjs` then names them as new controls. · seen on T-0129
- 2026-12-27 `CustomWeek.tsx`: the hidden "name, N of M" status keeps its last text after another day is picked, so a screen reader browsing the page can still read it. · seen on T-0144
- 2026-12-27 `src/ui/Chart.tsx` rounds body weight to 1 lb or 0.5 kg on its axis and in its spoken label. · seen on T-0127
- 2026-12-27 "Edit plan" opens the form with its defaults, not with the saved plan's answers. · seen on T-0127
- 2026-12-27 The kit has no danger button and no large view words; Plan, Progress and Body each style `Seg` for the words. · seen on T-0127
- 2026-12-27 The kit's `Stepper` doesn't round decimal steps; Body rounds to a tenth itself. · seen on T-0127
- 2026-12-27 `e2e/areas/shell.mjs` failed once each on "Back from Settings returns to the same place" and on a 409 in the browser console when run beside other areas; both passed on rerun. · seen on T-0138
- 2026-12-27 With Forearms or other rarer muscles in the week, some numbers can sit further than 12px from their muscle: seven names in one column don't all fit level. · seen on T-0138
- 2026-12-27 The tab bar (Today, Plan, Progress, Body) shrinks to make room for Start on Today and Log weigh-in on Body. Owner: "I do not like how it has to change to accomodate the start button on Today and the Log Weigh In button on Body. I would rather have those shifted into a more applicable spot." Add on Custom and Go to Today on Progress sit there too. · from the owner
- 2026-12-27 On Plan, the exercises and "Sets a week" stand too close. Owner: "the plan column and the Sets A Week column are too squished together. There might be some reformmatting there to look into." · from the owner
- 2026-12-27 `public/sw.js` keeps the cache name `workstep-shell-v1`, so script files from earlier builds are never removed from a phone. · seen on T-0160
- 2026-12-27 The Today and workout first screens are within 2 kB of their limits (503.6 of 505, 533.8 of 535), so a small addition there will fail the size check. · seen on T-0160
- 2026-12-27 [test] `settings: every control is used` fails on some runs, also with the original stylesheet (hidden file inputs reported as unused). · seen on T-0161
- 2026-12-27 [test] The `circuit-runner` pictures from `--shots` differ between runs of the same code, so they can't be compared byte for byte. · seen on T-0161
- 2026-12-27 [cleanup] `Card` in `src/ui/kit.tsx` is used only by `src/ui/kit.test.ts`. · seen on T-0161
- 2026-12-27 [cleanup] Screen CSS files still use the older token names; rename, then drop the aliases in `src/ui/styles.css`. · seen on T-0161
- 2026-12-27 [cleanup] `src/lib/demo.ts` imports from `src/ui/ProfileFields`, against "src/lib never imports from src/ui". · seen on T-0161
- 2026-12-27 [docs] `days/` files and older cards still name the removed briefs (history, left as written). · seen on T-0161
- 2026-12-27 [docs] T-0160 merged into `overhaul` while this card was built: the docs don't mention that screens load when first opened or the first-download size limits. `overhaul` is now merged into this branch and the combined tree has been checked (see Evidence); the docs still don't describe those two things. · seen on T-0161
- 2026-12-27 [test] One of three full `node e2e/check.mjs` runs on the combined tree had 1 failure; its name was cut off from the output, and the next two runs passed. · seen on T-0161
- 2026-12-27 [bug] `index.html` still has the old theme colour and blue icon, and `scripts/make-icons.mjs` draws blue icons. · seen on T-0161
- 2026-12-27 In a full `npm run e2e` during review, `shell: Back from Settings returns to the same place` (0 instead of 200) and `shell: no errors in the browser` (`net::ERR_CONNECTION_REFUSED`) failed; `--only shell` then passed (103 passed). The earlier failed runs here and in T-0161 did not capture the failing line. · seen on T-0162
- 2026-12-27 ci.yml gives the full check 5 minutes; a passing local run took 245 s here and 341 s in T-0161, so CI may time out. · seen on T-0162
- 2026-12-27 `.gitignore` and `.oxlintrc.json` have no entry for `.claude/worktrees/`, which the old checklist line assumed; whether oxlint would read it is UNTESTED. · seen on T-0162
- 2026-12-27 [tool] `gh` and `npm audit` are refused by the builder allowlist, so GitHub settings and open PRs were not read. · seen on T-0162
- 2026-12-27 [bug] In a workout, More > "Remove last" on the last set not done moves the sheet to the next exercise, so a second tap removes a set there. Seen in the demo: Romanian Deadlift 4/5, two taps, and Goblet Squat went from 3 sets to 2. Close the sheet, or keep it on its exercise · seen on the closing check · `src/ui/workout/MorePanel.tsx`
