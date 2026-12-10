import type { Extra, Muscle, Profile, WeightPlan } from '../types'

/** floor: done lying or kneeling (left out on gentle days); gentle: only used on gentle days */
const MOBILITY: { name: string; muscles: Muscle[]; seconds: number; cue: string; floor?: true; gentle?: true }[] = [
  { name: 'Doorway chest stretch', muscles: ['Chest', 'Shoulders', 'Side Delts'], seconds: 45, cue: 'Forearm on the frame, turn away until you feel the chest open.' },
  { name: 'Child’s pose with reach', muscles: ['Back', 'Rear Delts'], seconds: 45, cue: 'Sit back on the heels, walk the hands to one side, breathe into the ribs.', floor: true },
  { name: 'Cross-body shoulder stretch', muscles: ['Shoulders', 'Rear Delts', 'Side Delts'], seconds: 30, cue: 'Pull one arm across the chest, keep the shoulder down.' },
  { name: 'Overhead triceps stretch', muscles: ['Triceps', 'Biceps'], seconds: 30, cue: 'Elbow up by the ear, gently press it back.' },
  { name: 'Kneeling hip flexor stretch', muscles: ['Quads', 'Glutes'], seconds: 45, cue: 'Tuck the pelvis, push the hips forward until the front of the hip stretches.', floor: true },
  { name: 'Figure-four glute stretch', muscles: ['Glutes', 'Hamstrings'], seconds: 45, cue: 'Lying down, ankle over the opposite knee, pull the thigh toward you.', floor: true },
  { name: 'Standing calf stretch', muscles: ['Calves'], seconds: 30, cue: 'Heel down, lean into a wall.' },
  { name: 'Seated hamstring reach', muscles: ['Hamstrings', 'Back'], seconds: 45, cue: 'Long spine, hinge from the hips toward the toes.' },
  { name: 'Cat-cow', muscles: ['Back', 'Core'], seconds: 40, cue: 'Alternate rounding and arching the spine slowly.', floor: true },
  { name: 'Standing quad stretch', muscles: ['Quads'], seconds: 40, cue: 'One hand on a wall, hold the ankle or trouser leg behind you, knees together. A strap or towel helps.', gentle: true },
  { name: 'Seated figure-four stretch', muscles: ['Glutes', 'Hamstrings'], seconds: 45, cue: 'Sit tall on a bench, ankle over the opposite knee, lean forward from the hips.', gentle: true },
  { name: 'Seated side reach', muscles: ['Back', 'Core'], seconds: 40, cue: 'Sit tall, reach one arm overhead and lean the other way. Breathe slowly.', gentle: true },
]

/** Cool-down mobility for the muscles actually trained, plus a conditioning finisher when fat loss is the aim. */
export function buildExtras(p: Profile, trained: Muscle[], minutes: number, plan?: WeightPlan | null, gentle = false): Extra[] {
  const out: Extra[] = []
  const set = new Set(trained)
  if (minutes >= 30) {
    const pick = MOBILITY.filter(m => (gentle ? !m.floor : !m.gentle) && m.muscles.some(x => set.has(x))).slice(0, minutes >= 60 ? 4 : 3)
    pick.forEach((m, i) => out.push({ id: `mob${i}`, name: m.name, kind: 'mobility', seconds: m.seconds, cue: m.cue, done: false }))
  }
  if (gentle && minutes >= 30) {
    // Low-impact cardio after every session, whatever the goal: it carries as much of the benefit as the lifting.
    out.unshift({
      id: 'fin', name: 'Easy cardio', kind: 'finisher', seconds: minutes >= 60 ? 1200 : minutes >= 45 ? 900 : 600, done: false,
      cue: 'Incline walk, bike or elliptical at a pace where you can still talk in sentences. No running or jumping needed. Walks on rest days count too.',
    })
  } else if ((p.goal === 'Lose Fat' || plan) && minutes >= 30) {
    const secs = minutes >= 60 ? 600 : 420
    out.unshift({
      id: 'fin', name: minutes >= 60 ? 'Zone 2 cardio' : 'Interval finisher', kind: 'finisher', seconds: secs, done: false,
      cue: minutes >= 60 ? 'Steady effort where you can still talk in sentences: bike, incline walk, rower or elliptical.' : '30 seconds hard, 60 seconds easy, on any machine or a brisk walk. Repeat to the time.',
    })
  }
  return out
}
export const extrasSeconds = (e: Extra[]) => e.reduce((t, x) => t + x.seconds + 15, 0)
