import type { Emphasis } from '../types'
import { EMPHASES } from '../lib/emphasis'
import './emphasis.css'

/** Today's emphasis (T-0051): the choices inside the Focus sheet. `note` says why it changed nothing. */
export function EmphasisPick({ value, note, onChange }: { value: Emphasis; note?: string; onChange: (e: Emphasis) => void }) {
  return (
    <div className="td-emph">
      <p className="td-emph-note">More work for one area in the same time. It resets tomorrow.</p>
      {note && <p className="td-emph-note" role="status">{note}</p>}
      <ul className="td-emph-list">
        {EMPHASES.map(e => (
          <li key={e.id}>
            <button type="button" className="chip td-emph-opt" aria-pressed={e.id === value} onClick={() => { if (e.id !== value) onChange(e.id) }}>
              <span>{e.label}</span><span className="td-emph-hint">{e.hint}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
