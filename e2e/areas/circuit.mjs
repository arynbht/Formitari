// Circuit: picking the time and the gear, then a circuit of two rounds or more played with the
// clock moved on, from start to History. Also the ways out that save nothing.
import { fromNoon } from '../screens/shared.mjs'
import { dayOf } from '../screens/stretch.mjs'

export const complete = true
/** The kinds of gear are one row of choices, and so are the kinds of session. The put-away bar is one button under any station's name. */
export const same = [/^button "(My gear|Dumbbells only|Hotel|Bodyweight)"/, /^button "(Lift|Stretch|Circuit)"/, /^button "Back to the circuit: /]

export default async function circuit({ regular, ok, axe }) {
  const page = await regular('today', dayOf('circuit'))
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' })
  const press = name => button(name).click()
  const sheet = page.locator('dialog.sheet[open]')
  // Named, because a sheet that was just closed is still on screen for a moment.
  const close = async title => {
    const dialog = page.locator(`dialog.sheet[aria-label="${title}"]`)
    await dialog.getByRole('button', { name: 'Close' }).click()
    await dialog.waitFor({ state: 'hidden' })
  }
  const names = () => page.locator('.cir-station .cir-name').allInnerTexts()
  const loads = () => page.locator('.cir-station .cir-load').allInnerTexts()
  const rounds = async () => Number((await page.locator('.td-fit').innerText()).match(/(\d+) rounds/)[1])
  const timer = page.getByRole('timer')
  const seconds = async () => {
    const [, m, s] = (await timer.innerText()).match(/^(?:(\d+):)?(\d+)/)
    return Number(m ?? 0) * 60 + Number(s)
  }
  const phase = label => page.getByRole('timer', { name: new RegExp(`^(${label}),`) }).waitFor()
  const current = () => page.locator('.str-title h2').innerText()
  const worked = () => page.locator('.k-mark-done').count()
  const meta = () => page.locator('.str-meta').innerText()
  const history = page.locator('section[aria-label="History"] li')

  // ---- Time and gear
  await press(/^Time:/)
  await sheet.getByRole('button', { name: '30 min' }).click()
  const many = await rounds()
  await press(/^Time:/)
  await sheet.getByRole('button', { name: '10 min' }).click()
  ok('a longer circuit has more rounds', many > await rounds(), `${many} for 30 min, ${await rounds()} for 10`)
  await press(/^Time:/)
  await close('Time')

  const geared = await loads()
  await press(/^Gear:/)
  await sheet.getByRole('button', { name: 'Bodyweight', exact: true }).click()
  const bare = await loads()
  await close('Gear')
  ok('bodyweight gear takes the weights out', geared.some(l => /\d/.test(l)) && !bare.some(l => /\d/.test(l)), `${geared.join(', ')} then ${bare.join(', ')}`)
  await page.reload()
  await button('Gear: Bodyweight').waitFor()
  ok('the gear picked for today is still picked after a reload', !(await loads()).some(l => /\d/.test(l)), (await loads()).join(', '))
  await press('Gear: Bodyweight')
  await sheet.getByRole('button', { name: 'My gear', exact: true }).click()
  await close('Gear')

  await press(/^Session:/)
  await sheet.getByRole('button', { name: 'Circuit', exact: true }).click()
  const day = await page.locator('.td-plan').innerText()
  await press('Skip this day')
  ok('skipping the day moves the plan on', await page.locator('.td-plan').innerText() !== day, day)
  await press(/^Time:/)
  await sheet.getByRole('button', { name: '10 min' }).click()

  // ---- Start, countdown, pause, next
  const list = await names()
  const total = await rounds()
  const all = list.length * total
  ok('the circuit has at least two rounds', total >= 2, `${total}`)
  await fromNoon(page)
  await press(/^Start circuit/)
  await phase('Get ready')
  ok('starting gets ready for the first station', await current() === list[0] && (await meta()).startsWith(`Round 1 of ${total}`), `${await current()}, ${await meta()}`)
  const ready = await seconds()
  await page.clock.fastForward(3000)
  await phase('Get ready')
  ok('the countdown runs down', ready - await seconds() >= 3 && ready - await seconds() <= 5, `${ready} then ${await seconds()}`)
  await press('Skip lead-in')
  await phase('Work')
  await axe(page, 'running')

  await press('Pause')
  await phase('Paused')
  const stopped = await seconds()
  await page.clock.fastForward(120_000)
  ok('pause holds the countdown', await seconds() === stopped && await current() === list[0], `${stopped} then ${await seconds()}`)
  await press('Resume')
  await page.clock.fastForward(3000)
  await phase('Work')
  ok('resume carries on from where it paused', await seconds() < stopped && await seconds() >= stopped - 5, `${stopped} then ${await seconds()}`)

  const leaving = await seconds()
  await press('Put the circuit away')
  await button(/^Back to the circuit:/).waitFor()
  await page.clock.fastForward(5000)
  await press(/^Back to the circuit:/)
  const gone = leaving - await seconds()
  ok('put away, the countdown is right on coming back', gone >= 5 && gone <= 8, `${leaving} then ${await seconds()}`)

  await press('Skip station')
  await phase('Rest')
  ok('skipping a station rests and shows the next one, without counting it', await current() === list[1] && await worked() === 0, await current())
  await press('Skip rest')
  await phase('Work')
  await page.clock.fastForward((await seconds()) * 1000 + 500)
  await phase('Rest')
  ok('a station worked to the end is counted', await worked() === 1 && await current() === list[2], `${await worked()} worked, next ${await current()}`)

  await page.reload()
  await phase('Get ready')
  ok('the circuit is still going after a reload', await worked() === 1 && await current() === list[0], `${await worked()} worked, on ${await current()}`)

  // ---- Finish and back
  const summary = () => page.locator('.str-done p').innerText()
  await press('Finish')
  ok('finishing early says how much was done', (await summary()).startsWith(`1 of ${all} stations`), await summary())
  await axe(page, 'finished')
  await press('Back to the circuit')
  await phase('Get ready')
  ok('back returns to the first station not done', await current() === list[0], await current())

  // ---- Every round to the end
  const done = page.getByRole('heading', { name: 'Circuit done' })
  let roundRests = 0, lastRound = ''
  for (let step = 0; step < all * 2 + 2 && !await done.isVisible(); step++) {
    const from = await page.locator('.cir').getAttribute('data-phase')
    if ((await timer.getAttribute('aria-label')).startsWith('Round rest')) roundRests++
    lastRound = await meta()
    await page.clock.fastForward((await seconds()) * 1000 + 500)
    await page.locator(`.cir[data-phase="${from === 'work' ? 'rest' : 'work'}"]`).or(done).waitFor()
  }
  ok('the circuit runs through every round', await done.isVisible() && lastRound.startsWith(`Round ${total} of ${total}`) && roundRests === total - 1, `${lastRound}, ${roundRests} round rests`)
  ok('every station is counted', (await summary()).startsWith(`${all} of ${all} stations`), await summary())

  // ---- Save
  await press('Discard circuit')
  const asked = await sheet.innerText()
  ok('discarding asks first and says what will be lost', new RegExp(`${all} stations worked, about \\d+ min\\. It won’t go into History`).test(asked), asked)
  await press('Keep it')
  ok('keeping it leaves the circuit unsaved and on screen', await button('Save circuit').isVisible() && await button('Discard circuit').isVisible())
  await press('Save circuit')
  await press('Strength')
  await press('History')
  await history.first().waitFor()
  const row = async () => (await history.first().innerText()).replace(/\s+/g, ' ')
  const inRow = new RegExp(`Circuit Today · ${all} of ${all} stations`)
  ok('saving puts the circuit in History', await history.count() === 1 && inRow.test(await row()), await row())
  await history.first().getByRole('button').click()
  const detail = await row()
  ok('History lists each station with its rounds', list.every(n => detail.includes(n)) && detail.split(`${total} of ${total} rounds`).length - 1 === list.length, detail)
  await press('Week')
  const sets = await page.locator('.prog-val').allInnerTexts()
  ok('a circuit adds no lifting sets', sets.length > 0 && sets.every(v => /^0\b/.test(v)), sets.join(', '))
  await page.reload()
  await press('Progress')
  await press('History')
  await history.first().waitFor()
  ok('the circuit is still in History after a reload', await history.count() === 1 && inRow.test(await row()), await row())

  // ---- Discard, and finishing with nothing done
  const saved = async () => {
    await press('Progress')
    await press('History')
    await history.first().waitFor()
    return history.count()
  }
  await press('Today')
  await press(/^Start circuit/)
  await press('Skip lead-in')
  await phase('Work')
  await page.clock.fastForward((await seconds()) * 1000 + 500)
  await phase('Rest')
  await press('Finish')
  await press('Discard circuit')
  await press('Yes, throw it away')
  await button(/^Start circuit/).waitFor()
  ok('a discarded circuit is not saved', await saved() === 1)
  await press('Today')
  await press(/^Start circuit/)
  await press('Finish')
  ok('finishing with nothing worked says so', (await summary()).startsWith('No station was worked'), await summary())
  await press('Close')
  await button(/^Start circuit/).waitFor()
  ok('closing it saves nothing', await saved() === 1)
}
