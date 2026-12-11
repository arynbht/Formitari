import { useState } from 'react'
import { Check, Dumbbell, Flame, Heart, Trophy, type LucideIcon } from 'lucide-react'
import type { Equipment, Experience, Goal, Profile, Region, Support } from '../types'
import { DEFAULT_WEEKDAYS } from '../lib/plan'
import { DOW, MAX_STRETCH_DAYS, movedStretchDays, STRETCH_DAY_MINUTES, stretchDays, suggestStretchDays, trainingDays } from '../lib/schedule'
import { displayWeight, fromKg, toKg, todayISO } from '../lib/units'
import { Chip, NumField, Seg } from './kit'
import './onboarding.css'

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

const TILE_ICON: Record<string, LucideIcon> = { 'Build Muscle': Dumbbell, 'Get Stronger': Trophy, 'Lose Fat': Flame, 'General Fitness': Heart }

export function Choices<T extends string>({ items, value, onPick, label }: { items: { v: T; d: string; label?: string }[]; value: T; onPick: (v: T) => void; label: string }) {
  return (
    <div className="stack-sm" role="group" aria-label={label}>
      {items.map(i => {
        const Icon = TILE_ICON[i.v]
        const on = i.v === value
        return (
          <button key={i.v} type="button" className="choice ob-tile" aria-pressed={on} onClick={() => onPick(i.v)}>
            {Icon && <Icon className="ob-tile-icon" size={22} aria-hidden="true" />}
            <span className="ob-tile-text"><b>{i.label ?? i.v}</b><span>{i.d}</span></span>
            <Check className="ob-tile-check" size={20} strokeWidth={3} aria-hidden="true" />
          </button>
        )
      })}
    </div>
  )
}

export function UnitAndBody({ p, set }: P) {
  const bw = displayWeight(p.bodyweightKg, p.unit)
  return (
    <div className="stack">
      <div className="stack-sm ob-seg"><span className="small" style={{ fontWeight: 560 }}>Units</span>
        <Seg label="Units" value={p.unit} options={[{ value: 'lb', label: 'Pounds' }, { value: 'kg', label: 'Kilograms' }]} onChange={unit => set({ unit })} /></div>
      <label className="field">Bodyweight ({p.unit})
        <NumField label={`Bodyweight in ${p.unit}`} value={bw} step={1} min={20} max={400} onCommit={n => set({ bodyweightKg: toKg(n, p.unit) })} className="input" />
        <span className="muted xs">Only used to estimate your first working weights.</span>
      </label>
    </div>
  )
}

export function Schedule({ p, set }: P) {
  return (
    <div className="stack">
      <div className="stack-sm ob-seg"><span className="small" style={{ fontWeight: 560 }}>Days per week</span>
        <Seg label="Days per week" value={p.daysPerWeek} options={[2, 3, 4, 5, 6].map(n => ({ value: n, label: String(n) }))}
          onChange={n => set({ daysPerWeek: n as Profile['daysPerWeek'], weekdays: DEFAULT_WEEKDAYS[n], ...movedStretchDays(p, DEFAULT_WEEKDAYS[n]) })} /></div>
      <div className="stack-sm ob-seg"><span className="small" style={{ fontWeight: 560 }}>Session length</span>
        <Seg label="Session length" value={p.sessionMinutes} options={[20, 30, 45, 60, 75, 90].map(n => ({ value: n, label: `${n} min` }))} onChange={n => set({ sessionMinutes: n })} /></div>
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
    <div className="stack-sm ob-days-field">
      <span className="small" style={{ fontWeight: 560 }}>Stretch days</span>
      <div className="ob-chips ob-days" role="group" aria-label="Stretch days">
        {DOW.map((d, i) => {
          const on = picked.includes(i), lift = lifting.has(i)
          return <button key={d} type="button" className="chip" aria-pressed={on} disabled={lift || (full && !on)} aria-label={lift ? `${d}, lifting day` : d} onClick={() => toggle(i)}>{d}</button>
        })}
      </div>
      <span className="muted xs">{full ? 'That’s 3, the most. Clear one to pick another.' : 'Pick up to 3 days you don’t lift.'} Those days, Today starts with a {STRETCH_DAY_MINUTES}-minute stretch. Your lifting days don’t change.</span>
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
    <div className="stack">
      <div className="row wrap ob-chips">
        <button className="btn sm" onClick={() => set({ equipment: ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight'], support: [...SUPPORT], dumbbells: [] })}>Full gym</button>
        <button className="btn sm" onClick={() => set({ equipment: ['Dumbbell', 'Bodyweight'], support: [] })}>Home dumbbells</button>
        <button className="btn sm" onClick={() => set({ equipment: ['Bodyweight'], support: [], dumbbells: [] })}>Bodyweight only</button>
      </div>
      <div className="stack-sm"><span className="small" style={{ fontWeight: 560 }}>Equipment</span>
        <div className="row wrap ob-chips">{EQUIPMENT.map(e => <Chip key={e} on={has(e)} onClick={() => toggleEq(e)}>{e}</Chip>)}</div></div>
      <div className="stack-sm"><span className="small" style={{ fontWeight: 560 }}>Support gear</span>
        <div className="row wrap ob-chips">{SUPPORT.map(s => <Chip key={s} on={p.support.includes(s)} onClick={() => toggleSup(s)}>{s}</Chip>)}</div>
        <span className="muted xs">A barbell doesn’t imply a rack, and dumbbells don’t imply a bench, so tick each one you really have.</span></div>
      {has('Dumbbell') && (
        <label className="field">Dumbbells you own ({p.unit}, optional)
          <input type="text" inputMode="decimal" className="input ob-input" placeholder="10, 15, 20, 25" value={dbText} onChange={e => setDbText(e.target.value)} onBlur={commitDb} />
          <span className="muted xs">Leave empty for an adjustable or full rack. Loads will only step between these.</span>
        </label>
      )}
    </div>
  )
}

export function TrainingStyle({ p, set }: P) {
  return <Choices label="Training style" items={FAVOR} value={p.favor ?? 'any'} onPick={favor => set({ favor })} />
}

export function TightSpots({ p, set }: P) {
  const spots = p.tightSpots ?? []
  const full = spots.length >= MAX_TIGHT
  const toggle = (r: Region) => set({ tightSpots: spots.includes(r) ? spots.filter(x => x !== r) : [...spots, r] })
  return (
    <div className="stack-sm">
      <div className="row wrap ob-chips" role="group" aria-label="Tight spots">
        {TIGHT_SPOTS.map(t => {
          const on = spots.includes(t.v)
          return <button key={t.v} type="button" className="chip" aria-pressed={on} disabled={full && !on} style={full && !on ? { opacity: 0.4 } : undefined} onClick={() => toggle(t.v)}>{t.label}</button>
        })}
      </div>
      <span className="muted xs">{full ? 'That’s 4, the most. Clear one to pick another.' : 'Pick up to 4.'} Cool-downs stretch these first, and warm-ups loosen the first one you pick.</span>
    </div>
  )
}
