import type { Row } from './exercises'

/**
 * Catalog part 4: the bodyweight library, so a kit of nothing (or just a pull-up bar) fills every required slot
 * except, with no bar, the vertical pull. Tagged by these rules:
 *  - a ladder is a `family` whose bodyweight members, within one pattern, are ordered by `ratio`: a higher ratio is a
 *    harder step (incline 0.6, push-up 1, archer 1.5);
 *  - `level` marks difficulty: 1 = a first step, 2 = needs some base, 3 = pistol, archer, handstand work, Nordic and
 *    their peers. Beginners avoid level 3 (see `score()`);
 *  - a towel, a table or a wall counts as no gear; a raised surface for the feet or the rear foot needs a bench or a box;
 *  - bodyweight rows never join a family that has loaded members, so no load transfers onto them.
 */
export const ROWS_BW: Row[] = [
  // ---- Push-up ladder (family pushup: wall 0.4, knee 0.5, incline 0.6, push-up 1, decline 1.2, archer 1.5, pseudo-planche 1.7) ----
  ['wall-push-up', 'Wall Push-Up', 'Chest', ['Triceps', 'Shoulders'], 'W', 'horizontal_push', '', 'n', 0, 'Hands on the wall at chest height, body straight. Bend the elbows until your nose nearly touches, then push away.', { family: 'pushup', ratio: 0.4, level: 1, range: [10, 20] }],
  ['knee-push-up', 'Knee Push-Up', 'Chest', ['Triceps', 'Shoulders'], 'W', 'horizontal_push', '', 'v', 0, 'Knees down, hips in line with the shoulders. Lower your chest to the floor and press up.', { family: 'pushup', ratio: 0.5, level: 1 }],
  ['decline-push-up', 'Decline Push-Up', 'Chest', ['Shoulders', 'Triceps'], 'W', 'horizontal_push', 'bn', 'v', 0, 'Feet on the bench, body straight. Lower your chest to the floor between your hands and press up.', { family: 'pushup', ratio: 1.2, level: 2 }],
  ['archer-push-up', 'Archer Push-Up', 'Chest', ['Triceps', 'Shoulders'], 'W', 'horizontal_push', '', 'n', 0, 'Hands very wide. Lower toward one hand while the other arm stays straight, press back up, and switch sides.', { family: 'pushup', ratio: 1.5, level: 3, range: [4, 10] }],
  ['pseudo-planche-push-up', 'Pseudo-Planche Push-Up', 'Chest', ['Shoulders', 'Triceps'], 'W', 'horizontal_push', '', 'n', 0, 'Hands beside your waist, fingers turned out, shoulders leaning past the hands. Keep that lean as you lower and press.', { family: 'pushup', ratio: 1.7, level: 3, range: [4, 10] }],
  // ---- Pike and handstand ladder (family pike: pike push-up 1, elevated 1.3, wall negative 1.6, wall handstand push-up 2) ----
  ['elevated-pike-push-up', 'Elevated Pike Push-Up', 'Shoulders', ['Triceps'], 'W', 'vertical_push', 'bn', 'v', 0, 'Feet on the bench, hips over your shoulders. Lower your head toward the floor between your hands, then press.', { family: 'pike', ratio: 1.3, level: 2, range: [5, 12] }],
  ['wall-handstand-push-up-negative', 'Wall Handstand Push-Up Negative', 'Shoulders', ['Triceps'], 'W', 'vertical_push', '', 'n', 0, 'Kick up to a handstand, back to the wall. Lower your head to the floor over 3 to 5 seconds, then come down.', { family: 'pike', ratio: 1.6, level: 3, range: [3, 6] }],
  ['wall-handstand-push-up', 'Wall Handstand Push-Up', 'Shoulders', ['Triceps'], 'W', 'vertical_push', '', 'n', 0, 'In a handstand against the wall, lower your head to the floor and press back to straight arms.', { family: 'pike', ratio: 2, level: 3, range: [3, 8] }],
  // ---- Pull-up ladder (family pullup: scapular 0.3, chin-up negative 0.55, pull-up negative 0.6, pull-up 1) ----
  ['scapular-pull-up', 'Scapular Pull-Up', 'Back', [], 'W', 'vertical_pull', 'pu', 'v', 0, 'Hang with straight arms. Pull your shoulder blades down and back so your body rises a little, then let them up slowly.', { family: 'pullup', ratio: 0.3, level: 1, range: [8, 12] }],
  ['chin-up-negative', 'Chin-Up Negative', 'Back', ['Biceps'], 'W', 'vertical_pull', 'pu', 'n', 0, 'Jump or step up until your chin is over the bar, palms facing you. Lower for 3 to 5 seconds to a dead hang.', { family: 'pullup', ratio: 0.55, level: 2, range: [3, 6] }],
  ['pull-up-negative', 'Pull-Up Negative', 'Back', ['Biceps'], 'W', 'vertical_pull', 'pu', 'v', 0, 'Jump or step up until your chin is over the bar, palms facing away. Lower for 3 to 5 seconds to a dead hang.', { family: 'pullup', ratio: 0.6, level: 2, range: [3, 6] }],
  // ---- Row and biceps with no gear ----
  ['under-table-row', 'Under-Table Row', 'Back', ['Biceps'], 'W', 'horizontal_pull', '', 'v', 0, 'Lie under a sturdy table and grip its edge. Keep your body straight and pull your chest up to the edge.', { family: 'invrow', ratio: 0.9, level: 1 }],
  ['isometric-towel-curl', 'Isometric Towel Curl', 'Biceps', [], 'W', 'elbow_flexion', '', 'v', 0, 'Stand on the middle of a towel and hold both ends, elbows bent to 90°. Pull up as hard as you can and hold.', { family: 'towel-curl', hold: true, level: 1, range: [15, 30] }],
  ['door-frame-curl', 'Door-Frame Biceps Curl', 'Biceps', [], 'W', 'elbow_flexion', '', 'n', 0, 'Grip the door frame with one hand, palm up, and lean back with the arm straight. Curl yourself in toward the frame.', { family: 'door-frame-curl', level: 1, range: [10, 15] }],
  // ---- Dips on a bench or box (family bench-dip: box 0.8, bench 1, feet elevated 1.3) ----
  ['box-dip', 'Box Dip', 'Triceps', [], 'W', 'elbow_extension', 'bx', 'n', 0, 'Hands on the edge of the box behind you, knees bent, feet flat. Bend the elbows straight back, then press up.', { family: 'bench-dip', ratio: 0.8, level: 1, range: [10, 15] }],
  ['feet-elevated-bench-dip', 'Feet-Elevated Bench Dip', 'Triceps', ['Chest'], 'W', 'elbow_extension', 'bn bx', 'n', 0, 'Hands on the bench behind you, heels on the box, legs straight. Lower until the upper arms are level, then press up.', { family: 'bench-dip', ratio: 1.3, level: 2 }],
  // ---- Split squats (family bw-lunge: split squat 0.8, lunge 1, Bulgarian 1.3) ----
  ['split-squat', 'Split Squat', 'Quads', ['Glutes'], 'W', 'lunge', '', 'v', 0, 'Long split stance, back heel up. Drop the back knee toward the floor, then drive up through the front foot.', { family: 'bw-lunge', ratio: 0.8, level: 1, range: [8, 15] }],
  ['bodyweight-bulgarian-split-squat', 'Bodyweight Bulgarian Split Squat', 'Quads', ['Glutes'], 'W', 'lunge', 'bn', 'v', 0, 'Rear foot on the bench, front foot well forward. Drop straight down and drive up through the front heel.', { family: 'bw-lunge', ratio: 1.3, level: 2, range: [8, 15] }],
  // ---- Single-leg squat ladder (family sl-squat: skater 0.6, box pistol 0.75, shrimp 0.9, pistol 1) ----
  // Tagged `lunge`, the catalog's single-leg knee-dominant pattern, as split squats are.
  ['skater-squat', 'Skater Squat', 'Quads', ['Glutes'], 'W', 'lunge', '', 'v', 0, 'Stand on one leg with the other bent behind you. Lower until the back knee lightly touches the floor, then stand up.', { family: 'sl-squat', ratio: 0.6, level: 2, range: [5, 10] }],
  ['box-pistol-squat', 'Box Pistol Squat', 'Quads', ['Glutes'], 'W', 'lunge', 'bx', 'n', 0, 'Stand on one leg in front of the box, the other leg out straight. Sit down to the box under control and stand back up.', { family: 'sl-squat', ratio: 0.75, level: 2, range: [5, 10] }],
  ['shrimp-squat', 'Shrimp Squat', 'Quads', ['Glutes'], 'W', 'lunge', '', 'n', 0, 'On one leg, hold the other foot behind you. Lower until that knee touches the floor; stand without pushing off it.', { family: 'sl-squat', ratio: 0.9, level: 3, range: [3, 8] }],
  ['pistol-squat', 'Pistol Squat', 'Quads', ['Glutes', 'Core'], 'W', 'lunge', '', 'v', 0, 'Stand on one leg, the other straight out in front. Sit all the way down on the standing leg and stand back up.', { family: 'sl-squat', ratio: 1, level: 3, range: [3, 8] }],
  // ---- Quads without a machine ----
  ['wall-sit', 'Wall Sit', 'Quads', ['Glutes'], 'W', 'knee_extension', '', 'v', 0, 'Back flat on the wall, thighs level with the floor, knees over the ankles. Hold.', { family: 'wall-sit', hold: true, level: 1, range: [30, 60] }],
  ['reverse-nordic', 'Reverse Nordic', 'Quads', [], 'W', 'knee_extension', '', 'n', 0, 'Kneel tall, hips straight. Lean back in one line from knees to head as far as you can control, then come back up.', { family: 'bw-quad', ratio: 0.8, level: 2, range: [6, 12] }],
  ['sissy-squat', 'Sissy Squat', 'Quads', [], 'W', 'knee_extension', '', 'n', 0, 'Hold a wall for balance. Rise onto your toes and lean back as your knees travel forward, then return.', { family: 'bw-quad', ratio: 1, level: 2, range: [8, 15] }],
  // ---- Hip hinge ladder (family bw-hinge: good morning 0.6, kickstand 0.8, single-leg 1) ----
  ['bodyweight-good-morning', 'Bodyweight Good Morning', 'Hamstrings', ['Glutes', 'Back'], 'W', 'hinge', '', 'v', 0, 'Hands behind your head, knees soft. Push the hips back until your torso is nearly flat, then drive them forward.', { family: 'bw-hinge', ratio: 0.6, level: 1, range: [12, 20] }],
  ['kickstand-rdl', 'Bodyweight Kickstand RDL', 'Hamstrings', ['Glutes', 'Back'], 'W', 'hinge', '', 'n', 0, 'Most of your weight on the front leg, back toes down for balance. Hinge until the front hamstring stretches, then stand.', { family: 'bw-hinge', ratio: 0.8, level: 1, range: [10, 15] }],
  ['bodyweight-single-leg-rdl', 'Bodyweight Single-Leg RDL', 'Hamstrings', ['Glutes', 'Back'], 'W', 'hinge', '', 'v', 0, 'Balance on one leg, hips square, and reach the other leg long behind you as you hinge. Squeeze the glute to stand.', { family: 'bw-hinge', ratio: 1, level: 2, range: [8, 15] }],
  // ---- Hamstring curl ladder (family nordic: walkout 0.4, sliding 0.6, single-leg sliding 0.8, Nordic 1) ----
  ['hamstring-walkout', 'Hamstring Walkout', 'Hamstrings', ['Glutes'], 'W', 'knee_flexion', '', 'v', 0, 'From a glute bridge, walk the heels out until the legs are nearly straight, then walk back. Keep the hips up.', { family: 'nordic', ratio: 0.4, level: 1, range: [6, 10] }],
  ['sliding-leg-curl', 'Sliding Leg Curl', 'Hamstrings', ['Glutes'], 'W', 'knee_flexion', '', 'v', 0, 'On your back, heels on a towel on a smooth floor, hips up. Pull the heels to your glutes, slide them out slowly.', { family: 'nordic', ratio: 0.6, level: 2, range: [8, 15] }],
  ['single-leg-sliding-leg-curl', 'Single-Leg Sliding Leg Curl', 'Hamstrings', ['Glutes'], 'W', 'knee_flexion', '', 'n', 0, 'On your back, one heel on a towel on a smooth floor, other leg up, hips high. Pull the heel in, slide it out slowly.', { family: 'nordic', ratio: 0.8, level: 2, range: [6, 12] }],
  // ---- Glutes and lower back ----
  ['frog-pump', 'Frog Pump', 'Glutes', [], 'W', 'hip_extension', '', 'n', 0, 'On your back, soles of the feet together, knees out. Drive your hips up and squeeze hard at the top.', { family: 'bridge', ratio: 0.8, level: 1, range: [15, 30] }],
  ['single-leg-hip-thrust', 'Single-Leg Hip Thrust', 'Glutes', ['Hamstrings'], 'W', 'hip_extension', 'bn', 'v', 0, 'Upper back on the bench, one foot planted, the other leg up. Drive the hip up and squeeze without letting it twist.', { family: 'bridge', ratio: 1.4, level: 2, range: [8, 15] }],
  ['prone-back-extension', 'Prone Back Extension', 'Back', ['Glutes', 'Hamstrings'], 'W', 'hip_extension', '', 'n', 0, 'Lie face down, hands by your ears. Lift your chest and legs a little off the floor, pause, and lower.', { family: 'back-ext', level: 1, range: [10, 15] }],
  // ---- Calves (family bw-calf: both feet 0.5, single leg 1, single leg off a box 1.3) ----
  ['double-leg-calf-raise', 'Double-Leg Calf Raise', 'Calves', [], 'W', 'calf_raise', '', 'n', 0, 'Stand tall with a hand on the wall. Rise as high as you can on both feet, pause, and lower slowly.', { family: 'bw-calf', ratio: 0.5, level: 1, range: [15, 30] }],
  ['single-leg-deficit-calf-raise', 'Single-Leg Deficit Calf Raise', 'Calves', [], 'W', 'calf_raise', 'bx', 'v', 0, 'Ball of one foot on the edge of the box, a hand on the wall. Drop the heel below the edge, then rise as high as you can.', { family: 'bw-calf', ratio: 1.3, level: 2, range: [10, 20] }],
  // ---- Core ----
  ['side-plank', 'Side Plank', 'Core', [], 'W', 'core_stability', '', 'v', 0, 'On one forearm, elbow under the shoulder, body in a straight line. Hold, then switch sides.', { family: 'side-plank', hold: true, level: 1, range: [20, 45] }],
  ['hollow-hold', 'Hollow Hold', 'Core', [], 'W', 'core_stability', '', 'v', 0, 'Lie on your back, low back pressed down. Lift your shoulders and legs, reach your arms past your head, and hold.', { family: 'hollow', hold: true, level: 2, range: [15, 40] }],
  ['bird-dog', 'Bird Dog', 'Core', ['Glutes'], 'W', 'core_stability', '', 'v', 0, 'On all fours, reach one arm forward and the opposite leg back without letting your hips tip. Pause, then switch.', { family: 'birddog', level: 1, range: [8, 14] }],
  ['l-sit', 'L-Sit', 'Core', ['Triceps'], 'W', 'core_stability', 'dp', 'n', 0, 'Press up on the dip bars with straight arms. Lift your legs straight out in front, level with your hips, and hold.', { family: 'l-sit', hold: true, level: 3, range: [10, 20] }],
  ['reverse-crunch', 'Reverse Crunch', 'Core', [], 'W', 'core_flexion', '', 'v', 0, 'On your back, knees bent. Curl your hips off the floor toward your ribs, then lower slowly.', { family: 'legraise', ratio: 0.4, level: 1, range: [10, 20] }],
  ['lying-leg-raise', 'Lying Leg Raise', 'Core', [], 'W', 'core_flexion', '', 'v', 0, 'On your back with your low back pressed down. Lower straight legs only as far as it stays there, then lift them back up.', { family: 'legraise', ratio: 0.6, level: 1, range: [10, 15] }],
  ['v-up', 'V-Up', 'Core', [], 'W', 'core_flexion', '', 'n', 0, 'Lie flat with your arms overhead. Lift your legs and torso together, reach for your toes, and lower under control.', { family: 'v-up', level: 2, range: [8, 15] }],
  ['bicycle-crunch', 'Bicycle Crunch', 'Core', [], 'W', 'core_flexion', '', 'v', 0, 'Hands by your ears, shoulders up. Bring one elbow toward the opposite knee as the other leg straightens, then alternate.', { family: 'bicycle', level: 1, range: [12, 24] }],
]
