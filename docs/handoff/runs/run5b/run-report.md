# Run run-1798170249929
Status: complete
Cards delivered: 0; lines changed: 0
Holds by class: infra 0 · check 1 · review 0 · scope 0 · question 1 · blocked 0
Infra recoveries: 0; notes (not blocking): 5
Questions: C:\Users\arynb\AppData\Local\Temp\claude\s\865600110489\scratchpad\overhaul-b/.rachetari/questions.md

## T-0055
- Outcome: HELD [check] (integration-checks-failed): ## scope
cards/T-0060.md: not in the card's Files in scope
cards/T-0062.md: not in the card's Files in scope
e2e/run.mjs: not in the card's Files in scope
e2e/shots.mjs: not in the card's Files in scope
src/ui/EmphasisPick.tsx: not in the card's Files in scope
src/ui/Plan.tsx: not in the card's Files in scope
src/ui/Today.tsx: not in the card's Files in scope
src/ui/emphasis.css: not in the card's Files in scope
src/ui/plan.css: not in the card's Files in scope
src/ui/today.css: not in the card's Files in scope
- Fix rounds: 1 (review)
- Cost: $3.76
- Lines changed: 917
- Notes (not blocking):
  - src/ui/Session.tsx:148: Unproven: on a real phone, panning with the keyboard open may change --kb, which would re-run scrollIntoView and pull the page back to the focused field while the user scrolls away. The card already lists this as UNTESTED. Try it on an iPhone; if it happens, scroll only when the keyboard first opens or the dock height changes. (Read src/ui/viewport.ts:18-25: --kb is recomputed on every visualViewport 'scroll' event and depends on offsetTop. No real phone keyboard was available to test this.)
  - src/ui/Session.tsx:334: The card says exactly one element per set keeps `.check` with `aria-pressed`, but done sets in the active exercise have no `.check` element. This predates the change and no check fails on it. Either add the class to the chips or correct the constraint. (The Undo chips have class ss-undo and aria-pressed but not .check. `git show develop:src/ui/Session.tsx` line 290 shows the same on develop. `shots.mjs --screens session --names --reach` still passes 16/16.)
  - src/ui/Session.tsx:203: The change is safe because the dock button always acts on the same activeEx/activeSet that the open card shows. Both come from the same render, and every tap advanced the set or exercise as expected on the demo workout. Superset ordering was checked only by reading the code, so it is unproven at runtime. (Playwright (Edge, touch) at 390x664, 360x640 and 320x568: over 7 taps per size the button's box never moved (596-652, 572-628, 500-556). While resting, the reps stepper always ended above the dock. A weight of 91 typed and then completed without leaving the field was saved as '91 × 4'.)
  - src/ui/Session.tsx:148: A5 holds in both orders with a simulated keyboard. It has no committed regression test: `npm test -- --changed develop` finds no affected test files, so a later change could break it unnoticed. (Playwright at 390x664 with --kb set to 300px: weight, reps and note were all fully between the head and the dock in 12 of 12 cases (idle and resting, field focused before and after --kb).)
  - src/ui/motion.css:86: This rule no longer matches anything. It is harmless, outside this card's scope and already listed under Parked; remove it in a later card. (A search for ss-dock in src finds the rule `.ss-dock[role='timer']`, but role=timer is now on .ss-count (src/ui/Session.tsx:195).)

## T-0064
- Outcome: HELD [question] (builder-question): May this card change `e2e/shots.mjs` so it opens one settings section at a time (recommended: yes)? (the question is under "Questions for me" in cards/T-0064.md on card/T-0064)
- Fix rounds: 0
- Cost: $0.69
- Lines changed: 42
