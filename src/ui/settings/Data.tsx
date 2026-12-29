import { useRef, useState } from 'react'
import { Download, FileUp, Upload } from 'lucide-react'
import type { Profile } from '../../types'
import { importCsv } from '../../lib/importCsv'
import { actions, useAppState } from '../../lib/store'
import { useSyncStatus } from '../../lib/sync'
import { MainButton, Notice, QuietButton, Sheet } from '../kit'

export function download(name: string, mime: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }))
  const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url)
}

const exportBackup = () => download(`formitari-backup-${new Date().toISOString().slice(0, 10)}.json`, 'application/json', actions.exportJSON())

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

/** What is saved on this phone, in words. */
function useSaved() {
  const state = useAppState()
  return `your plan and settings, ${count(state.history.length, 'workout')} and ${count(state.bodyLog?.length ?? 0, 'weigh-in')}`
}

export function DataPage({ unit }: { unit: Profile['unit'] }) {
  const file = useRef<HTMLInputElement>(null)
  const csv = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null)
  const saved = useSaved()

  const importData = async (f?: File) => {
    if (!f) return
    const ok = actions.importJSON(await f.text())
    setMsg(ok ? { tone: 'ok', text: 'Backup restored.' } : { tone: 'bad', text: 'That file isn’t a Formitari backup, so nothing changed.' })
  }
  const importCsvFile = async (f?: File) => {
    if (!f) return
    const r = importCsv(await f.text(), unit)
    if (r.error) return setMsg({ tone: 'bad', text: r.error })
    const added = actions.importHistory(r.records)
    setMsg({ tone: 'ok', text: `Imported ${r.imported} sets across ${added} workout days.${r.skipped ? ` ${r.skipped} rows skipped.` : ''}${r.unmatched.length ? ` Not recognised: ${r.unmatched.join(', ')}.` : ''}` })
  }

  return (
    <>
      <p className="st-note">Everything lives on this device unless you turn on sync.</p>
      {msg && <Notice tone={msg.tone}><span>{msg.text}</span></Notice>}
      <MainButton onClick={() => { exportBackup(); setMsg({ tone: 'ok', text: 'Backup downloaded.' }) }}><Download size={18} aria-hidden="true" /> Export backup</MainButton>
      <div className="st-actions">
        <QuietButton float onClick={() => file.current?.click()}><Upload size={18} aria-hidden="true" /> Import backup</QuietButton>
        <p className="st-note">Restoring a backup replaces what is on this phone: {saved}.</p>
      </div>
      <div className="st-actions">
        <QuietButton float onClick={() => csv.current?.click()}><FileUp size={18} aria-hidden="true" /> Import CSV history</QuietButton>
        <p className="st-note">CSV import reads set-per-row exports (date, exercise, weight, reps) from apps like Strong or Hevy.</p>
      </div>
      <input ref={csv} type="file" accept=".csv,text/csv" hidden onChange={e => { importCsvFile(e.target.files?.[0]); e.target.value = '' }} />
      <input ref={file} type="file" accept="application/json" hidden onChange={e => { importData(e.target.files?.[0]); e.target.value = '' }} />
    </>
  )
}

export function DangerPage() {
  const [asking, setAsking] = useState(false)
  const [exported, setExported] = useState(false)
  const saved = useSaved()
  const synced = useSyncStatus().phase === 'synced'
  const close = () => { setAsking(false); setExported(false) }
  return (
    <>
      <button type="button" className="btn danger" onClick={() => setAsking(true)}>Reset everything</button>
      <Sheet open={asking} onClose={close} title="Reset everything?">
        <div className="st-sheet">
          {synced
            ? <Notice tone="bad"><b>This clears your profile and all history from this phone.</b><span>It holds {saved}. Your synced copy is kept, and comes back when you set up again.</span></Notice>
            : <Notice tone="bad"><b>This deletes your profile and all history.</b><span>You will lose {saved}. Export a backup first if you might want it back.</span></Notice>}
          {exported && <Notice tone="ok"><span>Backup downloaded.</span></Notice>}
          <QuietButton float onClick={() => { exportBackup(); setExported(true) }}><Download size={18} aria-hidden="true" /> Export backup</QuietButton>
          <button type="button" className="btn danger" onClick={() => actions.reset()}>{synced ? 'Clear this phone' : 'Delete everything'}</button>
          <QuietButton onClick={close}>Keep my data</QuietButton>
        </div>
      </Sheet>
    </>
  )
}
