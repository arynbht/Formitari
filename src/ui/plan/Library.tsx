import { useMemo, useState } from 'react'
import { Check, Search } from 'lucide-react'
import { EXERCISES } from '../../data/exercises'
import { canPerform, capabilities } from '../../lib/kit'
import type { Exercise, Muscle, Profile } from '../../types'
import { Chip, QuietButton, Row, State } from '../kit'
import { MuscleThumb } from '../MuscleMap'

const MUSCLES: Muscle[] = ['Chest', 'Back', 'Traps', 'Shoulders', 'Side Delts', 'Rear Delts', 'Biceps', 'Triceps', 'Forearms', 'Quads', 'Hamstrings', 'Glutes', 'Adductors', 'Abductors', 'Calves', 'Core']
const PREVIEW = 6

/** Every exercise, by search and muscle. `profile` says which gear is missing and what is set to more, less or never.
    `added` marks the ones the day being built already holds. */
export function Library({ profile, onPick, added }: { profile: Profile; onPick: (e: Exercise) => void; added?: ReadonlySet<string> }) {
  const [muscle, setMuscle] = useState<Muscle | 'All'>('All')
  const [q, setQ] = useState('')
  const [all, setAll] = useState(false)
  const caps = useMemo(() => capabilities(profile), [profile])
  const list = useMemo(() => EXERCISES.filter(e =>
    (muscle === 'All' || e.muscle === muscle) && e.name.toLowerCase().includes(q.trim().toLowerCase())), [muscle, q])
  const filtered = !!q || muscle !== 'All'
  const shown = all || filtered ? list : list.slice(0, PREVIEW)

  return (
    <section className="plan-library" aria-label="Exercise library">
      <label className="plan-search"><Search size={18} aria-hidden="true" /><input type="search" placeholder="Search exercises" aria-label="Search exercises" value={q} onChange={e => setQ(e.target.value)} /></label>
      <div className="plan-chips" role="group" aria-label="Muscle">
        <Chip on={muscle === 'All'} onClick={() => setMuscle('All')}>All</Chip>
        {MUSCLES.map(m => <Chip key={m} on={muscle === m} onClick={() => setMuscle(m)}>{m}</Chip>)}
      </div>
      {list.length === 0
        ? <State kind="empty" title="No match">Try a different name or muscle.</State>
        : <ul className="plan-lib">
          {shown.map(e => {
            const excluded = profile.exclusions.includes(e.id); const pref = excluded ? 'never' : profile.prefs[e.id]
            return (
              <li key={e.id} data-excluded={excluded}>
                <Row name={e.name} onClick={() => onPick(e)}
                  lead={<MuscleThumb className="plan-thumb" muscle={e.muscle} secondary={e.secondary} />}
                  trail={added?.has(e.id) && <Check size={20} aria-hidden="true" />}
                  meta={`${added?.has(e.id) ? 'Added · ' : ''}${e.equipment}${canPerform(e, caps) ? '' : ' · needs gear you don’t have'}${pref ? ` · ${pref}` : ''}`} />
              </li>
            )
          })}
        </ul>}
      {!all && !filtered && list.length > PREVIEW && <QuietButton float onClick={() => setAll(true)}>Show all {list.length} exercises</QuietButton>}
    </section>
  )
}
