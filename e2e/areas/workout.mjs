// What a person does in a workout, from the warm-up to History. The workout is a fixed one, so every kind of
// exercise is in it whatever day the check runs: a barbell, machines, a superset and a hold.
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
  const tools = () => ['Plates', 'Reserve', 'More', 'Add set'].map(name => stage.getByRole('button', { name, exact: true }))
  for (const [width, height] of PHONES) {
    await page.setViewportSize({ width, height })
    const seen = await Promise.all([...parts(), ...tools()].map(inView))
    ok(`exercise, weight, reps, Complete set and its tools show without scrolling @${width}x${height}`, seen.every(Boolean), seen.join())
  }

  await page.setViewportSize({ width: 360, height: 640 })
  const go = stage.locator('.set-go')
  const place = async () => JSON.stringify([await go.boundingBox(), await page.evaluate(() => scrollY)])
  const start = await place()
  const places = []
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
  await stage.getByRole('button', { name: 'Why', exact: true }).click()
  ok('a lift with no plates says why', (await stage.locator('.ss-why').innerText()).includes('Same as last time.'))

  // The keyboard: the window keeps its size and only the visual viewport shrinks, as on an iPhone.
  await page.setViewportSize({ width: 360, height: 640 })
  await stage.getByRole('button', { name: 'More', exact: true }).click()
  for (const [what, field] of [['weight', stage.getByLabel(/^Set \d+ weight$/)], ['reps', stage.getByLabel(/^Set \d+ reps$/)], ['note', stage.getByLabel(/^Note for/)]]) {
    await page.evaluate(() => scrollTo(0, 0))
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
    await context.close()
    await blank.close()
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
  // A card that was opened before a swap stays open.
  const openSets = async card => { if (await button(card, 'Show sets').count()) await button(card, 'Show sets').click() }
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
  await button(bench, 'Plates').click()
  const plates = () => bench.locator('.set-plates').innerText()
  const platesBefore = await plates()
  await weight.fill('155')
  await weight.press('Enter')
  ok('a weight can be typed', (await current(page)).exercises[0].performed[0].weight.toFixed(1) === (155 * 0.45359237).toFixed(1))
  ok('a changed weight carries to the later sets', (await bench.locator('.ss-later').innerText()).includes('155'), await bench.locator('.ss-later').innerText())
  ok('the plates follow the weight', platesBefore.trim() !== '' && await plates() !== platesBefore, `${platesBefore} then ${await plates()}`)

  // Why this weight, behind the same button as the plates
  const why = bench.locator('.ss-why')
  ok('the reason and warm-up sets open', (await why.innerText()).includes('Same as last time.') && (await why.innerText()).includes('Warm up:'))
  await button(bench, 'Plates').click()
  ok('the reason closes again', await why.count() === 0)

  // Reps in reserve, complete, undo
  await button(bench, 'Reserve').click()
  const inReserve = bench.getByRole('group', { name: 'Set 1 reps in reserve' })
  for (const n of ['0', '1', '3', '4+']) await button(inReserve, n).click()
  // The button says what was picked, and closes the choice it opened.
  await button(bench, 'Reserve 4+').click()
  await button(bench, 'Reserve 4+').click()
  await button(inReserve, '2').click()
  await button(bench, 'Reserve 2').click()
  await button(bench, 'Reserve 2').click()
  ok('reps in reserve is kept', (await current(page)).exercises[0].performed[0].rir === 2 && await button(inReserve, '2').getAttribute('aria-pressed') === 'true')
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
  await button(timer(page), '+30s').click()
  const now = await left(page)
  ok('rest timer: plus 30 adds thirty seconds', Math.abs(now - was - 30) <= 2, `${was} s then ${now} s`)
  await dismiss(page)
  ok('rest timer: dismiss closes it', await timer(page).count() === 0)

  // Add a set, take it off, leave a note
  const setsOfBench = async () => (await current(page)).exercises[0].performed.length
  await button(bench, 'Add set').click()
  ok('a set can be added', await setsOfBench() === 4)
  await bench.getByRole('button', { name: 'More' }).click()
  await button(bench, 'Remove last').click()
  ok('the last set can be removed', await setsOfBench() === 3)
  await button(bench, 'Add set').click()
  await bench.getByLabel('Note for Barbell Bench Press').fill('seat 4')

  // A reload in the middle
  await page.reload()
  await page.getByRole('progressbar').waitFor()
  const kept = (await current(page)).exercises[0]
  await bench.getByRole('button', { name: 'More' }).click()
  ok('after a reload the sets, weight and note are still there',
    await count(page) === 1 && kept.performed.length === 4 && (await bench.locator('.ss-set-done').innerText()).includes('155 × 8')
    && await bench.getByLabel('Note for Barbell Bench Press').inputValue() === 'seat 4', await bench.locator('.ss-set-done').innerText())

  // An exercise opened ahead of its turn
  const chest = card(page, 'Machine Chest Press')
  await button(chest, 'Show sets').click()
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
  await button(chest, 'Hide sets').click()
  ok('it folds away again', await chest.getByLabel('Set 2 weight').isHidden())

  // Swap
  await button(bench, 'Swap Barbell Bench Press').click()
  await sheet(page).locator('.ex-row').first().waitFor()
  await axe(page, 'swap sheet')
  await button(sheet(page), 'Close').click()
  ok('the swap sheet closes without changing anything', await bench.count() === 1)
  await button(card(page, 'Plank'), 'Show sets').click()
  const held = card(page, 'Plank').getByLabel('Set 1 seconds')
  await held.fill('50')
  await held.press('Enter')
  ok('a hold is logged in seconds', (await current(page)).exercises[6].performed[0].reps === 50)
  await button(card(page, 'Plank'), 'Swap Plank').click()
  const pick = sheet(page).locator('button.ex-row').first()
  const picked = await pick.locator('.ex-name').innerText()
  await pick.click()
  ok('a swap puts the picked exercise in', await card(page, picked).count() === 1 && await card(page, 'Plank').count() === 0, picked)

  // Machine taken
  await button(chest, 'Show sets').click()
  await button(chest, 'Machine taken: Machine Chest Press').click()
  ok('machine taken swaps in a free weight', await chest.count() === 0 && (await current(page)).exercises[1].swappedFrom === 'machine-chest-press')
  const instead = (await current(page)).exercises[1].name
  await openSets(card(page, instead))
  await button(page, 'Not now').click()
  ok('the rest of the machines are left alone on "Not now"', await page.locator('.ss-busy').count() === 0)
  const pulldown = card(page, 'Lat Pulldown')
  await button(pulldown, 'Show sets').click()
  await button(pulldown, 'Swap Lat Pulldown').click()
  const option = sheet(page).locator('.ss-taken-row').first()
  const optionName = await option.locator('.ex-name').innerText()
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
  await button(curl, 'Show sets').click()
  await button(curl, 'Skip Dumbbell Curl').click()
  ok('an exercise can be skipped', (await current(page)).exercises[4].skipped === true && (await curl.innerText()).includes('Skipped'))
  await button(curl, 'Restore Dumbbell Curl').click()
  ok('and restored', (await current(page)).exercises[4].skipped === false)

  // Everything left, the finisher and cool-down, how it felt, save
  const inHand = page.locator('[data-active-set="true"] .set-go')
  for (let guard = 0; await inHand.count() && guard < 40; guard++) await completeInHand(page)
  ok('every set can be completed', await count(page) === Number(await page.getByRole('progressbar').getAttribute('aria-valuemax')))
  await button(page, 'Wrap up').click()
  const after = page.locator('section[aria-label="Finisher and cool-down"]')
  for (const box of await after.getByRole('checkbox').all()) await box.check()
  ok('the finisher and cool-down can be ticked off', (await current(page)).extras.every(x => x.done))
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
  const ratio = await card(gap, 'Barbell Bench Press').locator('.ss-bands li').first().locator('> span').evaluate(el => {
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
    // With no ground of its own the label is on the muscle, lit or not.
    const own = getComputedStyle(el).backgroundColor
    const grounds = own === 'rgba(0, 0, 0, 0)' ? [token('--muscle'), token('--worked')] : [own]
    const ink = light(getComputedStyle(el).color)
    return Math.min(...grounds.map(light).map(g => (Math.max(ink, g) + 0.05) / (Math.min(ink, g) + 0.05)))
  })
  ok('a set undone under a later one can still be read', ratio >= 4.5, `${ratio.toFixed(2)}:1`)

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
    }
    await upper.evaluate(() => { document.documentElement.style.fontSize = '' })
  }

  // A superset runs one set of each in turn
  const pair = await begin()
  for (const name of ['Barbell Bench Press', 'Machine Chest Press', 'Lat Pulldown']) {
    const skip = button(card(pair, name), `Skip ${name}`)
    if (!await skip.isVisible()) await button(card(pair, name), 'Show sets').click()
    await skip.click()
  }
  const turn = () => pair.locator('section.ss-card:has([data-active-set="true"])').getAttribute('aria-label')
  const order = [await turn()]
  await pair.locator('[data-active-set="true"] .set-go').click()
  const short = await left(pair)
  await dismiss(pair)
  order.push(await turn())
  await completeInHand(pair)
  order.push(await turn())
  await completeInHand(pair)
  order.push(await turn())
  await completeInHand(pair)
  ok('a superset takes turns', order.join() === 'Leg Extension,Dumbbell Curl,Leg Extension,Dumbbell Curl', order.join(', '))
  ok('the switch inside a superset is a short rest', short <= 31, `${short} s`) // the countdown rounds up
  await button(card(pair, 'Leg Extension'), 'Edit Leg Extension').click()
  ok('a finished exercise can be opened again', await card(pair, 'Leg Extension').getByLabel('Set 1 weight').isVisible())

  // Cancel
  const unwanted = await begin()
  const history = (await saved(unwanted)).history.length
  await completeInHand(unwanted)
  await button(unwanted, 'Cancel workout').click()
  await button(unwanted, 'Keep going').click()
  ok('cancelling can be called off', await count(unwanted) === 1)
  await button(unwanted, 'Cancel workout').click()
  await hideWhatFollows(unwanted)
  await button(unwanted, 'Yes, throw it away').click()
  ok('cancel throws the workout away', !await current(unwanted) && (await saved(unwanted)).history.length === history)

  // Nothing done: there is nothing to save
  const empty = await begin()
  await hideWhatFollows(empty)
  await button(empty, 'Discard workout').click()
  ok('a workout with no sets done is discarded', !await current(empty) && (await saved(empty)).history.length === history)
}
