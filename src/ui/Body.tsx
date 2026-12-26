import { useMemo, useState } from 'react'
import { Minus, Plus, Trash2 } from 'lucide-react'
import type { AppState, Profile, WeightPlan } from '../types'
import { actions } from '../lib/store'
import { ACTIVITY, checkIn, currentWeight, MAX_WEEKLY_PCT, MIN_WEEKLY_PCT, planNumbers } from '../lib/weightloss'
import { displayWeight, fmtWeight, toKg, todayISO } from '../lib/units'
import { NumField, Notice, Seg } from './kit'
import { Chart } from './Progress'
import './body.css'

const RATES = [{ value: 0.25, label: '0.25%' }, { value: 0.5, label: '0.5%' }, { value: 0.75, label: '0.75%' }, { value: 1, label: '1%' }]

function WeighIn({ profile, last }: { profile: Profile; last: number }) {
  const [v, setV] = useState<number | null>(null)
  const [waist, setWaist] = useState<number | null>(null)
  const inches = profile.unit === 'lb'
  const shown = v ?? displayWeight(last, profile.unit)
  const step = profile.unit === 'lb' ? 0.2 : 0.1
  const bump = (dir: 1 | -1) => setV(Math.min(500, Math.max(20, Math.round((shown + dir * step) * 10) / 10)))
  return (
    <div className="body-weigh">
      <span className="body-weigh-label">Today’s weight</span>
      <div className="body-adj">
        <button type="button" className="body-step" aria-label={`Minus ${step} ${profile.unit}`} onClick={() => bump(-1)}><Minus size={22} aria-hidden="true" /></button>
        <div className="body-val">
          <NumField label={`Weight in ${profile.unit}`} className="body-num" value={shown} step={step} min={20} max={500} onCommit={setV} />
          <span className="body-unit" aria-hidden="true">{profile.unit}</span>
        </div>
        <button type="button" className="body-step" aria-label={`Plus ${step} ${profile.unit}`} onClick={() => bump(1)}><Plus size={22} aria-hidden="true" /></button>
      </div>
      <label className="field body-waist">Waist, optional ({inches ? 'in' : 'cm'})
        <NumField label={`Waist in ${inches ? 'inches' : 'cm'}, optional`} className="input" value={waist ?? NaN} step={0.5} min={inches ? 15 : 40} max={inches ? 100 : 250} placeholder="Around the navel" onCommit={setWaist} /></label>
      <button className="btn primary body-log" onClick={() => { actions.logBody(toKg(shown, profile.unit), todayISO(), waist ? (inches ? waist * 2.54 : waist) : undefined); setV(null); setWaist(null) }}>Log weigh-in</button>
    </div>
  )
}

function PlanForm({ profile, kg, onSaved }: { profile: Profile; kg: number; onSaved: () => void }) {
  const lb = profile.unit === 'lb'
  const [sex, setSex] = useState<WeightPlan['sex']>('female')
  const [age, setAge] = useState(30)
  const [height, setHeight] = useState(lb ? 66 : 168)
  const [activity, setActivity] = useState<WeightPlan['activity']>('light')
  const [target, setTarget] = useState(displayWeight(kg * 0.9, profile.unit))
  const [rate, setRate] = useState(0.5)
  const plan: WeightPlan = { sex, age, heightCm: lb ? height * 2.54 : height, activity, startKg: kg, targetKg: toKg(target, profile.unit), weeklyPct: rate, startDate: todayISO() }
  const nums = planNumbers(plan, kg, todayISO())
  return (
    <div className="stack body-form">
      <p className="muted small">A starting plan from your size, activity and target. It adjusts as you log weigh-ins.</p>
      <div className="body-group">
        <h3>About you</h3>
        <div className="stack-sm"><span className="small" style={{ fontWeight: 560 }}>Sex (used for the calorie formula)</span>
          <Seg label="Sex" value={sex} options={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }]} onChange={setSex} /></div>
        <div className="row">
          <label className="field grow">Age<NumField label="Age" className="input" value={age} min={10} max={100} onCommit={setAge} /></label>
          <label className="field grow">Height ({lb ? 'inches' : 'cm'})<NumField label="Height" className="input" value={height} min={40} max={250} onCommit={setHeight} /></label>
        </div>
        <label className="field">Activity
          <select value={activity} onChange={e => setActivity(e.target.value as WeightPlan['activity'])}>
            {Object.entries(ACTIVITY).map(([k, a]) => <option key={k} value={k}>{a.label}</option>)}
          </select>
          <span className="muted xs">{ACTIVITY[activity].label}</span></label>
      </div>
      <div className="body-group">
        <h3>Target</h3>
        <label className="field">Target weight ({profile.unit})<NumField label="Target weight" className="input" value={target} min={20} max={500} onCommit={setTarget} /></label>
      </div>
      <div className="body-group">
        <h3>Pace</h3>
        <div className="stack-sm"><span className="small" style={{ fontWeight: 560 }}>Share of bodyweight per week</span>
          <Seg label="Pace" value={rate} options={RATES} onChange={setRate} />
          <span className="muted xs">{MIN_WEEKLY_PCT}–{MAX_WEEKLY_PCT}% is the range this plan allows. Slower is easier to keep and protects muscle.</span></div>
      </div>
      <div className="body-dock">
        {nums.errors.map(e => <Notice key={e} tone="bad"><span>{e}</span></Notice>)}
        {nums.ok && <Notice tone="info"><span>Preview: about <b>{nums.calories} calories</b> a day, reaching {fmtWeight(plan.targetKg, profile.unit)} around {niceDate(nums.targetDate)}.</span></Notice>}
      </div>
      <button className="btn primary body-start" disabled={!nums.ok} onClick={() => { actions.saveWeightPlan(plan); onSaved() }}>Start this plan</button>
    </div>
  )
}

/** 2027-05-02 → May 2, 2027 (a date the reader can say out loud). Anything else is shown as given. */
const niceDate = (iso: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso); return m ? new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : iso }

export function Body({ state, profile }: { state: AppState; profile: Profile }) {
  const today = todayISO()
  const log = state.bodyLog ?? []
  const plan = state.weightPlan
  const kg = currentWeight(log, profile.bodyweightKg, today)
  const [editing, setEditing] = useState(false)
  const nums = useMemo(() => (plan ? planNumbers(plan, kg, today) : null), [plan, kg, today])
  const check = plan && nums ? checkIn(plan, nums, log, today, profile.split === 'special') : null
  const series = [...log].reverse().slice(-60).map(e => ({ date: e.date, v: e.kg }))

  return (
    <div className="stack-lg">
      <div className="page-head"><h1>Body</h1><p className="muted">Weigh-ins and your weight-loss plan.</p></div>

      <section className="panel pad stack body-card" aria-label="Weigh-ins">
        <WeighIn key={log[0]?.date + String(log[0]?.kg)} profile={profile} last={kg} />
        {series.length >= 2
          ? <Chart points={series} unit={profile.unit} label="Body weight" />
          : <p className="muted small">Log a few weigh-ins and a trend line appears here. Weigh yourself at a similar time most mornings; the trend matters more than any single day.</p>}
        {log.length > 0 && (
          <ul className="list body-list">
            {log.slice(0, 7).map(e => (
              <li key={e.date} className="row between body-row">
                <span><b>{fmtWeight(e.kg, profile.unit)}</b>{e.waistCm ? <span className="small"> · {profile.unit === 'lb' ? `${(e.waistCm / 2.54).toFixed(1)} in` : `${e.waistCm.toFixed(1)} cm`} waist</span> : null} <span className="muted small">{e.date}</span></span>
                <button className="icon-btn" aria-label={`Delete weigh-in ${e.date}`} onClick={() => actions.removeBody(e.date)}><Trash2 size={18} /></button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel pad stack body-card" aria-label="Weight-loss plan">
        <h2>Weight-loss plan</h2>
        {!plan || editing ? (
          <PlanForm profile={profile} kg={kg} onSaved={() => setEditing(false)} />
        ) : nums && (
          <div className="stack">
            {nums.errors.map(e => <Notice key={e} tone="bad"><span>{e}</span></Notice>)}
            {nums.ok && (
              <>
                <dl className="facts body-facts">
                  <div><dt>Eat about</dt><dd>{nums.calories.toLocaleString()} <small>kcal / day</small></dd></div>
                  <div><dt>Protein</dt><dd>{nums.proteinG} <small>g / day</small></dd></div>
                  <div><dt>Steps</dt><dd>{nums.steps.toLocaleString()} <small>/ day</small></dd></div>
                  <div><dt>Pace</dt><dd>{displayWeight(nums.weeklyKg, profile.unit) === 0 ? '<1' : (profile.unit === 'lb' ? (nums.weeklyKg / 0.45359237).toFixed(1) : nums.weeklyKg.toFixed(2))} <small>{profile.unit} / week</small></dd></div>
                </dl>
                <p className="muted small">Target {fmtWeight(plan.targetKg, profile.unit)} (BMI {nums.bmiTarget}) · about {nums.weeks} weeks · around {niceDate(nums.targetDate)}. Maintenance is about {nums.tdee.toLocaleString()} kcal.</p>
                {nums.proteinFromGoal && <p className="muted small">Protein is set from your goal weight: at a higher body weight, current weight overstates what muscle needs.{profile.split === 'special' ? ' If a medication dulls your appetite, eat the protein part of each meal first.' : ''}</p>}
                {nums.warnings.map(w => <Notice key={w} tone="warn"><span>{w}</span></Notice>)}
              </>
            )}
            {check && <Notice tone={check.tone}><b>{check.title}</b><span>{check.body}</span></Notice>}
            <p className="muted small">Your workouts now add a short cardio finisher and a cool-down, and use higher-rep fat-loss ranges.</p>
            <div className="row wrap"><button className="btn" onClick={() => setEditing(true)}>Edit plan</button><button className="btn quiet danger" onClick={() => actions.saveWeightPlan(null)}>Stop plan</button></div>
          </div>
        )}
        <p className="muted xs">General guidance, not medical advice. If you have a medical condition, are pregnant or breastfeeding, take medication, or have a history of disordered eating, talk to a doctor or dietitian before cutting calories.</p>
      </section>
    </div>
  )
}
