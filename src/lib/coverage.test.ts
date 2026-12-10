import { describe, expect, it } from 'vitest'
import type { Experience, Profile, SplitStyle, Support } from '../types'
import { BY_ID, EXERCISES } from '../data/exercises'
import { ROWS_DB } from '../data/exercises-db'
import { canPerform, capabilities } from './kit'
import { generateWorkout } from './generator'
import { SPLITS, slotsFor, type DayDef } from './plan'
import type { Pattern, Setup, WorkoutRecord } from '../types'
import { ROWS_BW } from '../data/exercises-bw'

const base: Profile = {
  name: 'T', goal: 'Build Muscle', experience: 'Intermediate', daysPerWeek: 4, sessionMinutes: 60, unit: 'kg', bodyweightKg: 80,
  equipment: ['Dumbbell'], support: ['Bench'], dumbbells: [], exclusions: [], prefs: {},
  weekdays: [0, 1, 3, 4], startedOn: '2026-01-05',
}
const TODAY = '2026-02-10'
const STYLES: Exclude<SplitStyle, 'auto'>[] = ['full-body', 'upper-lower', 'ppl', 'special']
const KITS: [string, Support[]][] = [['dumbbells + bench', ['Bench']], ['dumbbells alone', []]]

/** Every distinct day the app can program: the auto splits for 2 to 6 days, then every chosen split. */
const allDays = (): DayDef[] => {
  const days = new Map<string, DayDef>()
  for (const n of [2, 3, 4, 5, 6]) for (const d of SPLITS[n]) days.set(d.name, d)
  for (const split of STYLES) for (const d of slotsFor({ daysPerWeek: 4, split })) days.set(d.name, d)
  return [...days.values()]
}

const options = (spec: DayDef['specs'][number], support: Support[]) => {
  const caps = capabilities({ ...base, equipment: ['Dumbbell'], support })
  return EXERCISES.filter(e => spec.muscles.includes(e.muscle) && spec.patterns.includes(e.pattern) &&
    (!spec.only || spec.only.includes(e.id)) && canPerform(e, caps))
}

describe('dumbbells-only coverage (T-0042)', () => {
  it('A1: every required slot of every day has an option with dumbbells, with or without a bench', () => {
    const days = allDays()
    expect(days.length).toBeGreaterThanOrEqual(14)
    for (const [kit, support] of KITS) for (const day of days) for (const spec of day.specs.filter(s => s.required)) {
      const opts = options(spec, support)
      expect(opts.length, `${day.name} / ${spec.key} with ${kit}`).toBeGreaterThan(0)
      // a lead slot needs a compound option, or the generator settles for an isolation move
      if (spec.lead) expect(opts.some(e => e.compound), `${day.name} / ${spec.key} lead with ${kit}`).toBe(true)
    }
  })

  it('A5: every Foundation slot lists a dumbbell option, hamstrings included', () => {
    const caps = capabilities({ ...base, equipment: ['Dumbbell'], support: ['Bench'] })
    for (const day of slotsFor({ daysPerWeek: 3, split: 'special' })) for (const spec of day.specs) {
      expect(spec.only, `${day.name} / ${spec.key}`).toBeDefined()
      for (const id of spec.only!) expect(BY_ID[id], `${day.name} / ${spec.key}: ${id}`).toBeDefined()
      const db = spec.only!.filter(id => BY_ID[id].equipment === 'Dumbbell' && canPerform(BY_ID[id], caps))
      expect(db.length, `${day.name} / ${spec.key}`).toBeGreaterThan(0)
    }
  })

  it('A2: the hotel setup gives a full session on every split day at 45 and 60 minutes', () => {
    const configs: Pick<Profile, 'daysPerWeek' | 'split'>[] = [
      ...([2, 3, 4, 5, 6] as const).map(daysPerWeek => ({ daysPerWeek, split: 'auto' as const })),
      ...STYLES.map(split => ({ daysPerWeek: 4 as const, split })),
    ]
    const notOk = new Set<string>()
    for (const experience of ['Beginner', 'Intermediate'] as Experience[]) for (const minutes of [45, 60]) for (const c of configs) {
      const profile: Profile = { ...base, ...c, experience }
      const n = slotsFor(profile).length
      for (let seq = 0; seq < n; seq++) {
        const g = generateWorkout({ profile, history: [], seq, minutes, setup: 'hotel', today: TODAY })
        if (g.feasibility.status !== 'ok') notOk.add(`${g.day.name}, ${experience}, ${minutes} min: ${g.feasibility.reason}`)
      }
    }
    expect([...notOk]).toEqual([])
  })
})

describe('dumbbell catalog rows (T-0042)', () => {
  /** The moves the card names, by id. The spider curl was already in the catalog as the prone incline curl. */
  const NAMED: Record<string, string> = {
    'lat pullover': 'dumbbell-lat-pullover', 'Kroc row': 'kroc-row', 'renegade row': 'dumbbell-renegade-row',
    'seal row': 'dumbbell-seal-row', 'single-arm bench press': 'single-arm-dumbbell-bench-press',
    'squeeze press': 'dumbbell-squeeze-press', 'decline press': 'decline-dumbbell-press', 'Z-press': 'dumbbell-z-press',
    'push press': 'dumbbell-push-press', 'front raise': 'dumbbell-front-raise', 'Y-raise': 'dumbbell-y-raise',
    'spider curl': 'prone-incline-curl', 'Zottman curl': 'zottman-curl', 'Tate press': 'tate-press',
    'close-grip press': 'close-grip-dumbbell-press', 'lying hamstring curl': 'dumbbell-lying-leg-curl',
    'single-leg RDL': 'dumbbell-single-leg-rdl', 'sumo deadlift': 'dumbbell-sumo-deadlift', 'hip thrust': 'dumbbell-hip-thrust',
    'glute bridge': 'dumbbell-glute-bridge', 'heel-elevated goblet squat': 'heel-elevated-goblet-squat',
    'front squat': 'dumbbell-front-squat', 'lateral lunge': 'dumbbell-lateral-lunge', 'curtsy lunge': 'dumbbell-curtsy-lunge',
    'side bend': 'dumbbell-side-bend', 'weighted crunch': 'dumbbell-weighted-crunch', woodchop: 'dumbbell-woodchop',
  }

  it('A3: at least 25 new dumbbell rows, covering every named move', () => {
    expect(ROWS_DB.filter(r => r[4] === 'D').length).toBeGreaterThanOrEqual(25)
    for (const [move, id] of Object.entries(NAMED)) {
      expect(BY_ID[id], move).toBeDefined()
      expect(BY_ID[id].equipment, move).toBe('Dumbbell')
    }
    expect(BY_ID['dumbbell-lat-pullover']).toMatchObject({ muscle: 'Back', pattern: 'vertical_pull', family: 'pullover', compound: true })
  })

  it('A4: every new row shares strength with a family that has a gym member, or starts a family of two or more', () => {
    const newIds = new Set(ROWS_DB.map(r => r[0]))
    for (const [id, , , , , , , , , , extra] of ROWS_DB) {
      expect(extra?.family, id).toBeDefined()
      expect(extra?.ratio, id).toBeGreaterThan(0)
      const members = EXERCISES.filter(e => e.family === extra!.family)
      const isNew = members.every(e => newIds.has(e.id))
      if (isNew) {
        expect(members.length, `${id}: new family ${extra!.family}`).toBeGreaterThanOrEqual(2)
        expect(members.some(e => e.famRatio === 1), `${id}: new family ${extra!.family} has a reference`).toBe(true)
      } else {
        expect(members.some(e => e.equipment !== 'Dumbbell'), `${id}: family ${extra!.family}`).toBe(true)
      }
    }
  })
})

// ---- T-0043: bodyweight library ----

/** K1 = nothing (the Bodyweight setup); K2 = a pull-up bar only. */
const BW_KITS: [string, Support[]][] = [['nothing (K1)', []], ['a pull-up bar (K2)', ['Pull-up bar']]]
const bwOptions = (spec: DayDef['specs'][number], support: Support[]) => {
  const caps = capabilities({ ...base, equipment: [], support })
  return EXERCISES.filter(e => spec.muscles.includes(e.muscle) && spec.patterns.includes(e.pattern) &&
    (!spec.only || spec.only.includes(e.id)) && canPerform(e, caps))
}
const verticalPullOnly = (spec: DayDef['specs'][number]) => spec.patterns.every(p => p === 'vertical_pull')
const CONFIGS: Pick<Profile, 'daysPerWeek' | 'split'>[] = [
  ...([2, 3, 4, 5, 6] as const).map(daysPerWeek => ({ daysPerWeek, split: 'auto' as const })),
  ...STYLES.map(split => ({ daysPerWeek: 4 as const, split })),
]
/** `n` finished sessions of one day, so the generator reaches later blocks (main lifts change every 4 sessions). */
const doneSessions = (name: string, n: number): WorkoutRecord[] => Array.from({ length: n }, (_, i) => ({
  id: `h${i}`, date: '2026-01-10', slotSeq: i, name, status: 'completed' as const, setup: 'home' as const, minutes: 60,
  deload: false, exercises: [], startedAt: 0,
}))

describe('bodyweight coverage (T-0043)', () => {
  it('A1: with a pull-up bar every required slot has an option; with nothing, every one but the vertical pull', () => {
    const missing: string[] = []
    const days = allDays()
    expect(days.length).toBeGreaterThanOrEqual(14)
    for (const [kit, support] of BW_KITS) for (const day of days) for (const spec of day.specs.filter(s => s.required)) {
      // Owner, 2026-12-10: Foundation B's press lists only loaded presses (plan.ts), so with nothing or a bar it is an
      // accepted gap that reports Limited. This is the only slot left out.
      if (day.name === 'Foundation B' && spec.key === 'press') continue
      const opts = bwOptions(spec, support)
      if (!opts.length) missing.push(`${day.name} / ${spec.key} with ${kit}`)
      else if (spec.lead && !opts.some(e => e.compound)) missing.push(`${day.name} / ${spec.key} lead with ${kit}: no compound`)
      // the one allowed gap: no bodyweight move without gear is an honest vertical pull
      if (!support.length && verticalPullOnly(spec)) expect(opts, `${day.name} / ${spec.key}`).toEqual([])
    }
    const allowed = (m: string) => m.includes('with nothing (K1)') && m.includes('/ vertical-pull ')
    expect(missing.filter(m => !allowed(m))).toEqual([])
  })

  it('A2: with nothing, a day missing its vertical pull is Limited, names a pull-up bar and still has a pull', () => {
    const pulls = new Set<Pattern>(['horizontal_pull', 'vertical_pull'])
    let checked = 0
    for (const c of CONFIGS.filter(c => c.split !== 'special')) {
      const profile: Profile = { ...base, ...c }
      for (let seq = 0; seq < slotsFor(profile).length; seq++) {
        const day = slotsFor(profile)[seq]
        if (!day.specs.some(s => s.required && verticalPullOnly(s))) continue
        checked++
        const g = generateWorkout({ profile, history: [], seq, setup: 'bodyweight', today: TODAY })
        expect(g.feasibility.status, day.name).toBe('limited')
        expect(g.feasibility.reason, day.name).toBe('Missing a vertical pull.')
        expect(g.feasibility.alternatives, day.name).toContain('Add pull-up bar')
        expect(g.exercises.some(e => pulls.has(BY_ID[e.exerciseId].pattern)), day.name).toBe(true)
        // with a bar the same day fills its vertical pull
        const k2 = generateWorkout({ profile: { ...profile, equipment: [], support: ['Pull-up bar'] }, history: [], seq, today: TODAY })
        expect(k2.feasibility.reason, `${day.name} with a bar`).not.toContain('vertical pull')
      }
    }
    expect(checked).toBeGreaterThanOrEqual(5)
  })
})

describe('bodyweight catalog rows (T-0043)', () => {
  /** The moves the card names, by id. */
  const NAMED: Record<string, string> = {
    'wall push-up': 'wall-push-up', 'knee push-up': 'knee-push-up', 'decline push-up': 'decline-push-up',
    'archer push-up': 'archer-push-up', 'pseudo-planche push-up': 'pseudo-planche-push-up',
    'elevated pike push-up': 'elevated-pike-push-up', 'wall handstand push-up negative': 'wall-handstand-push-up-negative',
    'scapular pull-up': 'scapular-pull-up', 'pull-up negative': 'pull-up-negative', 'chin-up negative': 'chin-up-negative',
    'under-table row': 'under-table-row', 'isometric towel curl': 'isometric-towel-curl',
    'box dip': 'box-dip', 'feet-elevated bench dip': 'feet-elevated-bench-dip',
    'split squat': 'split-squat', 'Bulgarian split squat': 'bodyweight-bulgarian-split-squat', 'shrimp squat': 'shrimp-squat',
    'skater squat': 'skater-squat', 'box pistol': 'box-pistol-squat', pistol: 'pistol-squat',
    'bodyweight good morning': 'bodyweight-good-morning', 'single-leg RDL': 'bodyweight-single-leg-rdl',
    'sliding leg curl': 'sliding-leg-curl', 'hamstring walkout': 'hamstring-walkout', 'single-leg hip thrust': 'single-leg-hip-thrust',
    'frog pump': 'frog-pump', 'prone back extension': 'prone-back-extension', 'single-leg calf raise': 'single-leg-deficit-calf-raise',
    'side plank': 'side-plank', 'hollow hold': 'hollow-hold', 'bird dog': 'bird-dog', 'lying leg raise': 'lying-leg-raise',
    'reverse crunch': 'reverse-crunch', 'V-up': 'v-up', 'bicycle crunch': 'bicycle-crunch', 'L-sit (dip bars)': 'l-sit',
    'wall sit': 'wall-sit', 'sissy squat': 'sissy-squat', 'reverse Nordic': 'reverse-nordic',
  }

  it('A3: at least 35 new bodyweight rows, covering every named move', () => {
    expect(ROWS_BW.filter(r => r[4] === 'W').length).toBeGreaterThanOrEqual(35)
    const fresh = new Set(ROWS_BW.map(r => r[0]))
    for (const [move, id] of Object.entries(NAMED)) {
      expect(BY_ID[id], move).toBeDefined()
      expect(fresh.has(id), `${move} is a new row`).toBe(true)
      expect(BY_ID[id].equipment, move).toBe('Bodyweight')
    }
    // a towel, a table or a wall counts as no gear
    for (const id of ['wall-push-up', 'under-table-row', 'isometric-towel-curl', 'sliding-leg-curl', 'wall-handstand-push-up-negative'])
      expect(BY_ID[id].needs, id).toEqual([])
    expect(BY_ID['l-sit'].needs).toEqual(['dip bars'])
  })

  /** Each ladder: name, family, pattern, and its steps from easiest to hardest. */
  const LADDERS: [string, string, Pattern, string[]][] = [
    ['push-up', 'pushup', 'horizontal_push', ['wall-push-up', 'knee-push-up', 'incline-push-up', 'push-up', 'decline-push-up', 'archer-push-up', 'pseudo-planche-push-up']],
    ['pike/handstand', 'pike', 'vertical_push', ['pike-push-up', 'elevated-pike-push-up', 'wall-handstand-push-up-negative', 'wall-handstand-push-up']],
    ['pull-up', 'pullup', 'vertical_pull', ['scapular-pull-up', 'chin-up-negative', 'pull-up-negative', 'pull-up']],
    ['single-leg squat', 'sl-squat', 'lunge', ['skater-squat', 'box-pistol-squat', 'shrimp-squat', 'pistol-squat']],
    ['hamstring curl', 'nordic', 'knee_flexion', ['hamstring-walkout', 'sliding-leg-curl', 'single-leg-sliding-leg-curl', 'nordic-curl']],
    ['hip hinge', 'bw-hinge', 'hinge', ['bodyweight-good-morning', 'kickstand-rdl', 'bodyweight-single-leg-rdl']],
  ]

  it('A4: six ladders, each a family of 3 or more bodyweight steps in strictly rising famRatio', () => {
    for (const [name, family, pattern, steps] of LADDERS) {
      expect(steps.length, name).toBeGreaterThanOrEqual(3)
      for (const id of steps) expect(BY_ID[id], `${name}: ${id}`).toMatchObject({ family, pattern, equipment: 'Bodyweight' })
      const ratios = steps.map(id => BY_ID[id].famRatio)
      for (let i = 1; i < ratios.length; i++) expect(ratios[i], `${name}: ${steps[i]} after ${steps[i - 1]}`).toBeGreaterThan(ratios[i - 1])
      // the family itself, ordered by famRatio, is the ladder: bodyweight only, at least 3 distinct steps
      const members = EXERCISES.filter(e => e.family === family && e.pattern === pattern)
      expect(members.every(e => e.equipment === 'Bodyweight'), name).toBe(true)
      expect(new Set(members.map(e => e.famRatio)).size, name).toBeGreaterThanOrEqual(3)
    }
    for (const id of ['archer-push-up', 'pseudo-planche-push-up', 'wall-handstand-push-up-negative', 'wall-handstand-push-up', 'pistol-squat', 'nordic-curl'])
      expect(BY_ID[id].level, id).toBe(3)
    for (const r of ROWS_BW) expect(r[10]?.level, r[0]).toBeDefined()
  })
})

describe('Beginners and level 3 (T-0043)', () => {
  const GYM: Partial<Profile> = { equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell'], support: ['Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box'] }
  const KITS_A5: [string, Setup, Partial<Profile>][] = [
    ['nothing', 'bodyweight', {}],
    ['a pull-up bar', 'home', { equipment: [], support: ['Pull-up bar'] }],
    ['bodyweight supports', 'home', { equipment: [], support: ['Pull-up bar', 'Dip bars', 'Box', 'Bench'] }],
    ['hotel', 'hotel', {}],
    ['full gym', 'home', GYM],
  ]
  const sweep = (experience: Experience, kit: Partial<Profile>, setup: Setup, visit: (g: ReturnType<typeof generateWorkout>) => void) => {
    for (const c of CONFIGS) {
      const profile: Profile = { ...base, ...kit, ...c, experience }
      const days = slotsFor(profile)
      for (let seq = 0; seq < days.length; seq++) for (const sessions of [0, 4, 8, 12])
        visit(generateWorkout({ profile, history: doneSessions(days[seq].name, sessions), seq, setup, today: TODAY }))
    }
  }

  it('A5: a Beginner never leads with a level 3 exercise, on any kit', () => {
    const bad: string[] = []
    for (const [kit, setup, gear] of KITS_A5) sweep('Beginner', gear, setup, g => {
      for (const e of g.exercises.filter(x => x.role === 'lead'))
        if (BY_ID[e.exerciseId].level === 3) bad.push(`${g.day.name} with ${kit}: ${e.exerciseId}`)
    })
    expect(bad).toEqual([])
  })

  it('A5: the level 3 penalty decides a close call: with only niche push-ups left, an Intermediate may lead with an archer, a Beginner never', () => {
    const exclusions = ['push-up', 'knee-push-up', 'incline-push-up', 'decline-push-up']
    const leads = { Beginner: new Set<string>(), Intermediate: new Set<string>() }
    for (const experience of ['Beginner', 'Intermediate'] as const) sweep(experience, { exclusions }, 'bodyweight', g => {
      for (const e of g.exercises.filter(x => x.role === 'lead')) leads[experience].add(e.exerciseId)
    })
    expect([...leads.Beginner].filter(id => BY_ID[id].level === 3)).toEqual([])
    expect([...leads.Intermediate].some(id => BY_ID[id].level === 3)).toBe(true)
  })

  it('A5: the beginner penalty still applies to Nordic curls with no gear', () => {
    const exclusions = ['hamstring-walkout', 'sliding-leg-curl']
    const seen = { Beginner: 0, Intermediate: 0 }
    for (const experience of ['Beginner', 'Intermediate'] as const) sweep(experience, { exclusions }, 'bodyweight', g => {
      seen[experience] += g.exercises.filter(e => e.exerciseId === 'nordic-curl').length
    })
    expect(seen.Beginner).toBe(0)
    expect(seen.Intermediate).toBeGreaterThan(0)
  })

  it('A5: the beginner penalty still keeps pull-ups, dips, Nordic curls and deadlifts out when a gym offers another option', () => {
    const penalised = (id: string) => ['pullup', 'dip'].includes(BY_ID[id].family) || id === 'nordic-curl' || id === 'deadlift'
    const seen = { Beginner: new Set<string>(), Intermediate: new Set<string>() }
    for (const experience of ['Beginner', 'Intermediate'] as const) sweep(experience, GYM, 'home', g => {
      for (const e of g.exercises) if (penalised(e.exerciseId)) seen[experience].add(e.exerciseId)
    })
    expect([...seen.Beginner]).toEqual([])
    expect(seen.Intermediate.size).toBeGreaterThan(0)
  })
})

describe('a loaded kit keeps loaded picks (T-0043)', () => {
  const FULL_GYM: Partial<Profile> = {
    equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'],
    support: ['Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box'],
  }
  /** This card's bodyweight rows outside Core: they must never displace a loaded option. */
  const NEW_BW = new Set(ROWS_BW.map(r => r[0]).filter(id => BY_ID[id].muscle !== 'Core'))
  const day = (i: number) => new Date(Date.UTC(2026, 0, 5) + i * 2 * 86_400_000).toISOString().slice(0, 10)

  /** Rolls one profile forward `sessions` workouts, finishing each one, and hands every generated workout to `visit`. */
  const roll = (profile: Profile, minutes: number, sessions: number, visit: (g: ReturnType<typeof generateWorkout>) => void) => {
    const history: WorkoutRecord[] = []
    for (let seq = 0; seq < sessions; seq++) {
      const today = day(seq)
      const g = generateWorkout({ profile, history, seq, minutes, today })
      visit(g)
      history.unshift({
        id: `s${seq}`, date: today, slotSeq: seq, name: g.day.name, status: 'completed', setup: 'home', minutes, deload: g.deload,
        exercises: g.exercises.map(e => ({ ...e, performed: e.planned.map(s => ({ ...s, done: true })) })), startedAt: 0,
      })
    }
  }

  it('A7: a full gym never gets one of the new non-core bodyweight rows, whatever the experience, goal, length or split', () => {
    expect(NEW_BW.size).toBeGreaterThanOrEqual(30)
    const found = new Set<string>()
    let sessions = 0
    for (const experience of ['Beginner', 'Intermediate', 'Advanced'] as Experience[])
      for (const goal of ['Build Muscle', 'Get Stronger'] as const) for (const minutes of [45, 60, 75]) for (const c of CONFIGS) {
        const profile: Profile = { ...base, ...FULL_GYM, ...c, experience, goal, startedOn: '2026-01-05' }
        roll(profile, minutes, 18, g => {
          sessions++
          for (const e of g.exercises) if (NEW_BW.has(e.exerciseId)) found.add(`${e.exerciseId} (${g.day.name}, ${experience}, ${goal}, ${minutes} min)`)
        })
      }
    expect(sessions).toBeGreaterThan(2500)
    expect([...found]).toEqual([])
  })

  it('A7: asking for more of one brings it back with a full gym', () => {
    for (const id of ['wall-sit', 'isometric-towel-curl', 'sliding-leg-curl', 'pull-up-negative', 'under-table-row']) {
      let seen = 0
      for (const c of CONFIGS.filter(c => c.split !== 'special')) {
        const profile: Profile = { ...base, ...FULL_GYM, ...c, prefs: { [id]: 'more' } }
        roll(profile, 60, 12, g => { seen += g.exercises.filter(e => e.exerciseId === id).length })
      }
      expect(seen, id).toBeGreaterThan(0)
    }
  })
})
