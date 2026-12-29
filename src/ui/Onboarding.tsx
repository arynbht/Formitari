import { useEffect, useRef, useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import type { Muscle, Profile, Region } from '../types'
import { actions } from '../lib/store'
import { DOW, stretchDays } from '../lib/schedule'
import { displayWeight } from '../lib/units'
import { BodyFigure } from './BodyFigure'
import { MainButton, QuietButton, Sheet } from './kit'
import { Choices, defaultProfile, EXPERIENCE, Gear, GOALS, StretchDays, TIGHT_SPOTS, tightChoice, TightSpots, TrainingStyle, UnitAndBody, WeekShape } from './ProfileFields'
import './onboarding.css'

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Four questions build a plan. */
const MAIN = 4
const ASK = [
  { title: 'What are you training for?', sub: 'Four short questions, then you get today’s workout with a starting weight for every lift.' },
  { title: 'How much have you lifted?' },
  { title: 'How often can you train?' },
  { title: 'What can you train with?' },
  // Two optional ones follow, reached from the fourth; the plan builds without them
  { title: 'Which gear comes first?', sub: 'Which kind of equipment should come first when there’s a choice?' },
  { title: 'Anything feel tight?', sub: 'Areas that feel stiff, if any.' },
]

/** Where each tight spot is on the whole figure (in its drawing units), and the muscles that light for it. */
const PLACES: Partial<Record<Region, { at: [number, number]; lights?: Partial<Record<Muscle, number>> }>> = {
  Neck: { at: [60, 33] },
  Shoulders: { at: [31, 50], lights: { Shoulders: 1, 'Side Delts': 1, 'Rear Delts': 1 } },
  Chest: { at: [53, 57], lights: { Chest: 1 } },
  'Thoracic spine': { at: [76, 60], lights: { Traps: 1, Back: 1 } },
  'Lower back': { at: [67, 86], lights: { Back: 0.5 } },
  'Hip flexors': { at: [49, 108] },
  Wrists: { at: [25, 117] },
  Glutes: { at: [71, 119], lights: { Glutes: 1 } },
  Adductors: { at: [57, 141], lights: { Adductors: 1 } },
  Quads: { at: [45, 168], lights: { Quads: 1 } },
  Hamstrings: { at: [74, 163], lights: { Hamstrings: 1 } },
  Calves: { at: [73, 198], lights: { Calves: 1 } },
  Ankles: { at: [47, 224] },
}
/** The box of the whole figure, which the places above are measured in. */
const BOX = { x: 14, y: 4, width: 92, height: 232 }

function BodySpots({ p, set }: { p: Profile; set: (patch: Partial<Profile>) => void }) {
  const { isOn, isOff, toggle } = tightChoice({ p, set })
  const load: Partial<Record<Muscle, number>> = {}
  for (const spot of p.tightSpots ?? []) Object.assign(load, PLACES[spot]?.lights)
  return (
    <div className="ob-body">
      <div className="ob-body-map">
        <BodyFigure load={load} />
        {TIGHT_SPOTS.map(t => {
          const place = PLACES[t.v]
          return place && (
            <button key={t.v} type="button" className="ob-spot" aria-label={`${t.label}, on the body`} aria-pressed={isOn(t.v)} disabled={isOff(t.v)} onClick={() => toggle(t.v)}
              style={{ left: `${((place.at[0] - BOX.x) / BOX.width) * 100}%`, top: `${((place.at[1] - BOX.y) / BOX.height) * 100}%` }} />
          )
        })}
      </div>
      <div className="ob-sides" aria-hidden="true"><span>Front</span><span>Back</span></div>
    </div>
  )
}

export function Onboarding() {
  const [step, setStep] = useState(0)
  const [p, setP] = useState<Profile>(defaultProfile)
  const [sheet, setSheet] = useState<'body' | 'stretch' | null>(null)
  const [building, setBuilding] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const heading = useRef<HTMLHeadingElement>(null)
  const shownStep = useRef(step)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  // A new question starts at its top and is what a screen reader hears next.
  useEffect(() => {
    if (shownStep.current === step) return
    shownStep.current = step
    window.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [step])
  const set = (patch: Partial<Profile>) => setP(prev => ({ ...prev, ...patch }))
  const optional = step >= MAIN
  const at = optional ? step - MAIN : step
  const count = optional ? ASK.length - MAIN : MAIN
  const last = step === MAIN - 1 || step === ASK.length - 1
  const { title, sub } = ASK[step]
  const stretch = stretchDays(p).map(d => DOW[d]).join(', ') || 'none'
  // A field still being typed in saves as it loses focus, so it has to before the sheet unmounts it.
  // Once the sheet is shut the focus is back on what opened it, and stays there.
  const closeSheet = () => { document.querySelector<HTMLElement>('dialog[open] :focus')?.blur(); setSheet(null) }
  const build = () => {
    if (building) return
    const profile = { ...p, name: p.name.trim() || 'Athlete' }
    // The check draws for 400ms (CSS) before the plan opens; with reduced motion it is instant.
    if (reducedMotion()) { actions.saveProfile(profile); return }
    setBuilding(true)
    timer.current = window.setTimeout(() => actions.saveProfile(profile), 400)
  }
  return (
    <main className="onboard ob-setup">
      <div className="ob-top">
        {step > 0 && <button type="button" className="icon-btn ob-back" aria-label="Back" onClick={() => setStep(step - 1)} disabled={building}><ChevronLeft size={24} aria-hidden="true" /></button>}
        <div className="ob-marks" aria-hidden="true">{Array.from({ length: count }, (_, i) => <i key={i} data-at={i < at ? 'past' : i === at ? 'now' : 'next'} />)}</div>
        <p className="ob-of">{optional ? `Optional ${at + 1} of ${count}` : `${at + 1} of ${count}`}</p>
      </div>

      <div className="ob-ask">
        {step === 0 && <h2 className="ob-hello">Set up Formitari</h2>}
        <h1 ref={heading} tabIndex={-1}>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>

      <div className="ob-answer" data-from={step === ASK.length - 1 ? 'top' : 'bottom'}>
        {step === 0 && (
          <>
            <Choices label="Goal" items={GOALS} value={p.goal} onPick={goal => set({ goal })} />
            <label className="field">Your name (optional)
              <input type="text" className="input" value={p.name} onChange={e => set({ name: e.target.value })} autoComplete="given-name" /></label>
            <button type="button" className="ob-say" aria-haspopup="dialog" onClick={() => setSheet('body')}>You weigh <u>{displayWeight(p.bodyweightKg, p.unit)} {p.unit}</u></button>
          </>
        )}
        {step === 1 && <Choices label="Experience" items={EXPERIENCE} value={p.experience} onPick={experience => set({ experience })} />}
        {step === 2 && (
          <>
            <WeekShape p={p} set={set} />
            <button type="button" className="ob-say" aria-haspopup="dialog" onClick={() => setSheet('stretch')}>Stretch days: <u>{stretch}</u></button>
          </>
        )}
        {step === 3 && (
          <>
            <Gear p={p} set={set} />
            <div className="ob-more">
              <QuietButton float onClick={() => setStep(MAIN)}>Training style and tight spots</QuietButton>
              <span>Optional. Two more questions that shape your first workout.</span>
            </div>
          </>
        )}
        {step === 4 && <TrainingStyle p={p} set={set} />}
        {step === 5 && <><BodySpots p={p} set={set} /><TightSpots p={p} set={set} /></>}
      </div>

      <div className="ob-foot">
        {!last
          ? <MainButton onClick={() => setStep(step + 1)}>Continue</MainButton>
          : (
            <MainButton onClick={build} aria-busy={building}>
              Build my plan
              <svg className="ob-check" data-on={building} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                <path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1" />
              </svg>
            </MainButton>
          )}
      </div>

      <Sheet open={sheet === 'body'} onClose={closeSheet} title="Units and bodyweight">
        <div className="ob-sheet"><UnitAndBody p={p} set={set} /></div>
      </Sheet>
      <Sheet open={sheet === 'stretch'} onClose={closeSheet} title="Days to stretch">
        <div className="ob-sheet"><StretchDays p={p} set={set} /></div>
      </Sheet>
    </main>
  )
}
