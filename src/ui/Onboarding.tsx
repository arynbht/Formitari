import { useEffect, useRef, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import type { Profile } from '../types'
import { actions } from '../lib/store'
import { Choices, defaultProfile, EXPERIENCE, Gear, GOALS, Schedule, TightSpots, TrainingStyle, UnitAndBody } from './ProfileFields'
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
  const titles = ['About you', 'Experience', 'Schedule', 'Where you train']
  // Two optional steps follow, reached from the last one; the plan builds without them
  const steps = [...titles, 'Training style', 'Tight spots']
  const last = step === titles.length - 1 || step === steps.length - 1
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
            <span className="small ob-count">{step < titles.length ? `${step + 1} of ${titles.length}` : 'Optional'}</span>
          </div>
          <div className="ob-steps" aria-hidden="true">{titles.map((_, i) => <i key={i} data-on={i <= step} />)}</div>
        </div>
        <div className="stack-sm ob-title">
          <h1>{step === 0 ? 'Set up WorkStep' : steps[step]}</h1>
          {step === 0 && <p>Four short questions, then you get today’s workout with a starting weight for every lift.</p>}
          {step === 4 && <p>Which kind of equipment should come first when there’s a choice?</p>}
          {step === 5 && <p>Areas that feel stiff, if any.</p>}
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
      {step === 3 && (
        <div className="stack">
          <Gear p={p} set={set} />
          <button type="button" className="choice ob-tile" onClick={() => setStep(4)}>
            <span className="ob-tile-text"><b>Training style and tight spots</b><span>Optional. Two more questions that shape your first workout.</span></span>
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </div>
      )}
      {step === 4 && <TrainingStyle p={p} set={set} />}
      {step === 5 && <TightSpots p={p} set={set} />}

      <div className="ob-dock">
        {step > 0 && <button className="btn grow" onClick={() => setStep(step - 1)} disabled={building}>Back</button>}
        {!last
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
