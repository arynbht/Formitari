# Design: Body

Picked by the owner on 2026-12-26 ("I choose 3, body"). The drawing is `design/look.html`
(open it in a browser at 390 px wide; it moves and can be used) and `design/look.png`.
The two that weren't picked are in `design/directions/`.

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

Good, warning and bad each need a colour that isn't `--worked`; they always come with a word
or an icon. T-0121 picks them and adds them here.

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

One of each, used everywhere. T-0121 builds them and says here when to use which.

- **Dock.** Floats at the bottom: the four tabs in one round bar and, beside them, the one
  thing to do on this screen, in `--worked`. A screen with nothing to do has only the tabs.
- **Main button**, **quiet button** (text, or on `--float`), **choice** (a round chip; the
  picked one is `--worked`), **stepper** (two round buttons under the number).
- **Row.** A name, a quieter line under it, and nothing around it.
- **Sheet.** Floats 8 px from the edges, title at the top left, close at the top right.
- **Sentence.** Settings for today read as a sentence with underlined words you can tap:
  "Lift for 60 min, full gym, any focus". Used only where there are two to four of them.
- **Body.** The figure, front and back, from the shapes already in `MuscleMap.tsx`. It takes
  how much each muscle is worked, and can be cropped to the part that matters.
- **Empty, loading, error, done.** One way for each: a short sentence and one action.

## Screens

Drawn:

- **Today.** The part of the body today works, large, with a line from each lift to its
  muscle: name, sets by reps, weight, and what changed since last time. On a full-body day
  show the whole figure. More lifts than fit (over six), a large text size, or two lifts on
  one muscle that would collide: the figure gets smaller and stays, and the lifts become a
  numbered list under it with the same numbers on the body. Nothing may ever overlap.
- **Workout.** The muscle in hand on the left fills from the bottom, one band per set; the
  weight and reps on the right. Done sets are on the muscle and are undone there. An exercise
  with more than six sets shows the bands it has room for and a count.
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
- **Body tab.** The weight is the huge light number with its stepper; the trend is a line
  under it. No figure here: it would say nothing about weight.
- **Setup.** One question a screen, large type, round choices. The figure appears where it
  answers something: tight spots are tapped on the body itself, with a list for anyone who
  can't tap it.
- **Settings, account, privacy.** Plain rows and pages. No figure.
- **Welcome.** The figure, large and cropped, with one sentence and two buttons.

## Never

- The old screens in these colours. The layout changes first.
- A figure that is the only way to read or do something. Every muscle shown is also named in
  text, and everything tapped on a body can also be reached as a button.
- Warm colour for decoration, gradients for effect, glass, glowing edges, emoji.
- Text on a muscle without checking its contrast on both the lit and the unlit side.

## How it is built

- Plain CSS with custom properties in `src/ui/`, one file per screen, loaded by that screen.
  Icons are `lucide-react`, always next to a word or with a name for screen readers.
- A tab is React state, not an address. Saved state lives in `src/lib/store.ts` only.
- `node e2e/check.mjs` measures every screen for contrast, tap size, sideways scroll and reach.
