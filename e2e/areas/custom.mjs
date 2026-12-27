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

  // ---- Starting empty
  const fresh = await regular('plan')
  await press('Custom', fresh)
  await press('Start empty', fresh)
  const blank = fresh.locator('section[aria-label="Your week"]')
  await blank.locator('.plan-day').first().waitFor()
  is('an empty week is seven rest days', await blank.locator('.plan-name').allInnerTexts(), Array(7).fill('Rest'))
  is('with no sets, and no body to put them on', [await blank.locator('.cw-note').innerText(), await blank.locator('.plan-map').count()], ['No sets for any muscle yet.', 0])
}
