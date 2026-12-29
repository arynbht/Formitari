// Plan, Custom: choosing it, starting a week, what each day shows, the sets it adds up to, and
// changing, naming, copying and clearing days.

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const lift = (exerciseId, sets, reps = 8) => ({ exerciseId, sets, reps })

export default async function custom({ regular, ok, axe }) {
  const page = await regular('plan')
  const is = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got) === JSON.stringify(want) ? '' : `${JSON.stringify(got)} instead of ${JSON.stringify(want)}`)
  const button = (name, scope = page) => scope.getByRole('button', { name, exact: typeof name === 'string' })
  const press = (name, scope) => button(name, scope).click()
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('workstep-v1')).profile)
  const week = page.locator('section[aria-label="Your week"]')
  const tiles = week.locator('.plan-day')
  const labels = () => tiles.evaluateAll(els => els.map(e => e.getAttribute('aria-label')))
  const names = () => tiles.locator('.plan-name').allInnerTexts()
  const pick = day => tiles.nth(DAYS.indexOf(day)).click()
  const sheet = page.locator('dialog.sheet[open]')
  const closed = () => sheet.waitFor({ state: 'detached' })
  const note = () => week.locator('.cw-note').allInnerTexts()
  const pressed = name => button(name).getAttribute('aria-pressed')
  const autoSide = async () => [await page.locator('.plan-rot-name').allInnerTexts(), await page.locator('.plan-sentence button').getAttribute('aria-label')]

  // ---- Auto or Custom
  is('Plan starts on Auto', [await pressed('Auto'), await pressed('Custom')], ['true', 'false'])
  const auto = await autoSide()
  await press('Custom')
  ok('the first time, it offers the Auto week or an empty one', await button('Start from my Auto week').isVisible() && await button('Start empty').isVisible())
  is('looking at the offer changes nothing', [(await saved()).follow, (await saved()).custom], [undefined, undefined])
  await axe(page, 'the offer')
  await press('Auto')
  is('and Auto is as it was', await autoSide(), auto)

  // ---- Starting from the Auto week
  await press('Custom')
  await press('Start from my Auto week')
  await tiles.first().waitFor()
  const first = await saved()
  is('the week is saved and followed', [first.follow, first.custom.days.length], ['custom', 7])
  const all = await labels()
  is('seven days from Monday', all.map(l => l.slice(0, 3)), DAYS)
  const workouts = first.custom.days.flatMap((d, i) => (d.kind === 'workout' ? [i] : []))
  ok('it has the Auto week’s workouts', workouts.length >= 1 && workouts.length <= 7, String(workouts.length))
  ok('each workout says its name, minutes and muscles', workouts.every(i => new RegExp(`^${DAYS[i]}: ${first.custom.days[i].name}, \\d+ min, [A-Z]`).test(all[i])), all.join(' | '))
  ok('the other days say Rest or Stretch', all.every((l, i) => workouts.includes(i) || /: (Rest|Stretch)$/.test(l)), all.join(' | '))
  await tiles.nth(workouts[0]).click()
  ok('the picked day shows its minutes', /^\d+ min$/.test(await week.locator('.plan-mins').innerText()))
  ok('and its muscles in words', (await week.locator('.plan-works').innerText()).startsWith('Works '))
  is('and every one of its exercises', await week.locator('.plan-lifts li').count(), first.custom.days[workouts[0]].exercises.length)
  is('the large body is the detailed one', await week.locator('.plan-map .bf').getAttribute('data-crop'), 'full')
  await axe(page, 'a week')

  // ---- Sets per muscle, and the note about a big muscle with none
  const arms = { kind: 'workout', name: 'Press', exercises: [lift('barbell-bench-press', 4)] }
  const rest = { kind: 'rest' }
  await page.evaluate(custom => {
    const state = JSON.parse(localStorage.getItem('workstep-v1'))
    state.profile.custom = custom
    localStorage.setItem('workstep-v1', JSON.stringify(state))
  }, { days: [arms, rest, rest, rest, rest, rest, rest], editedAt: 1 })
  await page.reload()
  await tiles.first().waitFor()
  const sets = async () => Object.fromEntries(await week.locator('.plan-map dl > div').evaluateAll(els => els.map(e => [e.dataset.muscle, e.querySelector('dd').textContent])))
  const inOrder = o => Object.fromEntries(Object.entries(o).sort())
  is('each muscle has its sets, a helper counting half', inOrder(await sets()), { Chest: '4', Shoulders: '2', Triceps: '2' })
  is('a note names the big muscles with none', await note(), ['No sets this week for Quads, Hamstrings, Glutes, Calves, Back, Biceps.'])

  // ---- Changing and naming a day; the note is in the way of none of it
  await pick('Mon')
  await press('Monday: Press. Change')
  await sheet.getByRole('textbox', { name: 'Name' }).fill('Push day')
  await press('Close', sheet)
  await closed()
  is('a day can be renamed', (await names())[0], 'Push day')
  ok('a change to the week is stamped', (await saved()).custom.editedAt > 1)
  await pick('Tue')
  await press('Tuesday: Rest. Change')
  await press('Stretch', sheet)
  await closed()
  is('a day can be a stretch', (await names())[1], 'Stretch')
  await pick('Wed')
  await press('Wednesday: Rest. Change')
  await press('New workout', sheet)
  const field = sheet.getByRole('textbox', { name: 'Name' })
  await field.fill('Legs')
  await field.press('Enter')
  // Key by key: every shorter name passes through the field on the way to none.
  await field.press('End')
  for (let i = 0; i < 'Legs'.length; i++) await field.press('Backspace')
  await field.press('Enter')
  is('a name left empty keeps the last one', [await field.inputValue(), (await saved()).custom.days[2].name], ['Legs', 'Legs'])
  await press('Close', sheet)
  await closed()
  is('a day can be a new workout', [(await names())[2], await week.locator('.plan-mins').innerText()], ['Legs', 'No exercises yet'])
  await pick('Sun')
  await press('Sunday: Rest. Change')
  await press('Push day, 1 exercise', sheet)
  await closed()
  is('a day can take another day’s workout', (await names())[6], 'Push day')

  // ---- Copying
  await pick('Mon')
  await press('Copy Push day to other days')
  ok('nothing picked, nothing to copy', await button('Copy', sheet).isDisabled())
  await press('Tue, Stretch', sheet)
  await press('Thu, Rest', sheet)
  is('what a copy replaces is said first', await sheet.getByRole('status').innerText(), 'Replaces Stretch on Tuesday.')
  await press('Tue, Stretch', sheet)
  await press('Fri, Rest', sheet)
  await press('Copy', sheet)
  await closed()
  is('a day can be copied to other days', await names(), ['Push day', 'Stretch', 'Legs', 'Push day', 'Push day', 'Rest', 'Push day'])

  // ---- Clearing asks first, and so does anything else that would lose exercises
  await pick('Thu')
  await press('Thursday: Push day. Change')
  await press('Clear day', sheet)
  is('clearing asks first', await sheet.getByRole('alert').innerText(), 'Clear Thursday? Push day and its 1 exercise will be removed from it.')
  is('and nothing is gone yet', (await names())[3], 'Push day')
  await press('Keep it', sheet)
  await press('Clear day', sheet)
  await press('Clear day', sheet)
  await closed()
  is('a cleared day is a rest day', (await names())[3], 'Rest')
  await pick('Fri')
  await press('Friday: Push day. Change')
  await press('Rest', sheet)
  ok('turning a workout into a rest day asks first', await sheet.getByRole('alert').isVisible())
  await press('Change day', sheet)
  await closed()

  // ---- All of it lasts, and switching loses nothing
  const want = ['Push day', 'Stretch', 'Legs', 'Rest', 'Rest', 'Rest', 'Push day']
  const before = (await saved()).custom
  await page.reload()
  await tiles.first().waitFor()
  is('every change is still there after a reload', await names(), want)
  await press('Auto')
  is('Auto is followed again, and written out', (await saved()).follow, 'auto')
  is('the Auto side lost nothing', await autoSide(), auto)
  await page.reload()
  await press('Custom')
  is('the custom week lost nothing', [await names(), (await saved()).custom, (await saved()).follow], [want, before, 'custom'])

  // ---- Building a day: adding from the library, several in a row
  const lifts = () => week.locator('.cw-lift > span:first-child').allInnerTexts()
  const doses = () => week.locator('.cw-lift .plan-dose').allInnerTexts()
  const mins = async () => parseInt(await week.locator('.plan-mins').innerText(), 10)
  const works = () => week.locator('.plan-works').innerText()
  const stamp = async () => (await saved()).custom.editedAt
  const find = async name => {
    await sheet.getByRole('searchbox').fill(name)
    await sheet.locator('.plan-lib .k-row', { has: page.getByText(name, { exact: true }) }).click()
  }
  await pick('Thu')
  await press('Add exercise')
  await find('Barbell Bench Press')
  await find('Back Squat')
  await find('Plank')
  ok('the library stays open', await sheet.isVisible())
  is('and says what it added', await sheet.locator('.cw-said').innerText(), 'Added Plank. 3 exercises on Thursday.')
  await find('Plank')
  await sheet.getByRole('searchbox').fill('')
  await press('Biceps', sheet)
  const curl = await sheet.locator('.plan-lib .k-row-name').first().innerText()
  await sheet.locator('.plan-lib .k-row').first().click()
  await press('All', sheet)
  await press('Close', sheet)
  await closed()
  const four = ['Barbell Bench Press', 'Back Squat', 'Plank', curl]
  is('a rest day with exercises added is a workout, each once', [(await names())[3], await lifts()], ['Workout', four])
  ok('its muscles follow', /Chest.*Quads.*Core.*Biceps/.test(await works()), await works())

  // ---- Sets, reps, seconds and their limits
  const open = name => week.locator('.cw-lift', { hasText: name }).click()
  const number = name => sheet.getByRole('textbox', { name })
  const limits = () => sheet.locator('.cw-limit').allInnerTexts()
  const type = async (name, value) => { await number(name).fill(value); await number(name).press('Enter') }
  const was = await mins()
  const stamped = await stamp()
  await open('Back Squat')
  await type('Sets', '12')
  is('sets stop at ten, and it says so', [await number('Sets').inputValue(), (await limits())[0]], ['10', '10 sets is the most.'])
  ok('a change is saved as it is made', await stamp() > stamped)
  ok('the minutes follow', await mins() > was, `${await mins()} after ${was}`)
  await type('Sets', '1')
  ok('and at one', (await limits()).includes('1 set is the fewest.') && await button('Less sets', sheet).isDisabled())
  await press('More sets', sheet)
  await press('Less reps', sheet)
  await press('More reps', sheet)
  await type('Reps', '5')
  await press('Close', sheet)
  await closed()
  await open('Plank')
  const held = Number(await number('Seconds').inputValue())
  await press('Less seconds', sheet)
  await press('More seconds', sheet)
  await press('More seconds', sheet)
  await press('Close', sheet)
  await closed()
  is('sets and reps are set, seconds for a hold', (await doses()).slice(1, 3), ['2 × 5', `3 × ${held + 5} s`])
  await open('Barbell Bench Press')
  await number('Sets').fill('7')
  await page.goBack()
  await closed()
  is('a typed number is saved when Back closes the sheet', (await doses())[0].split(' ')[0], '7')

  // ---- Order, removing and undo
  await open('Plank')
  await press('Move up', sheet)
  await press('Move up', sheet)
  ok('the first cannot go higher, and its place is said', await button('Move up', sheet).isDisabled() && (await limits()).includes('Exercise 1 of 4'))
  await press('Move down', sheet)
  await press('Close', sheet)
  await closed()
  const order = ['Barbell Bench Press', 'Plank', 'Back Squat', curl]
  is('exercises move up and down', await lifts(), order)

  // ---- Dragging, with a finger: the row follows it, the others make room, and one save lands the new order
  const touch = await page.context().newCDPSession(page)
  const finger = (type, x, y) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  const grip = name => button(`Move ${name}`)
  const row = name => week.locator('.cw-row', { hasText: name })
  const top = name => row(name).evaluate(e => e.getBoundingClientRect().top)
  /** Puts a finger down in the middle of something and slides it, a little at a time. Lift it with `finger('touchEnd')`. */
  const slide = async (target, by) => {
    const { x, y, width, height } = await target.boundingBox()
    const at = [x + width / 2, y + height / 2]
    await finger('touchStart', ...at)
    for (let i = 1; i <= 10; i++) await finger('touchMove', at[0], at[1] + (by * i) / 10)
    await page.waitForTimeout(300)
  }
  await grip('Barbell Bench Press').evaluate(e => scrollBy(0, e.getBoundingClientRect().top - 250))
  const [from, saves] = [await top('Barbell Bench Press'), await stamp()]
  // As far as the next row is tall, and a little more.
  const far = (await row('Plank').boundingBox()).height + 10
  await slide(grip('Barbell Bench Press'), far)
  const [now, room] = [await top('Barbell Bench Press'), await top('Plank')]
  ok('a dragged exercise follows the finger', Math.abs(now - from - far) <= 2, `${now - from} px for ${far}`)
  ok('and the next one makes room', Math.abs(room - from) <= 2, `${room} px, the gap is at ${from}`)
  is('nothing is saved until it is let go', await stamp(), saves)
  await finger('touchEnd')
  const dropped = ['Plank', 'Barbell Bench Press', 'Back Squat', curl]
  is('it lands where it was let go', await lifts(), dropped)
  is('the new order is saved', (await saved()).custom.days[3].exercises.map(x => x.exerciseId).slice(0, 2), ['plank', 'barbell-bench-press'])
  is('and said', await week.locator('.plan-picked [role="status"]').innerText(), 'Barbell Bench Press, 2 of 4')
  ok('nothing is left out of place', await week.locator('.cw-row').evaluateAll(els => els.every(e => !e.style.transform && !('lifted' in e.dataset))))
  ok('and no sheet opened', !await sheet.count())
  await page.waitForTimeout(300)
  await slide(grip('Barbell Bench Press'), -500)
  await finger('touchEnd')
  is('dragged past the first, it is the first', await lifts(), order)
  await page.waitForTimeout(300)
  await slide(grip('Plank'), 10)
  await finger('touchEnd')
  is('a small slip moves nothing', await lifts(), order)

  // ---- The page scrolls from anywhere else on the row
  await page.evaluate(() => scrollTo(0, 0))
  await slide(row('Back Squat').locator('.cw-lift'), -120)
  await finger('touchEnd')
  ok('off the handle the page scrolls', await page.evaluate(() => scrollY) > 50, `${await page.evaluate(() => scrollY)} px`)
  is('and the order stays', await lifts(), order)

  // ---- Without dragging: the arrow keys on a handle, and a tap on it opens the buttons
  await grip('Plank').focus()
  await page.keyboard.press('ArrowDown')
  is('the down key moves it down', await lifts(), ['Barbell Bench Press', 'Back Squat', 'Plank', curl])
  ok('its handle keeps the focus', await grip('Plank').evaluate(e => e === document.activeElement))
  await page.keyboard.press('ArrowUp')
  is('the up key moves it back', await lifts(), order)
  await grip('Plank').tap()
  await press('Move up', sheet)
  is('the buttons say the new place', await sheet.getByRole('status').innerText(), 'Exercise 1 of 4')
  await press('Move down', sheet)
  await press('Close', sheet)
  await closed()
  is('and do the same as dragging', await lifts(), order)
  await open('Plank')
  await press('Remove from Workout', sheet)
  await closed()
  is('an exercise is removed', await lifts(), order.filter(n => n !== 'Plank'))
  ok('and its muscle goes', !(await works()).split('. Helps')[0].includes('Core'), await works())
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  const gap = await page.locator('.cw-undo').evaluate(e => e.getBoundingClientRect().top
    - document.querySelector('.plan-more > :last-child').getBoundingClientRect().bottom)
  ok('the offer covers nothing at the end of the page', gap >= 0, `${gap} px`)
  await press('Undo')
  is('a removal can be undone, in its place', await lifts(), order)
  is('and the offer goes', await button('Undo').count(), 0)
  const built = (await saved()).custom.days[3]
  await page.reload()
  await tiles.first().waitFor()
  await pick('Thu')
  is('the built day is saved', [await lifts(), (await saved()).custom.days[3]], [order, built])

  // ---- Missing gear: marked, a swap offered, and it can be kept
  await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('workstep-v1'))
    state.profile.equipment = ['Dumbbell']
    localStorage.setItem('workstep-v1', JSON.stringify(state))
  })
  await page.reload()
  await tiles.first().waitFor()
  await pick('Thu')
  const squat = week.locator('.cw-lift').nth(2)
  ok('it is marked', (await squat.innerText()).includes('Needs gear you don’t have'))
  await squat.click()
  await page.waitForTimeout(500)
  await axe(page, 'the swap offer')
  await press('Keep it', sheet)
  await closed()
  is('it can be kept', await lifts(), order)
  await squat.click()
  await press(/^Swap to /, sheet)
  await press('Close', sheet)
  await closed()
  const swapped = (await lifts())[2]
  ok('or swapped for one that fits, with the same sets and reps', swapped !== 'Back Squat' && (await doses())[2] === '2 × 5'
    && !(await squat.innerText()).includes('Needs gear'), `${swapped}, ${(await doses())[2]}`)
  await axe(page, 'a built day')

  // ---- A full day says so
  const rows = sheet.locator('.plan-lib .k-row')
  const many = async () => (await saved()).custom.days[3].exercises.length
  await press('Add exercise')
  await press(/^Show all \d+ exercises$/, sheet)
  for (let i = 0; i < 40 && await many() < 15; i++) await rows.nth(i).click()
  is('at fifteen the library says so', await sheet.locator('.cw-said').innerText(), 'Thursday is full: 15 exercises is the most a day holds. Remove one to add another.')
  await rows.last().click()
  is('and adds no more', await many(), 15)
  await press('Close', sheet)
  await closed()
  is('and so does the day', await week.locator('.plan-picked .cw-limit').innerText(), '15 exercises, the most a day holds.')
  await press('Auto')
  is('Auto has no Add, and the tabs keep their width', [await button('Add exercise').count(), await page.locator('nav[aria-label="Main"]').evaluate(e => getComputedStyle(e).right)], [0, '10px'])

  // ---- Starting empty
  const fresh = await regular('plan')
  await press('Custom', fresh)
  await press('Start empty', fresh)
  const blank = fresh.locator('section[aria-label="Your week"]')
  await blank.locator('.plan-day').first().waitFor()
  is('an empty week is seven rest days', await blank.locator('.plan-name').allInnerTexts(), Array(7).fill('Rest'))
  is('with no sets, and no body to put them on', [await blank.locator('.cw-note').innerText(), await blank.locator('.plan-map').count()], ['No sets for any muscle yet.', 0])
}
