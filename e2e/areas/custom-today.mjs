// Today on a week the user built: each kind of day, picking another one, and a workout from an empty week to History.

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const lift = (exerciseId, sets, reps) => ({ exerciseId, sets, reps })
const REST = { kind: 'rest' }

export default async function customToday({ regular, ok, axe }) {
  const page = await regular('plan')
  const is = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got) === JSON.stringify(want) ? '' : `${JSON.stringify(got)} instead of ${JSON.stringify(want)}`)
  const button = (name, scope = page) => scope.getByRole('button', { name, exact: typeof name === 'string' })
  const press = (name, scope) => button(name, scope).click()
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('workstep-v1')))
  const patch = async (state, profile = {}) => {
    await page.evaluate(([state, profile]) => {
      const s = JSON.parse(localStorage.getItem('workstep-v1'))
      localStorage.setItem('workstep-v1', JSON.stringify({ ...s, ...state, profile: { ...s.profile, ...profile } }))
    }, [state, profile])
    await page.reload()
    await tab('Today')
  }
  /** Opens a tab and waits for its screen, which may still be on its way. */
  const tab = async name => {
    const button = page.locator('nav[aria-label="Main"]').getByRole('button', { name })
    await button.click()
    await button.and(page.locator('[aria-current="page"]')).waitFor()
  }
  const heading = () => page.locator('h1').innerText()
  const sheet = page.locator('dialog.sheet[open]')
  const close = () => press('Close', sheet)
  const words = () => page.locator('.td-word').evaluateAll(els => els.map(e => e.getAttribute('aria-label')))
  const rows = () => page.locator('section[aria-label="Today\'s exercises"] .ex-row').evaluateAll(els => els.map(e => [e.querySelector('.ex-name').textContent, e.querySelector('.td-sets').textContent]))
  const startButton = page.getByRole('button', { name: /^Start (workout|stretching|circuit)/ })
  const pickDay = async (i, name) => {
    await press(/^Day: /)
    await press(`${DAYS[i].slice(0, 3)}, ${name}`, sheet)
    await sheet.waitFor({ state: 'detached' })
  }

  // ---- An empty week, from Plan
  await patch({ history: [], todayMinutes: undefined }, { daysPerWeek: 2, weekdays: [0, 3], stretchDays: [] })
  await tab('Today')
  const autoDay = await heading()
  const auto = await saved()
  await tab('Plan')
  await press('Custom')
  await press('Start empty')
  await tab('Today')
  const today = (new Date().getDay() + 6) % 7
  const next = (today + 1) % 7, after = (today + 2) % 7
  is('an empty week is a rest day with nothing to start', [await heading(), await startButton.count(), await words()], ['Rest day', 0, [`Day: ${DAYS[today]}`]])
  await axe(page, 'a rest day of one’s own')

  // ---- Each kind of day
  const days = Array(7).fill(REST)
  days[today] = { kind: 'workout', name: 'My push', exercises: [lift('barbell-bench-press', 3, 6), lift('dumbbell-curl', 2, 15)] }
  days[next] = { kind: 'stretch' }
  await patch({}, { custom: { days, editedAt: 2 } })
  is('Today shows this weekday’s workout', await heading(), 'My push')
  is('with the chosen exercises, sets and reps', await rows(), [['Barbell Bench Press', '3 × 6'], ['Dumbbell Curl', '2 × 15']])
  ok('ready to start', await startButton.isEnabled())
  is('time, focus and kind of session are not offered; the day and gear are', await words(), [`Day: ${DAYS[today]}`, 'Gear: My gear'])
  ok('and there is no day of the automatic plan to skip', await button('Skip this day').count() === 0)
  await axe(page, 'a workout of one’s own')

  await press(/^Gear: /)
  await press('Bodyweight', sheet)
  await close()
  is('gear can be changed, and nothing is dropped', [(await saved()).todayMinutes.setup, (await rows()).length], ['bodyweight', 2])
  ok('and what today’s gear can’t do is said', (await page.locator('.notice.warn').innerText()).includes('Barbell Bench Press'))
  await press(/^Gear: /)
  await press('My gear', sheet)
  await close()

  await pickDay(next, 'Stretch')
  is('a stretch day can be picked by hand', [await heading(), await words()], ['Stretch day', [`Day: ${DAYS[next]}`, 'Gear: My gear']])
  ok('with its stretches ready to start', await startButton.isEnabled() && await page.locator('section[aria-label="Today\'s stretches"] li').count() > 0)
  await pickDay(after, 'Rest')
  is('and a rest day', [await heading(), await startButton.count()], ['Rest day', 0])
  await page.reload()
  await tab('Today')
  is('a day picked by hand does not outlast the screen', await heading(), 'My push')

  await patch({}, { custom: { days: days.map((d, i) => (i === today ? { kind: 'workout', name: 'New', exercises: [] } : d)), editedAt: 3 } })
  is('a workout with no exercises says so', [await heading(), await page.getByRole('heading', { name: 'No exercises yet' }).count(), await startButton.count()], ['New', 1, 0])

  // ---- A long day, one exercise in it twice
  const long = ['barbell-bench-press', 'barbell-bench-press', 'dumbbell-curl', 'back-squat', 'lat-pulldown', 'leg-curl', 'leg-extension', 'machine-chest-press', 'plank']
  await patch({}, { custom: { days: days.map((d, i) => (i === today ? { kind: 'workout', name: 'Long', exercises: long.map((id, n) => lift(id, 1 + (n % 3), 8)) } : d)), editedAt: 4 } })
  await page.setViewportSize({ width: 360, height: 640 })
  await page.waitForTimeout(200)
  is('a long day lists every exercise', (await rows()).length, long.length)
  const bench = page.locator('.ex-row').filter({ hasText: 'Barbell Bench Press' })
  await bench.nth(1).click()
  is('one of two alike opens alone', [await bench.nth(0).getAttribute('aria-expanded'), await bench.nth(1).getAttribute('aria-expanded')], ['false', 'true'])
  await page.keyboard.press('Escape')
  const clashes = await page.evaluate(() => {
    const boxes = [...document.querySelectorAll('.td-badge, .td-item .td-row-main')].map(el => el.getBoundingClientRect())
    return boxes.flatMap((p, i) => boxes.slice(i + 1).filter(q => p.left < q.right - 0.5 && q.left < p.right - 0.5 && p.top < q.bottom - 0.5 && q.top < p.bottom - 0.5)).length
  })
  is('and nothing on it overlaps', clashes, 0)
  await page.setViewportSize({ width: 390, height: 664 })

  // ---- A workout from start to History, twice, so there is a record to beat
  await patch({ todayMinutes: undefined }, { custom: { days, editedAt: 5 } })
  const stage = page.locator('[data-active-set="true"]')
  const current = async () => (await saved()).current
  const openMore = () => stage.getByRole('button', { name: 'More', exact: true }).click()
  const completeAll = async () => {
    while (await stage.count()) {
      await stage.locator('.set-go').click()
      const skip = button('Dismiss rest timer')
      if (await skip.count()) await skip.click()
    }
  }
  const save = async () => {
    await press('Wrap up')
    await press('Save workout')
    await page.locator('nav[aria-label="Main"]').waitFor()
  }

  await startButton.click()
  is('it starts as chosen', (await current()).exercises.map(e => [e.name, e.performed.map(s => s.reps)]), [['Barbell Bench Press', [6, 6, 6]], ['Dumbbell Curl', [15, 15]]])
  await stage.locator('.set-go').click()
  ok('a done set starts the rest timer', await page.getByRole('timer').isVisible())
  await press('Dismiss rest timer')
  await completeAll()
  await save()

  await tab('Today')
  await startButton.click()
  await stage.getByRole('button', { name: /^Swap / }).click()
  await sheet.locator('ul.ss-swaps button').first().click()
  await sheet.waitFor({ state: 'detached' })
  const swapped = (await current()).exercises[0]
  is('a swap keeps the chosen number of sets', [swapped.swappedFrom, swapped.performed.length], ['barbell-bench-press', 3])
  // Back to the lift of the first workout, so that there is a best to beat.
  await patch({ current: null })
  await startButton.click()
  await openMore()
  await sheet.getByLabel(/^Note for/).fill('Bench on two')
  await close()
  const weight = stage.getByLabel(/^Set 1 weight$/)
  await weight.fill(String(Number(await weight.inputValue()) + 50))
  await weight.press('Enter')
  await completeAll()
  await press('Wrap up')
  ok('a new record is called out', await page.locator('.ss-record').first().isVisible())
  await press('Save workout')
  await page.locator('nav[aria-label="Main"]').waitFor()

  const done = await saved()
  is('both are saved under the day’s name', done.history.map(h => [h.name, h.custom]), [['My push', true], ['My push', true]])
  is('the note is kept', done.history[0].exercises[0].note, 'Bench on two')
  await tab('Progress')
  const streak = await page.locator('.prog-note', { hasText: '-week streak' }).innerText()
  ok('both count toward the streak', streak.startsWith('1-week streak'), streak)
  await press('History')
  is('History has both', await page.locator('section[aria-label="History"]').getByText('My push').count(), 2)
  await tab('Today')
  await page.locator('.ex-row').first().click()
  ok('the note comes back on Today', (await page.locator('.td-detail').innerText()).includes('Bench on two'))
  await page.keyboard.press('Escape')

  // ---- The automatic plan is where it was
  is('its place did not move', done.cursor, auto.cursor)
  await tab('Plan')
  await press('Auto')
  await tab('Today')
  is('and Auto shows the same day as before', await heading(), autoDay)
}
