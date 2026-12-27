import type { AppState, Profile } from '../types'
import { beyondScale, type LiftGain } from '../lib/foundation'
import { fmtWeight, todayISO } from '../lib/units'
import './progress.css'

const signed = (n: number, digits = 1) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(digits)}`
const set = (s: LiftGain['from'], p: Profile) => (s.weight > 0 ? `${fmtWeight(s.weight, p.unit)} × ${s.reps}` : `${s.reps} reps`)

/** What the program has changed besides the scale: sessions, strength, waist, and the weekly weight trend. */
export function BeyondScale({ state, profile }: { state: AppState; profile: Profile }) {
  const b = beyondScale(state, todayISO())
  if (!b) return null
  const inches = profile.unit === 'lb'
  const waist = b.waist && (inches ? (b.waist.toCm - b.waist.fromCm) / 2.54 : b.waist.toCm - b.waist.fromCm)
  const weight = b.weight && (inches ? (b.weight.toKg - b.weight.fromKg) / 0.45359237 : b.weight.toKg - b.weight.fromKg)
  const since = new Date(b.since + 'T12:00:00').toLocaleDateString([], { month: 'short', day: 'numeric' })
  return (
    <section className="prog-beyond" aria-label="Beyond the scale">
      <h2>Beyond the scale</h2>
      <p className="prog-note">Since {since}. The scale often moves slowly and in steps; these show the change it can hide.</p>
      <ul className="prog-list">
        <li className="prog-level"><span className="prog-label">{b.sessions === 1 ? 'session done' : 'sessions done'}</span><span className="prog-figure-num">{b.sessions}</span></li>
        <li className="prog-level">{waist !== null
          ? <><span className="prog-label">waist</span><span className="prog-figure-num">{signed(waist)} {inches ? 'in' : 'cm'}</span></>
          : <span className="prog-text"><b>Waist</b><span className="prog-label">Log it with a weigh-in on Body</span></span>}</li>
        <li className="prog-level">{weight !== null
          ? <><span className="prog-label">weekly average weight</span><span className="prog-figure-num">{signed(weight)} {profile.unit}</span></>
          : <span className="prog-text"><b>Weight</b><span className="prog-label">Needs two weeks of weigh-ins</span></span>}</li>
        {b.lifts.map(l => <li key={l.id} className="prog-level"><b>{l.name}</b><span>{set(l.from, profile)} → <b>{set(l.to, profile)}</b></span></li>)}
      </ul>
    </section>
  )
}
