import type { Muscle } from '../../types'

/** What Today's body shows: a muscle a lift is for is fully lit, however few its sets; one that only helps has the helper tone. */
export function litLoad(lifts: { muscle: Muscle; secondary: Muscle[] }[]): Partial<Record<Muscle, number>> {
  const load: Partial<Record<Muscle, number>> = {}
  for (const l of lifts) for (const m of l.secondary) load[m] = 0.5
  for (const l of lifts) load[l.muscle] = 1
  return load
}
