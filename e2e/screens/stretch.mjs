import { fromNoon, gear, press, tabs } from './shared.mjs'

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
  await fromNoon(page)
  await page.locator('.td-start').click()
  await page.getByRole('timer').waitFor()
}

/**
 * The move, the time left, pause and next are on the first screen with nothing over them, and the move and the time are
 * large enough for two metres. Throws what is wrong.
 */
export async function atAGlance(page) {
  const wrong = []
  for (const [what, el, px] of [
    ['the move', page.locator('.str-title h2'), 32],
    ['the time left', page.locator('.str-secs'), 64],
    ['pause', page.getByRole('button', { name: 'Pause' })],
    ['next', page.locator('.str-up p')],
    ['skip', page.locator('.str-up button')],
  ]) {
    const why = await el.evaluate((el, px) => {
      const b = el.getBoundingClientRect()
      if (b.top < 0 || b.bottom > innerHeight || b.left < 0 || b.right > innerWidth) return 'is off the screen'
      if (!el.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2))) return 'is covered'
      // The pill can hide the lower half and leave the middle free, so what is above it has to end above it.
      if (!el.closest('.str-dock') && b.bottom > document.querySelector('.str-up').getBoundingClientRect().top) return 'runs under the dock'
      const size = parseFloat(getComputedStyle(el).fontSize)
      return px && size < px ? `is ${size}px, under ${px}px` : ''
    }, px)
    if (why) wrong.push(`${what} ${why}`)
  }
  if (wrong.length) throw new Error(wrong.join(', '))
}

/** Looks at every phase of every move, up to the last one, and says all that is wrong. */
export async function atAGlanceThroughout(page) {
  const wrong = []
  for (;;) {
    try { await atAGlance(page) } catch (e) {
      wrong.push(`${await page.locator('.str-title h2').innerText()} (${await page.locator('.str-label').innerText()}): ${e.message}`)
    }
    if ((await page.locator('.str-up p').innerText()).startsWith('Last ')) break
    await page.locator('.str-up button').click()
  }
  if (wrong.length) throw new Error(wrong.join('; '))
}

export default {
  // A picture has no controls, and is on the app's origin, so the saved data can be put there.
  route: '/icon-192.png',
  ready: page => openOn(page, 'mobility'),
  main: page => page.locator('.td-start'),
  parts: [
    ['time', page => press(page, /^Time:/)],
    ['focus', page => press(page, /^Focus:/)],
    ['runner', async page => {
      await start(page)
      await atAGlance(page)
    }],
    ['large-text', async page => {
      await start(page)
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%' })
      await atAGlanceThroughout(page)
    }],
    ['summary',async page => {
      await start(page)
      await page.clock.fastForward(6000)
      await page.getByRole('timer', { name: /^(Hold|Keep moving|First side),/ }).waitFor()
      await page.clock.fastForward(200_000)
      await page.getByText(/^2 of /).waitFor()
      await press(page, 'Finish')
    }],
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
