import { gear, press, tabs } from './shared.mjs'

/** Saved data that opens Today on `kind`, with no lifting history. */
export function dayOf(kind) {
  const now = new Date(), two = n => String(n).padStart(2, '0')
  const date = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
  return { history: [], current: null, todayMinutes: { date, minutes: 60, setup: 'home', kind } }
}

/**
 * Opens Today on `kind` without showing the lifting day first, whose controls aren't these areas'. The person comes from
 * the demo in a browser of its own.
 */
export async function openOn(page, kind) {
  // The parts of a screen share a context, and so its clock and saved data: a session left open would go on writing.
  for (const old of page.context().pages()) if (old !== page) await old.close()
  const other = await page.context().browser().newContext()
  const demo = await other.newPage()
  await demo.goto(new URL('/?demo', page.url()).href)
  await demo.locator('nav[aria-label="Main"]').waitFor()
  const person = JSON.parse(await demo.evaluate(() => localStorage.getItem('workstep-v1')))
  await other.close()
  await page.evaluate(state => localStorage.setItem('workstep-v1', state), JSON.stringify({ ...person, ...dayOf(kind) }))
  await page.goto(new URL('/?noauth#today', page.url()).href)
  await page.locator('.td-start').waitFor()
}

/** Starts the session with a clock the check can move. */
export async function start(page) {
  await page.clock.install()
  await page.locator('.td-start').click()
  await page.getByRole('timer').waitFor()
}

export default {
  // A picture has no controls, and is on the app's origin, so the saved data can be put there.
  route: '/icon-192.png',
  ready: page => openOn(page, 'mobility'),
  main: page => page.locator('.td-start'),
  parts: [
    ['time', page => press(page, /^Time:/)],
    ['focus', page => press(page, /^Focus:/)],
    ['runner', start],
    ['finished', async page => {
      await start(page)
      await page.clock.fastForward(6000)
      await page.getByRole('timer', { name: /^(Hold|Keep moving|First side),/ }).waitFor()
      await page.clock.fastForward(200_000)
      await page.getByText(/^2 of /).waitFor()
      await press(page, 'Finish')
      await press(page, 'Discard stretch')
    }],
  ],
  names: [
    ['button /Start stretching/', p => p.getByRole('button', { name: /Start stretching/ }), 1, 1],
    ...tabs, gear,
  ],
}
