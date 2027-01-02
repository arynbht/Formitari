import { useEffect, useState, type ReactNode } from 'react'
import type { Exercise } from '../../types'

/** How one exercise is done. The drawings are fetched when first asked for: a workout never waits for them, and goes on if they never come. */
export function HowTo({ ex }: { ex: Exercise }) {
  const [body, setBody] = useState<ReactNode>(null)
  useEffect(() => {
    import('./FormPlayer').then(({ FormPlayer }) => setBody(<FormPlayer ex={ex} />), () => setBody(`${ex.cue} The drawing didn’t load: connect once and open this again.`))
  }, [ex])
  return <div className="ht">{body}</div>
}
