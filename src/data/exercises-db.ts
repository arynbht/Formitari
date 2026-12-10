import type { Row } from './exercises'

/**
 * Catalog part 3: dumbbell equivalents, so a dumbbells-only kit (with or without a bench) fills every required slot.
 * Tagged by the same rules as part 2:
 *  - each row joins its gym equivalent's `family` with a `ratio` (per dumbbell, against the family reference), so
 *    strength transfers both ways; a row with no gym equivalent starts a family of at least two;
 *  - the lat pullover is the dumbbell stand-in for a vertical pull (`vertical_pull`, Back); the bent-arm chest
 *    pullover in part 2 stays `chest_fly`, so the two can share a day;
 *  - front raises train the front delts (`Shoulders`) and use the raise pattern; Y-raises are side-delt raises;
 *  - side bends and woodchops count as `core_flexion`, the closest pattern there is.
 */
export const ROWS_DB: Row[] = [
  // ---- Back ----
  ['dumbbell-lat-pullover', 'Dumbbell Lat Pullover', 'Back', ['Chest', 'Triceps'], 'D', 'vertical_pull', 'db bn', 'v', 0.22, 'Arms nearly straight, lower the weight behind your head until the lats stretch, then pull it back over your chest.', { family: 'pullover', ratio: 0.9, range: [8, 15] }],
  ['dumbbell-floor-pullover', 'Dumbbell Floor Pullover', 'Back', ['Chest', 'Triceps'], 'D', 'vertical_pull', 'db', 'n', 0.2, 'Lie on the floor, knees bent. Lower the weight behind your head until it nearly touches, then pull it back over your chest.', { family: 'pullover', ratio: 0.85, range: [8, 15] }],
  ['kroc-row', 'Kroc Row', 'Back', ['Biceps', 'Rear Delts'], 'D', 'horizontal_pull', 'db', 'n', 0.4, 'Brace one hand on your knee and row a heavy dumbbell to the hip for high reps. A little body English is fine.', { family: 'row', ratio: 0.5, range: [10, 20] }],
  ['dumbbell-renegade-row', 'Dumbbell Renegade Row', 'Back', ['Biceps', 'Core'], 'D', 'horizontal_pull', 'db', 'n', 0.2, 'Plank on the dumbbells, feet wide. Row one to the hip without letting the hips turn.', { family: 'row', ratio: 0.3 }],
  ['dumbbell-seal-row', 'Dumbbell Seal Row', 'Back', ['Biceps', 'Rear Delts'], 'D', 'horizontal_pull', 'db bn', 'n', 0.25, 'Lie face down on a flat bench, arms hanging. Row both weights up without lifting your chest.', { family: 'row', ratio: 0.35 }],
  // ---- Chest ----
  ['single-arm-dumbbell-bench-press', 'Single-Arm Dumbbell Bench Press', 'Chest', ['Triceps', 'Shoulders', 'Core'], 'D', 'horizontal_push', 'db bn', 'n', 0.28, 'Press one dumbbell and brace so your body stays square on the bench.', { family: 'bench', ratio: 0.35 }],
  ['dumbbell-squeeze-press', 'Dumbbell Squeeze Press', 'Chest', ['Triceps'], 'D', 'horizontal_push', 'db bn', 'n', 0.2, 'Palms facing, squeeze the dumbbells together hard for the whole rep.', { family: 'bench', ratio: 0.25 }],
  ['decline-dumbbell-press', 'Decline Dumbbell Press', 'Chest', ['Triceps', 'Shoulders'], 'D', 'horizontal_push', 'db bn', 'n', 0.32, 'Legs hooked on a decline bench, press over the lower chest.', { family: 'bench', ratio: 0.39 }],
  ['close-grip-dumbbell-press', 'Close-Grip Dumbbell Press', 'Triceps', ['Chest', 'Shoulders'], 'D', 'horizontal_push', 'db bn', 'n', 0.22, 'Dumbbells touching, palms facing. Lower to the chest with the elbows tucked.', { family: 'bench', ratio: 0.28 }],
  // ---- Shoulders ----
  ['dumbbell-z-press', 'Dumbbell Z-Press', 'Shoulders', ['Triceps', 'Core'], 'D', 'vertical_push', 'db', 'n', 0.16, 'Sit on the floor with your legs straight out. Press overhead without leaning back.', { family: 'ohp', ratio: 0.32 }],
  ['dumbbell-push-press', 'Dumbbell Push Press', 'Shoulders', ['Triceps', 'Quads'], 'D', 'vertical_push', 'db', 'n', 0.25, 'Dip at the knees, drive up, and use that drive to press the weights overhead.', { family: 'ohp', ratio: 0.45 }],
  ['dumbbell-front-raise', 'Dumbbell Front Raise', 'Shoulders', [], 'D', 'lateral_raise', 'db', 'v', 0.08, 'Thumbs up, raise to shoulder height in front of you, no swinging.', { family: 'front-raise', ratio: 1, range: [10, 15] }],
  ['seated-dumbbell-front-raise', 'Seated Dumbbell Front Raise', 'Shoulders', [], 'D', 'lateral_raise', 'db bn', 'n', 0.07, 'Sit tall at the end of the bench and raise to shoulder height.', { family: 'front-raise', ratio: 0.9, range: [10, 15] }],
  ['dumbbell-y-raise', 'Incline Dumbbell Y-Raise', 'Side Delts', ['Rear Delts'], 'D', 'lateral_raise', 'db bn', 'n', 0.04, 'Chest on an incline bench, thumbs up, raise the arms in a Y.', { family: 'lateral', ratio: 0.6, range: [10, 20] }],
  // ---- Arms ----
  ['zottman-curl', 'Zottman Curl', 'Biceps', [], 'D', 'elbow_flexion', 'db', 'n', 0.1, 'Curl up palms up, turn the palms down at the top, then lower slowly.', { family: 'curl', ratio: 0.75 }],
  ['tate-press', 'Tate Press', 'Triceps', [], 'D', 'elbow_extension', 'db bn', 'n', 0.1, 'Lie flat, elbows out. Lower the inner ends of the dumbbells to your chest, then extend.', { family: 'tri-lying', ratio: 0.4 }],
  // ---- Legs ----
  ['dumbbell-lying-leg-curl', 'Dumbbell Lying Leg Curl', 'Hamstrings', [], 'D', 'knee_flexion', 'db', 'v', 0.1, 'Face down on a bench or the floor, a dumbbell held between your feet. Curl your heels toward your glutes.', { family: 'legcurl', ratio: 0.22, range: [10, 15] }],
  ['dumbbell-single-leg-rdl', 'Dumbbell Single-Leg Romanian Deadlift', 'Hamstrings', ['Glutes', 'Back'], 'D', 'hinge', 'db', 'v', 0.2, 'Balance on one leg, hips square, and reach the back leg long as you hinge.', { family: 'rdl', ratio: 0.28 }],
  ['dumbbell-sumo-deadlift', 'Dumbbell Sumo Deadlift', 'Hamstrings', ['Glutes', 'Quads', 'Back'], 'D', 'hinge', 'db', 'n', 0.4, 'Wide stance, toes out. Hold one dumbbell by the end and push the floor away, chest up.', { family: 'deadlift', ratio: 0.33 }],
  ['dumbbell-hip-thrust', 'Dumbbell Hip Thrust', 'Glutes', ['Hamstrings'], 'D', 'hip_extension', 'db bn', 'v', 0.35, 'Upper back on the bench, dumbbell on the hips, chin tucked. Drive up and squeeze.', { family: 'thrust', ratio: 0.35 }],
  ['dumbbell-glute-bridge', 'Dumbbell Glute Bridge', 'Glutes', ['Hamstrings'], 'D', 'hip_extension', 'db', 'v', 0.3, 'On your back with a dumbbell on your hips. Drive the hips up and squeeze at the top.', { family: 'thrust', ratio: 0.3 }],
  ['heel-elevated-goblet-squat', 'Heel-Elevated Goblet Squat', 'Quads', ['Glutes', 'Core'], 'D', 'squat', 'db', 'v', 0.25, 'Heels on a plate or wedge, weight at the chest. Sit straight down and let the knees travel forward.', { family: 'squat', ratio: 0.3 }],
  ['dumbbell-front-squat', 'Dumbbell Front Squat', 'Quads', ['Glutes', 'Core'], 'D', 'squat', 'db', 'v', 0.22, 'One end of each dumbbell on your shoulders, elbows high. Squat with the torso upright.', { family: 'squat', ratio: 0.3 }],
  ['dumbbell-lateral-lunge', 'Dumbbell Lateral Lunge', 'Quads', ['Glutes'], 'D', 'lunge', 'db', 'n', 0.15, 'Step wide to one side and sit back into that hip, other leg straight. Push back to the start.', { family: 'lunge', ratio: 0.7 }],
  ['dumbbell-curtsy-lunge', 'Dumbbell Curtsy Lunge', 'Glutes', ['Quads'], 'D', 'lunge', 'db', 'n', 0.15, 'Step one leg back and across behind the other, hips square, and drop straight down.', { family: 'lunge', ratio: 0.7 }],
  ['dumbbell-leg-extension', 'Seated Dumbbell Leg Extension', 'Quads', [], 'D', 'knee_extension', 'db bn', 'n', 0.06, 'Sit at the end of the bench, a dumbbell held between your feet. Straighten the knees and pause.', { family: 'legext', ratio: 0.12, range: [12, 20] }],
  // ---- Core ----
  ['dumbbell-side-bend', 'Dumbbell Side Bend', 'Core', [], 'D', 'core_flexion', 'db', 'v', 0.3, 'Stand tall with one dumbbell at your side. Bend toward it, then pull back up with the other side.', { family: 'side-bend', ratio: 1, range: [10, 15] }],
  ['seated-dumbbell-side-bend', 'Seated Dumbbell Side Bend', 'Core', [], 'D', 'core_flexion', 'db bn', 'n', 0.25, 'Sit at the end of the bench with your hips still. Bend to the side and pull back up.', { family: 'side-bend', ratio: 0.85, range: [10, 15] }],
  ['dumbbell-weighted-crunch', 'Weighted Crunch', 'Core', [], 'D', 'core_flexion', 'db', 'v', 0.12, 'Hold a dumbbell on your chest and curl the ribs toward the pelvis.', { family: 'crunch', ratio: 0.4, range: [10, 15] }],
  ['dumbbell-woodchop', 'Dumbbell Woodchop', 'Core', ['Shoulders'], 'D', 'core_flexion', 'db', 'n', 0.1, 'Hold one dumbbell in both hands. Chop from above one shoulder down to the opposite hip, turning through the trunk.', { family: 'twist', ratio: 1, range: [10, 15] }],
]
