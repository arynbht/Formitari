# Engine notes

The 34 `[product]` lines parked in `BACKLOG.md`, as of card T-0119: each is fixed, or stays for the reason given.

| # | Parked line (short) | Answer |
| --- | --- | --- |
| 1 | A search for "spider curl" misses `prone-incline-curl` | Fixed · T-0118 |
| 2 | `twist` and `ytw` have a bodyweight reference, so a loaded member's ratio means nothing | Stays: strength estimates skip bodyweight sources, so the ratio is never used against it. |
| 3 | No front-raise, side-bend or rotation pattern | Stays: a new pattern changes a shared type; the borrowed ones still count the right muscle. |
| 4 | No cable woodchop or cable side bend | Stays: these would be new exercises, not a fault in one the app has. |
| 5 | The `!base.length` no-match branch in `freeWeightOptions` has no test | Stays: a test gap only; no workout depends on that branch. |
| 6 | Dumbbell leg extension and lying leg curl start at 10 kg in a hotel | Fixed · T-0117 (for beginners) |
| 7 | Conditioning and carry rows show in swap lists and the gear top-up | Stays: they do train the muscle listed, which helps when gear is short. |
| 8 | Progress copy doesn't say that traps, forearms and inner and outer hip have no target | Stays: those rows show a count with no target mark; the sentence belongs to a Progress screen card. |
| 9 | Sets are trimmed before an exercise is dropped, costing main lifts | Fixed · T-0116 (the lead keeps its sets until accessories are dropped; other exercises still go to 2 sets first) |
| 10 | Bodyweight Pull days have no traps fill-in | Stays: Y-T-W raise takes that movement family, and traps have no weekly target. |
| 11 | Copenhagen plank needs a bench or chair but isn't tagged | Fixed · T-0118 |
| 12 | Foundation B `press` has no option without loaded gear | Stays: the owner accepted the gap. |
| 13 | `famRatio` means load on loaded lifts and difficulty on bodyweight ladders | Stays: ladders read bodyweight rows only, so the two meanings never meet on a ladder. |
| 14 | Knee push-up below incline push-up; skater squat below box pistol | Fixed · T-0118 (the squats are the same level and keep their order) |
| 15 | A beginner with only a kettlebell gets Nordic curls | Fixed · T-0117 |
| 16 | Scapular pull-up is held back like a full pull-up | Fixed · T-0117 |
| 17 | The demo session has no warm-up, finisher or cool-down | Stays: `?demo` is a development aid, not something a user sees. |
| 18 | A cool-down can stretch a muscle whose exercise was dropped | Fixed · T-0116 |
| 19 | 30-minute gentle days overrun | Fixed · T-0116 |
| 20 | Warm-up drills repeat from one session to the next | Fixed · T-0116 |
| 21 | Figure-four stretches list Abductors, though the target is glutes and hip rotators | Stays: they list Glutes first, and there is no region for hip rotators. |
| 22 | Stretch sessions should weight tight spots double | Stays for now: not done, Today doesn't pass tight spots to the stretch session (`src/lib/today.ts`). Needs a card. |
| 23 | Special Circumstance mostly ignores training style | Stays: its slots are fixed lists, chosen to be low-impact and supported. |
| 24 | Beginners who favour bodyweight get under half bodyweight work | Fixed · T-0117 |
| 25 | Get Stronger with dumbbells favoured never leads with a barbell | Stays: on purpose (T-0117). |
| 26 | Favouring free weights or bodyweight can cost one exercise in 30 minutes | Stays: the session still fits and keeps its compound lifts. |
| 27 | With 3 or 4 tight spots, no stretch is for a trained muscle | Fixed · T-0116 |
| 28 | `.chip` has no disabled style; the tight-spot limit message isn't announced | Style fixed · T-0121. The message stays unannounced: it is a setup and settings screen change. |
| 29 | "Lower back" and "Upper back" chips also match a `Back` button locator | Stays: a matter for tests only, which ask for the exact name. |
| 30 | Progress shows two different session counts | Fixed · T-0120 |
| 31 | A stretch marks a training day done and shifts the lift | Fixed · T-0120 |
| 32 | An older app counts a synced stretch session in the streak | Stays: an app already on a phone can't be changed from here. |
| 33 | Movement copy says only cardio counts | Fixed · T-0120 |
| 34 | The main script is over 500 kB | Stays for now: T-0160 splits it. |

## Found by the sweep (`src/lib/everyone.test.ts`)

A machines-and-cables gym on three days, 20 or 30 minutes, trained no hamstrings: the hinge slot took a cable
kickback and the leg curl was dropped for time. A hinge slot now takes work that reaches the hamstrings when the
gear has any (`src/lib/picker.ts`), unless the glutes-only exercise is marked "more".

The sweep counts Chest, Back, Shoulders, Quads, Hamstrings and Glutes as the main muscles, with secondary work
counting. Arms, calves and core are not checked: on two days or in short sessions they are dropped for time.
