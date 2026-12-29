import type { Row } from './exercises'

/**
 * Catalog part 3: Traps, Forearms, Adductors and Abductors, plus carries and conditioning moves.
 * Tagged by the rules at the top of `exercises2.ts`, and:
 *  - shrugs are `shrug`, wrist work is `wrist`, inner and outer hip work is `hip_adduction` / `hip_abduction`;
 *  - carries are `carry` and timed (`hold`, seconds in reps); a carry's primary muscle is what gives out first;
 *  - burpees, thrusters and the like are `conditioning` (a kettlebell swing stays a hinge);
 *  - neither `carry` nor `conditioning` is a compound pattern, so they never lead a day;
 *  - the Cossack squat is a lateral lunge for the adductors, and the prone Y raise a raise for the lower traps.
 * Near-duplicates share a `family`, so they are swap options and never share a day.
 */
export const ROWS3: Row[] = [
  // ---- Traps ----
  ['barbell-shrug', 'Barbell Shrug', 'Traps', [], 'B', 'shrug', 'bb', 's', 0.8, 'Arms long, lift the shoulders straight up toward the ears, pause, lower slowly.', { family: 'shrug', ratio: 1, range: [10, 15] }],
  ['dumbbell-shrug', 'Dumbbell Shrug', 'Traps', [], 'D', 'shrug', 'db', 's', 0.3, 'Weights at your sides, shrug straight up and pause. No rolling.', { family: 'shrug', ratio: 0.4, range: [10, 15] }],
  ['cable-shrug', 'Cable Shrug', 'Traps', [], 'C', 'shrug', 'cb', 'v', 0.4, 'Stand between the low pulleys, shrug up and hold for a second.', { family: 'shrug', ratio: 0.55, range: [10, 15] }],
  ['smith-shrug', 'Smith Machine Shrug', 'Traps', [], 'M', 'shrug', 'mc', 'v', 0.7, 'Bar against the thighs, lift the shoulders straight up.', { family: 'shrug', ratio: 0.9, range: [10, 15] }],
  ['kettlebell-shrug', 'Kettlebell Shrug', 'Traps', [], 'K', 'shrug', 'kb', 'n', 0.25, 'A bell in each hand, shrug up, pause at the top.', { family: 'shrug', ratio: 0.33, range: [10, 15] }],
  ['prone-y-raise', 'Prone Y Raise', 'Traps', ['Rear Delts'], 'W', 'rear_delt', '', 'n', 0, 'Lie face down, thumbs up, lift the arms in a Y by pulling the shoulder blades down.', { family: 'ytw', range: [10, 15] }],
  // ---- Forearms ----
  ['dumbbell-wrist-curl', 'Dumbbell Wrist Curl', 'Forearms', [], 'D', 'wrist', 'db', 's', 0.1, 'Sit, forearm on your thigh, palm up. Curl the wrist without lifting the elbow.', { family: 'wrist-curl', ratio: 0.4, range: [12, 20] }],
  ['barbell-wrist-curl', 'Barbell Wrist Curl', 'Forearms', [], 'B', 'wrist', 'bb', 'v', 0.25, 'Sit, forearms on your thighs, palms up. Let the bar roll to the fingers, then curl it back.', { family: 'wrist-curl', ratio: 1, range: [12, 20] }],
  ['cable-wrist-curl', 'Cable Wrist Curl', 'Forearms', [], 'C', 'wrist', 'cb', 'n', 0.12, 'Sit facing a low pulley, forearms on your thighs, palms up, curl the wrists.', { family: 'wrist-curl', ratio: 0.5, range: [12, 20] }],
  ['reverse-wrist-curl', 'Reverse Wrist Curl', 'Forearms', [], 'D', 'wrist', 'db', 'v', 0.06, 'Sit, forearm on your thigh, palm down. Lift the back of the hand. Go light.', { family: 'reverse-wrist-curl', range: [12, 20] }],
  // ---- Carries (timed) ----
  ['farmer-carry', 'Farmer Carry', 'Forearms', ['Traps', 'Core'], 'D', 'carry', 'db', 's', 0.5, 'Heavy dumbbells at your sides, stand tall, walk with short steady steps.', { family: 'farmer', ratio: 1, hold: true, range: [30, 60] }],
  ['kettlebell-farmer-carry', 'Kettlebell Farmer Carry', 'Forearms', ['Traps', 'Core'], 'K', 'carry', 'kb', 'v', 0.5, 'A bell in each hand, shoulders down, walk tall without leaning.', { family: 'farmer', ratio: 1, hold: true, range: [30, 60] }],
  ['suitcase-carry', 'Suitcase Carry', 'Core', ['Forearms', 'Traps'], 'D', 'carry', 'db', 'v', 0.4, 'One dumbbell in one hand, walk without leaning toward it. Switch hands halfway.', { family: 'suitcase', hold: true, range: [30, 60] }],
  ['overhead-carry', 'Overhead Carry', 'Shoulders', ['Core', 'Traps'], 'D', 'carry', 'db', 'n', 0.2, 'Press a dumbbell overhead, lock the arm, ribs down, walk slowly. Switch hands halfway.', { family: 'overhead-carry', hold: true, range: [20, 40] }],
  // ---- Adductors ----
  ['adductor-machine', 'Adductor Machine', 'Adductors', [], 'M', 'hip_adduction', 'mc', 's', 0.5, 'Squeeze the pads together, pause, open slowly.', { family: 'adduction', ratio: 1, range: [10, 20] }],
  ['cable-hip-adduction', 'Cable Hip Adduction', 'Adductors', [], 'C', 'hip_adduction', 'cb', 'v', 0.06, 'Cuff on the near ankle, sweep the leg across in front of the other, control it back.', { family: 'adduction', ratio: 0.15, range: [10, 15] }],
  ['side-lying-adduction', 'Side-Lying Adduction', 'Adductors', [], 'W', 'hip_adduction', '', 'v', 0, 'Lie on your side, top foot planted in front. Lift the bottom leg and lower it slowly.', { family: 'side-adduction', range: [12, 20] }],
  ['copenhagen-plank', 'Copenhagen Plank', 'Adductors', ['Core'], 'W', 'hip_adduction', 'bn', 'n', 0, 'Side plank with the top leg on a bench or chair. Lift the hips and hold.', { family: 'copenhagen', hold: true, range: [15, 30] }],
  ['cossack-squat', 'Cossack Squat', 'Adductors', ['Quads', 'Glutes'], 'W', 'lunge', '', 'v', 0, 'Wide stance, sit into one hip with the other leg straight, toes up. Alternate sides.', { family: 'cossack', range: [6, 12] }],
  ['goblet-cossack-squat', 'Goblet Cossack Squat', 'Adductors', ['Quads', 'Glutes'], 'D', 'lunge', 'db', 'n', 0.12, 'Hold a dumbbell at the chest, sit into one hip, the other leg stays straight.', { family: 'cossack', ratio: 1, range: [6, 12] }],
  // ---- Abductors ----
  ['abductor-machine', 'Abductor Machine', 'Abductors', [], 'M', 'hip_abduction', 'mc', 's', 0.45, 'Push the pads apart, pause, return slowly.', { family: 'abduction', ratio: 1, range: [12, 20] }],
  ['cable-hip-abduction', 'Cable Hip Abduction', 'Abductors', [], 'C', 'hip_abduction', 'cb', 'v', 0.06, 'Cuff on the far ankle, lift the leg out to the side without leaning.', { family: 'abduction', ratio: 0.15, range: [12, 20] }],
  ['side-lying-hip-abduction', 'Side-Lying Hip Abduction', 'Abductors', ['Glutes'], 'W', 'hip_abduction', '', 'v', 0, 'Lie on your side, lift the top leg a little behind you, toes pointing forward.', { family: 'side-abduction', range: [12, 20] }],
  ['dumbbell-side-lying-abduction', 'Dumbbell Side-Lying Abduction', 'Abductors', ['Glutes'], 'D', 'hip_abduction', 'db', 'n', 0.04, 'Rest a light dumbbell on the outer thigh, lift the top leg, lower slowly.', { family: 'side-abduction', range: [10, 15] }],
  ['fire-hydrant', 'Fire Hydrant', 'Abductors', ['Glutes'], 'W', 'hip_abduction', '', 'n', 0, 'On hands and knees, lift one bent knee out to the side. Keep the hips level.', { family: 'hydrant', range: [12, 20] }],
  // ---- Conditioning ----
  ['burpee', 'Burpee', 'Quads', ['Chest', 'Core'], 'W', 'conditioning', '', 's', 0, 'Squat, hands down, jump the feet back, chest to the floor. Jump the feet in, then jump up.', { family: 'burpee', range: [8, 15] }],
  ['mountain-climber', 'Mountain Climber', 'Core', ['Shoulders', 'Quads'], 'W', 'conditioning', '', 'v', 0, 'Hands under the shoulders, drive the knees to the chest one at a time, hips low.', { family: 'climber', range: [20, 40] }],
  ['jumping-jack', 'Jumping Jack', 'Calves', ['Shoulders'], 'W', 'conditioning', '', 'v', 0, 'Jump the feet wide as the arms go overhead, then back together. Land softly.', { family: 'jack', range: [20, 40] }],
  ['squat-jump', 'Squat Jump', 'Quads', ['Glutes', 'Calves'], 'W', 'conditioning', '', 'v', 0, 'Squat down, jump as high as you can, land softly and sink into the next rep.', { family: 'squat-jump', range: [8, 15] }],
  ['dumbbell-thruster', 'Dumbbell Thruster', 'Quads', ['Shoulders', 'Glutes', 'Triceps'], 'D', 'conditioning', 'db', 'v', 0.12, 'Dumbbells at the shoulders, squat, then drive up and press overhead in one move.', { family: 'thruster', ratio: 1, range: [8, 12] }],
  ['kettlebell-thruster', 'Kettlebell Thruster', 'Quads', ['Shoulders', 'Glutes', 'Triceps'], 'K', 'conditioning', 'kb', 'v', 0.12, 'Bells racked at the shoulders, squat, then stand and press overhead in one move.', { family: 'thruster', ratio: 1, range: [8, 12] }],
]
