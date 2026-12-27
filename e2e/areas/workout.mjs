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
  for (const box of await warm.getByRole('checkbox').all()) await box.check()
  await button(page, 'Hide warm-up').click()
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
  const plates = () => bench.locator('.set-plates').innerText()
  const platesBefore = await plates()
  await weight.fill('155')
  await weight.press('Enter')
  ok('a weight can be typed', (await current(page)).exercises[0].performed[0].weight.toFixed(1) === (155 * 0.45359237).toFixed(1))
  ok('a changed weight carries to the later sets', (await bench.locator('.ss-later').innerText()).includes('155'), await bench.locator('.ss-later').innerText())
  ok('the plates follow the weight', platesBefore.trim() !== '' && await plates() !== platesBefore, `${platesBefore} then ${await plates()}`)

  // Why this weight
  const hint = bench.locator('.ss-hint')
  await hint.click()
  ok('the reason and warm-up sets open', (await hint.innerText()).includes('Same as last time.') && (await hint.innerText()).includes('Warm up:'))
  await hint.click()
  ok('the reason closes again', !(await hint.innerText()).includes('Same as last time.'))

  // Reps in reserve, complete, undo
  const inReserve = bench.getByRole('group', { name: 'Set 1 reps in reserve' })
  for (const n of ['0', '1', '3', '4+', '2']) await button(inReserve, n).click()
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
  await bench.getByRole('button', { name: 'More' }).click()
  await button(bench, 'Add set').click()
  ok('a set can be added', await setsOfBench() === 4)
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
    await count(page) === 1 && kept.performed.length === 4 && (await bench.locator('.ss-set-done').innerText()).includes('155 lb × 8')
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
