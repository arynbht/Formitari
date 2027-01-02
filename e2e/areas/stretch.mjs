// Stretch: picking the time and the areas, then a session played with the clock moved on, from
// start to History. Also the ways out that save nothing.
import { readFileSync } from 'node:fs'
import { fromNoon } from '../screens/shared.mjs'
import { dayOf } from '../screens/stretch.mjs'

export const complete = true
/** The areas to focus on are one row of chips, and the kinds of session one row of choices. The put-away bar is one button under any stretch's name. */
export const same = [/^button "(Neck|Shoulders|Chest and arms|Upper back|Lower back|Hips|Hamstrings|Quads|Calves and ankles)"/, /^button "(Lift|Stretch|Circuit)"/, /^button "Back to the stretch: /]

// Read from the source, like the exercise names in check.mjs.
const hipStretches = new Set(readFileSync(new URL('../../src/data/stretches.ts', import.meta.url), 'utf8').split('\n')
  .filter(line => /regions: \[[^\]]*'(Hip flexors|Glutes|Adductors|Abductors)'/.test(line))
  .map(line => line.match(/name: (?:'([^']+)'|"([^"]+)")/)).map(m => m[1] ?? m[2]))

export default async function stretch({ regular, ok, axe }) {
  const page = await regular('today', dayOf('mobility'))
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' })
  const press = name => button(name).click()
  const sheet = page.locator('dialog.sheet[open]')
  // Named, because a sheet that was just closed is still on screen for a moment.
  const close = async title => {
    const dialog = page.locator(`dialog.sheet[aria-label="${title}"]`)
    await dialog.getByRole('button', { name: 'Close' }).click()
    await dialog.waitFor({ state: 'hidden' })
  }
  const names = () => page.locator('section[aria-label="Today\'s stretches"] .td-name').allInnerTexts()
  const planned = async () => Number((await button(/^Start stretching/).innerText()).match(/(\d+) min/)[1])
  const hips = async () => (await names()).filter(n => hipStretches.has(n)).length
  const timer = page.getByRole('timer')
  const seconds = async () => {
    const [, m, s] = (await timer.innerText()).match(/^(?:(\d+):)?(\d+)/)
    return Number(m ?? 0) * 60 + Number(s)
  }
  const phase = label => page.getByRole('timer', { name: new RegExp(`^(${label}),`) }).waitFor()
  const holding = 'Hold|Keep moving|First side'
  const at = n => page.getByText(new RegExp(`^${n} of \\d+ ·`)).waitFor()
  const current = () => page.locator('.str-title h2').innerText()
  const held = () => page.locator('.k-mark-done').count()
  /** Waits through the stretch on screen, the `n`th, to its end. */
  const hold = async n => {
    await phase('Get into position')
    await page.clock.fastForward(5500)
    await phase(holding)
    await page.clock.fastForward((await seconds()) * 1000 + 500)
    await at(n + 1)
  }
  const history = page.locator('section[aria-label="History"] li')

  // ---- Time and areas to focus on
  await press(/^Time:/)
  await sheet.getByRole('button', { name: '30 min' }).click()
  const long = await planned()
  await press(/^Time:/)
  await sheet.getByRole('button', { name: '10 min' }).click()
  const short = await planned()
  ok('the time picked sets the length of the session', Math.abs(short - 10) <= 2 && Math.abs(long - 30) <= 3, `${short} min for 10, ${long} min for 30`)
  await press(/^Time:/)
  await close('Time')
  ok('closing the time sheet keeps the time', await planned() === short)

  const before = await hips()
  await press(/^Focus:/)
  await press('Hips')
  ok('an area to focus on is marked as picked', await button('Hips').getAttribute('aria-pressed') === 'true')
  await close('Focus')
  ok('focusing on the hips brings more hip stretches', await hips() > before, `${before} then ${await hips()}`)
  await press('Focus: Hips')
  ok('the focus is still picked when the sheet is opened again', await button('Hips').getAttribute('aria-pressed') === 'true')
  await close('Focus')

  await press(/^Session:/)
  await sheet.getByRole('button', { name: 'Stretch', exact: true }).click()
  const day = await page.locator('.td-plan').innerText()
  await press('Skip this day')
  ok('skipping the day moves the plan on', await page.locator('.td-plan').innerText() !== day, day)

  // ---- Start, countdown, pause, next
  const list = await names()
  await fromNoon(page)
  await press(/^Start stretching/)
  await at(1)
  ok('starting opens the first stretch of the list', await current() === list[0] && await page.getByText(`1 of ${list.length} ·`).count() === 1, await current())
  await phase('Get into position')
  await page.clock.fastForward(5500)
  await phase(holding)
  const full = await seconds()
  await page.clock.fastForward(5000)
  const later = await seconds()
  ok('the countdown runs down', full - later >= 5 && full - later <= 7, `${full} then ${later}`)
  await axe(page, 'running')

  await press('Pause')
  await phase('Paused')
  const stopped = await seconds()
  await page.clock.fastForward(120_000)
  ok('pause holds the countdown', await seconds() === stopped && await current() === list[0], `${stopped} then ${await seconds()}`)
  await press('Resume')
  await page.clock.fastForward(3000)
  await phase(holding)
  ok('resume carries on from where it paused', await seconds() < stopped && await seconds() >= stopped - 5, `${stopped} then ${await seconds()}`)

  const leaving = await seconds()
  await press('Put the stretch away')
  await button(/^Back to the stretch:/).waitFor()
  await page.clock.fastForward(5000)
  await press(/^Back to the stretch:/)
  const gone = leaving - await seconds()
  ok('put away, the countdown is right on coming back', gone >= 5 && gone <= 8, `${leaving} then ${await seconds()}`)

  await press('Skip')
  await at(2)
  ok('skip goes to the next stretch without counting the one left', await current() === list[1] && await held() === 0, await current())
  await hold(2)
  ok('a stretch held to the end is counted, and the next one starts', await held() === 1 && await current() === list[2], await current())

  await page.reload()
  await timer.waitFor()
  ok('the session is still going after a reload', await held() === 1 && await current() === list[0], `${await held()} held, on ${await current()}`)

  // ---- Finish, back, save
  const summary = () => page.locator('.str-done p').innerText()
  await press('Finish')
  ok('finishing early says how much was done', (await summary()).startsWith(`1 of ${list.length} done`), await summary())
  await axe(page, 'finished')
  await press('Back to the stretches')
  await at(1)
  ok('back returns to the first stretch not done', await current() === list[0], await current())
  await press('Finish')
  await press('Discard stretch')
  const asked = await sheet.innerText()
  ok('discarding asks first and says what will be lost', /1 stretch held, about \d+ min\. It won’t go into History/.test(asked), asked)
  await press('Keep it')
  ok('keeping it leaves the session unsaved and on screen', await button('Save stretch').isVisible() && await button('Discard stretch').isVisible())
  await press('Save stretch')
  await press('Strength')
  await press('History')
  await history.first().waitFor()
  const row = async () => (await history.first().innerText()).replace(/\s+/g, ' ')
  ok('saving puts the session in History', await history.count() === 1 && /Stretch Today · 1 stretch\b/.test(await row()), await row())
  await history.first().getByRole('button').click()
  ok('History names the stretch that was held', (await row()).includes(list[1]), await row())
  await press('Week')
  const sets = await page.locator('.prog-val').allInnerTexts()
  ok('a stretch adds no lifting sets', sets.length > 0 && sets.every(v => /^0\b/.test(v)), sets.join(', '))
  await page.reload()
  await press('Progress')
  await press('History')
  await history.first().waitFor()
  ok('the session is still in History after a reload', await history.count() === 1 && /1 stretch\b/.test(await row()), await row())

  // ---- Discard, and finishing with nothing done
  const saved = async () => {
    await press('Progress')
    await press('History')
    await history.first().waitFor()
    return history.count()
  }
  await press('Today')
  await press(/^Start stretching/)
  await hold(1)
  await press('Finish')
  await press('Discard stretch')
  await press('Yes, throw it away')
  await button(/^Start stretching/).waitFor()
  ok('a discarded session is not saved', await saved() === 1)
  await press('Today')
  await press(/^Start stretching/)
  await press('Finish')
  ok('finishing with nothing held says so', (await summary()).startsWith('Nothing was held'), await summary())
  await press('Close')
  await button(/^Start stretching/).waitFor()
  ok('closing it saves nothing', await saved() === 1)
}
