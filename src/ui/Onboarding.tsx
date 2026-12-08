import { useState } from 'react'
import type { Profile } from '../types'
import { actions } from '../lib/store'
import { Choices, defaultProfile, EXPERIENCE, Gear, GOALS, Schedule, UnitAndBody } from './ProfileFields'

export function Onboarding() {
  const [step, setStep] = useState(0)
  const [p, setP] = useState<Profile>(defaultProfile)
  const set = (patch: Partial<Profile>) => setP(prev => ({ ...prev, ...patch }))
  const last = 3
  const titles = ['About you', 'Experience', 'Schedule', 'Where you train']
  return (
    <main className="onboard">
      <div className="stack-sm">
        <div className="steps" aria-hidden="true">{titles.map((_, i) => <i key={i} data-on={i <= step} />)}</div>
        <p className="muted small">Step {step + 1} of {titles.length}</p>
        <h1>{step === 0 ? 'Set up WorkStep' : titles[step]}</h1>
        {step === 0 && <p className="muted">Answer a few questions and you’ll get today’s workout, with a weight to start from for every lift.</p>}
      </div>

      {step === 0 && (
        <div className="stack">
          <label className="field">Your name (optional)
            <input type="text" className="input" value={p.name} onChange={e => set({ name: e.target.value })} autoComplete="given-name" /></label>
          <Choices label="Goal" items={GOALS} value={p.goal} onPick={goal => set({ goal })} />
          <UnitAndBody p={p} set={set} />
        </div>
      )}
      {step === 1 && <Choices label="Experience" items={EXPERIENCE} value={p.experience} onPick={experience => set({ experience })} />}
      {step === 2 && <Schedule p={p} set={set} />}
      {step === 3 && <Gear p={p} set={set} />}

      <div className="row sticky-cta" style={{ position: 'static' }}>
        {step > 0 && <button className="btn grow" onClick={() => setStep(step - 1)}>Back</button>}
        <button className="btn primary grow" onClick={() => step < last ? setStep(step + 1) : actions.saveProfile({ ...p, name: p.name.trim() || 'Athlete' })}>
          {step < last ? 'Continue' : 'Build my plan'}
        </button>
      </div>
    </main>
  )
}
