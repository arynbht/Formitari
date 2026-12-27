import { useMemo, useState } from 'react'
import { Trash2 } from 'lucide-react'
import type { AppState, Profile, WeightPlan } from '../types'
import { actions } from '../lib/store'
import { ACTIVITY, checkIn, currentWeight, MAX_WEEKLY_PCT, MIN_WEEKLY_PCT, planNumbers } from '../lib/weightloss'
import { bodyWeight, displayWeight, fmtWeight, toKg, todayISO } from '../lib/units'
import { Dock, MainButton, Notice, NumField, QuietButton, Row, ScreenHeader, Seg, Sheet, Stepper } from './kit'
import { Chart } from './Chart'
import './body.css'

const VIEWS: { value: 'weight' | 'plan'; label: string }[] = [{ value: 'weight', label: 'Weight' }, { value: 'plan', label: 'Plan' }]
const RATES = [{ value: 0.25, label: '0.25%' }, { value: 0.5, label: '0.5%' }, { value: 0.75, label: '0.75%' }, { value: 1, label: '1%' }]

/** The dock is only there while Weight shows: it would otherwise float over the plan's fields. */
function WeighIn({ profile, last, docked }: { profile: Profile; last: number; docked: boolean }) {
  const [v, setV] = useState<number | null>(null)
  const [waist, setWaist] = useState<number | null>(null)
  const [asking, setAsking] = useState(false)
  const inches = profile.unit === 'lb'
  const length = inches ? 'in' : 'cm'
  const shown = v ?? bodyWeight(last, profile.unit)
  const log = () => { actions.logBody(toKg(shown, profile.unit), todayISO(), waist ? (inches ? waist * 2.54 : waist) : undefined); setV(null); setWaist(null) }
  return (
    <div className="body-weigh">
      <p className="body-quiet">Today’s weight</p>
      <Stepper label={`Weight in ${profile.unit}`} value={shown} unit={profile.unit} step={inches ? 0.2 : 0.1} min={20} max={500} onChange={n => setV(Math.round(n * 10) / 10)} />
      <button type="button" className="btn quiet body-waist" aria-haspopup="dialog" onClick={() => setAsking(true)}>{waist ? `Waist ${waist} ${length}` : 'Add waist'}</button>
      <Sheet open={asking} onClose={() => setAsking(false)} title="Waist">
        <div className="body-sheet">
          <label className="field">Waist, optional ({length})
            <NumField label={`Waist in ${inches ? 'inches' : 'cm'}, optional`} className="input" value={waist ?? NaN} step={0.5} min={inches ? 15 : 40} max={inches ? 100 : 250} placeholder="Around the navel" onCommit={setWaist} /></label>
          <QuietButton float onClick={() => setAsking(false)}>Done</QuietButton>
        </div>
      </Sheet>
      {docked && <Dock><MainButton onClick={log}>Log weigh-in</MainButton></Dock>}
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
    <div className="body-form">
      <p className="body-quiet">A starting plan from your size, activity and target. It adjusts as you log weigh-ins.</p>
      <div className="body-group">
        <h3>About you</h3>
        <span className="body-quiet">Sex (used for the calorie formula)</span>
        <Seg label="Sex" value={sex} options={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }]} onChange={setSex} />
        <div className="body-pair">
          <label className="field">Age<NumField label="Age" className="input body-big" value={age} min={10} max={100} onCommit={setAge} /></label>
          <label className="field">Height ({lb ? 'inches' : 'cm'})<NumField label="Height" className="input body-big" value={height} min={40} max={250} onCommit={setHeight} /></label>
        </div>
        <label className="field">Activity
          <select value={activity} onChange={e => setActivity(e.target.value as WeightPlan['activity'])}>
            {Object.entries(ACTIVITY).map(([k, a]) => <option key={k} value={k}>{a.label}</option>)}
          </select>
          <span className="body-quiet">{ACTIVITY[activity].label}</span></label>
      </div>
      <div className="body-group">
        <h3>Target</h3>
        <label className="field">Target weight ({profile.unit})<NumField label="Target weight" className="input body-big" value={target} min={20} max={500} onCommit={setTarget} /></label>
      </div>
      <div className="body-group body-pace">
        <h3>Pace</h3>
        <span className="body-quiet">Share of bodyweight per week</span>
        <Seg label="Pace" value={rate} options={RATES} onChange={setRate} />
        <span className="body-quiet">{MIN_WEEKLY_PCT}–{MAX_WEEKLY_PCT}% is the range this plan allows. Slower is easier to keep and protects muscle.</span>
      </div>
      {nums.errors.map(e => <Notice key={e} tone="bad"><span>{e}</span></Notice>)}
      {nums.ok && <p className="body-preview" role="status">Preview: about <b>{nums.calories} calories</b> a day, reaching {fmtWeight(plan.targetKg, profile.unit)} around {niceDate(nums.targetDate)}.</p>}
      <MainButton disabled={!nums.ok} onClick={() => { actions.saveWeightPlan(plan); onSaved() }}>Start this plan</MainButton>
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
  const [view, setView] = useState<'weight' | 'plan'>('weight')
  const [editing, setEditing] = useState(false)
  const [stopping, setStopping] = useState(false)
  const nums = useMemo(() => (plan ? planNumbers(plan, kg, today) : null), [plan, kg, today])
  const check = plan && nums ? checkIn(plan, nums, log, today, profile.split === 'special') : null
  const series = [...log].reverse().slice(-60).map(e => ({ date: e.date, v: e.kg }))
  const waistText = (cm: number) => (profile.unit === 'lb' ? `${(cm / 2.54).toFixed(1)} in` : `${cm.toFixed(1)} cm`)

  return (
    <div className="body-screen">
      <ScreenHeader title="Body" sub={<>
        <span className="body-gone">Weigh-ins and your weight-loss plan.</span>
        <div className="body-words"><Seg label="Body view" value={view} options={VIEWS} onChange={setView} /></div>
      </>} />

      {/* Both stay mounted, so what was typed is still there on the way back. */}
      <section className="body-view" aria-label="Weigh-ins" hidden={view !== 'weight'}>
        <WeighIn key={log[0]?.date + String(log[0]?.kg)} profile={profile} last={kg} docked={view === 'weight'} />
        {series.length >= 2
          ? <Chart points={series} unit={profile.unit} label="Body weight" />
          : <p className="body-quiet">Log a few weigh-ins and a trend line appears here. Weigh yourself at a similar time most mornings; the trend matters more than any single day.</p>}
        {log.length > 0 && (
          <ul className="body-list">
            {log.slice(0, 7).map(e => (
              <li key={e.date}>
                <Row name={`${bodyWeight(e.kg, profile.unit)} ${profile.unit}`} meta={e.waistCm ? `${waistText(e.waistCm)} waist · ${e.date}` : e.date}
                  trail={<button type="button" className="icon-btn body-delete" aria-label={`Delete weigh-in ${e.date}`} onClick={() => actions.removeBody(e.date)}><Trash2 size={18} aria-hidden="true" /></button>} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="body-view" aria-label="Weight-loss plan" hidden={view !== 'plan'}>
        <h2>Weight-loss plan</h2>
        {!plan || editing ? (
          <PlanForm profile={profile} kg={kg} onSaved={() => { setEditing(false); window.scrollTo(0, 0) }} />
        ) : nums && (
          <div className="body-running">
            {nums.errors.map(e => <Notice key={e} tone="bad"><span>{e}</span></Notice>)}
            {nums.ok && (
              <>
                <dl className="facts body-facts">
                  <div><dt>Eat about</dt><dd>{nums.calories.toLocaleString()} <small>kcal / day</small></dd></div>
                  <div><dt>Protein</dt><dd>{nums.proteinG} <small>g / day</small></dd></div>
                  <div><dt>Steps</dt><dd>{nums.steps.toLocaleString()} <small>/ day</small></dd></div>
                  <div><dt>Pace</dt><dd>{displayWeight(nums.weeklyKg, profile.unit) === 0 ? '<1' : (profile.unit === 'lb' ? (nums.weeklyKg / 0.45359237).toFixed(1) : nums.weeklyKg.toFixed(2))} <small>{profile.unit} / week</small></dd></div>
                </dl>
                <p className="body-quiet">Target {fmtWeight(plan.targetKg, profile.unit)} (BMI {nums.bmiTarget}) · about {nums.weeks} weeks · around {niceDate(nums.targetDate)}. Maintenance is about {nums.tdee.toLocaleString()} kcal.</p>
                {nums.proteinFromGoal && <p className="body-quiet">Protein is set from your goal weight: at a higher body weight, current weight overstates what muscle needs.{profile.split === 'special' ? ' If a medication dulls your appetite, eat the protein part of each meal first.' : ''}</p>}
                {nums.warnings.map(w => <Notice key={w} tone="warn"><span>{w}</span></Notice>)}
              </>
            )}
            {check && <Notice tone={check.tone}><b>{check.title}</b><span>{check.body}</span></Notice>}
            <p className="body-quiet">Your workouts now add a short cardio finisher and a cool-down, and use higher-rep fat-loss ranges.</p>
            <div className="body-acts">
              <QuietButton float onClick={() => setEditing(true)}>Edit plan</QuietButton>
              <button type="button" className="btn quiet body-stop" aria-haspopup="dialog" onClick={() => setStopping(true)}>Stop plan</button>
            </div>
          </div>
        )}
        <p className="body-note">General guidance, not medical advice. If you have a medical condition, are pregnant or breastfeeding, take medication, or have a history of disordered eating, talk to a doctor or dietitian before cutting calories.</p>
      </section>

      <Sheet open={stopping} onClose={() => setStopping(false)} title="Stop this plan?">
        <div className="body-sheet">
          <p>Its calorie, protein and step targets go away. Your weigh-ins stay.</p>
          <button type="button" className="btn danger" onClick={() => { actions.saveWeightPlan(null); setStopping(false) }}>Stop plan</button>
          <QuietButton onClick={() => setStopping(false)}>Keep plan</QuietButton>
        </div>
      </Sheet>
    </div>
  )
}
