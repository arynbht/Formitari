// Plan: the week and what is next, changing the split and weekdays, the exercise library and an
// exercise's page, and a program code on a signed-in account.
import { readFileSync, readdirSync } from 'node:fs'

export const complete = true
/** The library rows are one kind of row, and the split pill is one control whatever it says. */
export const same = [/^button "\*(Barbell|Dumbbell|Machine|Cable|Kettlebell|Bodyweight)/, /^button "Split and weekdays: /, /^button "(Mon|Tue|Wed|Thu|Fri|Sat|Sun): /,
  /^button "Start (empty|from my Auto week)"$/, /^button "(Rest|Stretch|New workout)"$/]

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
  const sub = () => page.locator('.plan-sub').innerText()
  const rotation = () => page.locator('.plan-rot-name').allInnerTexts()
  const cells = () => page.locator('section[aria-label="This week"] .plan-day').evaluateAll(els => els.map(e => e.getAttribute('aria-label')))
  /** Which weekdays the strip treats as lifting days, today aside: it has a workout done. */
  const lifting = async () => (await cells()).filter(c => /(:|,) (missed|upcoming)/.test(c)).map(c => c.slice(0, 3))
  const without = days => days.filter(d => d !== DAYS[today])

  // ---- This week and what is next
  const week = await cells()
  is('the week shows seven days from Monday', week.map(c => c.slice(0, 3)), DAYS)
  is('today shows the workout done today', week[today], `${DAYS[today]}: Check Day, done`)
  is('the line under the week reads out today', await page.locator('.plan-selected').innerText(), `${DAYS[today]}: Check Day, done`)
  const picked = page.locator('.plan-day[aria-pressed="true"]')
  is('today is the day picked first', await picked.getAttribute('aria-label'), week[today])
  const other = (today + 1) % 7
  await page.locator('.plan-day').nth(other).click()
  is('picking a day reads it out', await page.locator('.plan-selected').innerText(), week[other])
  await page.locator('.plan-day').nth(today).click()
  const box = await page.locator('.plan-week').boundingBox()
  ok('the week is on screen without scrolling', box.y >= 0 && box.y + box.height <= 588, JSON.stringify(box))
  is('the other lifting days are the planned ones', await lifting(), without(['Mon', 'Tue', 'Thu', 'Fri']))
  ok('the header names what is next', (await sub()).includes('next up Lower A'), await sub())
  is('the split lists what is next first', await rotation(), ['Lower A', 'Upper B', 'Lower B', 'Upper A'])
  is('the first of the split is marked next', await page.locator('.plan-rot li', { hasText: 'Next' }).locator('.plan-rot-name').allInnerTexts(), ['Lower A'])
  await axe(page, 'the week')

  // ---- A week that is still ahead: the clock says Monday
  const early = await regular('plan', { history: [] })
  await early.clock.setFixedTime(new Date('2030-01-07T09:00:00'))
  await early.reload()
  const day = early.locator('.plan-day')
  await day.first().waitFor()
  is('the next day is marked on the week', (await day.evaluateAll(els => els.map(e => e.getAttribute('aria-label')))).filter(l => l.endsWith(', next')).map(l => l.slice(0, 3)), ['Mon'])
  for (const [i, name] of [[0, 'today'], [3, 'a later day']]) {
    await day.nth(i).click()
    ok(`${name} lists its lifts and names its muscles`, await early.locator('.plan-lifts li').count() > 2 && (await early.locator('.plan-works').innerText()).startsWith('Works '))
  }
  await axe(early, 'a day with lifts')

  // ---- As drawn (design/look.html), on the drawing's phone
  await day.first().click()
  const top = await early.evaluate(() => {
    const box = s => document.querySelector(s).getBoundingClientRect()
    return { gap: box('.plan-week').top - box('.plan .k-header').bottom, lifts: box('.plan-lifts').bottom, lead: box('.plan-lead').top, told: box('.plan-works').top }
  })
  ok('the seven bodies come straight under the two headings', top.gap >= 0 && top.gap <= 8, JSON.stringify(top))
  ok('the split, the weekdays and the days a week come after the exercises', top.lead > top.lifts, JSON.stringify(top))
  ok('the muscles in words come after the exercises', top.told > top.lifts, JSON.stringify(top))
  ok('the days a week are worded as before', /^\d days a week · next up .+/.test(await early.locator('.plan-sub').innerText()))
  /** How far the gear's centre is from each heading's, and how far it reaches into the week. */
  const gear = () => early.evaluate(() => {
    const box = e => e.getBoundingClientRect()
    const middle = e => box(e).top + box(e).height / 2
    const cog = document.querySelector('.gear'), week = box(document.querySelector('.plan-week')).top
    return { off: [...document.querySelectorAll('.plan-words .seg button')].map(b => Math.round(middle(cog) - middle(b))), into: Math.max(0, Math.round(box(cog).bottom - week)) }
  })
  is('the gear is level with the two headings, clear of the week', await gear(), { off: [0, 0], into: 0 })
  // design/look.png: the gear's middle is 32px down and 32px in from the right
  is('the gear is where the drawing has it', await early.locator('.gear').evaluate(e => {
    const { left, top, width, height } = e.getBoundingClientRect()
    return [Math.round(innerWidth - left - width / 2), Math.round(top + height / 2)]
  }), [32, 32])
  await early.context().setOffline(true)
  await early.locator('.offline-badge').waitFor()
  is('and stays level under the offline pill', await gear(), { off: [0, 0], into: 0 })
  await early.context().setOffline(false)
  await early.locator('.offline-badge').waitFor({ state: 'detached' })
  is('under each body are two lines',(await day.allInnerTexts()).map(t => t.split('\n').filter(Boolean).length), Array(7).fill(2))
  const inView = await early.evaluate(() => {
    const floor = document.querySelector('.tabbar').getBoundingClientRect().top
    const seen = e => e.getBoundingClientRect().bottom <= floor
    const mins = document.querySelector('.plan-mins')
    return { name: seen(document.querySelector('.plan-picked h3')), minutes: /^\d+ min$/.test(mins.textContent) && seen(mins), lifts: [...document.querySelectorAll('.plan-lifts li')].filter(seen).length }
  })
  ok('the picked day’s name, minutes and four exercises are in view', inView.name && inView.minutes && inView.lifts >= 4, JSON.stringify(inView))
  is('the large body is the detailed one', await early.locator('.plan-map .bf').getAttribute('data-crop'), 'full')

  /** Numbers that sit on the body, on each other or on the exercises, or more than `reach` px from their muscle. */
  const misplaced = (page, reach, week = 'This week') => page.evaluate(([reach, week]) => {
    const section = document.querySelector(`section[aria-label="${week}"]`), svg = section.querySelector('.plan-map .bf')
    svg.scrollIntoView({ block: 'center' })
    const nav = document.querySelector('.tabbar')
    nav.style.visibility = 'hidden'
    const middle = svg.getBoundingClientRect().left + svg.getBoundingClientRect().width / 2
    // As wide as its letters, as tall as its line
    const text = e => {
      const r = document.createRange()
      r.selectNodeContents(e)
      const { left, right } = r.getBoundingClientRect(), box = e.getBoundingClientRect()
      const line = parseFloat(getComputedStyle(e).lineHeight), top = e.matches('dt, dd') ? box.top : r.getBoundingClientRect().top
      return { left, right, top, bottom: e.matches('dt, dd') ? Math.max(top + line, box.bottom) : r.getBoundingClientRect().bottom }
    }
    const cross = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5
    const onBody = p => {
      for (let x = p.left; x <= p.right; x += 2) for (let y = p.top + 3; y <= p.bottom - 3; y += 2)
        if (document.elementsFromPoint(x, y).some(el => el.matches('.plan-map .bf path'))) return true
      return false
    }
    const rows = [...section.querySelectorAll('.plan-map dl > div')].map(e => ({ muscle: e.dataset.muscle, parts: [...e.children].map(text) }))
    const lifts = [...section.querySelectorAll('.plan-lifts li span')].map(text)
    const bad = []
    rows.forEach((row, i) => {
      for (const p of row.parts) {
        if (onBody(p)) bad.push(`${row.muscle} on the body`)
        if (rows.slice(i + 1).some(o => o.parts.some(q => cross(p, q)))) bad.push(`${row.muscle} on another number`)
        if (lifts.some(q => cross(p, q))) bad.push(`${row.muscle} on an exercise`)
      }
      const y = (row.parts[0].top + row.parts[1].bottom) / 2, left = row.parts[0].left < middle
      const near = [...svg.querySelectorAll(`path[data-muscle*="${row.muscle}"]`)].map(e => e.getBoundingClientRect())
        .filter(b => (b.left + b.width / 2 < middle) === left)
      const away = Math.min(...near.map(b => Math.max(0, b.top - y, y - b.bottom)))
      if (!(away <= reach)) bad.push(`${row.muscle} ${Math.round(away)}px from its muscle`)
    })
    nav.style.visibility = ''
    scrollTo(0, 0)
    return [...new Set(bad)]
  }, [reach, week])
  ok('the week’s muscles have their sets written', await early.locator('.plan-map dl > div').count() > 4)
  is('each muscle’s sets sit beside that muscle, and nothing overlaps', await misplaced(early, 12), [])
  /** The least room between two numbers down one side of the body. */
  const apart = (page, week = 'This week') => page.evaluate(week => Math.min(...['front', 'back'].map(side => {
    const boxes = [...document.querySelectorAll(`section[aria-label="${week}"] .plan-map dl > [data-side="${side}"]`)].map(e => e.getBoundingClientRect()).sort((a, b) => a.top - b.top)
    return Math.floor(Math.min(99, ...boxes.slice(1).map((b, i) => b.top - boxes[i].bottom)))
  })), week)
  const room = await apart(early)
  ok('the numbers stand apart as drawn', room >= 4, `${room}px between the closest two`)
  // Every muscle at once is the fullest the two columns get
  const exercises = MUSCLES.map(muscle => ({ exerciseId: 'none', name: muscle, planned: [{ reps: 8 }], performed: [] }))
  const ids = readdirSync(data).filter(f => /^exercises.*\.ts$/.test(f)).flatMap(f => [...readFileSync(new URL(f, data), 'utf8').matchAll(/\['([a-z0-9-]+)', (?:'[^']+'|"[^"]+"), '([^']+)', \[/g)])
  for (const x of exercises) Object.assign(x, { exerciseId: ids.find(m => m[2] === x.name)[1], performed: [{ done: true, reps: 8, weight: 10 }] })
  const all = await regular('plan', { history: [{ ...finished, exercises }] })
  await all.locator('.plan-map').waitFor()
  is('all sixteen muscles can be written at once, the three delts as one', await all.locator('.plan-map dl > div').count(), MUSCLES.length - 2)
  is('one number is called Delts', (await all.locator('.plan-map dt').allInnerTexts()).filter(t => /delt|shoulder/i.test(t)), ['Delts'])
  ok('and the three are apart in words after the exercises', /^Delt sets a week: front [\d.]+, side [\d.]+, rear [\d.]+$/.test(await all.locator('.plan-delts').innerText())
    && await all.evaluate(() => document.querySelector('.plan-delts').getBoundingClientRect().top >= document.querySelector('.plan-lifts, .plan-picked').getBoundingClientRect().bottom))
  // Seven numbers down one side can't all be level with their muscles, so they may sit further off
  is('with every muscle written, nothing overlaps', await misplaced(all, 90), [])
  await early.setViewportSize({ width: 360, height: 640 })
  is('nothing overlaps on the narrowest phone', await misplaced(early, 60), [])
  /** The room between the longest exercise name and the nearest number beside the body. */
  const beside = (page, week) => page.evaluate(week => {
    const section = document.querySelector(`section[aria-label="${week}"]`)
    const right = e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().right }
    const names = [...section.querySelectorAll('.plan-lifts li span:first-child')]
    const numbers = [...section.querySelectorAll('.plan-map dl > [data-side="front"]')]
    return names.length && numbers.length ? Math.floor(Math.min(...numbers.map(e => e.getBoundingClientRect().left)) - Math.max(...names.map(right))) : -1
  }, week)
  const roomBeside = async (page, week, who) => {
    for (const width of [360, 390, 430]) {
      await page.setViewportSize({ width, height: 664 })
      const free = await beside(page, week)
      ok(`${who}, ${width} wide: at least 12px between a name and the numbers`, free >= 12, `${free}px`)
      const edge = await page.locator('.plan-map dl > [data-side="back"]:visible').evaluateAll(all => Math.floor(innerWidth - Math.max(...all.map(e => e.getBoundingClientRect().right))))
      ok(`${who}, ${width} wide: the numbers keep off the screen’s edge`, edge >= (width < 390 ? 6 : 10), `${edge}px`)
    }
    await page.setViewportSize({ width: 390, height: 664 })
  }
  await roomBeside(early, 'This week', 'Auto')

  // ---- The stretch line goes with the picked day
  await early.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('workstep-v1'))
    state.profile.stretchDays = [2]
    localStorage.setItem('workstep-v1', JSON.stringify(state))
  })
  await early.reload()
  await day.first().waitFor()
  const line = []
  for (const i of [0, 2, 6]) {
    await day.nth(i).click()
    line.push(await early.locator('.plan-key').count())
  }
  is('the stretch line shows on the picked stretch day only', line, [0, 1, 0])

  // ---- The same numbers in Custom’s week. In a window of its own, unwatched: its controls are the custom area's.
  const context = await early.context().browser().newContext({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true, storageState: await early.context().storageState() })
  const mine = await context.newPage()
  await mine.clock.setFixedTime(new Date('2030-01-07T09:00:00'))
  await mine.goto(early.url())
  await mine.getByRole('button', { name: 'Custom', exact: true }).click()
  await mine.getByRole('button', { name: 'Start from my Auto week', exact: true }).click()
  const own = mine.locator('section[aria-label="Your week"]')
  await own.locator('.plan-day').first().click()
  await roomBeside(mine, 'Your week', 'Custom')
  is('Custom writes the delts as one number', (await own.locator('.plan-map dt').allInnerTexts()).filter(t => /delt|shoulder/i.test(t)), ['Delts'])
  ok('and the three apart in words', (await own.locator('.plan-delts').innerText()).startsWith('Delt sets a week: '))
  is('Custom’s numbers sit beside their muscles', await misplaced(mine, 12, 'Your week'), [])
  const ownRoom = await apart(mine, 'Your week')
  ok('and stand apart', ownRoom >= 4, `${ownRoom}px between the closest two`)
  await context.close()

  // ---- A week part gone: Thursday, with Tuesday done
  const late = await regular('plan', { history: [{ ...finished, date: '2030-01-08' }] })
  await late.clock.setFixedTime(new Date('2030-01-10T09:00:00'))
  await late.reload()
  const past = late.locator('.plan-day')
  await past.first().waitFor()
  is('a missed day says Missed in place of its name', (await past.nth(0).innerText()).split('\n').filter(Boolean), ['Mon', 'Missed'])
  ok('a done day has a small check beside its weekday', await past.nth(1).evaluate(e => {
    const row = e.querySelector('.plan-dow').getBoundingClientRect(), icon = e.querySelector('.plan-dow svg')?.getBoundingClientRect()
    return !!icon && icon.top >= row.top && icon.bottom <= row.bottom && icon.width <= 14
  }))

  // ---- The split and the weekdays
  const save = sheet.getByRole('button', { name: 'Save', exact: true })
  const effect = () => sheet.locator('.plan-effect').innerText()
  await pill.click()
  await press('Full body')
  ok('what a new split does to the plan is said before saving', (await effect()).includes('next up will be Full Body A instead of Lower A'), await effect())
  await close()
  is('nothing changes without saving', [await split(), (await rotation())[0]], ['Best for my days', 'Lower A'])
  for (const [label, first] of [['Full body', 'Full Body A'], ['Upper / Lower', 'Upper A'], ['Best for my days', 'Upper A'], ['Push / Pull / Legs', 'Push A']]) {
    await pill.click()
    await press(label)
    await save.click()
    is(`${label} can be picked, and starts at day 1`, [await split(), (await rotation())[0]], [label, first])
  }
  await pill.click()
  ok('a locked program is not offered', await sheet.getByRole('button', { name: 'Special Circumstance' }).count() === 0)
  await press('Mon')
  ok('too few weekdays is said', await sheet.getByText('Pick exactly 4 days').isVisible())
  ok('too few weekdays cannot be saved', await save.isDisabled())
  for (const day of ['Tue', 'Tue', 'Thu', 'Fri', 'Wed', 'Sat', 'Sun']) await press(day)
  const chosen = ['Tue', 'Wed', 'Sat', 'Sun']
  ok('what new weekdays do to the plan is said before saving', (await effect()).includes('Next up stays Push A. Lifting days will be Tue, Wed, Sat and Sun.'), await effect())
  await save.click()
  is('the week follows the new weekdays', await lifting(), without(chosen))
  await pill.click()
  await sheet.getByText('Have a program code?').click()
  ok('the program code asks someone signed out to sign in', await sheet.getByText('Sign in first').waitFor().then(() => true, () => false))
  await close()
  await page.reload()
  await pill.waitFor()
  is('the split is still set after a reload', [await split(), (await rotation())[0]], ['Push / Pull / Legs', 'Push A'])
  is('the weekdays are still set after a reload', await lifting(), without(chosen))

  // ---- The library: search, muscles, show all
  await press('Exercises')
  const names = page.locator('section[aria-label="Exercise library"] li .k-row-name')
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
  const meta = name => row(name).locator('.k-row-meta').textContent()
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
  await save.click()
  is('the right code unlocks its program and selects it', [await programs(), await split(), await rotation()], [['special'], 'Special Circumstance', ['Foundation A', 'Foundation B']])
  await axe(page, 'a program unlocked')
  for (const label of ['Best for my days', 'Special Circumstance']) {
    await pill.click()
    await press(label)
    await save.click()
  }
  is('an unlocked program can be picked again', await split(), 'Special Circumstance')
  await page.evaluate(() => {
    const { unlocks: _, ...rest } = JSON.parse(localStorage.getItem('workstep-v1'))
    localStorage.setItem('workstep-v1', JSON.stringify(rest))
  })
  await page.reload()
  await pill.click()
  await sheet.getByRole('button', { name: 'Special Circumstance' }).waitFor()
  is('the program stays with the account after a reload', await split(), 'Special Circumstance')

  // ---- Auto or Custom: e2e/areas/custom.mjs has the custom week itself; here, that Auto loses nothing to it
  await close()
  const auto = async () => [await split(), await rotation(), await cells()]
  const before = await auto()
  await press('Custom')
  await press('Start empty')
  await press('Add exercise')
  await close()
  await press(/day: Rest\. Change$/)
  await sheet.getByRole('button', { name: 'Rest', exact: true }).click()
  await page.reload()
  ok('Custom is still picked after a reload', await page.getByRole('button', { name: 'Custom', exact: true }).getAttribute('aria-pressed') === 'true')
  await press('Auto')
  is('back on Auto, the split and the week are as they were', await auto(), before)

  // The browser logs the refused code; anything beyond it still fails the run.
  const refused = errors.findIndex(e => e.includes('status of 400 '))
  if (refused >= 0) errors.splice(refused, 1)
}
