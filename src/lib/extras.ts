import type { Capability, Extra, Muscle, Profile, WeightPlan } from '../types'
import { gentleCardio } from './foundation'
import { capabilities } from './kit'
import { coolDown, maxLevel, warmUp } from './mobility'

/**
 * Cool-down stretches for the muscles actually trained, plus a conditioning finisher when fat loss is the aim.
 * With the day's focus muscles, warm-up drills for them go on the end (the session shows them before the first lift).
 * previous: the extras of the last session of this day, so the stretches vary.
 * room: the seconds left for the finisher and the cool-down once the lifting is settled.
 */
export function buildExtras(p: Profile, trained: Muscle[], minutes: number, plan?: WeightPlan | null, gentle?: { done: number },
  ctx: { caps?: ReadonlySet<Capability>; previous?: Extra[]; focus?: Muscle[]; room?: number } = {}): Extra[] {
  const out: Extra[] = []
  const mob = { level: maxLevel(p, !!gentle), gentle: !!gentle, caps: ctx.caps ?? capabilities(p), previous: ctx.previous ?? [], tight: p.tightSpots }
  if (gentle && minutes >= 30) {
    // Low-impact cardio after every session, whatever the goal: it carries as much of the benefit as the lifting.
    out.push(gentleCardio(gentle.done, minutes >= 60 ? 1200 : minutes >= 45 ? 900 : 600))
  } else if ((p.goal === 'Lose Fat' || plan) && minutes >= 30) {
    const secs = minutes >= 60 ? 600 : 420
    out.push({
      id: 'fin', name: minutes >= 60 ? 'Zone 2 cardio' : 'Interval finisher', kind: 'finisher', seconds: secs, done: false,
      cue: minutes >= 60 ? 'Steady effort where you can still talk in sentences: bike, incline walk, rower or elliptical.' : '30 seconds hard, 60 seconds easy, on any machine or a brisk walk. Repeat to the time.',
    })
  }
  if (minutes >= 30) {
    const count = minutes >= 60 ? 4 : 3
    out.push(...coolDown(trained, count, mob, (ctx.room ?? Infinity) - extrasSeconds(out) - count * CHANGE_SEC))
  }
  if (ctx.focus) out.push(...warmUp(ctx.focus, minutes, mob))
  return out
}
/** Getting to the next stretch or the cardio machine. */
const CHANGE_SEC = 15
/** Warm-ups run inside the warm-up time every session already has (time.ts), so they add nothing here. */
export const extrasSeconds = (e: Extra[]) => e.filter(x => x.kind !== 'warmup').reduce((t, x) => t + x.seconds + CHANGE_SEC, 0)
