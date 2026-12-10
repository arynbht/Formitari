import type { Unit } from '../types'
import { platesPerSide } from '../lib/plates'
import './plate.css'

/** Competition bumper colours. Each weight class wears its plate's colour; change plates are steel. */
export type Plate = 'red' | 'blue' | 'yellow' | 'green' | 'white' | 'steel'

const KG: Record<number, Plate> = { 25: 'red', 20: 'blue', 15: 'yellow', 10: 'green', 5: 'white' }
const LB: Record<number, Plate> = { 55: 'red', 45: 'blue', 35: 'yellow', 25: 'green', 10: 'white' }
export const plateOf = (w: number, unit: Unit): Plate => (unit === 'kg' ? KG : LB)[w] ?? 'steel'

/** Relative thickness of a plate on the sleeve: big bumpers are thick, change plates thin. */
const thickness = (w: number, unit: Unit) => {
  const kg = unit === 'kg' ? w : w * 0.4536
  return kg >= 20 ? 10 : kg >= 15 ? 9 : kg >= 10 ? 8 : kg >= 5 ? 6 : 4
}
const height = (w: number, unit: Unit) => {
  const kg = unit === 'kg' ? w : w * 0.4536
  return kg >= 10 ? 1 : kg >= 5 ? 0.78 : kg >= 2.5 ? 0.6 : 0.48
}

/** One sleeve of the bar, loaded with what goes on each side, collar outward. Decorative: the caller states the load in words. */
export function PlateStack({ totalKg, unit, size = 'sm' }: { totalKg: number; unit: Unit; size?: 'sm' | 'lg' }) {
  const r = platesPerSide(totalKg, unit)
  if (!r) return null
  const h = size === 'lg' ? 56 : 28
  const scale = size === 'lg' ? 1.6 : 0.9
  const gap = size === 'lg' ? 2 : 1.5
  let x = 0
  const rects = r.plates.map((w, i) => {
    const wd = thickness(w, unit) * scale, ht = h * height(w, unit)
    const rect = <rect key={i} x={x} y={(h - ht) / 2} width={wd} height={ht} rx={Math.min(2.5, wd / 3)} className={`pl pl-${plateOf(w, unit)}`} />
    x += wd + gap
    return rect
  })
  const sleeve = size === 'lg' ? 18 : 10
  const width = Math.max(x, 0) + sleeve
  return (
    <svg className={`plates plates-${size}`} viewBox={`0 0 ${width} ${h}`} width={width} height={h} aria-hidden="true" focusable="false">
      <rect className="pl-sleeve" x={0} y={h / 2 - (size === 'lg' ? 3 : 2)} width={width} height={size === 'lg' ? 6 : 4} rx={2} />
      {rects}
    </svg>
  )
}

/** The plates as words, for the screen reader and the caption under the drawing. */
export function platesText(totalKg: number, unit: Unit): string | null {
  const r = platesPerSide(totalKg, unit)
  if (!r) return null
  if (!r.plates.length) return 'Empty bar'
  return `${r.plates.join(' · ')} a side${r.exact ? '' : ', closest'}`
}
