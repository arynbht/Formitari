import { ROWS2 } from './exercises2'
import { ROWS_DB } from './exercises-db'
import { ROWS3 } from './exercises3'
import { ROWS_BW } from './exercises-bw'
import type { Capability, Equipment, Exercise, Muscle, Pattern, Tier } from '../types'

const CAP: Record<string, Capability> = {
  bb: 'barbell', db: 'dumbbell', mc: 'machine', cb: 'cable', kb: 'kettlebell',
  bn: 'bench', rk: 'rack', pu: 'pull-up bar', dp: 'dip bars', bx: 'box',
}
const EQ: Record<string, Equipment> = {
  B: 'Barbell', D: 'Dumbbell', M: 'Machine', C: 'Cable', K: 'Kettlebell', W: 'Bodyweight',
}
const TIER: Record<string, Tier> = { s: 'staple', v: 'variant', n: 'niche' }
const COMPOUND_PATTERNS = new Set<Pattern>([
  'horizontal_push', 'incline_push', 'vertical_push', 'horizontal_pull', 'vertical_pull',
  'squat', 'lunge', 'hinge', 'hip_extension',
])

export type Row = [
  id: string, name: string, muscle: Muscle, secondary: Muscle[], equip: string, pattern: Pattern,
  needs: string, tier: string, bw: number, cue: string,
  extra?: { family?: string; ratio?: number; hold?: boolean; range?: [number, number]; level?: 1 | 2 | 3 },
]

const ROWS: Row[] = [
  // ---- Chest ----
  ['barbell-bench-press', 'Barbell Bench Press', 'Chest', ['Triceps', 'Shoulders'], 'B', 'horizontal_push', 'bb bn rk', 's', 0.75, 'Shoulder blades pinned back, bar to mid-chest, press in a slight arc.', { family: 'bench', ratio: 1 }],
  ['dumbbell-bench-press', 'Dumbbell Bench Press', 'Chest', ['Triceps', 'Shoulders'], 'D', 'horizontal_push', 'db bn', 's', 0.3, 'Elbows about 45° from the torso, press up and slightly together.', { family: 'bench', ratio: 0.37 }],
  ['machine-chest-press', 'Machine Chest Press', 'Chest', ['Triceps', 'Shoulders'], 'M', 'horizontal_push', 'mc', 's', 0.6, 'Handles at mid-chest height; push without letting the shoulders roll forward.', { family: 'bench', ratio: 0.8 }],
  ['smith-bench-press', 'Smith Machine Bench Press', 'Chest', ['Triceps', 'Shoulders'], 'M', 'horizontal_push', 'mc bn', 'v', 0.65, 'Set the bench so the bar lands over mid-chest.', { family: 'bench', ratio: 0.9 }],
  ['dumbbell-floor-press', 'Dumbbell Floor Press', 'Chest', ['Triceps'], 'D', 'horizontal_push', 'db', 'v', 0.28, 'Lower until the triceps touch the floor, pause, press.', { family: 'bench', ratio: 0.33 }],
  ['push-up', 'Push-Up', 'Chest', ['Triceps', 'Shoulders'], 'W', 'horizontal_push', '', 's', 0, 'Body in one line, chest to the floor, elbows tucked.', { family: 'pushup' }],
  ['incline-push-up', 'Incline Push-Up', 'Chest', ['Triceps', 'Shoulders'], 'W', 'horizontal_push', '', 'v', 0, 'Hands on a raised surface; an easier ladder step toward push-ups.', { family: 'pushup', ratio: 0.6 }],
  ['incline-dumbbell-press', 'Incline Dumbbell Press', 'Chest', ['Shoulders', 'Triceps'], 'D', 'incline_push', 'db bn', 's', 0.26, 'Bench at 30°. Press over the upper chest.', { family: 'incline', ratio: 1 }],
  ['incline-barbell-press', 'Incline Barbell Press', 'Chest', ['Shoulders', 'Triceps'], 'B', 'incline_push', 'bb bn rk', 'v', 0.6, 'Bench at 30°, bar to the upper chest.', { family: 'incline', ratio: 2.4 }],
  ['incline-machine-press', 'Incline Machine Press', 'Chest', ['Shoulders', 'Triceps'], 'M', 'incline_push', 'mc', 'v', 0.5, 'Drive through the palms, keep ribs down.', { family: 'incline', ratio: 2.1 }],
  ['dip', 'Chest Dip', 'Chest', ['Triceps', 'Shoulders'], 'W', 'incline_push', 'dp', 'v', 0, 'Lean forward, lower until the upper arm is parallel to the floor.', { family: 'dip' }],
  ['cable-fly', 'Cable Fly', 'Chest', ['Shoulders'], 'C', 'chest_fly', 'cb', 's', 0.12, 'Soft elbows, hug a barrel, squeeze at the middle.', { family: 'fly', ratio: 1 }],
  ['dumbbell-fly', 'Dumbbell Fly', 'Chest', ['Shoulders'], 'D', 'chest_fly', 'db bn', 'v', 0.1, 'Slight elbow bend, stretch wide, bring the arc back together.', { family: 'fly', ratio: 0.9 }],
  ['pec-deck', 'Pec Deck', 'Chest', [], 'M', 'chest_fly', 'mc', 'v', 0.35, 'Forearms on pads, squeeze with the chest, not the hands.', { family: 'fly', ratio: 2.5 }],
  // ---- Shoulders / delts ----
  ['overhead-press', 'Overhead Press', 'Shoulders', ['Triceps'], 'B', 'vertical_push', 'bb', 's', 0.5, 'Glutes tight, press in a straight line, head through at the top.', { family: 'ohp', ratio: 1 }],
  ['dumbbell-shoulder-press', 'Dumbbell Shoulder Press', 'Shoulders', ['Triceps'], 'D', 'vertical_push', 'db', 's', 0.2, 'Palms forward, press to a light lockout above the shoulders.', { family: 'ohp', ratio: 0.38 }],
  ['machine-shoulder-press', 'Machine Shoulder Press', 'Shoulders', ['Triceps'], 'M', 'vertical_push', 'mc', 'v', 0.4, 'Seat so handles start at ear level.', { family: 'ohp', ratio: 0.9 }],
  ['arnold-press', 'Arnold Press', 'Shoulders', ['Triceps'], 'D', 'vertical_push', 'db', 'v', 0.16, 'Rotate palms from facing you to facing forward as you press.', { family: 'ohp', ratio: 0.3 }],
  ['kettlebell-press', 'Kettlebell Press', 'Shoulders', ['Triceps', 'Core'], 'K', 'vertical_push', 'kb', 'v', 0.2, 'Rack the bell on the forearm, press straight up.', { family: 'ohp', ratio: 0.35 }],
  ['pike-push-up', 'Pike Push-Up', 'Shoulders', ['Triceps'], 'W', 'vertical_push', '', 'v', 0, 'Hips high, head toward the floor between the hands.', { family: 'pike' }],
  ['dumbbell-lateral-raise', 'Dumbbell Lateral Raise', 'Side Delts', [], 'D', 'lateral_raise', 'db', 's', 0.08, 'Lead with the elbows to just above shoulder height, no swinging.', { family: 'lateral', ratio: 1, range: [10, 20] }],
  ['cable-lateral-raise', 'Cable Lateral Raise', 'Side Delts', [], 'C', 'lateral_raise', 'cb', 's', 0.06, 'Cable crosses the body for constant tension.', { family: 'lateral', ratio: 0.7, range: [10, 20] }],
  ['machine-lateral-raise', 'Machine Lateral Raise', 'Side Delts', [], 'M', 'lateral_raise', 'mc', 'v', 0.18, 'Elbows against the pads, lift out to the sides.', { family: 'lateral', ratio: 2, range: [10, 20] }],
  ['face-pull', 'Face Pull', 'Rear Delts', ['Back'], 'C', 'rear_delt', 'cb', 's', 0.18, 'Rope to the forehead, pull apart, thumbs back.', { family: 'rear', ratio: 1, range: [12, 20] }],
  ['reverse-pec-deck', 'Reverse Pec Deck', 'Rear Delts', ['Back'], 'M', 'rear_delt', 'mc', 'v', 0.25, 'Arms wide and level with the shoulders; lead with the elbows.', { family: 'rear', ratio: 1.4, range: [12, 20] }],
  ['dumbbell-rear-delt-fly', 'Bent-Over Rear Delt Fly', 'Rear Delts', ['Back'], 'D', 'rear_delt', 'db', 'v', 0.07, 'Hinge forward, sweep the weights out wide.', { family: 'rear', ratio: 0.5, range: [12, 20] }],
  ['cable-rear-delt-fly', 'Cable Rear Delt Fly', 'Rear Delts', [], 'C', 'rear_delt', 'cb', 'v', 0.07, 'Cross the cables, pull wide at shoulder height.', { family: 'rear', ratio: 0.45, range: [12, 20] }],
  ['prone-ytw-raise', 'Prone Y-T-W Raise', 'Rear Delts', ['Back'], 'W', 'rear_delt', '', 'n', 0, 'Lying face down, lift arms in a Y, a T, then a W.', { family: 'ytw', range: [10, 15] }],
  ['upright-row-barbell', 'Barbell Upright Row', 'Side Delts', ['Shoulders'], 'B', 'upright_row', 'bb', 'n', 0.25, 'Wide grip, elbows lead, stop at the chest.', { family: 'upright' }],
  // ---- Triceps ----
  ['triceps-pushdown', 'Triceps Pushdown', 'Triceps', [], 'C', 'elbow_extension', 'cb', 's', 0.25, 'Elbows pinned, extend fully, control the way up.', { family: 'tri-push', ratio: 1 }],
  ['overhead-cable-extension', 'Overhead Cable Triceps Extension', 'Triceps', [], 'C', 'elbow_extension', 'cb', 's', 0.2, 'Elbows by the ears, stretch long, extend.', { family: 'tri-over', ratio: 1 }],
  ['dumbbell-overhead-extension', 'Dumbbell Overhead Extension', 'Triceps', [], 'D', 'elbow_extension', 'db', 's', 0.16, 'Both hands on one dumbbell, lower behind the head.', { family: 'tri-over', ratio: 0.8 }],
  ['skull-crusher', 'Skull Crusher', 'Triceps', [], 'B', 'elbow_extension', 'bb bn', 'v', 0.3, 'Lower toward the forehead, elbows fixed.', { family: 'tri-lying', ratio: 1 }],
  ['dumbbell-kickback', 'Dumbbell Kickback', 'Triceps', [], 'D', 'elbow_extension', 'db', 'n', 0.05, 'Upper arm parallel to the floor, extend and squeeze.', { family: 'tri-kick', ratio: 1 }],
  ['close-grip-bench', 'Close-Grip Bench Press', 'Triceps', ['Chest', 'Shoulders'], 'B', 'horizontal_push', 'bb bn rk', 'v', 0.6, 'Hands shoulder width, elbows tucked.', { family: 'bench', ratio: 0.85 }],
  ['triceps-dip', 'Triceps Dip', 'Triceps', ['Chest'], 'W', 'elbow_extension', 'dp', 'v', 0, 'Torso upright, elbows back, lower under control.', { family: 'dip' }],
  ['bench-dip', 'Bench Dip', 'Triceps', [], 'W', 'elbow_extension', 'bn', 'n', 0, 'Hands on the bench behind you, bend elbows straight back.', { family: 'bench-dip' }],
  ['diamond-push-up', 'Diamond Push-Up', 'Triceps', ['Chest'], 'W', 'elbow_extension', '', 'v', 0, 'Hands under the chest forming a diamond.', { family: 'pushup', ratio: 0.9 }],
  // ---- Back ----
  ['pull-up', 'Pull-Up', 'Back', ['Biceps'], 'W', 'vertical_pull', 'pu', 's', 0, 'Start from a dead hang, chin over the bar, no kipping.', { family: 'pullup' }],
  ['chin-up', 'Chin-Up', 'Back', ['Biceps'], 'W', 'vertical_pull', 'pu', 'v', 0, 'Palms facing you, chest to the bar.', { family: 'pullup', ratio: 1.1 }],
  ['lat-pulldown', 'Lat Pulldown', 'Back', ['Biceps'], 'C', 'vertical_pull', 'cb', 's', 0.6, 'Lean back slightly, pull to the upper chest, elbows down.', { family: 'pulldown', ratio: 1 }],
  ['neutral-grip-pulldown', 'Neutral-Grip Pulldown', 'Back', ['Biceps'], 'C', 'vertical_pull', 'cb', 'v', 0.6, 'Narrow neutral handle, drive elbows to the ribs.', { family: 'pulldown', ratio: 1 }],
  ['assisted-pull-up', 'Assisted Pull-Up', 'Back', ['Biceps'], 'M', 'vertical_pull', 'mc', 'v', 0.5, 'Use as little assistance as you can.', { family: 'pulldown', ratio: 0.9 }],
  ['straight-arm-pulldown', 'Straight-Arm Pulldown', 'Back', [], 'C', 'vertical_pull', 'cb', 'n', 0.25, 'Arms nearly straight, sweep the bar to the thighs.', { family: 'straightarm', range: [10, 15] }],
  ['barbell-row', 'Barbell Row', 'Back', ['Biceps', 'Rear Delts'], 'B', 'horizontal_pull', 'bb', 's', 0.65, 'Hinge to about 45°, pull to the lower ribs, no heaving.', { family: 'row', ratio: 1 }],
  ['dumbbell-row', 'One-Arm Dumbbell Row', 'Back', ['Biceps'], 'D', 'horizontal_pull', 'db', 's', 0.3, 'Pull the elbow to the hip, shoulder stays square.', { family: 'row', ratio: 0.4 }],
  ['seated-cable-row', 'Seated Cable Row', 'Back', ['Biceps'], 'C', 'horizontal_pull', 'cb', 's', 0.6, 'Tall chest, pull to the navel, pause and squeeze.', { family: 'row', ratio: 0.85 }],
  ['machine-row', 'Chest-Supported Machine Row', 'Back', ['Biceps', 'Rear Delts'], 'M', 'horizontal_pull', 'mc', 's', 0.55, 'Chest on the pad, elbows past the torso.', { family: 'row', ratio: 0.8 }],
  ['chest-supported-dumbbell-row', 'Chest-Supported Dumbbell Row', 'Back', ['Biceps', 'Rear Delts'], 'D', 'horizontal_pull', 'db bn', 'v', 0.25, 'Lie face down on an incline bench and row.', { family: 'row', ratio: 0.38 }],
  ['kettlebell-row', 'Kettlebell Row', 'Back', ['Biceps'], 'K', 'horizontal_pull', 'kb', 'v', 0.3, 'Flat back, row to the hip.', { family: 'row', ratio: 0.4 }],
  ['inverted-row', 'Inverted Row', 'Back', ['Biceps'], 'W', 'horizontal_pull', 'rk', 'v', 0, 'Bar at waist height, body straight, chest to the bar.', { family: 'invrow' }],
  ['door-frame-row', 'Door-Frame Row', 'Back', ['Biceps'], 'W', 'horizontal_pull', '', 'n', 0, 'Hold a sturdy door frame, lean back and row yourself up.', { family: 'invrow', ratio: 0.7, range: [10, 15] }],
  // ---- Biceps ----
  ['dumbbell-curl', 'Dumbbell Curl', 'Biceps', [], 'D', 'elbow_flexion', 'db', 's', 0.13, 'Elbows by the sides, rotate the palm up as you curl.', { family: 'curl', ratio: 1 }],
  ['barbell-curl', 'Barbell Curl', 'Biceps', [], 'B', 'elbow_flexion', 'bb', 's', 0.3, 'Stand tall, no swing, full range.', { family: 'curl', ratio: 2 }],
  ['hammer-curl', 'Hammer Curl', 'Biceps', [], 'D', 'elbow_flexion', 'db', 's', 0.14, 'Neutral grip, thumbs up.', { family: 'hammer', ratio: 1 }],
  ['incline-dumbbell-curl', 'Incline Dumbbell Curl', 'Biceps', [], 'D', 'elbow_flexion', 'db bn', 'v', 0.1, 'Arms hang behind the torso for a deep stretch.', { family: 'curl', ratio: 0.85 }],
  ['cable-curl', 'Cable Curl', 'Biceps', [], 'C', 'elbow_flexion', 'cb', 'v', 0.2, 'Constant tension, squeeze at the top.', { family: 'curl', ratio: 1.6 }],
  ['preacher-curl-machine', 'Preacher Curl Machine', 'Biceps', [], 'M', 'elbow_flexion', 'mc', 'v', 0.25, 'Arms on the pad, lower all the way.', { family: 'curl', ratio: 1.6 }],
  ['concentration-curl', 'Concentration Curl', 'Biceps', [], 'D', 'elbow_flexion', 'db', 'n', 0.1, 'Elbow braced on the inner thigh.', { family: 'curl', ratio: 0.8 }],
  // ---- Quads ----
  ['back-squat', 'Back Squat', 'Quads', ['Glutes', 'Core'], 'B', 'squat', 'bb rk', 's', 1.1, 'Brace, break at hips and knees together, hit depth, drive up.', { family: 'squat', ratio: 1 }],
  ['front-squat', 'Front Squat', 'Quads', ['Glutes', 'Core'], 'B', 'squat', 'bb rk', 'v', 0.85, 'Elbows high, upright torso.', { family: 'squat', ratio: 0.8 }],
  ['leg-press', 'Leg Press', 'Quads', ['Glutes'], 'M', 'squat', 'mc', 's', 1.8, 'Feet shoulder width, knees track the toes, never lock out hard.', { family: 'squat', ratio: 1.6 }],
  ['hack-squat', 'Hack Squat', 'Quads', ['Glutes'], 'M', 'squat', 'mc', 'v', 1.2, 'Back on the pad, deep controlled reps.', { family: 'squat', ratio: 1.1 }],
  ['goblet-squat', 'Goblet Squat', 'Quads', ['Glutes', 'Core'], 'D', 'squat', 'db', 's', 0.3, 'Hold one weight at the chest, elbows between the knees.', { family: 'squat', ratio: 0.35 }],
  ['kettlebell-goblet-squat', 'Kettlebell Goblet Squat', 'Quads', ['Glutes', 'Core'], 'K', 'squat', 'kb', 'v', 0.3, 'Bell at the chest, sit between the heels.', { family: 'squat', ratio: 0.35 }],
  ['bodyweight-squat', 'Bodyweight Squat', 'Quads', ['Glutes'], 'W', 'squat', '', 'v', 0, 'Arms forward for balance, full depth.', { family: 'bw-squat', range: [12, 25] }],
  ['bulgarian-split-squat', 'Bulgarian Split Squat', 'Quads', ['Glutes'], 'D', 'lunge', 'db bn', 's', 0.2, 'Rear foot on the bench, drop straight down.', { family: 'lunge', ratio: 0.9 }],
  ['walking-lunge', 'Walking Lunge', 'Quads', ['Glutes', 'Hamstrings'], 'D', 'lunge', 'db', 's', 0.2, 'Long steps, torso upright.', { family: 'lunge', ratio: 0.9 }],
  ['reverse-lunge', 'Reverse Lunge', 'Quads', ['Glutes'], 'D', 'lunge', 'db', 'v', 0.2, 'Step back, front shin vertical.', { family: 'lunge', ratio: 0.9 }],
  ['step-up', 'Step-Up', 'Quads', ['Glutes'], 'D', 'lunge', 'db bx', 'v', 0.2, 'Drive through the front heel, control the descent.', { family: 'lunge', ratio: 0.9 }],
  ['bodyweight-lunge', 'Bodyweight Lunge', 'Quads', ['Glutes'], 'W', 'lunge', '', 'v', 0, 'Alternate legs with control.', { family: 'bw-lunge', range: [10, 20] }],
  ['leg-extension', 'Leg Extension', 'Quads', [], 'M', 'knee_extension', 'mc', 's', 0.5, 'Pause and squeeze at the top.', { family: 'legext', ratio: 1, range: [10, 20] }],
  // ---- Hamstrings / glutes ----
  ['romanian-deadlift', 'Romanian Deadlift', 'Hamstrings', ['Glutes', 'Back'], 'B', 'hinge', 'bb', 's', 0.9, 'Push the hips back, bar slides down the thighs, feel the stretch.', { family: 'rdl', ratio: 1 }],
  ['dumbbell-romanian-deadlift', 'Dumbbell Romanian Deadlift', 'Hamstrings', ['Glutes', 'Back'], 'D', 'hinge', 'db', 's', 0.3, 'Soft knees, hips back, weights close to the legs.', { family: 'rdl', ratio: 0.38 }],
  ['deadlift', 'Deadlift', 'Hamstrings', ['Glutes', 'Back', 'Core'], 'B', 'hinge', 'bb', 'v', 1.2, 'Wedge into the bar, push the floor away, lock hips and knees together.', { family: 'deadlift', ratio: 1, range: [4, 6] }],
  ['kettlebell-swing', 'Kettlebell Swing', 'Glutes', ['Hamstrings', 'Back'], 'K', 'hinge', 'kb', 'v', 0.35, 'Hinge, snap the hips, the bell floats.', { family: 'swing', range: [12, 20] }],
  ['good-morning', 'Good Morning', 'Hamstrings', ['Glutes', 'Back'], 'B', 'hinge', 'bb rk', 'n', 0.4, 'Bar on the back, hinge to a flat torso.', { family: 'rdl', ratio: 0.45 }],
  ['hip-thrust', 'Hip Thrust', 'Glutes', ['Hamstrings'], 'B', 'hip_extension', 'bb bn', 's', 1, 'Upper back on the bench, chin tucked, squeeze at the top.', { family: 'thrust', ratio: 1 }],
  ['glute-bridge', 'Glute Bridge', 'Glutes', ['Hamstrings'], 'W', 'hip_extension', '', 'v', 0, 'Feet flat, drive the hips up and squeeze.', { family: 'bridge', range: [12, 20] }],
  ['cable-kickback', 'Cable Kickback', 'Glutes', [], 'C', 'hip_extension', 'cb', 'v', 0.1, 'Kick back without arching the lower back.', { family: 'kickback', range: [10, 15] }],
  ['leg-curl', 'Seated Leg Curl', 'Hamstrings', [], 'M', 'knee_flexion', 'mc', 's', 0.45, 'Curl all the way, control the return.', { family: 'legcurl', ratio: 1, range: [8, 15] }],
  ['lying-leg-curl', 'Lying Leg Curl', 'Hamstrings', [], 'M', 'knee_flexion', 'mc', 'v', 0.4, 'Hips down on the pad.', { family: 'legcurl', ratio: 0.95, range: [8, 15] }],
  ['nordic-curl', 'Nordic Curl', 'Hamstrings', [], 'W', 'knee_flexion', '', 'n', 0, 'Lower as slowly as you can.', { family: 'nordic', range: [3, 6], level: 3 }],
  // ---- Calves ----
  ['standing-calf-raise', 'Standing Calf Raise', 'Calves', [], 'M', 'calf_raise', 'mc', 's', 0.8, 'Full stretch at the bottom, pause at the top.', { family: 'calf', ratio: 1, range: [10, 20] }],
  ['seated-calf-raise', 'Seated Calf Raise', 'Calves', [], 'M', 'calf_raise', 'mc', 'v', 0.5, 'Knees bent works the soleus.', { family: 'calf', ratio: 0.6, range: [10, 20] }],
  ['dumbbell-calf-raise', 'Dumbbell Calf Raise', 'Calves', [], 'D', 'calf_raise', 'db', 'v', 0.25, 'Stand on a step edge, full stretch.', { family: 'calf', ratio: 0.3, range: [12, 20] }],
  ['bodyweight-calf-raise', 'Single-Leg Calf Raise', 'Calves', [], 'W', 'calf_raise', '', 'v', 0, 'Hold a wall for balance, full range.', { family: 'bw-calf', range: [12, 25] }],
  // ---- Core ----
  ['plank', 'Plank', 'Core', [], 'W', 'core_stability', '', 's', 0, 'Ribs down, glutes tight, a straight line.', { family: 'plank', hold: true, range: [30, 60] }],
  ['hanging-leg-raise', 'Hanging Leg Raise', 'Core', [], 'W', 'core_flexion', 'pu', 's', 0, 'Curl the pelvis up, no swinging.', { family: 'legraise', range: [8, 15] }],
  ['cable-crunch', 'Cable Crunch', 'Core', [], 'C', 'core_flexion', 'cb', 's', 0.3, 'Round the spine down toward the knees.', { family: 'crunch', ratio: 1, range: [10, 15] }],
  ['ab-wheel', 'Ab Wheel Rollout', 'Core', [], 'W', 'core_stability', '', 'v', 0, 'Roll out only as far as you can keep the ribs down.', { family: 'wheel', range: [6, 12] }],
  ['dead-bug', 'Dead Bug', 'Core', [], 'W', 'core_stability', '', 'v', 0, 'Low back stays on the floor.', { family: 'deadbug', range: [8, 14] }],
  ['crunch', 'Crunch', 'Core', [], 'W', 'core_flexion', '', 'v', 0, 'Curl the ribs to the pelvis.', { family: 'crunch', range: [12, 20] }],
]

export const EXERCISES: Exercise[] = [...ROWS, ...ROWS2, ...ROWS_DB, ...ROWS3, ...ROWS_BW].map(([id, name, muscle, secondary, equip, pattern, needs, tier, bw, cue, extra]) => {
  const capabilities = needs ? needs.split(' ').map(k => CAP[k]) : []
  return {
    id, name, muscle, secondary,
    equipment: EQ[equip],
    pattern,
    needs: capabilities,
    tier: TIER[tier],
    compound: COMPOUND_PATTERNS.has(pattern) && secondary.length > 0,
    family: extra?.family ?? id,
    famRatio: extra?.ratio ?? 1,
    bw,
    hold: extra?.hold,
    range: extra?.range,
    level: extra?.level,
    cue,
  }
})

export const BY_ID: Record<string, Exercise> = Object.fromEntries(EXERCISES.map(e => [e.id, e]))

/** Capabilities a kit can provide. A barbell does not imply a rack; dumbbells do not imply a bench. */
export const EQUIPMENT_CAP: Partial<Record<Equipment, Capability>> = {
  Barbell: 'barbell', Dumbbell: 'dumbbell', Machine: 'machine', Cable: 'cable', Kettlebell: 'kettlebell',
}
export const SUPPORT_CAP: Record<string, Capability> = {
  Bench: 'bench', Rack: 'rack', 'Pull-up bar': 'pull-up bar', 'Dip bars': 'dip bars', Box: 'box',
}
