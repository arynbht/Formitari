# Design: Body

Picked by the owner on 2026-12-26 ("I choose 3, body"). The drawing is `design/look.html`
(open it in a browser at 390 px wide; it moves and can be used) and `design/look.png`.

## The idea

**You train a body, so every lift sits on the muscle it works, and that muscle fills as you
finish sets.** The body is how the app shows things, not decoration. When a screen can say
something with it, it does; when it can't, the screen stays plain. There is never a body on
a screen just to have one.

Calm and round, in one deep green room. One warm colour means exactly two things: *muscle
this works*, and *the one thing to do here*. If a screen is warm in three places, something
is wrong.

Dark only. Phones only: 390x664, 360x640 and 430x739, and text at 200%.

## Tokens (`src/ui/styles.css`)

| Token | Value | What it is for |
| --- | --- | --- |
| `--deep` | `#10282a` | the room: every screen's background |
| `--deep-2` | `#0b1f21` | behind an open sheet |
| `--float` | `#1c3d3f` | whatever floats: dock, sheet, a picked day, a stepper |
| `--float-press` | `#28504f` | the same, pressed |
| `--skin` | `#1b3f41` | the body |
| `--muscle` | `#2b5758` | a muscle with nothing to do |
| `--skin-on`, `--muscle-on` | `#2d5a5b`, `#3f7070` | the body on the picked day |
| `--worked` | `#ffd9a8` | a muscle this works, and the main action |
| `--worked-2` | `#c7966a` | a muscle that helps (half a set) |
| `--worked-ink` | `#2b1703` | text on `--worked` |
| `--text`, `--text-2` | `#edf6f2`, `#a9c6c1` | text, and quieter text |
| `--line` | `#5f8a88` | a line from a lift to its muscle, an underline. Never text |
| `--ok` | `#8fe3b0` | good: done, met |
| `--warn` | `#efe27c` | warning: limited, offline |
| `--bad` | `#ffaca6` | bad: failed, can't, delete |
| `--ok-bg`, `--warn-bg`, `--bad-bg` | `#173b2f`, `#35371f`, `#432a2d` | the ground of a message in that tone |

Good, warning and bad always come with a word or an icon.

**Contrast.** `--text` reads on every surface. `--text-2` reads on the room, on what floats and
on `--skin`, but not on `--muscle`, `--skin-on` or `--muscle-on`: put only `--text` there.
On `--worked` and `--worked-2` use `--worked-ink`. `src/ui/kit.test.ts` holds every pair to 4.5.

Some screen files still use older names (`--bg`, `--raised`, `--field`, `--line-strong`, `--ink`,
`--muted`, `--accent`), which point at these. New code uses the names above.

**Type.** Geist Variable. Two voices: *names* are 500 to 600 weight and tight (screen title
38, exercise in hand 27, exercise in a list 16), and *numbers you lift* are light and huge
(weight and reps 116, 104 on narrow phones, weight 300). Everything else is 15 or 16; nothing
is under 11.5. Numbers use tabular figures. Sentence case, no capitals for effect.

**Shape.** A body has no corners. Buttons, docks and fields are fully round; sheets and big
surfaces have 28 px corners. No borders around things and no cards inside cards: space and
the darker room separate them.

**Space.** 20 px at the sides, 10 px around what floats. Tap targets are at least 44 px, and
48 px during a workout.

**Motion.** Standing: 150 to 260 ms on `cubic-bezier(0.23, 1, 0.32, 1)`; sheets and putting a
workout away on `cubic-bezier(0.32, 0.72, 0, 1)`. A press shrinks to 0.95. The one moment that
matters is a muscle filling when a set is done. Everything can be interrupted, and all of it
stops when the phone asks for reduced motion.

## Parts (`src/ui/kit.tsx`)

One of each, used everywhere. If a screen needs something else, the part changes here first.

| Part | In code | Use it for | Not for |
| --- | --- | --- | --- |
| **Main button** | `MainButton` | the one thing to do here, in `--worked`. One per screen or sheet | a second action, navigation |
| **Quiet button** | `QuietButton`, or `QuietButton float` | every other action: text by default, `float` (on `--float`) when it must read as a button on its own | the thing the screen is for |
| **Card** | `Card` (no screen uses it now) | one block that floats above the room, such as the picked thing | layout or grouping: space does that. Never a card in a card |
| **List row** | `Row` | things in a list: a name, a quieter line, nothing around it. With `onClick` the whole row is the target | settings for today (a sentence) |
| **Sheet** | `Sheet` | one short choice or one thing's details, over the screen it came from | a flow of several steps: that is a screen |
| **Number stepper** | `Stepper` | a number you lift or weigh: huge and light, two round buttons under it | a choice among a few fixed values |
| **Choice** | `Seg` (one of a few), `Chip` (on or off) | round chips; the picked one is `--worked` | an action |
| **Sentence** | `src/ui/Today.tsx` | today's settings as a sentence with underlined words you can tap: "Lift for 60 min, my gear, any focus" | more than four choices, or settings that last |
| **Dock** | `Dock` | the screen's main button, floating beside the tabs. A screen with nothing to do has only the tabs | more than one button |
| **Empty** | `State kind="empty"` | nothing to list: why, and what to do | a filter that can be cleared by typing again needs no action |
| **Loading** | `State kind="loading"` | waiting longer than a moment, with nothing to show yet | a press that answers at once |
| **Error** | `State kind="error"` | the screen or block couldn't be made: what happened, and one way on | a message beside content that still works: `Notice` |
| **Done** | `State kind="done"` | something is finished and saved | a set ticked off: the muscle fills |

A sheet floats 8 px from the edges, with its title at the top left and close at the top right. It
closes by that button, by Back, by a tap outside and by dragging its head down, and focus goes
back to what opened it. The dock sits above the keyboard when that is open.

### Body (`src/ui/BodyFigure.tsx`, facts in `src/lib/figure.ts`)

The one drawing of a body, for what is worked. Don't draw another. (A body doing an exercise is Form, below.)

| To | Use |
| --- | --- |
| show what is worked | `<BodyFigure load={{ Quads: 1, Glutes: 0.5 }} />`: 1 is worked, 0.5 helps, between them is in between |
| pick a side | `view`: `both` (default: one body, front on the left, back on the right), `front`, `back` |
| show only the part a day works | `crop={cropFor(muscles)}`: `upper`, `legs` (also with core work) or `full`, all in detail. `thighs` and `shins` are the legs cut for a square |
| show the whole body large | `crop="full"`: the upper body over the big legs |
| show the whole body small | `crop="whole"`, the simple body: for sizes where detail would blur, such as the seven days of a week |
| fill one muscle, a band per set | `<BodyFigure fill={{ muscle, sets, done, least }} />`. `fillLayout(muscle, sets, least)` gives `bands`, the levels of the filling, and `rows`, where the labels go. No lines between sets: only the colour rises, under the muscle's own seams |
| draw a line to a muscle | `spot(muscle, crop)`: the view that shows it and a point inside it, as fractions of the box; nothing when the crop leaves it out |
| put numbers on muscles | `pins(muscles, crop, width, apart)`: one point per lift on its own muscle, none touching; nothing when the figure is too small |

It is as wide as its container, from 40 px to the whole phone; the screen sets that width.
`MuscleMap` (a day or a week) and `MuscleThumb` (one exercise) draw with it.

The figure is hidden from screen readers. **The screen names the muscles in words**, and
anything tapped on a body is also a button.

### Form (`src/ui/workout/HowTo.tsx`, facts in `src/lib/form/`)

A body doing the exercise, opened by "How to" in a workout. It uses the body's colours: the muscle
worked and those that help are lit, the rest is skin, and equipment is dark with light handles.
Each exercise is a few positions in `moves.ts`, from the side, front or back, whichever shows it.
`rig.ts` keeps every bone its length and hands and feet where they are placed; `body.ts` and
`gear.ts` draw. A new exercise needs a line in `moves.ts`, or `form.test.ts` fails. With reduced
motion on, the start and the end are shown side by side and it moves only when Play is pressed.
The drawings load when first opened, so a workout never waits for them.

### Logo (`src/ui/Logo.tsx`, `public/favicon.svg`)

An F made of three muscles: a long one down the side and two shorter ones off it, with even gaps, like
the seams on the body. No outline, no lines inside and nothing else in it.

- On an icon it is `--worked` on `--deep`. In the app it is the colour of the text beside it, because warm
  there means a worked muscle or the main action.
- It stands before the name, on Welcome and while the account loads. No other screen needs it.
- `public/favicon.svg` is the one drawing. After a change to it, run `node scripts/make-icons.mjs` and copy
  the paths to `Logo.tsx`; `src/lib/logo.test.ts` fails when the two differ.

## Screens

**Match the drawing.** The first view of a screen holds what its drawing holds and nothing more:
no extra line, tag, bar or button. For a screen that isn't drawn, that means its main thing and one
action. Whatever else the screen can do goes one tap away or further down. Sizes and places come
from `design/look.html` and `design/body.png`. Before a change to a screen is done, put a screenshot at 390x664
beside the drawing and list under the card's "Decisions" each difference left, and why.

Drawn:

- **Today.** The part of the body today works, large, with a line from each lift to its
  muscle: name, sets by reps, weight, and what changed since last time. On a full-body day
  show the whole figure. More lifts than fit (over six), a large text size, or two lifts on
  one muscle that would collide: the body stays, about half the screen (`design/body.png`), each
  number sits on its own muscle, and the lifts become a numbered list under it in two columns,
  one at a large text size. Nothing may ever overlap.
- **Workout.** The muscle in hand on the left fills from the bottom, one band per set; the
  weight and reps on the right. Done sets are on the muscle and are undone there. An exercise
  with more than six sets shows the bands it has room for and a count. How to, Swap, Skip and
  More are words on one line; "How to" was asked for by the owner on 2026-12-29 and is not in the drawing.
- **Custom week.** Seven small bodies, each lit by its day; the picked day's exercises under
  them, and the sets per muscle for the week on one larger body.

Not drawn. Same parts, same voice, and these ideas:

- **Stretch and circuit.** The area being worked, lit, and the time left as the huge light
  number. In a stretch the fill follows the clock instead of the sets.
- **Plan, Auto.** The same seven bodies as Custom, so the two read as one thing. The library
  is plain rows with search; an exercise's page shows its muscles on the body.
- **Progress.** *Week*: one large body lit by the week's sets, with the numbers beside the
  muscles. *Strength*: one line on an empty room, the latest number huge and light.
  *History*: rows, each with a small body.
- **Body tab.** Split into Weight and Plan. The weight is the huge light number with its
  stepper; the trend is a line under it. No figure here: it would say nothing about weight.
- **Setup.** Four questions and two optional ones, one a screen, large type, round choices. The figure appears where it
  answers something: tight spots are tapped on the body itself, with a list for anyone who
  can't tap it.
- **Settings, account, privacy.** Plain rows and pages. No figure.
- **Welcome.** The figure, large and cropped, with one sentence and two buttons.

## Never

- A figure that is the only way to read or do something. Every muscle shown is also named in
  text, and everything tapped on a body can also be reached as a button.
- Warm colour for decoration, gradients for effect, glass, glowing edges, emoji.
- Text on a muscle without checking its contrast on both the lit and the unlit side.

## How it is built

- Plain CSS with custom properties in `src/ui/`: tokens and shared controls in
  `src/ui/styles.css`, shared parts in `src/ui/kit.css`, and a file for each screen.
  Icons are `lucide-react`, always next to a word or with a name for screen readers.
- A tab is React state, not an address. Saved state lives in `src/lib/store.ts` only.
- `node e2e/check.mjs` measures every screen for contrast and other accessibility rules, tap size,
  field text size and sideways scroll.
