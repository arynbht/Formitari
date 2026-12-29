# Product

<!-- impeccable:product-schema 1 -->

> Written from the explicit brief (the replication spec), not from an interview. Everything marked *(assumed)* is an inference to confirm.

## Platform

web, phones only and dark only: a single-page app that can be installed to the home screen, used one-handed in a gym

## Stack

React 19 + TypeScript + Vite. Email-and-password accounts (Better Auth) with sync through Turso. Sign-in comes first; after that the app works from the phone's own storage, with an offline shell, until the 24-hour sign-in ends.

## Users

A self-directed lifter training 2–6 days a week at a commercial gym or a home setup *(assumed: one person, their own phone)*. They want the app to decide the workout and tell them what to lift, then get out of the way between sets.

## Product Purpose

Formitari generates today's workout (lifting, stretch or circuit) from the user's goal, experience, equipment, available time and history, then tells them exactly what to lift and why. It is a Fitbod-style generator that fixes the reference app's known flaws:

- workouts vary session to session while main lifts stay stable for a block;
- one scheduler (a slot cursor) drives generation, the week view and reminders;
- all four goals change rep ranges, rest and set counts;
- fitting to session length is monotonic (more time never means fewer exercises);
- day requirements are met by primary movements only;
- every exercise has a staple/variant/niche tier and corrected movement tags;
- first-time weights are estimated, variants share strength, bodyweight lifts gain added load, RIR and planned deloads are supported.

Whoever would rather choose can build their own week (Custom): Formitari then changes nothing in it and only suggests the weight. It also keeps progress (sets per muscle, strength, history) and body weight, with an optional weight-loss plan.

Success: the user opens the app, sees a credible workout in seconds, logs sets with minimal taps, and sees the next target improve.

## Positioning

Honest generator: it reports Ready / Limited / Not enough equipment and explains every prescription ("why this number"). Once signed in, the phone's copy is what the app works from, so a weak signal never blocks a workout.

## Terminology

Auto = Formitari decides the week. Custom = the user decides each weekday. Slot = one training day in the split (Push, Pull, Legs…). Cursor = which slot is next. Lead = main lift of a day. Tier = staple / variant / niche. RIR = reps in reserve.

## Constraints

- Weights stored in kg; displayed in the user's unit.
- Timed holds store seconds in `reps`.
- Respect `prefers-reduced-motion`; touch targets ≥ 44px (48px during a workout); contrast ≥ 4.5:1.
