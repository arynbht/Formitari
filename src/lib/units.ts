import type { Unit } from '../types'

export const KG_PER_LB = 0.45359237
export const toKg = (v: number, unit: Unit) => (unit === 'lb' ? v * KG_PER_LB : v)
export const fromKg = (kg: number, unit: Unit) => (unit === 'lb' ? kg / KG_PER_LB : kg)

/** Display value rounded to something a human reads off a plate: 0.5 kg / 1 lb. */
export function displayWeight(kg: number, unit: Unit): number {
  const v = fromKg(kg, unit)
  return unit === 'lb' ? Math.round(v) : Math.round(v * 2) / 2
}
export function fmtWeight(kg: number, unit: Unit): string {
  if (kg <= 0) return 'Bodyweight'
  return `${displayWeight(kg, unit)} ${unit}`
}
/** A bodyweight keeps the tenth a scale reads, unlike a weight to lift. */
export const bodyWeight = (kg: number, unit: Unit) => Math.round(fromKg(kg, unit) * 10) / 10
export const todayISO = (d = new Date()) => {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
export const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(b + 'T12:00:00') - Date.parse(a + 'T12:00:00')) / 86_400_000)
export const addDays = (iso: string, n: number) => {
  const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return todayISO(d)
}
/** Monday = 0 … Sunday = 6 */
export const dow = (iso: string) => (new Date(iso + 'T12:00:00').getDay() + 6) % 7
export const epley = (w: number, reps: number) => w * (1 + reps / 30)
export function hash(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) }
  return (h >>> 0) / 4294967295
}
