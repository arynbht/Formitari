# Run run-1798170206382
Status: running
Cards delivered: 2; lines changed: 557
Holds by class: infra 0 · check 0 · review 0 · scope 0 · question 0 · blocked 0
Infra recoveries: 1; notes (not blocking): 9
Questions: C:\Users\arynb\AppData\Local\Temp\claude\s\865600110489\scratchpad\overhaul/.rachetari/questions.md

## T-0060
- Outcome: merged (761ee3d0)
- Fix rounds: 0
- Cost: $2.02
- Lines changed: 260
- Notes (not blocking):
  - e2e/shots.mjs:284: No check was deleted, but the session, time and stretch-length controls used to be on the page, where axe and the 44px check covered them. Now they sit in closed sheets that those checks never see. A later card could open each sheet and run the same checks there. (Read of the harness: the overflow, axe and target-size checks run after ready() has closed the sheet, and names() only counts buttons inside the Time sheet. A one-off browser script at 390x664 found no button under 44px and no sideways overflow in the kind, time, gear and focus sheets. I did not run axe inside the sheets.)
  - src/ui/Today.tsx:331: The fact this change relies on: picking a time, gear or kind calls setToday without an emphasis and must not lose the saved one. Confirmed in code for all three and in the browser for time. A single `sheet` state also means only one sheet can be open at a time. (src/lib/store.ts:78 falls back to today's saved emphasis when none is passed. In the browser: Gear -> Bodyweight, Emphasis -> Arms, Back, Time -> 60 min left the pills at '60 min / Bodyweight · Arms / Lift' with 0 open sheets and the URL unchanged.)
  - src/ui/Today.tsx:194: Unproven: the row count when a 'Limited session' notice sits above the list, and how the infeasible, limited, recovery and deload notices look. Their order is confirmed only by reading the code. The card asks for blocking and limiting notices above the list, so fewer visible rows in that case is expected. (`node e2e/shots.mjs http://localhost:5387 --screens today --names --reach` printed '19/19 passed; 12 locators, 0 failed'. Skipping through all four rotation days gave 3 whole rows at 390x664 and 2 to 3 at 360x640, but no notice appeared on any of them.)
  - e2e/run.mjs:58: Unproven: the edited run.mjs has not been run end to end by the builder or by me. Its new selectors match the pills' accessible names and the sheet's buttons. (Not run: it creates an account and needs a database. The same steps (open the Session pill and pick Lift, open the Time pill and pick 30 then 45 min) worked against the demo state in my browser script.)
  - src/ui/styles.css:249: The `.td-ctl .seg` selector no longer matches anything, because Today dropped that class. It is harmless, since today.css sets the same radius on `.td-sheet .seg`, and the file is outside this card's scope. A later cleanup can remove it. (A search of src for the removed td- class names found one use outside the changed files: `.td-ctl .seg` in styles.css.)
- Cleanup: cleaned - card/T-0060 merged into develop and removed

## T-0062
- Outcome: merged (92e8fcf3)
- Fix rounds: 0
- Cost: $1.98
- Lines changed: 297
- Infra recovery: swept leftover processes; waited 60s for free RAM
- Notes (not blocking):
  - src/ui/Plan.tsx:185: The weekday chips in the new sheet still cannot change the training weekdays: each tap falls back to the default days, and the 'Pick exactly N days' note never shows. The bug is older than this card and is listed under Parked, so A3 is met only in the sense that the control now opens in a sheet. It needs its own card. (Read, not run. Each tap saves one day more or fewer than daysPerWeek. trainingDays (src/lib/schedule.ts, `return w.length === p.daysPerWeek ? w : DEFAULT_WEEKDAYS[p.daysPerWeek]`) then returns the defaults, and the chips are drawn from that. `git show develop:src/ui/Plan.tsx` has the same handler.)
  - src/ui/Plan.tsx:209: The change is safe because it only moves controls: what is stored and how it is written stay the same. I confirmed this from the code, not with a test that would fail if it were false. (Checked by reading: More, Less and Never call actions.setPref and actions.toggleExclusion with the same arguments as on develop, and src/lib/store.ts is not in the diff. 'Never wins over More or Less' holds in the generator: src/lib/generator.ts:131 filters out exclusions, while prefs only adjust the score at lines 92-93.)
  - src/ui/Plan.tsx:196: Unproven by me: setting Less and seeing it on the row after closing (A2), and closing a sheet with Back. I rely on the builder's pasted output and on reading the code for both. The harness opens and closes both sheets but never taps More, Less or Never, so no committed check covers that flow. (My own interaction script was refused by the permission check, so it never ran. `node e2e/shots.mjs http://localhost:5391 --screens plan --names --reach` passed 35/35 at 390x664 and 320x568 (with --out), and 52/52 with --dark at the default sizes. At 844x390 and 1280x800, without --names or --reach, it passed 32/32. The 390x664 screenshots match A1 to A3.)
  - e2e/run.mjs:142: The full e2e/run.mjs is still untested after this change, as the card states. So is redeeming a program code while signed in; the ProgramCode component itself is unchanged and is now rendered inside the split sheet. (Not run: the card says the full run creates and deletes an account in the configured database. The new steps use locators that shots.mjs also resolves (the Exercises button, Show all, the Exercise library section), and the Plan overflow checks passed at 320x568, 844x390 and 1280x800.)
- Cleanup: cleaned - card/T-0062 merged into develop and removed
