import { useEffect, useRef, useState } from 'react'
import type { Profile } from '../types'
import { actions } from '../lib/store'
import { Choices, defaultProfile, EXPERIENCE, Gear, GOALS, Schedule, UnitAndBody } from './ProfileFields'
import './onboarding.css'
import { onboardPhoto } from './media'

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function Onboarding() {
  const [step, setStep] = useState(0)
  const [p, setP] = useState<Profile>(defaultProfile)
  const [building, setBuilding] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const set = (patch: Partial<Profile>) => setP(prev => ({ ...prev, ...patch }))
  const last = 3
  const titles = ['About you', 'Experience', 'Schedule', 'Where you train']
  const build = () => {
    if (building) return
    const profile = { ...p, name: p.name.trim() || 'Athlete' }
    // The check draws for 400ms (CSS) before the plan opens; with reduced motion it is instant.
    if (reducedMotion()) { actions.saveProfile(profile); return }
    setBuilding(true)
    timer.current = window.setTimeout(() => actions.saveProfile(profile), 400)
  }
  return (
    <main className={`onboard ob-page${step === 0 ? ' ob-first' : ''}`}>
      <div className={step === 0 ? 'ob-hero' : 'stack-sm'}>
        {step === 0 && <img className="ob-hero-img" src={onboardPhoto} alt="" />}
        <div className="stack-sm">
          <div className="row between">
            <span className="ob-mark">WorkStep</span>
            <span className="small ob-count">{step + 1} of {titles.length}</span>
          </div>
          <div className="ob-steps" aria-hidden="true">{titles.map((_, i) => <i key={i} data-on={i <= step} />)}</div>
        </div>
        <div className="stack-sm ob-title">
          <h1>{step === 0 ? 'Set up WorkStep' : titles[step]}</h1>
          {step === 0 && <p>Four short questions, then you get today’s workout with a starting weight for every lift.</p>}
        </div>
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

      <div className="ob-dock">
        {step > 0 && <button className="btn grow" onClick={() => setStep(step - 1)} disabled={building}>Back</button>}
        {step < last
          ? <button className="btn primary grow" onClick={() => setStep(step + 1)}>Continue</button>
          : (
            <button className="btn primary grow" onClick={build} aria-busy={building}>
              Build my plan
              <svg className="ob-check" data-on={building} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                <path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1" />
              </svg>
            </button>
          )}
      </div>
    </main>
  )
}
