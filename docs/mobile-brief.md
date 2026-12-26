# WorkStep on a phone: design brief

Written 2026-12-24 for cards T-0054 to T-0065. It replaces the layout parts of
`docs/ui-overhaul-brief.md`; colours, type, photos and motion from that brief stay.

The owner: "There needs to be no consideration for laptop, ipad, or website users. This has
to be completely, and utterly, built so that mobile users have the smoothest, and most
intuitive way to navigate the app, workout, and see/use what they need and want."

## 1. What was measured

At 390x664, the space Safari leaves on a 390x844 iPhone:

| Screen | Problem |
| --- | --- |
| Today | No exercise is visible. The photo header, three rows of controls and two bars fill the screen |
| Session | "Complete set", used about 20 times a workout, ends 125px below the screen |
| Session | No way to look at another tab without finishing the workout |
| Plan | The exercise search is 315px below the screen; three buttons sit on every exercise row |
| Progress | Four sections in one page, 3.1 screens long |
| Body | The weight-loss form's preview covers the form |

## 2. What the reference apps do

From the screenshots on the Fitbod, Hevy and Strong App Store pages (2026-12-24). Fitbod's
own help pages could not be read, so nothing here comes from them.

| Pattern | Seen in | What WorkStep does |
| --- | --- | --- |
| Title, one quiet line, then small pills for time and gym, then the exercise list | Fitbod | Today, section 4 |
| Three or four tabs | Fitbod 4, Hevy 3 | Four tabs, section 3 |
| Settings is a gear in a top corner | Hevy, Strong | Section 3 |
| The log button is fixed at the bottom of the exercise screen | Fitbod | Session, section 5 |
| The workout is a layer you can pull down, with its own Finish button | Strong, Hevy | Section 6 |
| Rest timer with minus, plus and skip | Strong | Session dock, section 5 |
| Swap, history and rest are small controls beside the exercise | Fitbod | Session, section 5 |
| An exercise opens its own page or sheet with how-to and history | all three | Plan, section 7 |

Guidance used: at most five tabs and no actions in the tab bar (Smashing Magazine, "The
Golden Rules Of Bottom Navigation Design"); targets of 44 to 48px, larger at the screen's
edges ("Accessible Target Sizes Cheatsheet"); sheets have a visible close button, close
with the system Back, and never stack (NN/g, "Bottom Sheets"); numeric fields open the
numeric keyboard and stay visible above it (NN/g, "Mobile Input Checklist").

## 3. Rules for every screen

1. Phones only: 320 to 480px wide, upright. No layout for anything wider, no hover styles.
2. The first screen at 390x664 shows the screen's main content and its main action, with no
   scrolling.
3. The main action sits in a dock at the bottom. The dock stays above the keyboard and the
   phone's home bar.
4. Four tabs: Today, Plan, Progress, Body. Settings is a gear at the top right of each.
5. A choice made now and then lives in a sheet, opened by a pill that shows its current
   value. One sheet at a time. Back, the close button and a tap outside all close it.
6. A long screen is split with a segmented control, not stacked.
7. Targets are at least 44px, and 48px during a workout.

## 4. Today

Top to bottom: the date and streak on one line; the day's name; one line of "59 min · 7
exercises · 23 sets"; a row of pills (time, gear, kind of session); the exercises. The
photo may stay as a backdrop to the header but adds no height. The muscle map, the
finisher and "Skip this day" come after the list. Start is in the dock.

## 5. Session

One set in hand. The head is one short line with Finish. The exercise in hand shows its
name, swap and skip, then weight and reps with steppers. Sets already done fold to one
line. The dock holds "Complete set N"; while resting, the same dock also shows the time
left, minus and plus 15 seconds, and skip. Completing a set as planned is one tap and never
needs a scroll.

## 6. A workout that keeps running

A chevron at the top left of the session puts it away. A bar above the tabs then shows the
workout's name, the set you are on and the rest time, on every tab. Tapping it goes back.
The rest timer keeps running. Reloading the app opens the workout, as today.

## 7. The other tabs

- **Plan:** "Week" (this week, what is next, the split) and "Exercises" (search, muscle
  filter, list). A row opens a sheet with the how-to, muscles, and More, Less or Never.
- **Progress:** "Week", "Strength" and "History".
- **Body:** "Weight" (log, trend, recent) and "Plan" (the weight-loss plan).
- **Settings:** the present sections, one open at a time, with the phone's own time picker.
- **Stretch and circuit:** the same dock and the same way out as a lifting session.

## 8. Names other code depends on

Section 5 of `docs/ui-overhaul-brief.md` still holds. Where a card moves a control into a
sheet or behind a segment, the same card changes `e2e/shots.mjs` and `e2e/run.mjs` to open
it first. It never deletes or loosens a check, and its commit message names the change.
