import { useState } from 'react'
import { TriangleAlert } from 'lucide-react'
import { damagedData, dropDamagedData } from '../lib/store'
import { todayISO } from '../lib/units'
import { Notice, QuietButton } from './kit'

/** Saved data that couldn't be read was set aside. This stays until it has been downloaded and then removed. */
export function SavedProblem() {
  const [data, setData] = useState(damagedData)
  const [downloaded, setDownloaded] = useState(false)
  if (data === null) return null
  const download = () => {
    const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `formitari-unreadable-${todayISO()}.json`
    a.click()
    URL.revokeObjectURL(url)
    setDownloaded(true)
  }
  return (
    <aside className="sh-problem" aria-label="Saved data problem">
      <Notice tone="warn">
        <b className="sh-problem-title"><TriangleAlert size={18} aria-hidden="true" />Some saved data couldn’t be read</b>
        <span>It’s set aside on this phone, not deleted. Download it to keep a copy.</span>
        <span className="sh-problem-acts">
          <QuietButton float onClick={download}>Download it</QuietButton>
          {downloaded && <QuietButton onClick={() => { dropDamagedData(); setData(null) }}>Remove from this phone</QuietButton>}
        </span>
      </Notice>
    </aside>
  )
}
