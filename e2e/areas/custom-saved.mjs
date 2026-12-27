// Plan, Custom: keeping a day under a name, putting it into any weekday, renaming and deleting it.

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const lift = (exerciseId, sets, reps = 8) => ({ exerciseId, sets, reps })
const REST = { kind: 'rest' }

export default async function customSaved({ regular, ok, axe }) {
  const page = await regular('plan')
  const is = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got) === JSON.stringify(want) ? '' : `${JSON.stringify(got)} instead of ${JSON.stringify(want)}`)
  const button = (name, scope = page) => scope.getByRole('button', { name, exact: typeof name === 'string' })
  const press = (name, scope) => button(name, scope).click()
  const week = page.locator('section[aria-label="Your week"]')
  const tiles = week.locator('.plan-day')
  const names = () => tiles.locator('.plan-name').allInnerTexts()
  const custom = () => page.evaluate(() => JSON.parse(localStorage.getItem('workstep-v1')).profile.custom)
  const sheet = page.locator('dialog.sheet[open]')
  const closed = () => sheet.waitFor({ state: 'detached' })
  const list = sheet.locator('section[aria-label="Saved days"]')
  const kept = () => list.locator('.k-row-name').allInnerTexts()
  const field = sheet.getByRole('textbox', { name: 'Name' })
  // The sheet of a weekday, by its place from Monday.
  const open = async i => {
    await tiles.nth(i).click()
    await week.getByRole('button', { name: /day: .+\. Change$/ }).click()
  }
  const close = async () => { await press('Close', sheet); await closed() }

  // ---- A week saved before there were saved days
  const push = { kind: 'workout', name: 'Push', exercises: [lift('barbell-bench-press', 4, 6), lift('plank', 2, 40)] }
  const legs = { kind: 'workout', name: 'Legs', exercises: [lift('back-squat', 3, 5)] }
  await page.evaluate(custom => {
    const state = JSON.parse(localStorage.getItem('workstep-v1'))
    Object.assign(state.profile, { custom, follow: 'custom' })
    localStorage.setItem('workstep-v1', JSON.stringify(state))
  }, { days: [push, legs, REST, REST, REST, REST, REST], editedAt: 1 })
  await page.reload()
  await tiles.first().waitFor()
  is('a week without saved days opens', await names(), ['Push', 'Legs', 'Rest', 'Rest', 'Rest', 'Rest', 'Rest'])
  await open(2)
  is('a rest day with nothing saved offers neither', [await list.count(), await button('Save this day', sheet).count()], [0, 0])
  await close()

  // ---- Saving under a name
  await open(0)
  await press('Save this day', sheet)
  is('the day’s name is offered', await field.inputValue(), 'Push')
  await field.fill('  ')
  ok('a day is not saved without a name', await button('Save', sheet).isDisabled())
  await press('Cancel', sheet)
  is('cancelling saves nothing', (await custom()).saved, undefined)
  await press('Save this day', sheet)
  await field.fill('Heavy push')
  await press('Save', sheet)
  is('the day is saved under its name', await kept(), ['Heavy push'])
  is('and it says so', await sheet.getByRole('status').innerText(), 'Saved Heavy push.')
  ok('the change is stamped', (await custom()).editedAt > 1)
  await axe(page, 'the day sheet with a saved day')
  await close()

  // ---- Into any weekday
  for (let i = 0; i < DAYS.length; i++) {
    await open(i)
    await list.locator('button.k-row').click()
    // Monday and Tuesday already have a workout, which is asked about before it is given up.
    if (i === 1) {
      is('replacing exercises asks first', await sheet.getByRole('alert').innerText(), 'Change Tuesday? Legs and its 1 exercise will be removed from it.')
      is('and nothing has changed yet', (await names())[1], 'Legs')
    }
    if (i < 2) await press('Change day', sheet)
    await closed()
  }
  is('a saved day goes into every weekday', await names(), Array(7).fill('Heavy push'))
  const exercises = (await custom()).days.map(d => d.exercises)
  is('with its exercises, sets and reps', exercises, Array(7).fill(push.exercises))

  // ---- Renaming
  await open(3)
  await press('Rename or delete Heavy push', sheet)
  await field.fill('Bench day')
  await field.press('Enter')
  is('a saved day is renamed', await kept(), ['Bench day'])
  is('and the weekdays keep the name they have', await names(), Array(7).fill('Heavy push'))
  await close()
  await page.reload()
  await tiles.first().waitFor()
  await open(3)
  is('it is still there after a reload', await kept(), ['Bench day'])

  // ---- Deleting asks first
  await press('Rename or delete Bench day', sheet)
  await press('Delete', sheet)
  is('deleting asks first', await sheet.getByRole('alert').innerText(), 'Delete Bench day from your saved days? Weekdays that have it keep it.')
  await axe(page, 'the question before deleting')
  await press('Keep it', sheet)
  is('and keeping it keeps it', (await custom()).saved.map(s => s.name), ['Bench day'])
  await press('Delete', sheet)
  await press('Delete saved day', sheet)
  is('a saved day is deleted', [await list.count(), (await custom()).saved], [0, []])
  is('and the week stays', await names(), Array(7).fill('Heavy push'))
  await close()
}
