import type { Exercise, Pattern } from '../types'
import arms from '../assets/photos/arms.webp'
import core from '../assets/photos/core.webp'
import hinge from '../assets/photos/hinge.webp'
import lunge from '../assets/photos/lunge.webp'
import overhead from '../assets/photos/overhead.webp'
import press from '../assets/photos/press.webp'
import pull from '../assets/photos/pull.webp'
import row from '../assets/photos/row.webp'
import squat from '../assets/photos/squat.webp'
export { default as onboardPhoto } from '../assets/photos/onboard.webp'
export { default as setupPhoto } from '../assets/photos/setup.webp'

/** One photograph per movement family (Unsplash, see docs/photo-credits.md); a stand-in for the pattern, not the exact exercise. */
const BY_PATTERN: Record<Pattern, string> = {
  horizontal_push: press, incline_push: press, chest_fly: press,
  vertical_push: overhead, lateral_raise: overhead, upright_row: overhead, rear_delt: overhead,
  horizontal_pull: row, vertical_pull: pull,
  squat, knee_extension: squat,
  hinge, hip_extension: hinge, knee_flexion: hinge,
  lunge, calf_raise: lunge,
  elbow_flexion: arms, elbow_extension: arms,
  core_flexion: core, core_stability: core,
}
export const exercisePhoto = (ex: Pick<Exercise, 'pattern'> | undefined) => (ex ? BY_PATTERN[ex.pattern] : squat)
