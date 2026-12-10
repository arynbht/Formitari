import type { Muscle } from '../types'
import './musclemap.css'

/** Mirror an x coordinate across the figure's centre line (viewBox width 120). */
const mx = (d: string) => d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (_, x, y) => `${120 - Number(x)},${y}`)

type Part = { m: Muscle | Muscle[]; d?: string; e?: [number, number, number, number, number?] }

const TORSO = 'M42,39 C50,36 70,36 78,39 C86,41 90,46 89,54 C88,68 84,84 80,97 C82,104 83,110 82,118 C74,124 46,124 38,118 C37,110 38,104 40,97 C36,84 32,68 31,54 C30,46 34,41 42,39 Z'
const ARM = 'M31,46 C25,48 22,56 22,66 C21,78 21,90 20,102 C19,112 18,122 19,128 C21,131 25,131 26,128 C27,118 28,108 30,98 C32,86 34,72 35,58 Z'
const LEG = 'M39,118 C36,134 37,152 40,168 C42,184 41,200 42,216 C42,224 42,230 43,234 L52,234 C52,226 52,214 53,200 C55,184 56,168 58,150 C59,138 60,128 60,122 Z'
const BODY = (
  <g className="mm-body">
    <ellipse cx="60" cy="18" rx="9.5" ry="11.5" />
    <path d="M54,27 L66,27 L67,39 L53,39 Z" />
    <path d={TORSO} />
    <path d={ARM} /><path d={mx(ARM)} />
    <path d={LEG} /><path d={mx(LEG)} />
  </g>
)

const DELT = 'M42,40 C35,41 30,46 29,54 C32,56 36,55 39,52 C41,48 43,44 42,40 Z'
const CHEST = 'M59,45 C53,43 46,44 43,48 C41,54 42,62 47,65 C52,67 57,66 59,64 Z'
const BICEP = 'M29,58 C26,64 25,72 26,80 C28,82 31,81 32,78 C33,71 34,64 33,58 Z'
const ABS = 'M53,69 C56,68 64,68 67,69 L67,104 C64,108 56,108 53,104 Z'
const OBL = 'M44,70 C47,72 50,74 51,78 L51,100 C48,98 45,94 43,88 C42,82 42,76 44,70 Z'
const QUAD = 'M40,126 C38,140 39,156 42,170 C46,173 50,172 52,168 C52.2,156 52.4,142 52.7,129 C48.5,124.5 44.5,124 40,126 Z'
const ADDUCTOR = 'M54,129 C56,126.4 58.2,126.4 58.7,128 C58.7,138 57.7,150 54.2,165 C53.1,152 53.2,140 54,129 Z'
const FOREARM = 'M22,88 C21,96 20,106 20,116 C22,118 25,118 26,116 C27,108 29,98 31,88 C28,86 24,86 22,88 Z'
const TRAP_FRONT = 'M54.5,30 C53,34 49,36.6 44,38.6 C48,40 52,40 54,39 Z'
const TRAPS = 'M55,30 C57,32 63,32 65,30 C68,35 73,38 78,40 C72,44 66,50 60,58 C54,50 48,44 42,40 C47,38 52,35 55,30 Z'
const ABDUCTOR = 'M41,98 C44,97.5 48,99.5 50,103 C47.5,105.5 43.5,106.5 39.8,106.8 C39.5,103.5 40,100.5 41,98 Z'
const BACK = 'M60,40 C52,40 45,42 42,46 C40,56 42,70 47,84 C51,94 55,100 60,104 C65,100 69,94 73,84 C78,70 80,56 78,46 C75,42 68,40 60,40 Z'
const TRI = 'M27,58 C24,64 23,72 24,80 C26,82 29,81 30,78 C31,71 32,64 31,58 Z'
const GLUTE = 'M41,110 C39,118 41,126 48,129 C54,130 58,127 59,121 C59,115 57,110 51,108 C46,107 43,108 41,110 Z'
const HAM = 'M40,132 C38,146 40,160 43,172 C47,174 51,173 53,169 C55,156 57,143 57,133 C51,129 45,129 40,132 Z'
const CALF = 'M42,186 C40,194 41,204 43,212 C46,214 49,213 50,210 C52,202 52,194 51,186 C48,183 45,183 42,186 Z'

const FRONT: Part[] = [
  { m: ['Shoulders', 'Side Delts'], d: DELT }, { m: ['Shoulders', 'Side Delts'], d: mx(DELT) },
  { m: 'Traps', d: TRAP_FRONT }, { m: 'Traps', d: mx(TRAP_FRONT) },
  { m: 'Chest', d: CHEST }, { m: 'Chest', d: mx(CHEST) },
  { m: 'Biceps', d: BICEP }, { m: 'Biceps', d: mx(BICEP) },
  { m: 'Forearms', d: FOREARM }, { m: 'Forearms', d: mx(FOREARM) },
  { m: 'Core', d: ABS }, { m: 'Core', d: OBL }, { m: 'Core', d: mx(OBL) },
  { m: 'Quads', d: QUAD }, { m: 'Quads', d: mx(QUAD) },
  { m: 'Adductors', d: ADDUCTOR }, { m: 'Adductors', d: mx(ADDUCTOR) },
]
const REAR: Part[] = [
  { m: 'Back', d: BACK },
  { m: 'Traps', d: TRAPS },
  { m: ['Rear Delts', 'Side Delts'], d: DELT }, { m: ['Rear Delts', 'Side Delts'], d: mx(DELT) },
  { m: 'Triceps', d: TRI }, { m: 'Triceps', d: mx(TRI) },
  { m: 'Forearms', d: FOREARM }, { m: 'Forearms', d: mx(FOREARM) },
  { m: 'Abductors', d: ABDUCTOR }, { m: 'Abductors', d: mx(ABDUCTOR) },
  { m: 'Glutes', d: GLUTE }, { m: 'Glutes', d: mx(GLUTE) },
  { m: 'Hamstrings', d: HAM }, { m: 'Hamstrings', d: mx(HAM) },
  { m: 'Calves', d: CALF }, { m: 'Calves', d: mx(CALF) },
]

function Figure({ parts, load, label }: { parts: Part[]; load: Partial<Record<Muscle, number>>; label: string }) {
  return (
    <figure className="mm-fig">
      <svg viewBox="0 0 120 240" aria-hidden="true" focusable="false">
        {BODY}
        {parts.map((p, i) => {
          const v = Math.max(...(Array.isArray(p.m) ? p.m : [p.m]).map(m => load[m] ?? 0))
          const style = v > 0 ? { opacity: 0.3 + 0.7 * v } : undefined
          const cls = v > 0 ? 'mm-on' : 'mm-off'
          return p.d
            ? <path key={i} d={p.d} className={cls} style={style} />
            : <ellipse key={i} cx={p.e![0]} cy={p.e![1]} rx={p.e![2]} ry={p.e![3]} transform={p.e![4] ? `rotate(${p.e![4]} ${p.e![0]} ${p.e![1]})` : undefined} className={cls} style={style} />
        })}
      </svg>
      <figcaption>{label}</figcaption>
    </figure>
  )
}

const BACK_VIEW = new Set<Muscle>(['Back', 'Traps', 'Rear Delts', 'Triceps', 'Glutes', 'Abductors', 'Hamstrings', 'Calves'])
const LOWER = new Set<Muscle>(['Quads', 'Hamstrings', 'Glutes', 'Adductors', 'Abductors', 'Calves'])
/** Thumb framing: the upper body, the legs, or the legs from a little higher so the outer hip shows. */
const thumbBox = (m: Muscle) => (m === 'Abductors' ? '18 90 84 136' : LOWER.has(m) ? '18 104 84 136' : '14 2 92 128')

/** One exercise's muscles: the primary lit, secondaries faint, on the view and half of the body where the primary sits. */
export function MuscleThumb({ muscle, secondary = [], className = '' }: { muscle: Muscle; secondary?: Muscle[]; className?: string }) {
  const load: Partial<Record<Muscle, number>> = {}
  for (const s of secondary) load[s] = 0.15
  load[muscle] = 1
  const parts = BACK_VIEW.has(muscle) ? REAR : FRONT
  const box = thumbBox(muscle)
  return (
    <span className={`mm-thumb ${className}`} aria-hidden="true">
      <svg viewBox={box} focusable="false">
        {BODY}
        {parts.map((p, i) => {
          const v = Math.max(...(Array.isArray(p.m) ? p.m : [p.m]).map(m => load[m] ?? 0))
          const style = v > 0 ? { opacity: 0.3 + 0.7 * v } : undefined
          return p.d
            ? <path key={i} d={p.d} className={v > 0 ? 'mm-on' : 'mm-off'} style={style} />
            : <ellipse key={i} cx={p.e![0]} cy={p.e![1]} rx={p.e![2]} ry={p.e![3]} className={v > 0 ? 'mm-on' : 'mm-off'} style={style} />
        })}
      </svg>
    </span>
  )
}

/** Front and back figures with each muscle shaded by its share of the work (0 to 1). The caller gives the muscles in words too. */
export function MuscleMap({ load }: { load: Partial<Record<Muscle, number>> }) {
  return (
    <div className="mm">
      <Figure parts={FRONT} load={load} label="Front" />
      <Figure parts={REAR} load={load} label="Back" />
    </div>
  )
}

/** Work per muscle for a list of exercises: primary counts 1 per set, secondary half, scaled so the busiest muscle is 1. */
export function muscleLoad(items: { muscle: Muscle; secondary: Muscle[]; sets: number }[]): Partial<Record<Muscle, number>> {
  const raw: Partial<Record<Muscle, number>> = {}
  for (const it of items) {
    raw[it.muscle] = (raw[it.muscle] ?? 0) + it.sets
    for (const s of it.secondary) raw[s] = (raw[s] ?? 0) + it.sets / 2
  }
  const top = Math.max(1, ...Object.values(raw).map(v => v ?? 0))
  const out: Partial<Record<Muscle, number>> = {}
  for (const [k, v] of Object.entries(raw)) out[k as Muscle] = (v ?? 0) / top
  return out
}
