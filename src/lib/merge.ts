import type { AppState, BodyEntry, Profile, WorkoutRecord } from '../types'

const stamp = (r: WorkoutRecord) => r.endedAt ?? r.startedAt

/**
 * The newer settings win, but not over a custom week they have never seen: the week edited last is kept, and a copy
 * that doesn't say which plan to follow takes the other's answer.
 */
function keepCustom(newer: Profile, older: Profile): Profile {
  const custom = (older.custom?.editedAt ?? 0) > (newer.custom?.editedAt ?? 0) ? older.custom : newer.custom
  const follow = newer.follow ?? older.follow
  return { ...newer, ...(custom ? { custom } : {}), ...(follow ? { follow } : {}) }
}

/**
 * Merge two copies of the same person's data. History and body log are unions (the newer copy wins a
 * clash on the same id/date); settings come from whichever copy was edited last. Nothing logged on
 * either device is dropped.
 */
export function mergeStates(a: AppState, b: AppState): AppState {
  const newer = (a.updatedAt ?? 0) >= (b.updatedAt ?? 0) ? a : b
  const older = newer === a ? b : a
  const hist = new Map<string, WorkoutRecord>()
  for (const r of [...older.history, ...newer.history]) if (r.status === 'completed') hist.set(r.id, r)
  const history = [...hist.values()].sort((x, y) => stamp(y) - stamp(x))
  const body = new Map<string, BodyEntry>()
  for (const e of [...(older.bodyLog ?? []), ...(newer.bodyLog ?? [])]) body.set(e.date, e)
  const bodyLog = [...body.values()].sort((x, y) => (x.date < y.date ? 1 : -1))
  const move = new Map((older.moves ?? []).concat(newer.moves ?? []).map(m => [m.id, m]))
  const moves = [...move.values()].sort((x, y) => (x.date < y.date ? 1 : -1))
  const unlocks = [...new Set([...(older.unlocks ?? []), ...(newer.unlocks ?? [])])]
  const sameSplit = a.profile && b.profile && a.profile.daysPerWeek === b.profile.daysPerWeek
  return {
    ...older, ...newer,
    profile: newer.profile && older.profile ? keepCustom(newer.profile, older.profile) : newer.profile ?? older.profile,
    history, bodyLog,
    ...(moves.length ? { moves } : {}), ...(unlocks.length ? { unlocks } : {}),
    weightPlan: newer.weightPlan !== undefined ? newer.weightPlan : older.weightPlan,
    cursor: sameSplit ? Math.max(a.cursor, b.cursor) : newer.cursor,
    current: null,
    updatedAt: Math.max(a.updatedAt ?? 0, b.updatedAt ?? 0),
  }
}
