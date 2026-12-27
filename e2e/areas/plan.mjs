// Plan: the week and what is next, changing the split and weekdays, the exercise library and an
// exercise's page, and a program code on a signed-in account.
import { readFileSync, readdirSync } from 'node:fs'

export const complete = true
/** The library rows are one kind of row, and the split pill is one control whatever it says. */
export const same = [/^button "\*(Barbell|Dumbbell|Machine|Cable|Kettlebell|Bodyweight)/, /^button "Split and weekdays: /]

const data = new URL('../../src/data/', import.meta.url)
// Read from the source: Node can't import the app's TypeScript on every machine.
const library = readdirSync(data).filter(f => /^exercises.*\.ts$/.test(f))
  .flatMap(f => [...readFileSync(new URL(f, data), 'utf8').matchAll(/\['[a-z0-9-]+', (?:'([^']+)'|"([^"]+)"), '([^']+)', \[/g)].map(m => ({ name: m[1] ?? m[2], muscle: m[3] })))

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MUSCLES = ['Chest', 'Back', 'Traps', 'Shoulders', 'Side Delts', 'Rear Delts', 'Biceps', 'Triceps', 'Forearms', 'Quads', 'Hamstrings', 'Glutes', 'Adductors', 'Abductors', 'Calves', 'Core']
/** The code src/lib/special.test.ts uses, typed the careless way a phone would. */
const CODE = '  WorkOut123 '

export default async function plan({ regular, ok, axe, errors }) {
  const now = new Date()
  const today = (now.getDay() + 6) % 7
  const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-')
  const finished = { id: 'done-today', date, slotSeq: 0, name: 'Check Day', status: 'completed', setup: 'home', minutes: 45, deload: false, startedAt: now.getTime() - 3_600_000, endedAt: now.getTime(), exercises: [] }
  const page = await regular('plan', { history: [finished], cursor: 1 })

  const press = name => page.getByRole('button', { name, exact: typeof name === 'string' }).click()
  const is = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got) === JSON.stringify(want) ? '' : `${JSON.stringify(got)} instead of ${JSON.stringify(want)}`)
  const sheet = page.locator('dialog.sheet[open]')
  const close = () => sheet.getByRole('button', { name: 'Close' }).click()
  const pill = page.getByRole('button', { name: /^Split and weekdays:/ })
  const split = async () => (await pill.getAttribute('aria-label')).replace('Split and weekdays: ', '')
  const sub = () => page.locator('.k-header-sub').innerText()
  const rotation = () => page.locator('.plan-rot-name').allInnerTexts()
  const cells = () => page.locator('.plan-day').evaluateAll(els => els.map(e => e.getAttribute('aria-label')))
  /** Which weekdays the strip treats as lifting days, today aside: it has a workout done. */
  const lifting = async () => (await cells()).filter(c => /(:|,) (missed|upcoming)/.test(c)).map(c => c.slice(0, 3))
  const without = days => days.filter(d => d !== DAYS[today])

  // ---- This week and what is next
  const week = await cells()
  is('the week shows seven days from Monday', week.map(c => c.slice(0, 3)), DAYS)
  is('today shows the workout done today', week[today], `${DAYS[today]}: Check Day, done`)
  is('the line under the week reads out today', await page.locator('.plan-selected').innerText(), `${DAYS[today]}: Check Day, done`)
  is('the other lifting days are the planned ones', await lifting(), without(['Mon', 'Tue', 'Thu', 'Fri']))
  ok('the header names what is next', (await sub()).includes('next up Lower A'), await sub())
  is('the split lists what is next first', await rotation(), ['Lower A', 'Upper B', 'Lower B', 'Upper A'])
  is('the first of the split is marked next', await page.locator('.plan-rot li', { hasText: 'Next' }).locator('.plan-rot-name').allInnerTexts(), ['Lower A'])
  await axe(page, 'the week')

  // ---- The split and the weekdays
  await pill.click()
  for (const [label, first] of [['Full body', 'Full Body A'], ['Upper / Lower', 'Upper A'], ['Auto', 'Upper A'], ['Push / Pull / Legs', 'Push A']]) {
    await press(label)
    is(`${label} can be picked, and starts at day 1`, [await split(), (await rotation())[0]], [label, first])
  }
  ok('a locked program is not offered', await sheet.getByRole('button', { name: 'Special Circumstance' }).count() === 0)
  await press('Mon')
  ok('too few weekdays is said', await sheet.getByText('Pick exactly 4 days').isVisible())
  for (const day of ['Tue', 'Tue', 'Thu', 'Fri', 'Wed', 'Sat', 'Sun']) await press(day)
  const chosen = ['Tue', 'Wed', 'Sat', 'Sun']
  is('the week follows the new weekdays', await lifting(), without(chosen))
  await sheet.getByText('Have a program code?').click()
  ok('the program code asks someone signed out to sign in', await sheet.getByText('Sign in first').waitFor().then(() => true, () => false))
  await close()
  await page.reload()
  await pill.waitFor()
  is('the split is still set after a reload', [await split(), (await rotation())[0]], ['Push / Pull / Legs', 'Push A'])
  is('the weekdays are still set after a reload', await lifting(), without(chosen))

  // ---- The library: search, muscles, show all
  await press('Exercises')
  const names = page.locator('section[aria-label="Exercise library"] li .ex-name')
  const search = page.getByRole('searchbox', { name: 'Search exercises' })
  is('the library starts short', await names.count(), 6)
  await press(/^Show all \d+ exercises$/)
  is('show all lists every exercise', (await names.allInnerTexts()).sort(), library.map(e => e.name).sort())
  await search.fill('  bench PRESS ')
  const benches = library.filter(e => e.name.toLowerCase().includes('bench press')).map(e => e.name).sort()
  is('search finds by name, whatever the case', (await names.allInnerTexts()).sort(), benches)
  await search.fill('no such exercise')
  ok('a search with no match says so', await page.getByRole('heading', { name: 'No match' }).isVisible())
  await search.fill('')
  for (const muscle of MUSCLES) {
    await press(muscle)
    is(`${muscle} shows its exercises only`, (await names.allInnerTexts()).sort(), library.filter(e => e.muscle === muscle).map(e => e.name).sort())
  }
  await press('All')
  is('All brings every muscle back', await names.count(), library.length)

  // ---- An exercise's page, and more, less and never
  const [more, less, never] = ['Barbell Bench Press', 'Dumbbell Bench Press', 'Push-Up']
  const row = name => page.locator('section[aria-label="Exercise library"] li').filter({ has: page.getByText(name, { exact: true }) })
  const open = async name => { await search.fill(name); await row(name).getByRole('button').click(); await sheet.waitFor() }
  const choice = label => sheet.getByRole('button', { name: label, exact: true })
  const pressed = async label => await choice(label).getAttribute('aria-pressed') === 'true'
  const meta = name => row(name).locator('.ex-meta').textContent()
  await open(more)
  const about = (await sheet.innerText()).replace(/\s+/g, ' ')
  ok('an exercise’s page says what it works, its gear and how to do it', /Works ?Chest/.test(about) && /Also ?Triceps, Shoulders/.test(about) && /Gear ?Barbell/.test(about) && about.includes('bar to mid-chest'), about)
  await axe(page, 'an exercise')
  await choice(`More ${more}`).click()
  await close()
  await open(less)
  await choice(`Less ${less}`).click()
  await close()
  await open(never)
  await choice(`More ${never}`).click()
  await choice(`Never program ${never}`).click()
  await close()

  /** Reloads onto the library, then reads each of the three from its row and its page. */
  const after = async () => {
    await page.reload()
    await press('Exercises')
    const got = []
    for (const [name, label] of [[more, `More ${more}`], [less, `Less ${less}`], [never, `Never program ${never}`]]) {
      await open(name)
      const on = await pressed(label)
      await close()
      got.push([on, (await meta(name)).split(' · ').slice(1).join(), await row(name).getAttribute('data-excluded')])
    }
    return got
  }
  const [gotMore, gotLess, gotNever] = await after()
  is('More is still set after a reload', gotMore, [true, 'more', 'false'])
  is('Less is still set after a reload', gotLess, [true, 'less', 'false'])
  is('Never is still set after a reload, and wins over More', gotNever, [true, 'never', 'true'])
  for (const [name, labels] of [[more, [`More ${more}`]], [less, [`Less ${less}`]], [never, [`Never program ${never}`, `More ${never}`]]]) {
    await open(name)
    for (const label of labels) await choice(label).click()
    await close()
  }
  is('clearing all three lasts after a reload', await after(), Array(3).fill([false, '', 'false']))
  await press('Week')

  // ---- A program code, on a signed-in account
  const status = await page.evaluate(async email => (await fetch('/api/auth/sign-up/email', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: 'check-password-workstep', name: 'Plan' }),
  })).status, `plan-${Date.now()}@example.test`)
  is('an account can be made for the program code', status, 200)
  await page.reload()
  await pill.click()
  await sheet.getByText('Have a program code?').click()
  const code = sheet.getByRole('textbox', { name: 'Program code' })
  const programs = () => page.evaluate(async () => (await (await fetch('/api/unlock')).json()).programs)
  await code.fill('not-a-code')
  await press('Unlock')
  await sheet.getByRole('alert').waitFor()
  is('a wrong program code is refused in plain words', await sheet.getByRole('alert').innerText(), 'That code didn’t work. Check it and try again.')
  is('a wrong program code unlocks nothing', [await programs(), await sheet.getByRole('button', { name: 'Special Circumstance' }).count(), await split()], [[], 0, 'Push / Pull / Legs'])
  await code.fill(CODE)
  await press('Unlock')
  await sheet.getByText('is unlocked and selected').waitFor()
  is('the right code unlocks its program and selects it', [await programs(), await split(), await rotation()], [['special'], 'Special Circumstance', ['Foundation A', 'Foundation B']])
  await axe(page, 'a program unlocked')
  await press('Auto')
  await press('Special Circumstance')
  is('an unlocked program can be picked again', await split(), 'Special Circumstance')
  await close()
  await page.evaluate(() => {
    const { unlocks: _, ...rest } = JSON.parse(localStorage.getItem('workstep-v1'))
    localStorage.setItem('workstep-v1', JSON.stringify(rest))
  })
  await page.reload()
  await pill.click()
  await sheet.getByRole('button', { name: 'Special Circumstance' }).waitFor()
  is('the program stays with the account after a reload', await split(), 'Special Circumstance')

  // The browser logs the refused code; anything beyond it still fails the run.
  const refused = errors.findIndex(e => e.includes('status of 400 '))
  if (refused >= 0) errors.splice(refused, 1)
}
