# System check: what is proven, and what is not

`node e2e/check.mjs` starts the app on a throwaway database, uses it like a person would and stops it.
`--only <area>` runs one area, `--list` names them. The list of features is the one in
`days/2026-12-26.md`, "Every feature". Each row gives the area and the names of checks it prints.

Beyond the rows below, an area fails for any control it saw and never used, and for an error in the
browser console. The screens are also measured at 390x664, 360x640 and 430x739 and with text at 200%
(main action in reach, no sideways scroll, tap targets, field size, axe-core).

A check listed under "Known failures" at the end does not pass today.

## Welcome

| Feature | Area | Check |
| --- | --- | --- |
| Create account | welcome | a new account goes to setup |
| Sign in | welcome | signing in again opens the app, not setup |
| Wrong password | welcome | a wrong password is refused |
| Email already used | welcome | an email already used is refused |
| Sign out | welcome | signing out lasts after a reload; signing out keeps the workouts on the phone |
| Second device gets everything back | welcome | a second phone gets the plan, the workout and the weigh-in back |
| Deleting the account | — | **Not built yet** (T-0152) |

## Setup

| Feature | Area | Check |
| --- | --- | --- |
| Every step and choice | setup | the saved plan holds every answer (and one check per choice) |
| Going back without losing answers | setup | going back: … is kept |
| Tight spots | setup | a fifth tight spot is refused |
| Suggested stretch days | setup | suggested stretch days are saved when left alone |
| Finishing on Today | setup | today opens on the session the day calls for |

## Today, lifting

| Feature | Area | Check |
| --- | --- | --- |
| Time | today | time: more time fits more exercises; time: the choice is still there after a reload |
| Gear (my gear, dumbbells only, hotel, bodyweight) | today | gear: … only lists what that gear can do; gear: My gear is picked |
| Focus | today | emphasis: … is picked |
| Kind of session | today | kind of session: Stretch; kind of session: Circuit; kind of session: back to Lift |
| The reason behind a weight | today | an exercise says why that weight |
| Muscles worked | today | muscles worked today are listed |
| Warm-up | today | the warm-up opens to its drills |
| Finisher and cool-down | today | a finisher and a cool-down follow the lifting |
| Skip this day | today | skipping moves to the next day; the skipped day stays skipped after a reload |
| Start | today | start opens that workout |

## Today, stretch and circuit

| Feature | Area | Check |
| --- | --- | --- |
| Time | today | stretch time: … is picked; circuit time: … is picked |
| Areas to focus on | today | focus: the pick shows on Today |
| Start | today | start opens a stretch session; start opens a circuit |

## Workout

| Feature | Area | Check |
| --- | --- | --- |
| Warm-up | workout | warm-up drills can be ticked off; the warm-up can be skipped |
| Weight and rep steppers | workout | the weight stepper goes up; the rep stepper goes down |
| Typing a weight | workout | a weight can be typed |
| Complete set, undo | workout | completing a set counts it and starts the rest timer; a set can be undone |
| Reps in reserve | workout | reps in reserve is kept |
| Add set | workout | a set can be added |
| A changed weight carries to later sets | workout | a changed weight carries to the later sets |
| Rest timer: dismiss | workout | rest timer: dismiss closes it |
| Rest timer: minus 15, plus 15 | workout | **Known failure**: the timer has neither; only plus 30 passes |
| Plates | workout | the plates follow the weight |
| Note | workout | after a reload the sets, weight and note are still there |
| Swap | workout | a swap puts the picked exercise in |
| Machine taken | workout | machine taken swaps in a free weight |
| Skip and restore | workout | an exercise can be skipped; and restored |
| Supersets | workout | a superset takes turns |
| Finisher and cool-down | workout | the finisher and cool-down can be ticked off |
| How it felt | workout | how it felt: … can be picked |
| Save | workout | saving ends the workout and keeps how it felt |
| Cancel | workout | cancel throws the workout away; cancelling can be called off |
| Reload in the middle | workout | after a reload the sets, weight and note are still there |

## Stretch and circuit sessions

| Feature | Area | Check |
| --- | --- | --- |
| The countdown | stretch, circuit | the countdown runs down |
| Next and back | stretch, circuit | skip goes to the next stretch without counting the one left; skipping a station rests and shows the next one, without counting it; back returns to the first stretch not done; back returns to the first station not done |
| Pause | stretch, circuit | pause holds the countdown |
| Finish | stretch, circuit | finishing early says how much was done |
| Discard | stretch, circuit | a discarded session is not saved; a discarded circuit is not saved |
| Saved to History | stretch, circuit | the session is still in History after a reload; the circuit is still in History after a reload |

## Plan

| Feature | Area | Check |
| --- | --- | --- |
| This week | plan | the week shows seven days from Monday |
| What is next | plan | the header names what is next |
| Changing the split | plan | the split is still set after a reload |
| Changing the weekdays | plan | **Known failure**: the week follows the new weekdays |
| Program code, right and wrong | plan | the right code unlocks its program and selects it; a wrong program code is refused in plain words |
| Search | plan | search finds by name, whatever the case |
| Muscle filter | plan | … shows its exercises only |
| Show all | plan | show all lists every exercise |
| An exercise's page | plan | an exercise’s page says what it works, its gear and how to do it |
| More, less, never | plan | More is still set after a reload; Less is still set after a reload; Never is still set after a reload, and wins over More |

## Progress

| Feature | Area | Check |
| --- | --- | --- |
| Weekly review | progress | the weekly review counts sessions, sets and records |
| Sets per muscle | progress | chest counts the bench sets of the last 7 days |
| Strength over time for a chosen exercise | progress | the chart follows the chosen exercise |
| Strength by muscle | progress | each is rated by its best lift |
| History and its details | progress | a workout’s details list every set |
| Show more | progress | show more lists the rest |
| Personal records | progress | a session that beat a best is tagged |
| Streak | progress | the streak counts the three full weeks before this one |
| Logging cardio | today | cardio: what is logged adds up; cardio: still counted after a reload |

## Body

| Feature | Area | Check |
| --- | --- | --- |
| Log a weigh-in, waist | body | a weigh-in with a waist is in the list |
| Delete a weigh-in | body | a deleted weigh-in stays deleted |
| The trend | body | the trend is drawn |
| Start a weight-loss plan | body | the plan is still there after a reload |
| Change it | body | a faster pace means fewer calories |
| Stop it | body | stopping the plan offers a new one |

## Settings

| Feature | Area | Check |
| --- | --- | --- |
| Training | settings | training choices are still set after a reload |
| Schedule | settings | the schedule is still set after a reload |
| Tight spots | settings | tight spots are still set after a reload |
| Gear and owned dumbbells | settings | the gear is still set after a reload; the owned dumbbells change the loads on Today |
| Units | settings | kilograms show on Today; units and bodyweight are still set after a reload |
| Reminders (the calendar file) | settings | the calendar has the training and stretch days |
| Account | settings | signed in, the account section says who |
| Cloud sync: connect, sync now, disconnect | settings | connecting with a key syncs; sync now asks the server again; disconnecting lasts after a reload |
| Export and import a backup | settings | the backup holds what is on the phone; the backup brings everything back |
| Import a CSV with rows it doesn't know | settings | a CSV import reports what it took and what it skipped |
| Reset everything, and changing your mind | settings | everything is gone after a reload; backing out of a reset changes nothing |

## Everywhere

| Feature | Area | Check |
| --- | --- | --- |
| Tabs and the settings gear | shell | the … tab opens …; the gear on … opens Settings; Back in Settings returns to … |
| Back closes a sheet | shell | Back closes the … sheet (time, gear, kind of session, split and weekdays) |
| Working offline | shell | the app opens with no network; a set can be logged with no network |
| The offline badge | shell | the offline badge shows when the network goes |
| Installing to the home screen | shell | install: … (what the phone needs; adding it is tried by hand) |
| A planned deload week | shell | the sixth week says it is a deload week; a deload week has fewer sets; a deload week has lighter loads |
| A workout open on one phone while another syncs | shell | the open workout survives the sync; both phones end with all three workouts |

An unfinished workout stays on the phone it was started on: only finished ones are synced, so a second
phone does not show it.

One person from sign-up through a workout, every tab and a second phone is the `journey` area.

## Not built yet

These are in the day doc and have no check, because the app doesn't have them:

| Feature | Card |
| --- | --- |
| Custom: your own week, its days and exercises, Today and reminders following it | T-0140 to T-0143 |
| Deleting the account | T-0152 |

## Missing

- **"Forgot my password".** There is none: it needs an email service that hasn't been chosen. Someone who
  forgets their password can't get back into the account.

## Only by hand, on a real phone

The check drives a desktop browser that acts like a phone. Try these on an iPhone and an Android phone:

1. Add to the home screen. The icon and name are right, and it opens without browser bars.
2. On the live (built) app, open it once, switch on airplane mode, close it and open it again. The check
   registers the offline worker itself on the dev server; only the built app does it by itself.
3. After a new deploy, reopen the installed app: it shows the new version.
4. The phone's own Back gesture or button closes a sheet.
5. The keyboard doesn't cover the field being typed in or the main button.
6. Nothing hides behind the notch or the home bar.
7. In a workout the screen stays awake.
8. When rest ends the phone vibrates (where the phone's browser allows it).
9. Lock the phone during a rest, a stretch or a circuit: the time is right on return.
10. The calendar file opens in the phone's calendar with the reminders at the chosen time.
11. The backup downloads, and that file can be picked again to restore.
12. The password manager offers to save and fill the sign-in.

## Known failures

From `e2e/known/`. Each is taken out by the card that rebuilds that screen.

| Area | Check | Card |
| --- | --- | --- |
| body | the list shows the weight that was logged | T-0127 |
| plan | too few weekdays is said | T-0125 |
| plan | the week follows the new weekdays | T-0125 |
| plan | the weekdays are still set after a reload | T-0125 |
| settings | Today only asks for dumbbells that are owned | T-0124 |
| workout | main action in reach (all three sizes) | T-0123 |
| workout | rest timer: minus 15 takes fifteen seconds off | T-0123 |
| workout | rest timer: plus 15 adds fifteen seconds | T-0123 |
