# WorkStep UI overhaul: design brief

Planning document. No code changed. Written for the cards `T-0010` to `T-0023` in
`days/2026-12-09-plan.md`.

Owner's words: "The UI is kind of shit and needs a complete overhaul. It needs to be a
professional, sleek, helpful and modern project so that I feel like using it on my phone
myself."

Scope: presentation, layout, interaction polish, copy and motion. The product's behaviour
and data model do not change (`PRODUCT.md`, `CONSTRAINTS.md`: `store.ts`, `merge.ts`,
`sync.ts`, `importCsv.ts`, `api/**` and the `AppState` shape are untouched).

How this was made: `ui/frontend-design` (plan, then critique), `motion/animate` (should it
animate, purpose, properties, curve), `docs/native-writing` (interface copy). The a11y
skills are shelved in Rachetari (`INDEX.md`, S-14), so accessibility is held by the axe
check and the rules in section 6. Evidence: screenshots at 390x844 of all six screens plus
Session, Progress with history and Today at 768x1024, taken from the current `develop`.

## 1. Critique of the six current screens

### What is generic across the app

- The palette is the exact thing `frontend-design` lists as the commonest generated look:
  a warm cream ground (`oklch(96.5% 0.012 85)`) with a vermilion accent
  (`oklch(52% 0.19 35)`, a red-orange). It is competent and says nothing about lifting.
- One look for every object: every group is a white 12px-radius box with a 1px hairline.
  A set row, an exercise, a settings group and a notice all have the same weight, so
  nothing says "this is the thing to look at now".
- Hierarchy is carried by font weight alone. The most important content (what to lift, how
  heavy, how many) is set in 14px muted text; the least important content (a tag that says
  "Estimated") is a bordered pill on every row.
- Every screen starts with a plain H1 and a grey sentence, then 24px of nothing. There is
  no sense of place, day or progress at the top.
- Controls are small relative to a gym: tab labels 12px, set inputs 44px high, seg
  buttons 40px, quiet buttons 40px (`.btn.sm`), the rest-timer buttons 40px.
- Two inputs are under 16px (`.rir` select and `.note`, both `font-size: 0.875rem`). iOS
  Safari zooms the page when such a field takes focus, which is a jolt mid-set.
- Hover styles are not gated to hover-capable pointers, so a tap leaves a stuck hover
  tint on phones.

### Today (`02-today.png`, `today-768.png`)

- The workout is the screen, yet it reads as a to-do list. Name, then `3 × 5 · 90 lb` in
  small muted type. The load, the one number a lifter looks for, has the same visual
  weight as the exercise index.
- The same "Estimated" pill is on all 8 rows at 390px. It carries no decision (it is the
  default), and it takes about 90px, so long names wrap to two or three lines
  ("Dumbbell Overhead Extension" is three lines in the screenshot).
- "Superset" is accent-coloured text in a grey pill next to the basis pill, so the row
  header can hold three competing things: name, two pills, chevron.
- The two segmented controls (time, gear) have different widths and different alignment:
  time spans the whole row (5 options), gear is a smaller pill left-aligned beneath it.
  They have no labels, so "My gear / Hotel / Bodyweight" is not obviously about today.
- The sticky Start button floats over the list: in the screenshot it covers row 5, and
  at 768 it covers the first "After the lifting" item. It has no gutter below it, no fade,
  and "Skip this day" sits right beside it, a destructive-ish action next to the
  primary in the thumb's hot zone.
- "After the lifting" repeats the same row layout with an empty index column, so the
  stretches look like exercises with the number missing.
- At 768 the same column is left-aligned in 720px with nothing else on the page: the
  controls are tiny islands, the list stretches.

### Session (screenshots `session-top.png`; not in the first set)

- Every exercise is a full-height card, and all of them are open at once, so by set 3 of
  exercise 1 you scroll past a wall of identical inputs to reach the thing that
  matters. There is no "you are here".
- The current set is not distinguished from sets 1 to 3 (done) and 5 (later): only the
  green tint on done inputs. The next action (type the load, tap the tick) has no stage.
- The five-column set row (`24 | 1.2fr | 1fr | 64 | 48`) leaves the weight and rep
  fields about 70px wide at 390px: a 3-digit load plus a decimal is tight, and the RIR
  select is a 64px tap target that opens a native picker for a value most people leave
  empty.
- Above the first set sit up to four lines of 12px muted hints (why, plates, best so far,
  warm-up). They are useful before the set and noise during it.
- The title, "PR target" pill, target text, swap and skip are crowded on three lines; the
  swap and skip icon buttons are equally prominent and adjacent (44px each, 0 gap),
  so a mis-tap skips a lift.
- The rest timer is a heavy near-black strip. It covers the next set exactly when you
  want to see it, the "+30s" and dismiss buttons are 40px, and the countdown has no
  relationship to the numbers in the cards above.
- "Finish" scrolls to the foot of a long page; the wrap-up is a plain panel, and "Cancel
  workout" is a quiet button directly under "Save workout".

### Plan (`03-plan.png`)

- The "This week" strip squeezes seven columns into about 46px each at 390px, so day
  names wrap mid-word ("Lowe/r A", "Uppe/r B" in the screenshot) and 11px "Done / Today /
  Missed" pills sit inside them.
- "Your split" is a list of four identical rows, with the only state ("Next") as a grey
  tag.
- The library (188 rows) lists three adjacent 44px icon buttons per row (thumb up,
  thumb down, ban) with no text. Meaning depends on icons and the paragraph above it. The
  muscle filter chips wrap into five lines, so the search and chips take over a screen
  before the first exercise.
- The page is one long scroll with no way to jump to the library.

### Progress (`04-progress.png`, `progress-demo.png`)

- Empty state is a lone card at the top of an otherwise blank screen, with no
  illustration of what is coming and no action ("Start a workout").
- With data, the first thing you see is a text sentence ("3 sessions, 69 sets, 9
  personal records") instead of numbers you can read at a glance. The 12 muscle bars are
  all the same vermilion whether the target is met or not, so colour says nothing.
- The marker for the weekly target is a thin grey tick, easy to miss.
- The strength chart has three y-gridlines and no labelled latest value; the exercise
  picker is a native `<select>`, fine but visually the same as a form field.

### Body (`05-body.png`)

- A weigh-in is a number input beside a button, then a grey paragraph. The number you
  are about to log (the whole point of the screen) is not large and has no steppers.
- The weight-loss plan form is 11 stacked fields with no grouping or progress, taller
  than two screens. The live preview ("about 1630 calories") is a grey notice at the
  foot, below the fold, so changing the pace does not show its effect.
- The four plan numbers use a flat 2x2 `facts` grid with the same type as everything
  else.

### Settings (`06-settings.png`)

- 3,470px of identical boxed sections (Goal, Experience, Schedule, Training style,
  Reminders, Units, Gear, Cloud sync, Data), each with a bold heading, so there is no
  order of importance. Goal and Experience alone take a screen and a half of large tiles.
- The selected choice is a peach fill with an accent border, the same as the chip and the
  segmented control selected states, so "selected" has three looks.
- "Reset everything" (destructive) is directly under the three import/export buttons.
- Nothing to jump to a section.

### Onboarding (`01-onboarding.png`)

- A first run is a form: a progress line, "Step 1 of 4", H1, a paragraph, a name box,
  four tall tiles, a segmented control and a number input. It tells the user nothing
  about the product's promise (a workout that decides itself) and has no moment of
  welcome.
- The Continue button is the last item in the flow, so on a short phone it is below
  the keyboard and below the fold.

## 2. Design direction

### Concept: the logbook, lit well

A training log you read in a dim, loud room with sweaty hands. Cool, quiet surfaces; the
numbers are the interface. The memorable thing (the one place boldness is spent) is the
Session: the set you are on is a large, calm, thumb-sized instrument (weight and reps in
big tabular numerals with steppers), and the whole workout is a row of set marks across
the top, one per set, that fill as you go. Everything else is quiet.

Reasons (the critique against the generic defaults):

- Not cream and terracotta. Ground is a cool graphite-grey (blue-tinted neutrals) in light
  mode and near-black blue-grey in dark mode; the accent is cobalt. It is not the
  near-black plus acid-green dark mode either: the dark theme is a lifted slate, and the
  accent is a pale periwinkle, not neon.
- Cobalt on cool grey is a common fintech colour, so it is not the identity by itself. The
  identity is typographic and structural: big tabular numerals, the set marks, loads
  shown as "5 × 90 lb" units in one column, and flat tonal layering rather than outlined
  boxes.
- One family (Geist Variable, already shipped), heavy numerals, no all-caps labels, no
  eyebrows, no monospace for data, no middle-dot chains as navigation, no gradient fills.

Critique of this plan against the brief: the first draft used a dark-only "gym floor"
scheme with a lime accent. It was rejected: it is trait 2 in the calibration list in
`frontend-design`, it is hard to read in a bright commercial gym, and it makes the
Settings and Plan desk use unpleasant. The second draft was a warm paper look, rejected as
trait 1. Final: both light and dark designed, following the system setting, with cobalt.

### Palette (tokens keep their existing names; new ones are marked new)

All contrast ratios computed with the WCAG 2.x relative-luminance formula. AA needs 4.5:1
for text, 3:1 for large text and UI components. Hex is the source of truth; the tokens may
be written as `oklch()` in CSS if the card's builder converts them and re-checks.

Light:

| Token | Hex | Use | Contrast |
| --- | --- | --- | --- |
| `--bg` | `#F4F6F9` | app ground | ink on bg 16.92 |
| `--surface` | `#FFFFFF` | cards, inputs | ink 18.32; muted 7.56 |
| `--raised` (new) | `#FFFFFF` | docks, sheets, active card (shadow separates it) | same as surface |
| `--sunk` | `#E8ECF2` | segmented track, quiet fills | ink 15.45; muted 6.37 |
| `--line` | `#CBD2DC` | decorative hairlines and dividers only | 1.41 on bg (not a control edge) |
| `--line-strong` (new) | `#7A8596` | input, check and chip edges | 3.73 on surface, 3.45 on bg, 3.15 on sunk (UI components need 3:1) |
| `--ink` | `#10151C` | text | above |
| `--muted` | `#4A5565` | secondary text | 6.98 on bg, 7.56 on surface, 6.37 on sunk |
| `--accent` | `#2B45D4` | primary action, active tab, active set, selection | 7.23 on surface, 6.68 on bg, 6.10 on sunk |
| `--accent-ink` | `#FFFFFF` | text on accent | 7.23 on accent |
| `--accent-soft` | `#E5E9FD` | selected fills | accent on it 5.99; ink 15.19 |
| `--ok` / `--ok-bg` | `#0B6B40` / `#DDF3E7` | done set, success | 5.66 text on bg-tint, 6.58 on surface; white on ok 6.58 |
| `--warn` / `--warn-bg` | `#7A4D00` / `#FAEECF` | limited session, high volume | 6.30 |
| `--bad` / `--bad-bg` | `#B0231A` / `#FCE6E3` | error, destructive | 5.66 text on tint, 6.77 on surface |

Dark (follows `prefers-color-scheme`; designed in tone steps, not by inverting):

| Token | Hex | Use | Contrast |
| --- | --- | --- | --- |
| `--bg` | `#0D1015` | ground | ink on bg 16.83 |
| `--surface` | `#161A21` | cards | ink 15.41; muted 7.42 |
| `--raised` | `#1E232C` | docks, sheets, active card | border/edge 3.48 |
| `--sunk` | `#10131A` | tracks, inputs inside surface | ink 16.41; muted 7.91 |
| `--line` | `#2D343F` | decorative dividers | decorative |
| `--line-strong` | `#6C7788` | control edges | 3.85 on surface, 4.20 on bg, 3.48 on raised |
| `--ink` | `#EEF1F6` | text | above |
| `--muted` | `#A0AAB8` | secondary text | 8.11 on bg, 7.42 on surface |
| `--accent` | `#93A4FF` | as light | 7.47 on surface, 8.16 on bg |
| `--accent-ink` | `#0A0F2E` | text on accent | 8.03 on accent |
| `--accent-soft` | `#1F2750` | selected fills | accent on it 6.14; ink 12.67 |
| `--ok` / `--ok-bg` | `#5ED69C` / `#12291F` | | 8.49; solid ok with `#06140D` text 10.39 |
| `--warn` / `--warn-bg` | `#F2C45C` / `#2D2410` | | 9.35 |
| `--bad` / `--bad-bg` | `#FF8F86` / `#3A1815` | | 7.21 |

Accent rules: the accent marks exactly four things: the primary button, the active tab, the
active set and the selected state of any choice. State colours (ok, warn, bad) always pair
with a text label or icon, never colour alone. No second accent, no gradients. Shadows are
neutral (ink at 6 to 20 percent). `theme-color` meta follows the scheme (`#F4F6F9`, `#0D1015`).

### Type scale (Geist Variable, kept; no new font, which would be a dependency)

Mobile first, rem so the user's text-size setting still works. Tabular numerals everywhere
there is a number (already global). No all-caps, no tracking on body.

| Role | Size | Line | Weight | Tracking | Use |
| --- | --- | --- | --- | --- | --- |
| `num-xl` | 3rem (48px) | 1 | 700 | -0.03em | active-set weight, rest countdown |
| `num-lg` | 2rem (32px) | 1.05 | 680 | -0.02em | weigh-in, stat values, active reps |
| `title` | 1.75rem | 1.15 | 680 | -0.02em | screen title (one per screen) |
| `h2` | 1.25rem | 1.25 | 640 | -0.01em | section titles |
| `h3` | 1.0625rem | 1.3 | 620 | -0.005em | exercise names, row titles |
| `body` | 1rem | 1.5 | 400 | 0 | prose, field text (also the minimum for inputs, so iOS does not zoom) |
| `label` | 0.9375rem | 1.3 | 560 | 0 | buttons, segmented, chips |
| `small` | 0.875rem | 1.45 | 440 | 0 | secondary text, hints |
| `caption` | 0.75rem | 1.35 | 560 | 0.005em | tab labels, tags: the floor, never smaller |

Line length is under 65 characters for prose (`max-width: 60ch`). Text wraps with
`text-wrap: balance` on titles and `pretty` on paragraphs.

### Spacing, radius, elevation

- Spacing: the existing scale stays (`--s1` 4, `--s2` 8, `--s3` 12, `--s4` 16, `--s5` 24,
  `--s6` 32, `--s7` 48) and a new `--s-screen: 20px` for the page gutter (16px at 320px
  wide). Between sections 24, inside a card 16, between rows 0 (dividers) or 8.
- Radius, by role (not one value for everything): `--r-tag` 8, `--r-ctl` 12 (buttons,
  inputs, segmented), `--r-card` 16, `--r-hero` 20 (Today and Session active card),
  `--r-sheet` 24 (top corners), `--r-pill` 999 (chips, the set check disc, tab indicator).
  `--r-panel` stays as an alias of `--r-card`.
- Elevation, three levels, all tonal first: level 0 is the bg; level 1 is a card
  (`--surface` on `--bg`, no border in light, plus a `0 1px 2px` ink-6% shadow); level 2 is
  a dock (rest timer, start bar, tab bar): `--raised` plus `0 -8px 24px` ink-10% in light and
  a 1px `--line` top edge in dark; level 3 is a sheet: `0 -12px 40px` ink-20% and the
  backdrop. No nested cards, no one-sided accent borders, no glass or backdrop blur on
  content.

### Iconography

`lucide-react` (already installed). 20px, stroke 1.75 in rows and buttons, 24px, stroke 1.75
in the tab bar. The active tab has a 56x32 pill (`--accent-soft`) behind a 24px icon in
`--accent`. Icons always sit next to a text label except in tight, repeated controls (swap,
skip, steppers, delete), where an `aria-label` is required. Decorative icons are
`aria-hidden`. Muscle groups get no illustrations (see question Q4); a muscle is a text
chip.

### Motion principles (from `motion/animate`)

Gate by how often the user sees it:

| Frequency | Where | Decision |
| --- | --- | --- |
| 100+/day | typing a weight, tab switch | none (instant) |
| tens/session | tapping the set check, steppers | 120ms press: `transform: scale(0.96)`; the disc fills with `transition` (not keyframes) so rapid taps retarget |
| occasional | rest timer dock, sheet, exercise expand, done-exercise collapse | standard: 180ms to 240ms |
| rare | workout saved, first-run welcome | the delight budget: one 400ms moment each |

Rules: animate only `transform` and `opacity` (`grid-template-rows` 0fr to 1fr is the one
tolerated height animation, for expanding rows); ease-out `cubic-bezier(0.23, 1, 0.32, 1)`
for entering, `--ease-in-out` `cubic-bezier(0.77, 0, 0.175, 1)` for on-screen movement,
`--ease-drawer` `cubic-bezier(0.32, 0.72, 0, 1)` (new) for the sheet; progress bars are
linear; never `ease-in`, never `scale(0)`, never `transition: all`; UI under 250ms; no
non-user-triggered motion except the timer. Timers: `--dur-press` 120ms, `--dur-ui` 180ms,
`--dur-sheet` 240ms.

Reduced motion (`prefers-reduced-motion: reduce`): fewer and gentler, not zero. Keep opacity
and colour fades at 120ms; remove scale, translate and the exercise collapse slide (state
changes instantly); progress fills jump; the rest countdown still ticks (it is information).
Hover styles only inside `@media (hover: hover) and (pointer: fine)`.

### Thumb-zone and gym rules

1. The primary action of a screen is in the bottom 25% of the viewport, inside a dock
   that clears the tab bar and the safe area: Start workout (Today), the active set's
   check (Session, kept there by scroll anchoring), Continue (Onboarding).
2. Top 20% is glance-only: title, day, elapsed time, set marks. Nothing reachable only
   from there is required mid-set (Finish is also in the wrap-up at the end).
3. Targets: 48px minimum inside a workout, 44px elsewhere, and 8px between neighbours.
   The active set's check is full width and 56px. Steppers are 52px.
4. Destructive or rare actions are away from the primary: Skip this day moves to the end
   of the Today list, Cancel workout needs its confirm step, Reset everything lives in its
   own zone at the end of Settings.
5. Every state is legible at arm's length in a bright room: loads at 24px or larger on
   the active set; body 16px; nothing below 12px; ink on bg above 16:1.
6. No hover-only, no gesture-only: every swipe or long-press would also be a button (none
   are planned).
7. Right-hand and left-hand equal: controls span the width, no corner-only affordance.
8. Between sets you read, you do not hunt: after a set is logged the screen shows the
   rest countdown, then the next set already in position, with its load ready.
9. Layout widths: 320 to 600px is one column; 600 to 899px is the same column centred at
   600px with larger gutters; at 900px a 240px left rail returns (as today) and the
   content column is 720px (Session: 640px). At 768 the tab bar stays.

### Copy (from `docs/native-writing`)

Sentence case, plain verbs, the name of an action does not change through a flow, empty
states tell you what to do, errors say what to do next and do not apologise. Examples of
the intent (the exact strings that e2e looks for do not change, see section 5):

| Now | Becomes |
| --- | --- |
| "Day 1 of 4 · then Lower A" | "Day 1 of 4. Lower A is next." |
| "Your first session starts the chart" | "Log your first workout to see progress here" + a "Go to Today" action |
| "Estimated" pill on every row | shown only when the load is a first-time guess ("First time: pick a load you can lift 5 times") |
| "Not enough equipment" | stays (e2e-independent, clear) |
| "Delete everything" | "Delete all data" with the confirmation sentence kept |

## 3. Per-screen target designs

Sketches are 390px wide. `[ ]` is a button, `( )` a segmented or chip, `[=====]` a bar,
`▮` a filled set mark and `▯` an empty one.

### 3.1 Today

Job: tell me what I am lifting today and get me started in one tap.

```
┌──────────────────────────────────────┐
│ Wednesday 9 Dec           3 wk streak │  caption row (date left, streak right)
│ Upper A                               │  title
│ Chest, back, shoulders, biceps        │  small muted (gen.day.focus)
│                                       │
│ 8 exercises   24 sets   about 44 min  │  one line, num-lg figures, small labels
│                                       │
│ Time   ‹ 20  30 [45] 60  90 ›        │  one control row each, label left,
│ Gear   [ My gear | Hotel | Body ]    │  both full width, same 48px height
│                                       │
│ (notices: limited / recovery / deload)│  only when present, one line each
│                                       │
│ ┌ Exercises ────────────────────────┐ │
│ │ 1  Machine Chest Press   3 × 5    │ │  name h3 on the left, load on the right
│ │    First time             90 lb ⌄ │ │  in num style; basis text only if it
│ │ ────────────────────────────────── │ │  means something (Heavier, Deload...)
│ │ 2  Chest-Supported Row   2 × 7    │ │
│ │ 5  DB Overhead Ext  ⇄    2 × 10   │ │  "Superset" is a quiet link icon between
│ │ 6  Face Pull        ⇄    2 × 14   │ │  the two rows plus a text tag, not a pill
│ └───────────────────────────────────┘ │
│ ┌ After the lifting ────────────────┐ │
│ │ Doorway chest stretch        45 s │ │  no index column, no divider noise
│ └───────────────────────────────────┘ │
│            Skip this day              │  quiet text button at the end
│                                       │
├──────────────────────────────────────┤
│ [ ▶ Start workout · 44 min          ] │  dock above the tab bar, 56px, accent
├──────────────────────────────────────┤
│  Today   Plan  Progress  Body  Settings│  tab bar 64px
└──────────────────────────────────────┘
```

- The row's expanded detail (Why this number, How, Warm up, Plates, Best, Note, Rest)
  keeps its content. It becomes a labelled list with 16px lines, not 14px muted.
- Rows are 64px minimum, the whole row is the target (as now).
- A `fade` strip above the dock (bg to transparent, 24px) stops rows colliding with it; the
  list has bottom padding for dock plus tab bar plus safe area, so nothing is covered.
- At 768: two columns under the hero: exercises (left, 60%) and the controls and notices
  (right, 40%, sticky). The dock stays at the bottom of the main column.
- Empty state ("Nothing to build yet"): `EmptyState` with icon, reason and two actions
  that switch the gear (as the copy already offers).

### 3.2 Session (the active workout)

Job: log each set with one thumb in about two seconds, never lose your place.

```
┌──────────────────────────────────────┐
│ Lower B                    [ Finish ] │  56px sticky head. name h3; Finish 44px
│ 14:01   3/23 sets                     │  elapsed + count in one element
│ ▮▮▮▯▯ ▯▯▯ ▯▯▯▯ ▯▯▯ ▯▯▯ ▯▯▯ ▯▯▯       │  set marks, grouped per exercise
├──────────────────────────────────────┤
│ ✓ Romanian Deadlift  5 × 4 · 125 lb  ⌄│  DONE exercise: collapsed to one row
│                                       │  (tap to reopen and edit)
│ ┌───────────────────────────────────┐ │
│ │ Romanian Deadlift      ⇄    ⏭     │ │  ACTIVE exercise card (raised, r-hero)
│ │ PR target · 4 × 125 lb            │ │  name h3 ; swap and skip are 44px, 12px
│ │ Warm up 95 × 5 · Per side 35 + 5  │ │  apart; hints one tidy line, tap to see more
│ │                                   │ │
│ │ 1 ✓  125 lb   4      –            │ │  done rows: 48px, inputs still editable,
│ │ 2 ✓  125 lb   4      –            │ │  green disc check
│ │ ┌───────────────────────────────┐ │ │
│ │ │ Set 4 of 5               RIR ▾│ │ │  ACTIVE SET: tonal accent-soft, r-card,
│ │ │                               │ │ │  2px accent ring (no side stripe)
│ │ │  [ − ]    125 lb      [ + ]   │ │ │  weight: num-xl, steppers 52px, ±5 lb
│ │ │  [ − ]      4 reps    [ + ]   │ │ │  (±2.5 kg), step from the unit
│ │ │ [ ✓  Complete set 4         ] │ │ │  the check: full width, 56px, accent
│ │ └───────────────────────────────┘ │ │
│ │ 5    125 lb   4      –      ▢     │ │  later rows: 48px, quiet
│ │ Note for next time…               │ │
│ │ + Add set        Remove last      │ │
│ └───────────────────────────────────┘ │
│ ┌ Goblet Squat   3 × 9 · 55 lb  ⇄ ⏭ ┐ │  UPCOMING exercise: flat, set rows are
│ │ 1 ▢ 55 lb  9   –                  │ │  compact but all inputs and checks
│ └───────────────────────────────────┘ │  stay in the page
├──────────────────────────────────────┤
│  2:30  ━━━━━━━░░░░░       [+30s] [✕]  │  rest dock (level 2), only while resting
└──────────────────────────────────────┘
```

Behaviour that stays exactly: the tick toggles done; completing a set starts the rest
(`restSec`, or `SWITCH_SEC` for a superset's first partner); undoing a set clears it;
changing a load carries to later untouched sets (store); add and remove set; note; swap
(sheet) and skip or restore; the "Finish" scroll and the wrap-up; the finisher checklist;
save, discard, cancel with confirm.

New presentation rules:

- Active exercise = the first exercise that has an undone set and is not skipped.
  Computed in the component from state (no store change). Done exercises collapse; upcoming
  exercises stay open but quiet. Skipped exercises dim (`.ex-skipped` class stays).
- Active set = the first undone set of the active exercise. After each tick the page
  scrolls the next active set to the lower third (`scrollIntoView({ block: 'center' })`
  with `scroll-margin-bottom` for the dock; instant under reduced motion).
- The active set is the only place steppers show. Steppers call the same `actions.logSet`
  as typing. Step: 5 lb or 2.5 kg for weight (as the arrow keys do today), 1 rep.
- The weight is shown at 48px with the unit as small text; reps at 32px. Both are real
  `<input>`s (NumField), editable by tapping the number.
- RIR becomes a compact segmented 0 to 4+ only in the active set (the `<select>` remains
  the control in other rows, at 16px font). Its accessible name stays
  `Set N reps in reserve`.
- Set marks: one 6px-wide capsule per set, grouped per exercise with a wider gap, `ok`
  when done, `accent` for the active set, `line-strong`-tinted for the rest. The element
  with `role="progressbar"` stays (overall sets); the marks are `aria-hidden`.
- Rest dock: `--raised` level 2 (not near-black), countdown at `num-lg`, a 4px bar,
  `+30s` and dismiss at 48px. "Go" at 0. It enters with `translateY(100%) to 0` and
  opacity in 220ms (`@starting-style`, as today) and does not cover the active set (the
  list has bottom padding of the dock height).
- Wrap-up: full-width section at the end (and reachable with Finish): a summary line
  ("23 sets in 54 min"), the three-option feel control at 48px, "Save workout" (primary,
  56px), then a separated "Cancel workout" ghost with the confirm step.
- Swap sheet: `dialog.sheet` with a drag handle (visual only), list of alternatives with
  muscle, equipment and tier chip, 64px rows.
- At 768 and wider: the same single column, 640px, centred; the rest dock is 640px
  wide and centred.

### 3.3 Plan

Job: see the week, know what is next, tune the exercise pool.

```
┌──────────────────────────────────────┐
│ Plan                                  │
│ 4 days a week. Upper A is next.       │
│                                       │
│ This week                  Edit days  │  "Choose training weekdays" is a sheet-less
│ ┌ Mon ┬ Tue ┬ Wed ┬ Thu ┬ Fri ┬ Sat ┬ Sun┐ details row; the strip is horizontally
│ │  ✓  │ [A] │  ·  │  B  │  C  │  ·  │  ·  │ roomy: 7 equal cells, 1-2 letters of the
│ └─────┴─────┴─────┴─────┴─────┴─────┴─────┘ day name ("UA", "LA") and a state glyph;
│ Tue: Upper A, today                   │  the selected day's full name under it
│                                       │
│ Your split                            │
│ ┌───────────────────────────────────┐ │
│ │ ● Upper A     Chest Back ...   Next│ │  numbered by cursor order, "Next" is the
│ │ ○ Lower A     Quads Hams ...      │ │  filled marker (accent), not a pill
│ └───────────────────────────────────┘ │
│                                       │
│ Exercise library       188 exercises  │
│ [ Search exercises            ⌕ ]     │
│ ‹ All  Chest  Back  Shoulders  ... ›  │  one scrolling chip row (not 5 lines)
│ ┌───────────────────────────────────┐ │
│ │ Barbell Bench Press               │ │
│ │ Chest · Barbell · staple    [More▾]│ │  the three icon buttons become one
│ └───────────────────────────────────┘ │  3-option control on the row: More, Normal,
│ [ Show all 188 exercises ]            │  Less, plus "Never" in an overflow, same
└──────────────────────────────────────┘  aria-labels as now
```

Note: the three icon buttons must keep the accessible names `More <name>`, `Less <name>`
and `Never program <name>` and `aria-pressed`; the card keeps them as three buttons and
makes them visible text chips at 44px ("More", "Less", "Never"), so the row is understood
without the paragraph above.

At 768: the week strip and split sit side by side; the library is a two-column list.

### 3.4 Progress

Job: am I getting stronger and training enough?

```
┌──────────────────────────────────────┐
│ Progress                              │
│ ┌ This week ────────────────────────┐ │
│ │  3          69          9         │ │  three numbers (sessions, sets, PRs)
│ │ sessions    sets        records   │ │  num-lg + small label; streak under
│ │ 3-week streak                     │ │
│ └───────────────────────────────────┘ │
│ Last 7 days (hard sets per muscle)    │
│ Chest      ━━━━━━━░░░░░|░░  8 / 12    │  bar fills accent when the target is met,
│ Back       ━━━━━━━━━━━━━|▮  16.5      │  `--sunk` track; the target mark is a 2px
│ ...                                   │  tick in ink; "8 / 12" is text, so colour
│                                       │  is not the only signal
│ Strength  [ Romanian Deadlift ▾ ]     │  the exercise picker is a full-width
│ ╭ chart: area under a 2.5px line ───╮ │  48px select; chart shows the latest value
│ │                          ● 125 lb │ │  as a label on the last point
│ ╰──────────────────────────────────╯ │
│ Best top set 125 lb · est. 1RM 140 lb │
│ History                               │
│ ┌ Lower B   Today · 23 sets · 54 min ┐│  row: name, relative date, sets, duration;
│ └───────────────────────────────────┘ │  a "PR" chip when the session had one
└──────────────────────────────────────┘
```

Empty state: `EmptyState` with a quiet line-art-free icon (lucide `LineChart`), "Log your
first workout to see progress here", button "Go to Today" (switches the tab; this is the
only new action in the app, and it uses the existing tab state, so it is passed as a prop
only if the card's builder can do it without touching `App.tsx` state shape; if not, the
action is omitted and the copy stays).

At 768: weekly review and volume left, strength and history right.

### 3.5 Body

Job: log a weigh-in in five seconds; follow the plan.

```
┌──────────────────────────────────────┐
│ Body                                  │
│ ┌ Today's weight ───────────────────┐ │
│ │ [ − ]     165.0 lb      [ + ]    │ │  num-lg, steppers (step 0.2 lb / 0.1 kg)
│ │ [ Log weigh-in                   ]│ │  56px primary
│ │ chart or "Log a few weigh-ins..." │ │
│ │ 165.0 lb  Dec 2          🗑       │ │  rows 48px, delete 44px
│ └───────────────────────────────────┘ │
│ Weight-loss plan                      │
│ ┌───────────────────────────────────┐ │
│ │ Step list: About you · Target ·   │ │  the form is grouped into three titled
│ │ Pace; live preview sticks at the   │ │  blocks; the preview ("about 1630
│ │ top of the form as you change it  │ │  calories a day, reaching ... ") is a
│ │ [ Start this plan ]               │ │  sticky notice under the fold-line
│ └───────────────────────────────────┘ │
│ Active plan: 2x2 tiles (dl.facts, 4 dd)│ kcal / day, protein, steps, pace
└──────────────────────────────────────┘
```

### 3.6 Settings

Job: configure rarely, find it fast, never lose data by accident.

```
┌──────────────────────────────────────┐
│ Settings                              │
│ ‹ Training  Gear  Reminders  Sync  Data › │  jump chips (anchor links; scroll
│                                       │  within the page; no collapsing)
│ Training                              │
│  Goal        [ Build muscle ▾ ]  or compact rows: radio-style rows, 56px,
│  Experience  [ Intermediate ]        name + one line, one selected mark
│  Days / week (2 3 [4] 5 6)            │
│  Session length (20 30 [45] ...)      │
│  Supersets to save time        [on]   │  switch-style row (still a checkbox)
│ Gear                                  │
│  Presets, equipment and support chips │
│ Reminders                             │
│  Start time [18:00]  [ Download calendar reminders ] │
│ Units and body                        │
│ Sync                                  │
│ Data                                  │
│  Export  Import  Import CSV          │
│ ┌ Danger zone ──────────────────────┐ │
│ │ Reset everything                  │ │  bad-tinted, with its own confirmation
│ └───────────────────────────────────┘ │
└──────────────────────────────────────┘
```

Groups are a flat list with 24px between groups and a thin divider inside a group; not a
box per field set. Goal and Experience become compact radio rows that keep the
`aria-pressed` button semantics. All sections stay expanded (the e2e journey looks inside
Reminders, Sync and Data without opening anything).

### 3.7 Onboarding

Job: a first-run in about 40 seconds that feels like the app is on your side.

```
┌──────────────────────────────────────┐
│ ▮▮▯▯   WorkStep              1 of 4   │  segmented progress, wordmark small
│                                       │
│ Set up WorkStep                       │  step 0 keeps this H1
│ Answer four short questions and get   │
│ today's workout, with a starting      │
│ weight for every lift.                │
│                                       │
│ Your name (optional)  [          ]    │
│ ┌ Build muscle      (icon) ────────┐  │  goal tiles: icon (Dumbbell, Trophy,
│ │ Heavier leads, 6–15 reps          │  │  Flame, Heart), name, one line,
│ └───────────────────────────────────┘ │  selected = accent ring + check
│ ...                                   │
├──────────────────────────────────────┤
│ [ Back ]            [ Continue       ]│  dock: always visible above the
└──────────────────────────────────────┘  keyboard (sticky, safe-area aware)
```

Steps stay four and keep their titles; "Build my plan" ends the flow, with the one rare
delight moment (the final button's check draws in 400ms, reduced-motion: instant).

## 4. Shared components (kit) the cards add

Each is introduced by the first card that uses it (no unused exports):

| Component | First used by | Notes |
| --- | --- | --- |
| `ScreenHeader` (title, sub, action) | T-0013 Today | replaces `.page-head` |
| `Section` (heading, action, children) | T-0013 | replaces ad hoc `.panel.pad.stack` |
| `EmptyState` (icon, title, body, action) | T-0013 | replaces `.panel.empty` |
| `SetMarks` (progress capsules) | T-0015 Session | `aria-hidden`, overall bar stays `role=progressbar` |
| `Stepper` (−, NumField, +) | T-0016 Session | reused by Body in T-0020 |
| `Sheet` handle and spacing | T-0017 | same props |

Classes in new CSS are namespaced `k-`, `today-`, `ss-` (session), etc. `kit.css` is
imported by `kit.tsx`, which loads before `styles.css` in `main.tsx`, so a bare
`.btn` in `kit.css` would lose to `styles.css`: the namespacing avoids it.

## 5. Stable accessible names (the 53 e2e checks)

`e2e/run.mjs` finds elements by role and accessible name, by visible text and by a few
class and attribute selectors. A card must keep every item below, and must not add an
element that makes one of these locators match more than once (Playwright is strict:
a second match is an error, not a first-wins).

Role and name (substring match unless noted):

- Headings: `Set up WorkStep` (onboarding H1), `Upper A` and `Lower A` (Today H1, the plan's
  day names), `Progress` (the Progress H1; no other heading may contain "progress"),
  `Plan` exact (the Plan H1; no other heading exactly "Plan"), `Settings` (no other heading
  may contain "settings"), a heading with each exercise's name in Session (`h3`, used after
  a swap), `Upper|Lower|Push|Pull|Legs` (day names, first match).
- Textbox: `/name/i` (the onboarding name field; no other textbox in step 1 whose name
  contains "name").
- Buttons: `/Get Stronger/` (goal tile, name plus description is fine), `Continue`,
  `/Intermediate/`, `4` exact (days per week), `45 min`, `30 min`, `Full gym`,
  `Build my plan`, `/Start workout/`, `Complete set 1` (and in general `Complete set N`,
  `Undo set N`), `Dismiss rest timer`, `Add set`, `/^Swap /`, `/^Skip /`, `/^Restore /`,
  `Save workout`, `Today`, `Plan`, `Progress`, `Body`, `Settings` (the tab bar and rail:
  `.last()` is used, so the bottom `<nav>` must stay last in the DOM and no button later
  in the DOM may contain those words), `Show all`, `Log weigh-in`, `/Delete weigh-in/`,
  `Start this plan`, `/Download calendar reminders/`, `Connect`.
- Labels and other roles: `Set N weight`, `Set N reps` (aria-labels, used with
  `.first()`, so a new control must not have a name containing `Set N weight`, for
  example no "Increase set 1 weight"), `/^Note for/`, `/Sync key/`, `role=progressbar`
  (Session overall sets), `role=timer` (rest timer).
- Text: `Why this number`, `After the lifting` (once per screen), `kcal / day`, `History`
  (once on Progress: no other element's text may contain "history", for example
  "Workout history"), `/1\/\d+ sets/` (the Session head, one element), `/^Synced/`,
  `/Imported 3 sets/`, `/Zzz Unknown/`.

Class and attribute selectors that code depends on (keep the class names on the same
elements):

- `.ex-row` (Today list items and the swap sheet's items), `.ex-name` (inside a sheet
  `.ex-row`), `section[aria-label="Today's exercises"]`, `section[aria-label="Exercise
  library"] li`, `section[aria-label="History"] li`, `dialog.sheet[open]`, `.check` with
  `aria-pressed` (every set has exactly one), `.check-row input` (finisher checkboxes),
  `.ex-skipped` (exactly one per skipped exercise), `.facts dd` (exactly four in the
  weight-loss plan), `input[type=file][accept*=csv]`, `section[aria-label="Finisher and
  cool-down"]` is not used but kept.
- `?demo` and `?demo=session` (dev-only demo state) and the DEV-only `#tab` hash in
  `App.tsx`.

Behaviours the e2e relies on, so layout must not break them: all of a non-skipped
exercise's set rows (inputs and `.check`) are in the DOM and visible while the exercise
is not fully done; a fully done exercise may collapse; a `fill()` on `Set 1 weight`
works in the first exercise after one set is done; no horizontal overflow at 320x568,
390x844, 844x390 and 1280x800 on all five tabs; axe (wcag2a, wcag2aa, wcag21aa) reports
nothing on onboarding, today, session, the swap sheet, progress, plan, body and settings.

Each card repeats the part of this list that its screen touches and says it STOPS and
asks before changing any e2e check.

## 6. Accessibility rules the cards hold to

- Contrast per section 2 tables; the axe `color-contrast` rule must pass on every screen
  in both light and dark.
- Targets 44px (48px in Session), 8px gaps; the harness lists any smaller interactive
  element.
- Inputs are 16px or larger (no iOS zoom).
- Visible focus: `outline: 2px solid var(--accent)` with `outline-offset: 2px`, never
  removed; on dark the accent is the pale one, so contrast against bg is above 8:1.
- State is never colour only: done sets also show a check, over-target volume shows
  "16.5 / 12", errors show an icon and text.
- Headings are in order (one H1 per screen, H2 per section, H3 per row title).
- `aria-pressed`, `aria-expanded`, `aria-current` stay as they are; icon-only buttons
  carry `aria-label`; decorative marks are `aria-hidden`.
- Reduced motion and hover gating per section 2.
- Zoom: text uses rem; the layout survives 200% text size without horizontal scroll (the
  overflow check at 320px is the stand-in).

## 7. Before and after, and the review

- Before: `docs/ui-shots/baseline/` (T-0010), 390x844 and 768x1024, light, top of each
  of the seven screens.
- After: each screen card saves `docs/ui-shots/<card>/` and commits side-by-side
  `*-pair.png` files (before on the left, after on the right) so one image is one review
  decision. The owner reviews the pair PNGs on the PR on the phone.
- Dark mode and full-page captures are opt-in flags of the harness (`--dark`, `--full`),
  run by the polish card for every screen.

## 8. Questions for the owner, before starting (batched)

| # | Question | Recommendation |
| --- | --- | --- |
| Q1 | Accent colour direction: cobalt, forest-teal, amber, or keep the vermilion? | Cobalt `#2B45D4` (pale `#93A4FF` in dark). Cool neutrals make a screen of numbers calm and the accent reads as "act here". Keep vermilion only if you like the current brand. |
| Q2 | Light, dark or both? | Both, following the phone's setting, both designed and contrast-checked. No manual toggle (it would need a stored preference). |
| Q3 | Density: comfortable (48px rows, more scrolling) or compact (40px rows)? | Comfortable. It is gym use, one hand, sweaty. Compact only on 768+. |
| Q4 | Exercise illustrations or muscle pictograms? | None. Illustrations are assets with licensing and weight, and 188 exercises is too many to do well. Text chips for muscles, lucide icons for navigation. Revisit later. |
| Q5 | Session: logging button only inside the active set (recommended), or also a duplicate "Log set" in the bottom dock? | Only in the active set, kept in the lower third by scroll anchoring. One control per action. |
| Q6 | Fully done exercises collapse to one line in Session? | Yes. Tap to reopen and edit. |
| Q7 | "Skip this day" moves from beside Start to the end of the Today list? | Yes, away from the thumb's primary target. |
| Q8 | OK to add one new file, `e2e/shots.mjs` (screenshots, overflow, axe, stable-name and target-size checks, no existing check changed), and to commit about 14 baseline PNGs plus a few pair PNGs per card under `docs/ui-shots/`? | Yes. Without it no card can prove "no overflow, no axe violations, names intact". The PNGs are small (about 50KB at 1x). |
| Q9 | Is it fine to rename visible copy where e2e does not look (for example "Day 1 of 4. Lower A is next.")? | Yes, per the copy table in section 2. |
| Q10 | Order: Today and Session first (days 1 and 2) as planned, or finish the small screens first? | As planned: they decide whether you use it. |
