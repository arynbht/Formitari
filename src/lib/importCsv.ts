import type { Unit, WorkoutRecord } from '../types'
import { EXERCISES } from '../data/exercises'
import { toKg } from './units'

const norm = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]/g, '')
const BY_NAME = new Map(EXERCISES.map(e => [norm(e.name), e]))
EXERCISES.forEach(e => BY_NAME.set(norm(e.id), e))

function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cell = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ } else if (c === '"') q = false; else cell += c }
    else if (c === '"') q = true
    else if (c === ',' || c === ';') { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); if (row.some(x => x.trim())) rows.push(row); row = []; cell = '' }
    else cell += c
  }
  row.push(cell); if (row.some(x => x.trim())) rows.push(row)
  return rows
}

export interface ImportResult { records: WorkoutRecord[]; imported: number; skipped: number; unmatched: string[]; error?: string }

/** Imports set-per-row CSVs (date, exercise, weight, reps) such as Strong or Hevy exports. */
export function importCsv(text: string, unit: Unit): ImportResult {
  const rows = parseCsv(text)
  const empty = { records: [], imported: 0, skipped: 0, unmatched: [] as string[] }
  if (rows.length < 2) return { ...empty, error: 'The file has no data rows.' }
  const head = rows[0].map(h => h.trim().toLowerCase())
  const col = (...names: string[]) => head.findIndex(h => names.some(n => h.startsWith(n)))
  const iDate = col('date'), iEx = col('exercise', 'exercise name'), iW = col('weight'), iR = col('reps', 'rep')
  if (iDate < 0 || iEx < 0 || iR < 0) return { ...empty, error: 'Needs columns for date, exercise and reps (weight is optional).' }
  const kgCol = iW >= 0 && head[iW].includes('kg'), lbCol = iW >= 0 && head[iW].includes('lb')
  const u: Unit = kgCol ? 'kg' : lbCol ? 'lb' : unit
  const byDay = new Map<string, Map<string, { weight: number; reps: number }[]>>()
  const unmatched = new Set<string>(); let skipped = 0
  for (const r of rows.slice(1)) {
    const date = r[iDate]?.trim().slice(0, 10), name = r[iEx]?.trim()
    const reps = Math.round(parseFloat(r[iR] ?? '')), w = iW >= 0 ? parseFloat(r[iW] ?? '') : 0
    const ex = name ? BY_NAME.get(norm(name)) : undefined
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '') || !(reps > 0)) { skipped++; continue }
    if (!ex) { unmatched.add(name); skipped++; continue }
    const day = byDay.get(date) ?? new Map(); byDay.set(date, day)
    const sets = day.get(ex.id) ?? []; day.set(ex.id, sets)
    sets.push({ weight: Number.isFinite(w) && w > 0 ? +toKg(w, u).toFixed(2) : 0, reps })
  }
  const records: WorkoutRecord[] = []; let imported = 0
  for (const [date, day] of byDay) {
    records.push({
      id: `imp-${date}`, date, slotSeq: 0, name: 'Imported', status: 'completed', setup: 'home', minutes: 0, deload: false, startedAt: Date.parse(date + 'T12:00:00'), endedAt: Date.parse(date + 'T13:00:00'),
      exercises: [...day].map(([id, sets]) => {
        const ex = EXERCISES.find(e => e.id === id)!; imported += sets.length
        return { exerciseId: id, name: ex.name, role: 'compound' as const, restSec: 90, basis: 'repeat' as const, why: '', planned: sets, performed: sets.map(s => ({ ...s, done: true })) }
      }),
    })
  }
  records.sort((a, b) => (a.date < b.date ? 1 : -1))
  return { records, imported, skipped, unmatched: [...unmatched].slice(0, 12) }
}
