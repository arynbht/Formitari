import { describe, expect, it } from 'vitest'
import type { Experience, Profile, SplitStyle, Support } from '../types'
import { BY_ID, EXERCISES } from '../data/exercises'
import { ROWS_DB } from '../data/exercises-db'
import { canPerform, capabilities } from './kit'
import { generateWorkout } from './generator'
import { SPLITS, slotsFor, type DayDef } from './plan'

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
