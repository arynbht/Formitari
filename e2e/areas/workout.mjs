// What a person does in a workout, from the warm-up to History. The workout is a fixed one, so every kind of
// exercise is in it whatever day the check runs: a barbell, machines, a superset and a hold.
import { howTo } from '../howto.mjs'

export const complete = true
// Rows in the swap sheet are alike, and so are the offers to use a free weight instead.
export const same = [/^button "\*.* · /, /^button "Use it: /]

const exercise = (exerciseId, name, lb, reps, sets, more = {}) => {
  const set = { weight: lb * 0.45359237, reps }
  return {
    exerciseId, name, role: 'compound', restSec: 120, basis: 'repeat', why: 'Same as last time.', ...more,
    planned: Array.from({ length: sets }, () => ({ ...set })), performed: Array.from({ length: sets }, () => ({ ...set, done: false })),
  }
}
const extra = (id, name, kind) => ({ id, name, kind, seconds: 60, cue: 'Easy and steady.', done: false })
const workout = () => ({
  id: 'check-workout', date: new Date().toLocaleDateString('sv-SE'), slotSeq: 11, name: 'Check day', status: 'active', setup: 'home', minutes: 45,
  deload: false, startedAt: Date.now() - 60_000, lastActiveAt: Date.now(),
  exercises: [
    exercise('barbell-bench-press', 'Barbell Bench Press', 135, 8, 3, { role: 'lead' }),
    exercise('machine-chest-press', 'Machine Chest Press', 90, 10, 3),
    exercise('lat-pulldown', 'Lat Pulldown', 100, 10, 3),
    exercise('leg-extension', 'Leg Extension', 80, 12, 2, { role: 'isolation', restSec: 60, pair: 1 }),
    exercise('dumbbell-curl', 'Dumbbell Curl', 25, 12, 2, { role: 'isolation', restSec: 60, pair: 1 }),
    exercise('leg-curl', 'Seated Leg Curl', 70, 12, 2, { role: 'isolation' }),
    exercise('plank', 'Plank', 0, 40, 2, { role: 'core', restSec: 45 }),
  ],
  extras: [extra('w1', 'Arm circles', 'warmup'), extra('w2', 'Hip circles', 'warmup'), extra('f1', 'Interval finisher', 'finisher'), extra('c1', 'Chest stretch', 'mobility')],
})

/** The set in hand on each phone: what is in view, three taps in a row, the rest in the dock, and typing. */
async function screenful(page, ok) {
  const PHONES = [[390, 664], [360, 640], [430, 739]]
  /** Whether it is wholly on the screen with nothing over its middle. */
  const inView = locator => locator.evaluate(el => {
    const b = el.getBoundingClientRect()
    const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)
    return b.height > 0 && b.top >= 0 && b.bottom <= innerHeight && el.contains(hit)
  })
  const stage = page.locator('[data-active-set="true"]')
  const parts = () => [stage.locator('h3'), stage.getByLabel(/^Set \d+ weight$/), stage.getByLabel(/^Set \d+ reps$/), stage.locator('.set-go')]
  const tools = () => [/^How to do /, /^Swap /, /^Skip (?!warm-up)/, /^More$/].map(name => stage.getByRole('button', { name }))
  const sheet = page.locator('dialog.sheet[open]')
  const openMore = () => stage.getByRole('button', { name: 'More', exact: true }).click()
  const closeMore = () => sheet.getByRole('button', { name: 'Close', exact: true }).click()
  for (const [width, height] of PHONES) {
    await page.setViewportSize({ width, height })
    const seen = await Promise.all([...parts(), ...tools()].map(inView))
    ok(`exercise, weight, reps, Complete set and its tools show without scrolling @${width}x${height}`, seen.every(Boolean), seen.join())
  }

  await page.setViewportSize({ width: 360, height: 640 })
  const go = stage.locator('.set-go')
  const place = async () => JSON.stringify([await go.boundingBox(), await page.evaluate(() => scrollY)])
  const start = await place(), places = []
  for (let n = 1; n <= 3; n++) {
    await go.click()
    places.push(await place())
  }
  ok('three sets take one tap each and the button stays put', places.every(p => p === start), `${start} then ${places.join(' ')}`)

  // The first exercise is done, so the next is in hand; one of its sets puts two things on screen: a done set and a rest.
  await go.click()
  const dock = page.locator('.ss-dock')
  const inDock = await Promise.all(['Minus 15 seconds', 'Plus 15 seconds', 'Dismiss rest timer'].map(name => dock.getByRole('button', { name, exact: true }).count()))
  ok('the rest is in the dock with Complete set', inDock.every(n => n === 1) && await dock.locator('.ss-count').count() === 1 && await dock.locator('.set-go').count() === 1)
  for (const [width, height] of PHONES) {
    await page.setViewportSize({ width, height })
    const under = await stage.evaluate(el => {
      const top = document.querySelector('.ss-dock').getBoundingClientRect().top
      return [...el.querySelectorAll('h3, input, button, .ss-later')].filter(e => !e.closest('.ss-dock') && e.getBoundingClientRect().bottom > top + 0.5).map(e => e.textContent || e.getAttribute('aria-label'))
    })
    ok(`the rest covers nothing @${width}x${height}`, !under.length, under.join('; '))
  }
  ok('each set done can be undone',await stage.getByRole('button', { name: 'Undo set 1', exact: true }).isVisible())
  // A lift without a bar says why where the bar's says plates.
  await openMore()
  ok('a lift with no plates says why', (await sheet.locator('.ss-why').innerText()).includes('Same as last time.'))
  await closeMore()

  // The keyboard: the window keeps its size and only the visual viewport shrinks, as on an iPhone.
  await page.setViewportSize({ width: 360, height: 640 })
  for (const [what, field] of [['weight', stage.getByLabel(/^Set \d+ weight$/)], ['reps', stage.getByLabel(/^Set \d+ reps$/)], ['note', sheet.getByLabel(/^Note for/)]]) {
    await page.evaluate(() => scrollTo(0, 0))
    if (what === 'note') await openMore()
    await field.focus()
    await page.evaluate(() => {
      Object.defineProperty(visualViewport, 'height', { configurable: true, get: () => innerHeight - 300 })
      visualViewport.dispatchEvent(new Event('resize'))
    })
    // The page scrolls a frame after the keyboard opens.
    await page.waitForTimeout(400)
    const shown = await field.evaluate(el => {
      const b = el.getBoundingClientRect()
      return b.top >= 0 && b.bottom <= innerHeight - 300 && document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2) === el
    })
    const at = await field.evaluate(el => `${Math.round(el.getBoundingClientRect().top)}..${Math.round(el.getBoundingClientRect().bottom)} of ${innerHeight - 300}, --kb ${getComputedStyle(document.documentElement).getPropertyValue('--kb')}, scrolled ${scrollY}`)
    ok(`with the keyboard open the ${what} field stays visible`, shown, shown ? '' : at)
    await field.blur()
    await page.evaluate(() => { delete visualViewport.height; visualViewport.dispatchEvent(new Event('resize')) })
  }
}

export default async function workoutArea({ base, open, ok, axe, errors }) {
  // Not regular(): a workout hides the tab bar it waits for. The page starts with the data already saved.
  let weeks
  // The demo's weeks of history, made in a context that isn't watched: getting them passes through Today.
  const demo = async () => {
    const before = errors.length
    const blank = await open('/icon-192.png')
    const context = await blank.context().browser().newContext()
    const page = await context.newPage()
    await page.goto(`${base}/?demo`)
    await page.locator('nav[aria-label="Main"]').waitFor()
    const data = await page.evaluate(() => localStorage.getItem('workstep-v1'))
    await Promise.all([context.close(), blank.close()])
    errors.splice(before) // a bare image asks for a favicon.ico the app doesn't have
    return JSON.parse(data)
  }
  const begin = async () => {
    weeks ??= await demo()
    const value = JSON.stringify({ ...weeks, current: workout() })
    return open('/?noauth#today', { reducedMotion: 'reduce', storageState: { cookies: [], origins: [{ origin: base, localStorage: [{ name: 'workstep-v1', value }] }] } })
  }
  const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('workstep-v1')))
  const current = async page => (await saved(page)).current
  const button = (scope, name) => scope.getByRole('button', { name, exact: true })
  const card = (page, name) => page.locator(`section.ss-card[aria-label="${name}"]`)
  const sheet = page => page.locator('dialog.sheet[open]')
  // A row is the button that shows its sets; one opened before a swap stays open.
  const toggle = card => card.locator('.ss-open')
  const openSets = async card => { if (await toggle(card).getAttribute('aria-expanded') === 'false') await toggle(card).click() }
  const timer = page => page.getByRole('timer')
  const dismiss = page => button(page, 'Dismiss rest timer').click()
  const count = page => page.getByRole('progressbar').getAttribute('aria-valuenow').then(Number)
  const left = async page => {
    const [m, s] = (await timer(page).locator('.ss-count').innerText()).split(':').map(Number)
    return m * 60 + s
  }
  const completeInHand = async page => {
    await page.locator('[data-active-set="true"] .set-go').click()
    await dismiss(page)
  }
  // The screens after a workout belong to other areas, so they are kept out of sight on the watched page.
  const hideWhatFollows = page => page.addStyleTag({ content: '.main-page, .tabbar { visibility: hidden !important }' })

  const page = await begin()
  await page.getByRole('progressbar').waitFor()
  await axe(page, 'workout')

  // Warm-up
  const warm = page.locator('.ss-warm')
  await button(page, 'Skip warm-up').click()
  ok('the warm-up can be skipped', (await warm.innerText()).includes('Skipped'))
  await button(page, 'Show warm-up').click()
  for (const box of await sheet(page).getByRole('checkbox').all()) await box.check()
  await button(sheet(page), 'Close').click()
  ok('warm-up drills can be ticked off', (await warm.innerText()).includes('All 2 done'))

  await button(page, 'Finish').click()
  const wrapUp = await page.waitForFunction(() => {
    const box = document.querySelector('#wrap-up h2').getBoundingClientRect()
    return box.top >= 0 && box.bottom <= innerHeight
  }).then(() => true, () => false)
  ok('Finish goes to the wrap up', wrapUp)
  await button(page, 'Back to sets').click()
  ok('the wrap up can be left again', await page.locator('[data-active-set="true"] .set-go').count() === 1 && await page.locator('#wrap-up').count() === 0)

  // Steppers, typing and a changed weight carrying on
  const bench = card(page, 'Barbell Bench Press')
  const weight = bench.getByLabel('Set 1 weight'), reps = bench.getByLabel('Set 1 reps', { exact: true })
  await button(bench, 'Plus 5 lb, set 1').click()
  ok('the weight stepper goes up', await weight.inputValue() === '140')
  await button(bench, 'Minus 5 lb, set 1').click()
  ok('the weight stepper goes down', await weight.inputValue() === '135')
  await button(bench, 'Plus 1 rep, set 1').click()
  ok('the rep stepper goes up', await reps.inputValue() === '9')
  await button(bench, 'Minus 1 rep, set 1').click()
  ok('the rep stepper goes down', await reps.inputValue() === '8')
  const openMore = () => button(bench, 'More').click()
  const closeMore = () => button(sheet(page), 'Close').click()
  await openMore()
  const plates = () => sheet(page).locator('.set-plates').innerText()
  const platesBefore = await plates()
  await closeMore()
  await weight.fill('155')
  await weight.press('Enter')
  ok('a weight can be typed', (await current(page)).exercises[0].performed[0].weight.toFixed(1) === (155 * 0.45359237).toFixed(1))
  ok('a changed weight carries to the later sets', (await bench.locator('.ss-later').innerText()).includes('155'), await bench.locator('.ss-later').innerText())
  await openMore()
  ok('the plates follow the weight', platesBefore.trim() !== '' && await plates() !== platesBefore, `${platesBefore} then ${await plates()}`)

  // Why this weight, under the plates in More
  const why = sheet(page).locator('.ss-why')
  ok('the reason and warm-up sets open', (await why.innerText()).includes('Same as last time.') && (await why.innerText()).includes('Warm up:'))

  // What the first view leaves out is all here
  const said = await sheet(page).innerText()
  const missing = ['so far', '0 of 17 sets done', 'Chest', 'Add set', 'Remove last', 'Reps left in the tank'].filter(t => !said.includes(t))
  ok('More holds the time and sets so far, the muscles and the set tools', !missing.length, missing.join(', '))
  await closeMore()
  ok('the reason closes again', await why.count() === 0)

  // Reps in reserve, complete, undo
  await openMore()
  const inReserve = sheet(page).getByRole('group', { name: 'Set 1 reps in reserve' })
  for (const n of ['0', '1', '3', '4+', '2']) await button(inReserve, n).click()
  await closeMore()
  await openMore()
  ok('reps in reserve is kept', (await current(page)).exercises[0].performed[0].rir === 2 && await button(inReserve, '2').getAttribute('aria-pressed') === 'true')
  await closeMore()
  await button(bench, 'Complete set 1').click()
  await timer(page).waitFor()
  ok('completing a set counts it and starts the rest timer', await count(page) === 1 && await left(page) > 100)
  await button(bench, 'Undo set 1').click()
  ok('a set can be undone', await count(page) === 0 && await timer(page).count() === 0)
  await button(bench, 'Complete set 1').click()

  // The rest timer
  for (const [name, label, by] of [['rest timer: minus 15 takes fifteen seconds off', /^(−|-|minus )\s*15/i, -15], ['rest timer: plus 15 adds fifteen seconds', /^(\+|plus )\s*15/i, 15]]) {
    const control = timer(page).getByRole('button', { name: label })
    if (!await control.count()) { ok(name, false, 'the timer has no such button'); continue }
    const was = await left(page)
    await control.click()
    const now = await left(page)
    ok(name, Math.abs(now - was - by) <= 2, `${was} s then ${now} s`)
  }
  const was = await left(page)
  await openMore()
  await button(sheet(page), '+30s rest').click()
  await closeMore()
  const now = await left(page)
  ok('rest timer: plus 30 adds thirty seconds', Math.abs(now - was - 30) <= 2, `${was} s then ${now} s`)
  await dismiss(page)
  ok('rest timer: dismiss closes it', await timer(page).count() === 0)

  // Add a set, take it off, leave a note
  const setsOfBench = async () => (await current(page)).exercises[0].performed.length
  await openMore()
  await button(sheet(page), 'Add set').click()
  ok('a set can be added', await setsOfBench() === 4)
  await button(sheet(page), 'Remove last').click()
  ok('the last set can be removed', await setsOfBench() === 3)
  await button(sheet(page), 'Add set').click()
  await sheet(page).getByLabel('Note for Barbell Bench Press').fill('seat 4')

  // A reload in the middle
  await page.reload()
  await page.getByRole('progressbar').waitFor()
  const kept = (await current(page)).exercises[0]
  await openMore()
  const note = await sheet(page).getByLabel('Note for Barbell Bench Press').inputValue()
  await closeMore()
  ok('after a reload the sets, weight and note are still there',
    await count(page) === 1 && kept.performed.length === 4 && (await bench.locator('.ss-set-done').innerText()).includes('155 × 8')
    && note === 'seat 4', await bench.locator('.ss-set-done').innerText())

  // An exercise opened ahead of its turn
  const chest = card(page, 'Machine Chest Press')
  await openSets(chest)
  await chest.getByLabel('Set 2 weight').fill('95')
  await chest.getByLabel('Set 2 weight').press('Enter')
  await chest.getByLabel('Set 2 reps', { exact: true }).fill('9')
  await chest.getByLabel('Set 2 reps', { exact: true }).press('Enter')
  await chest.getByLabel('Set 2 reps in reserve').selectOption('1')
  const second = (await current(page)).exercises[1].performed[1]
  ok('a later set can be typed ahead', second.reps === 9 && second.rir === 1 && Math.round(second.weight / 0.45359237) === 95)
  await button(chest, 'Complete set 2').click()
  await dismiss(page)
  ok('a later set can be completed out of turn', await count(page) === 2)
  await button(chest, 'Undo set 2').click()
  await button(chest, 'Why this weight and warm-up sets').click()
  ok('a later exercise says why too', (await chest.locator('.ss-hint').innerText()).includes('Same as last time.'))
  await chest.locator('.ss-hint').click()
  await toggle(chest).click()
  ok('it folds away again', await chest.getByLabel('Set 2 weight').isHidden())

  await howTo({ card: bench, name: 'Barbell Bench Press', muscle: 'Chest', sheet: sheet(page), ok, axe, page })

  // Swap
  await button(bench, 'Swap Barbell Bench Press').click()
  await sheet(page).locator('.ss-swaps .k-row').first().waitFor()
  await axe(page, 'swap sheet')
  await button(sheet(page), 'Close').click()
  ok('the swap sheet closes without changing anything', await bench.count() === 1)
  await openSets(card(page, 'Plank'))
  const held = card(page, 'Plank').getByLabel('Set 1 seconds')
  await held.fill('50')
  await held.press('Enter')
  ok('a hold is logged in seconds', (await current(page)).exercises[6].performed[0].reps === 50)
  await button(card(page, 'Plank'), 'Swap Plank').click()
  const pick = sheet(page).locator('.ss-swaps .k-row').first()
  const picked = await pick.locator('.k-row-name').innerText()
  await pick.click()
  ok('a swap puts the picked exercise in', await card(page, picked).count() === 1 && await card(page, 'Plank').count() === 0, picked)

  // Machine taken
  await openSets(chest)
  await button(chest, 'Machine taken: Machine Chest Press').click()
  ok('machine taken swaps in a free weight', await chest.count() === 0 && (await current(page)).exercises[1].swappedFrom === 'machine-chest-press')
  const instead = (await current(page)).exercises[1].name
  await openSets(card(page, instead))
  await button(page, 'Not now').click()
  ok('the rest of the machines are left alone on "Not now"', await page.locator('.ss-busy').count() === 0)
  const pulldown = card(page, 'Lat Pulldown')
  await openSets(pulldown)
  await button(pulldown, 'Swap Lat Pulldown').click()
  const option = sheet(page).locator('.ss-taken .k-row').first()
  const optionName = await option.locator('.k-row-name').innerText()
  await option.click()
  ok('the sheet offers a free weight for a taken machine', (await current(page)).exercises[2].name === optionName, optionName)
  await openSets(card(page, optionName))
  await button(page, 'Yes, for today').click()
  const use = page.getByRole('button', { name: /^Use it: / })
  ok('with machines busy, later machines are offered a swap', await use.count() > 0)
  const offered = await use.count()
  await use.first().click()
  ok('the offer can be taken', await use.count() === offered - 1)
  await button(page, 'Machines busy').click()
  ok('machines busy can be turned off', await use.count() === 0)

  // Skip and restore
  const curl = card(page, 'Dumbbell Curl')
  await openSets(curl)
  await button(curl, 'Skip Dumbbell Curl').click()
  ok('an exercise can be skipped', (await current(page)).exercises[4].skipped === true && (await curl.innerText()).includes('Skipped'))
  await button(curl, 'Restore Dumbbell Curl').click()
  ok('and restored', (await current(page)).exercises[4].skipped === false)

  // Everything left, the finisher and cool-down, how it felt, save
  const inHand = page.locator('[data-active-set="true"] .set-go')
  for (let guard = 0; await inHand.count() && guard < 40; guard++) await completeInHand(page)
  ok('every set can be completed', await count(page) === Number(await page.getByRole('progressbar').getAttribute('aria-valuemax')))
  const after = page.locator('section[aria-label="Finisher and cool-down"]')
  for (const box of await after.getByRole('checkbox').all()) await box.check()
  ok('the finisher and cool-down can be ticked off', (await current(page)).extras.every(x => x.done))
  await button(page, 'Wrap up').click()
  const did = await page.getByRole('list', { name: 'What you did' }).innerText()
  ok('finishing shows what was done', did.includes('Barbell Bench Press') && did.includes('155 × 8'), did)
  ok('finishing shows a record', /New record: \d/.test(did), did)
  const felt = page.getByRole('group', { name: 'How did it feel' })
  for (const feeling of ['Too much', 'About right', 'Too little']) {
    await button(felt, feeling).click()
    ok(`how it felt: ${feeling} can be picked`, await button(felt, feeling).getAttribute('aria-pressed') === 'true')
  }
  const logged = await current(page)
  await hideWhatFollows(page)
  await button(page, 'Save workout').click()
  const record = (await saved(page)).history[0]
  ok('saving ends the workout and keeps how it felt', !await current(page) && record.id === logged.id && record.feedback === 'too-little')

  // History, read on a second page that carries the same saved data and isn't watched
  const context = await page.context().browser().newContext({ viewport: page.viewportSize(), isMobile: true, hasTouch: true, storageState: await page.context().storageState() })
  try {
    const reader = await context.newPage()
    reader.on('pageerror', e => errors.push(`page error: ${e.message}`))
    await reader.goto(`${base}/?noauth#progress`)
    const lines = logged.exercises.map(e => [e.name, e.performed.filter(s => s.done)]).filter(([, sets]) => sets.length)
      .map(([name, sets]) => `${name} · ${sets.map(s => `${s.weight > 0 ? `${Math.round(s.weight / 0.45359237 * 10) / 10}×` : ''}${s.reps}`).join(', ')}`)
    const inHistory = async () => {
      await reader.getByRole('button', { name: 'History', exact: true }).click()
      await reader.locator('section[aria-label="History"] .prog-row').filter({ hasText: 'Check day' }).click()
      const shown = await reader.locator('section[aria-label="History"] .ex-detail > span').allInnerTexts()
      return [shown.join(' | ') === lines.join(' | ') && shown[0].includes('155×8'), shown.join(' | ')]
    }
    ok('the workout is in History with the sets that were logged', ...await inHistory())
    await reader.reload()
    ok('it is still in History after a reload', ...await inHistory())
  } finally {
    await context.close()
  }

  await screenful(await begin(), ok)

  // Set 1 undone while set 2 stays done: its label is on the band that is still lit
  const gap = await begin()
  await completeInHand(gap)
  await completeInHand(gap)
  await button(gap, 'Undo set 1').click()
  const ratio = await card(gap, 'Barbell Bench Press').locator('.ss-bands li').first().locator('> span').first().evaluate(el => {
    const light = color => {
      const [r, g, b] = color.match(/[\d.]+/g).map(Number).map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const token = name => {
      const probe = el.appendChild(document.createElement('i'))
      probe.style.color = `var(${name})`
      const color = getComputedStyle(probe).color
      probe.remove()
      return color
    }
    // With no ground of its own the label is on the muscle: lit below where the colour has risen to.
    const at = el.getBoundingClientRect()
    const risen = el.closest('.ss-gauge').querySelector('.bf-fill').getBoundingClientRect().top
    const ground = light(token((at.top + at.bottom) / 2 > risen ? '--worked' : '--muscle'))
    const ink = light(getComputedStyle(el).color)
    return (Math.max(ink, ground) + 0.05) / (Math.min(ink, ground) + 0.05)
  })
  ok('a set undone under a later one can still be read', ratio >= 4.5, `${ratio.toFixed(2)}:1`)
  const worded = await gap.locator('.ss-bands li').evaluateAll(rows => rows.map(li => [...li.querySelector('span, button span').childNodes].filter(n => !n.classList?.contains('ss-sr')).map(n => n.textContent).join('')))
  ok('a set still to do says its number and nothing more', worded[0] === 'Set 1' && worded[2] === 'Set 3', worded.join(' | '))

  // Every upper muscle in hand: its sets are written on it, apart from each other, at both text sizes
  const upper = await begin()
  const lifts = [['barbell-bench-press', 'Barbell Bench Press'], ['barbell-row', 'Barbell Row'], ['barbell-curl', 'Barbell Curl'], ['triceps-pushdown', 'Triceps Pushdown'],
    ['overhead-press', 'Overhead Press'], ['dumbbell-lateral-raise', 'Dumbbell Lateral Raise'], ['reverse-pec-deck', 'Reverse Pec Deck'], ['barbell-shrug', 'Barbell Shrug'],
    ['dumbbell-wrist-curl', 'Dumbbell Wrist Curl'], ['hanging-leg-raise', 'Hanging Leg Raise']]
  for (const [exerciseId, name] of lifts) {
    await upper.evaluate(([exerciseId, name]) => {
      const s = JSON.parse(localStorage.getItem('workstep-v1'))
      const first = s.current.exercises[0]
      const sets = Array.from({ length: 5 }, () => ({ ...first.planned[0] }))
      s.current.exercises[0] = { ...first, exerciseId, name, planned: sets, performed: sets.map((set, i) => ({ ...set, done: i < 2 })) }
      localStorage.setItem('workstep-v1', JSON.stringify(s))
    }, [exerciseId, name])
    await upper.reload()
    await upper.getByRole('progressbar').waitFor()
    for (const [size, text] of [['', 'usual'], ['200%', 'the largest']]) {
      await upper.evaluate(size => { document.documentElement.style.fontSize = size }, size)
      await upper.waitForTimeout(300)
      const bad = await upper.locator('.ss-gauge').evaluate(gauge => {
        const labels = [...gauge.querySelectorAll('.ss-bands li > span, .ss-set-done > span')].map(el => [el.textContent, el.getBoundingClientRect()])
        const out = labels.filter(([, b]) => b.left < 0 || b.right > gauge.getBoundingClientRect().right + 8).map(([a]) => `${a} off its muscle's side`)
        return [...out, ...labels.flatMap(([a, p], i) => labels.slice(i + 1)
          .filter(([, q]) => p.left < q.right - 0.5 && q.left < p.right - 0.5 && p.top < q.bottom - 0.5 && q.top < p.bottom - 0.5)
          .map(([b]) => `${a} on ${b}`)), ...(labels.length === 5 ? [] : [`${labels.length} labels`])]
      })
      ok(`${name}: the five sets on the muscle are apart, with ${text} text`, !bad.length, bad.join('; '))
      if (size) continue
      // Each label in view starts and ends on the muscle, and has nothing behind it.
      const astray = await upper.locator('.ss-gauge').evaluate(gauge => {
        const view = gauge.querySelector('.ss-bands').getBoundingClientRect()
        const shapes = [...gauge.querySelectorAll('clipPath path')]
        const svg = gauge.querySelector('svg')
        const within = (x, y) => shapes.some(path => {
          const at = svg.createSVGPoint()
          at.x = x
          at.y = y
          return path.isPointInFill(at.matrixTransform(path.getScreenCTM().inverse()))
        })
        return [...gauge.querySelectorAll('.ss-bands li > span:not(.ss-sr), .ss-set-done > span')].flatMap(el => {
          const b = el.getBoundingClientRect(), y = (b.top + b.bottom) / 2
          if (y < view.top || y > view.bottom) return []
          const bare = [el, el.closest('li'), el.parentElement].every(e => getComputedStyle(e).backgroundColor === 'rgba(0, 0, 0, 0)')
          return [...(within(b.left + 1, y) && within(b.right - 1, y) ? [] : [`${el.textContent} past its muscle`]), ...(bare ? [] : [`${el.textContent} has a ground`])]
        })
      })
      ok(`${name}: the labels sit on the muscle with no ground of their own`, !astray.length, astray.join('; '))
    }
    await upper.evaluate(() => { document.documentElement.style.fontSize = '' })
  }

  // A machine taken while in hand: the question that follows is put in More
  const taken = await begin()
  await button(card(taken, 'Barbell Bench Press'), 'Skip Barbell Bench Press').click()
  await button(card(taken, 'Machine Chest Press'), 'More').click()
  await button(sheet(taken), 'Machine taken: Machine Chest Press').click()
  await button(sheet(taken), 'Not now').click()
  ok('machine taken from More swaps the exercise in hand', (await current(taken)).exercises[1].swappedFrom === 'machine-chest-press' && await sheet(taken).count() === 1)

  // The drawing's own moment (design/look.html): a squat, two sets done, resting
  const squat = await begin()
  await squat.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('workstep-v1'))
    const set = { weight: 125 * 0.45359237, reps: 4 }
    s.current.exercises[0] = { ...s.current.exercises[0], exerciseId: 'back-squat', name: 'Back Squat', planned: Array(5).fill(set), performed: Array.from({ length: 5 }, (_, i) => ({ ...set, done: i < 1 })) }
    localStorage.setItem('workstep-v1', JSON.stringify(s))
  })
  await squat.reload()
  await squat.getByRole('progressbar').waitFor()
  await squat.locator('.set-go').click()
  await timer(squat).waitFor()
  /** The words and controls a person can see without scrolling. */
  const firstView = await squat.evaluate(() => {
    const seen = el => {
      const b = el.getBoundingClientRect()
      return b.width > 1 && b.height > 1 && b.top < innerHeight && b.bottom > 0 && el.checkVisibility() && !el.closest('.ss-sr, dialog')
    }
    const words = []
    const walk = document.createTreeWalker(document.querySelector('.sh-session'), NodeFilter.SHOW_TEXT)
    for (let node = walk.nextNode(); node; node = walk.nextNode()) if (node.textContent.trim() && seen(node.parentElement)) words.push(node.textContent.trim())
    const controls = [...document.querySelectorAll('.sh-session :is(button, input, select, a, [role="progressbar"])')].filter(seen).map(el => el.getAttribute('aria-label') ?? el.textContent)
    return { words: words.join(' ').replace(/\d:\d\d/, 'TIME'), controls }
  })
  const expected = ['Put the workout away', 'Finish', 'Undo set 1', 'Undo set 2', 'How to do Back Squat', 'Swap Back Squat', 'Skip Back Squat', 'More', 'Set 3 weight', 'Minus 5 lb, set 3', 'Plus 5 lb, set 3', 'Set 3 reps', 'Minus 1 rep, set 3', 'Plus 1 rep, set 3', 'Minus 15 seconds', 'Plus 15 seconds', 'Dismiss rest timer', 'Complete set 3']
  const extraControls = firstView.controls.filter(c => !expected.includes(c)), gone = expected.filter(c => !firstView.controls.includes(c))
  ok('the first view has the drawing’s controls and no others', !extraControls.length && !gone.length, `extra: ${extraControls.join(', ')}; missing: ${gone.join(', ')}`)
  const drawn = /^Finish( 125 × 4| Set \d){5} Back Squat How to Swap Skip More lb reps Next, [^·]+ TIME rest −15 \+15 Skip Complete set 3$/
  ok('the first view has the drawing’s words and no others', drawn.test(firstView.words), firstView.words)
  const place = async locator => { const b = await locator.boundingBox(); return [b.x, b.y, b.width, b.height].map(Math.round) }
  const places = {
    name: (await place(squat.locator('[data-active-set] h3'))).slice(0, 2),
    plus: (await place(button(squat, 'Plus 5 lb, set 3'))).slice(2),
    weight: (await place(squat.getByLabel('Set 3 weight')))[3],
    rest: (await place(timer(squat)))[3],
    complete: await place(squat.locator('.set-go')),
  }
  const wanted = { name: [158, 60], plus: [58, 52], weight: 100, rest: 56, complete: [10, 588, 370, 64] }
  ok('the name, numbers, round buttons and dock are where the drawing has them @390x664', JSON.stringify(places) === JSON.stringify(wanted), JSON.stringify(places))

  // A superset runs one set of each in turn
  const pair = await begin()
  for (const name of ['Barbell Bench Press', 'Machine Chest Press', 'Lat Pulldown']) {
    const skip = button(card(pair, name), `Skip ${name}`)
    if (!await skip.isVisible()) await openSets(card(pair, name))
    await skip.click()
  }
  const turn = () => pair.locator('section.ss-card:has([data-active-set="true"])').getAttribute('aria-label')
  const order = [await turn()]
  const turns = () => pair.getByRole('list', { name: 'Superset' }).locator('li').evaluateAll(all => all.map(li => `${li.querySelector('.ss-turn-name').textContent}${li.getAttribute('aria-current') ? ' (now)' : ''}`).join(', '))
  const first = await turns()
  ok('a superset shows both exercises and whose turn it is', first === 'Leg Extension (now), Dumbbell Curl', first)
  for (const [width, height] of [[390, 664], [360, 640], [430, 739]]) {
    await pair.setViewportSize({ width, height })
    await pair.waitForTimeout(300)
    const under = await pair.locator('[data-active-set="true"]').evaluate(el => {
      const top = document.querySelector('.ss-dock').getBoundingClientRect().top
      return [...el.querySelectorAll('h3, input, button')].filter(e => !e.closest('.ss-dock') && e.getBoundingClientRect().bottom > top + 0.5).map(e => e.textContent || e.getAttribute('aria-label'))
    })
    ok(`a superset's turns cover nothing @${width}x${height}`, !under.length, under.join('; '))
  }
  await pair.setViewportSize({ width: 390, height: 664 })
  await pair.locator('[data-active-set="true"] .set-go').click()
  const short = await left(pair)
  await dismiss(pair)
  order.push(await turn())
  const passed = await turns()
  ok('the turn passes to the partner', passed === 'Leg Extension, Dumbbell Curl (now)', passed)
  // The partner waits below as a row, which opens and closes.
  for (let n = 0; n < 2; n++) await toggle(card(pair, 'Leg Extension')).click()
  await completeInHand(pair)
  order.push(await turn())
  await completeInHand(pair)
  order.push(await turn())
  await completeInHand(pair)
  ok('a superset takes turns', order.join() === 'Leg Extension,Dumbbell Curl,Leg Extension,Dumbbell Curl', order.join(', '))
  ok('the switch inside a superset is a short rest', short <= 31, `${short} s`) // the countdown rounds up
  await button(card(pair, 'Leg Extension'), 'Edit Leg Extension').click()
  ok('a finished exercise can be opened again', await card(pair, 'Leg Extension').getByLabel('Set 1 weight').isVisible())

  // Remove last, tapped twice when one set is left: the second tap reaches neither the next exercise nor the page behind
  const twice = await begin()
  for (let i = 0; i < 2; i++) await completeInHand(twice)
  await button(card(twice, 'Barbell Bench Press'), 'More').click()
  await button(sheet(twice), 'Remove last').dblclick()
  ok('Remove last tapped twice stays on its exercise and leaves the next one alone', (await current(twice)).exercises.slice(0, 2).map(e => e.performed.length).join() === '2,3' && await sheet(twice).getByLabel('Note for Barbell Bench Press').count() === 1)

  // Cancel
  const unwanted = await begin()
  const history = (await saved(unwanted)).history.length
  await completeInHand(unwanted)
  await button(unwanted, 'Finish').click()
  await button(unwanted, 'Cancel workout').click()
  const lost = await sheet(unwanted).innerText()
  ok('discarding says what will be lost', lost.includes('1 set') && lost.includes('Barbell Bench Press'), lost)
  await button(sheet(unwanted), 'Keep going').click()
  ok('cancelling can be called off', await count(unwanted) === 1)
  await button(unwanted, 'Cancel workout').click()
  await hideWhatFollows(unwanted)
  await button(unwanted, 'Yes, throw it away').click()
  ok('cancel throws the workout away', !await current(unwanted) && (await saved(unwanted)).history.length === history)

  // Nothing done: there is nothing to save
  const empty = await begin()
  await hideWhatFollows(empty)
  await button(empty, 'Finish').click()
  await button(empty, 'Discard workout').click()
  ok('discarding asks first', !!await current(empty) && (await sheet(empty).innerText()).includes('lost'))
  await button(sheet(empty), 'Yes, throw it away').click()
  ok('a workout with no sets done is discarded', !await current(empty) && (await saved(empty)).history.length === history)
}
