import { useEffect, useSyncExternalStore } from 'react'
import { ChevronLeft } from 'lucide-react'
import { Notice } from './kit'
import './welcome.css'

/** Whether a link led here, so Back can step back to where it was. A page opened at its address has nowhere to step. */
let linked = false
const subscribe = (changed: () => void) => {
  const on = () => { linked = true; changed() }
  window.addEventListener('hashchange', on)
  return () => window.removeEventListener('hashchange', on)
}
/** The privacy page has an address, `#privacy`, so it opens signed in or out. */
export const useReadingPrivacy = () => useSyncExternalStore(subscribe, () => location.hash === '#privacy')

function back() {
  if (linked) return history.back()
  history.replaceState(history.state, '', location.pathname + location.search)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

/** What is stored, taken from the code (api/, migrations/, src/lib/). What the code can't answer says "to confirm". */
export function Privacy() {
  useEffect(() => { window.scrollTo(0, 0) }, [])
  return (
    <main className="priv">
      <button type="button" className="icon-btn welcome-back" aria-label="Back" onClick={back}><ChevronLeft size={24} aria-hidden="true" /></button>
      <h1>Privacy</h1>
      <Notice tone="warn"><b>Draft, waiting for approval</b><span>Anything marked “to confirm” isn’t settled yet.</span></Notice>

      <section>
        <h2>What is kept on this phone</h2>
        <p>This browser keeps it, so Formitari works without a connection:</p>
        <ul>
          <li>Your plan: name, goal, experience, schedule, units, body weight, equipment, tight spots and exercise choices.</li>
          <li>Your workouts, weigh-ins, waist measurements, cardio minutes and weight plan.</li>
          <li>The email last used to sign in here, so it can be filled in again. Never your password.</li>
          <li>Which account the data belongs to, when your sign-in ends, and a sign-in cookie.</li>
          <li>Your sync key, if you set one up.</li>
          <li>Saved data that couldn’t be read, until you remove it.</li>
          <li>A copy of the app’s own files, so it opens offline.</li>
        </ul>
      </section>

      <section>
        <h2>What is kept on the server</h2>
        <p>With an account:</p>
        <ul>
          <li>Your email, and a name made from the part before the @.</li>
          <li>Your password only as a one-way scramble, never as you typed it.</li>
          <li>For each sign-in: when it ends, your IP address and which browser you used.</li>
          <li>A copy of your plan and history. A workout you haven’t finished stays on the phone.</li>
          <li>Programs you unlocked with a code, and when.</li>
        </ul>
        <p>With a sync key, the server keeps a copy of your plan and history under a one-way scramble of the key. It doesn’t keep the key.</p>
      </section>

      <section>
        <h2>Where it is</h2>
        <p>The server’s copy is in a Turso database. The app is hosted on Vercel (to confirm). Which country holds the data, and what the host logs: to confirm.</p>
      </section>

      <section>
        <h2>Why it is kept</h2>
        <p>To pick your workouts and starting weights, to keep your plan and history on any phone you sign in on, and to keep you signed in. Why your IP address and browser are kept: to confirm.</p>
        <p>The app has no ads, tracking or analytics code.</p>
      </section>

      <section>
        <h2>How to export it</h2>
        <p>Open Settings, then Your data, then Export backup. You get a file with the plan, workouts and weigh-ins on this phone.</p>
        <p>The file doesn’t hold your email or sign-in records. How to ask for those: to confirm.</p>
      </section>

      <section>
        <h2>How to delete it</h2>
        <p>Settings, then Danger zone, then Reset everything removes your plan and history from this phone only. The reset doesn’t remove the server’s copy, but setting up again on this phone can overwrite it with an empty history. Workouts and weigh-ins can then be lost for good, so export a backup before you reset.</p>
        <p>To remove everything Formitari keeps on this phone, clear this site’s data in your browser’s settings.</p>
        <p>The app can’t yet delete your account or the server’s copy. How to ask for that, and how long it is kept: to confirm.</p>
      </section>
    </main>
  )
}
