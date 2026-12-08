import type { Unit } from '../types'
import { displayWeight, toKg } from './units'

const PLATES: Record<Unit, number[]> = { kg: [25, 20, 15, 10, 5, 2.5, 1.25], lb: [45, 35, 25, 10, 5, 2.5] }
export const BAR: Record<Unit, number> = { kg: 20, lb: 45 }

/** Plates per side for a barbell load given in kg. Returns null when the load can't be built exactly. */
export function platesPerSide(totalKg: number, unit: Unit): { plates: number[]; exact: boolean } | null {
  const total = displayWeight(totalKg, unit)
  const bar = BAR[unit]
  if (total < bar) return null
  let rest = (total - bar) / 2
  const plates: number[] = []
  for (const p of PLATES[unit]) while (rest + 1e-6 >= p) { plates.push(p); rest -= p }
  return { plates, exact: rest < 1e-6 }
}
export function describePlates(totalKg: number, unit: Unit): string | null {
  const r = platesPerSide(totalKg, unit); if (!r) return null
  if (!r.plates.length) return `Bar only (${BAR[unit]} ${unit})`
  return `Per side: ${r.plates.join(' + ')}${r.exact ? '' : ' (closest)'}`
}
export const kgFromDisplay = toKg
