import { useState } from 'react'
import type { Equipment, Experience, Goal, Profile, Region, Support } from '../types'
import { DEFAULT_WEEKDAYS } from '../lib/plan'
import { DOW, MAX_STRETCH_DAYS, movedStretchDays, STRETCH_DAY_MINUTES, stretchDays, suggestStretchDays, trainingDays } from '../lib/schedule'
import { displayWeight, fromKg, toKg, todayISO } from '../lib/units'
import { Chip, NumField, Seg } from './kit'
import './fields.css'

export const GOALS: { v: Goal; d: string }[] = [
  { v: 'Build Muscle', d: 'Heavier leads, 6–15 reps, moderate rest.' },
  { v: 'Get Stronger', d: 'Low reps on the big lifts, long rests.' },
  { v: 'Lose Fat', d: 'Higher reps, short rests, more work per minute.' },
  { v: 'General Fitness', d: 'Balanced reps and rest, steady progress.' },
]
export const EXPERIENCE: { v: Experience; d: string }[] = [
  { v: 'Beginner', d: 'New to lifting or returning. Technique first, 6 exercises max.' },
  { v: 'Intermediate', d: 'Training consistently for a year or so.' },
  { v: 'Advanced', d: 'Years of structured training.' },
]
export const FAVOR: { v: NonNullable<Profile['favor']>; label: string; d: string }[] = [
  { v: 'any', label: 'Any', d: 'The usual pick for each lift, often a barbell for the main one.' },
  { v: 'free-weights', label: 'Free weights', d: 'Barbells, dumbbells and kettlebells before machines and cables.' },
  { v: 'dumbbells', label: 'Dumbbells', d: 'Dumbbells first, main lifts included.' },
  { v: 'bodyweight', label: 'Bodyweight', d: 'Bodyweight moves first. Weights fill in where bodyweight falls short, like lateral raises and leg curls.' },
]
/** Tight spots a lifter can pick, by the name people use for them. */
export const TIGHT_SPOTS: { v: Region; label: string }[] = [
  { v: 'Hip flexors', label: 'Hips' }, { v: 'Hamstrings', label: 'Hamstrings' }, { v: 'Lower back', label: 'Lower back' },
  { v: 'Thoracic spine', label: 'Upper back' }, { v: 'Shoulders', label: 'Shoulders' }, { v: 'Chest', label: 'Chest' },
  { v: 'Neck', label: 'Neck' }, { v: 'Glutes', label: 'Glutes' }, { v: 'Adductors', label: 'Inner thighs' },
  { v: 'Quads', label: 'Quads' }, { v: 'Calves', label: 'Calves' }, { v: 'Ankles', label: 'Ankles' }, { v: 'Wrists', label: 'Wrists' },
]
const MAX_TIGHT = 4
export const EQUIPMENT: Equipment[] = ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell']
export const SUPPORT: Support[] = ['Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box']

export function defaultProfile(): Profile {
  return {
    name: '', goal: 'Build Muscle', experience: 'Beginner', daysPerWeek: 3, sessionMinutes: 45, unit: 'lb', bodyweightKg: 75,
    equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'], support: [...SUPPORT], dumbbells: [], exclusions: [], prefs: {},
    weekdays: DEFAULT_WEEKDAYS[3], stretchDays: suggestStretchDays(DEFAULT_WEEKDAYS[3]), startedOn: todayISO(),
  }
}

type P = { p: Profile; set: (patch: Partial<Profile>) => void }

export function Choices<T extends string>({ items, value, onPick, label }: { items: { v: T; d: string; label?: string }[]; value: T; onPick: (v: T) => void; label: string }) {
  return (
    <div className="pf pf-choices" role="group" aria-label={label}>
      {items.map(i => (
        <button key={i.v} type="button" className="pf-choice" aria-pressed={i.v === value} onClick={() => onPick(i.v)}>
          <b>{i.label ?? i.v}</b><span>{i.d}</span>
        </button>
      ))}
    </div>
  )
}

export function UnitAndBody({ p, set }: P) {
  const bw = displayWeight(p.bodyweightKg, p.unit)
  return (
    <div className="pf pf-groups">
      <div className="pf-group"><span className="pf-label">Units</span>
        <Seg label="Units" value={p.unit} options={[{ value: 'lb', label: 'Pounds' }, { value: 'kg', label: 'Kilograms' }]} onChange={unit => set({ unit })} /></div>
      <label className="field">Bodyweight ({p.unit})
        <NumField label={`Bodyweight in ${p.unit}`} value={bw} step={1} min={20} max={400} onCommit={n => set({ bodyweightKg: toKg(n, p.unit) })} className="input" />
        <span className="muted xs">Only used to estimate your first working weights.</span>
      </label>
    </div>
  )
}

/** How many days a week, and how long each session is. */
export function WeekShape({ p, set }: P) {
  return (
    <div className="pf pf-groups">
      <div className="pf-group pf-per-week"><span className="pf-label">Days per week</span>
        <Seg label="Days per week" value={p.daysPerWeek} options={[2, 3, 4, 5, 6].map(n => ({ value: n, label: String(n) }))}
          onChange={n => set({ daysPerWeek: n as Profile['daysPerWeek'], weekdays: DEFAULT_WEEKDAYS[n], ...movedStretchDays(p, DEFAULT_WEEKDAYS[n]) })} /></div>
      <div className="pf-group pf-length"><span className="pf-label">Session length</span>
        <Seg label="Session length" value={p.sessionMinutes} options={[20, 30, 45, 60, 75, 90].map(n => ({ value: n, label: `${n} min` }))} onChange={n => set({ sessionMinutes: n })} /></div>
    </div>
  )
}

export function Schedule({ p, set }: P) {
  return (
    <div className="pf pf-groups">
      <WeekShape p={p} set={set} />
      <StretchDays p={p} set={set} />
    </div>
  )
}

/** Up to 3 off-days that open on a short stretch session. Lifting days can't be picked. */
export function StretchDays({ p, set }: P) {
  const lifting = new Set(trainingDays(p))
  const picked = stretchDays(p)
  const full = picked.length >= MAX_STRETCH_DAYS
  const toggle = (d: number) => set({ stretchDays: picked.includes(d) ? picked.filter(x => x !== d) : [...picked, d].sort((a, b) => a - b) })
  return (
    <div className="pf pf-group pf-days-field">
      <span className="pf-label">Stretch days</span>
      <div className="pf-days" role="group" aria-label="Stretch days">
        {DOW.map((d, i) => {
          const on = picked.includes(i), lift = lifting.has(i)
          return <button key={d} type="button" className="chip" aria-pressed={on} disabled={lift || (full && !on)} aria-label={lift ? `${d}, lifting day` : d} onClick={() => toggle(i)}>{d}</button>
        })}
      </div>
      <p className="pf-note"><span role="status">{full ? 'That’s 3, the most. Clear one to pick another.' : 'Pick up to 3 days you don’t lift.'}</span> Those days, Today starts with a {STRETCH_DAY_MINUTES}-minute stretch. Your lifting days don’t change.</p>
    </div>
  )
}

export function Gear({ p, set }: P) {
  const [dbText, setDbText] = useState(() => p.dumbbells.map(d => Math.round(fromKg(d, p.unit) * 10) / 10).join(', '))
  const has = (e: Equipment) => p.equipment.includes(e)
  const toggleEq = (e: Equipment) => set({ equipment: has(e) ? p.equipment.filter(x => x !== e) : [...p.equipment, e] })
  const toggleSup = (s: Support) => set({ support: p.support.includes(s) ? p.support.filter(x => x !== s) : [...p.support, s] })
  const commitDb = () => {
    const nums = dbText.split(/[ ,;]+/).map(Number).filter(n => Number.isFinite(n) && n > 0)
    set({ dumbbells: [...new Set(nums.map(n => toKg(n, p.unit)))].sort((a, b) => a - b) })
  }
  return (
    <div className="pf pf-groups">
      <div className="pf-presets">
        <button type="button" className="btn sm" onClick={() => set({ equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'], support: [...SUPPORT], dumbbells: [] })}>Full gym</button>
        <button type="button" className="btn sm" onClick={() => set({ equipment: ['Dumbbell', 'Bodyweight'], support: [] })}>Home dumbbells</button>
        <button type="button" className="btn sm" onClick={() => set({ equipment: ['Bodyweight'], support: [], dumbbells: [] })}>Bodyweight only</button>
      </div>
      <div className="pf-group"><span className="pf-label">Equipment</span>
        <div className="pf-chips">{EQUIPMENT.map(e => <Chip key={e} on={has(e)} onClick={() => toggleEq(e)}>{e}</Chip>)}</div></div>
      <div className="pf-group"><span className="pf-label">Support gear</span>
        <div className="pf-chips">{SUPPORT.map(s => <Chip key={s} on={p.support.includes(s)} onClick={() => toggleSup(s)}>{s}</Chip>)}</div>
        <p className="pf-note">A barbell doesn’t imply a rack, and dumbbells don’t imply a bench, so tick each one you really have.</p></div>
      {has('Dumbbell') && (
        <label className="field">Dumbbells you own ({p.unit}, optional)
          <input type="text" inputMode="decimal" className="input" placeholder="10, 15, 20, 25" value={dbText} onChange={e => setDbText(e.target.value)} onBlur={commitDb} />
          <span className="muted xs">Leave empty for an adjustable or full rack. Loads will only step between these.</span>
        </label>
      )}
    </div>
  )
}

export function TrainingStyle({ p, set }: P) {
  return <Choices label="Training style" items={FAVOR} value={p.favor ?? 'any'} onPick={favor => set({ favor })} />
}

/** The picked tight spots. At the limit, a spot that isn't picked is off. */
export function tightChoice({ p, set }: P) {
  const spots = p.tightSpots ?? []
  const full = spots.length >= MAX_TIGHT
  return {
    full,
    isOn: (r: Region) => spots.includes(r),
    isOff: (r: Region) => full && !spots.includes(r),
    toggle: (r: Region) => set({ tightSpots: spots.includes(r) ? spots.filter(x => x !== r) : [...spots, r] }),
  }
}

export function TightSpots({ p, set }: P) {
  const { full, isOn, isOff, toggle } = tightChoice({ p, set })
  return (
    <div className="pf pf-group">
      <p className="pf-note"><span role="status">{full ? 'That’s 4, the most. Clear one to pick another.' : 'Pick up to 4.'}</span> Cool-downs stretch these first, and warm-ups loosen the first one you pick.</p>
      <div className="pf-chips" role="group" aria-label="Tight spots">
        {TIGHT_SPOTS.map(t => <button key={t.v} type="button" className="chip" aria-pressed={isOn(t.v)} disabled={isOff(t.v)} onClick={() => toggle(t.v)}>{t.label}</button>)}
      </div>
    </div>
  )
}
