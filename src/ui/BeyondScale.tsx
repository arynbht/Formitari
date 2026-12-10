import type { AppState, Profile } from '../types'
import { beyondScale, type LiftGain } from '../lib/foundation'
import { fmtWeight, todayISO } from '../lib/units'
import './foundation.css'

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
    <section className="panel pad stack-sm fd-beyond" aria-label="Beyond the scale">
      <h2>Beyond the scale</h2>
      <p className="muted small">Since {since}. The scale often moves slowly and in steps; these show the change it can hide.</p>
      <div className="fd-stats">
        <div><span className="fd-stat num">{b.sessions}</span><span className="fd-label">{b.sessions === 1 ? 'session done' : 'sessions done'}</span></div>
        <div>{waist !== null
          ? <><span className="fd-stat num">{signed(waist)} <small>{inches ? 'in' : 'cm'}</small></span><span className="fd-label">waist</span></>
          : <><span className="fd-stat fd-none">Waist</span><span className="fd-label">Log it with a weigh-in on Body</span></>}</div>
        <div>{weight !== null
          ? <><span className="fd-stat num">{signed(weight)} <small>{profile.unit}</small></span><span className="fd-label">weekly average weight</span></>
          : <><span className="fd-stat fd-none">Weight</span><span className="fd-label">Needs two weeks of weigh-ins</span></>}</div>
      </div>
      {b.lifts.length > 0 && (
        <ul className="fd-lifts">
          {b.lifts.map(l => <li key={l.id}><span className="fd-lift">{l.name}</span><span className="num">{set(l.from, profile)} → <b>{set(l.to, profile)}</b></span></li>)}
        </ul>
      )}
    </section>
  )
}
