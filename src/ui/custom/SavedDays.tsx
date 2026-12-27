import { useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { count, deleteSaved, keepDay, renameSaved } from '../../lib/custom'
import { actions } from '../../lib/store'
import type { CustomDay, CustomWeek, SavedDay } from '../../types'
import { MainButton, QuietButton, Row } from '../kit'
import './saved.css'

/** The days kept to use again: a tap on one puts it on the weekday, the pencil renames or deletes it. */
export function SavedList({ saved, onPut, onEdit }: { saved: SavedDay[]; onPut: (s: SavedDay) => void; onEdit: (s: SavedDay) => void }) {
  return (
    <section className="cw-saved" aria-label="Saved days">
      <h3>Saved days</h3>
      <ul>
        {saved.map(s => (
          <li key={s.id}>
            <Row name={s.name} meta={count(s.exercises.length)} onClick={() => onPut(s)} />
            <button type="button" className="icon-btn" aria-label={`Rename or delete ${s.name}`} onClick={() => onEdit(s)}>
              <Pencil size={20} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Names a day to keep, or renames or deletes one already kept. Deleting asks first. */
export function SavedForm({ week, target, onDone }: {
  week: CustomWeek
  target: SavedDay | Extract<CustomDay, { kind: 'workout' }>
  onDone: (said: string) => void
}) {
  const [name, setName] = useState(target.name)
  const [asking, setAsking] = useState(false)
  const kept = 'id' in target ? target : null
  const submit = () => {
    if (!name.trim()) return
    actions.patchProfile({ custom: 'id' in target ? renameSaved(week, target.id, name) : keepDay(week, target, name) })
    onDone(`Saved ${name.trim()}.`)
  }

  if (kept && asking) {
    return (
      <>
        <p role="alert">Delete {kept.name} from your saved days? Weekdays that have it keep it.</p>
        <button type="button" className="btn danger" onClick={() => {
          actions.patchProfile({ custom: deleteSaved(week, kept.id) })
          onDone(`Deleted ${kept.name}.`)
        }}>Delete saved day</button>
        <QuietButton onClick={() => setAsking(false)}>Keep it</QuietButton>
      </>
    )
  }

  return (
    <>
      <h3>{kept ? 'Saved day' : 'Save this day'}</h3>
      <label className="field">
        Name
        <input type="text" maxLength={24} enterKeyHint="done" value={name} onChange={e => setName(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') submit() }} />
      </label>
      <MainButton disabled={!name.trim()} onClick={submit}>Save</MainButton>
      {kept && <QuietButton onClick={() => setAsking(true)}><Trash2 size={18} aria-hidden="true" />Delete</QuietButton>}
      <QuietButton onClick={() => onDone('')}>Cancel</QuietButton>
    </>
  )
}
