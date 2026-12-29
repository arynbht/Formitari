import { gear, heading, tabs } from './shared.mjs'

const view = name => page => page.getByRole('group', { name: 'Plan view' }).getByRole('button', { name, exact: true }).click()
const exercises = view('Exercises')
const onExercises = { before: exercises, after: view('Week') }

export default {
  route: '/?demo#plan',
  ready: page => heading(page, 'Plan', true),
  parts: [
    ['day', page => page.locator('.plan-day').nth(1).click()],
    ['split', page => page.getByRole('button', { name: /^Split and weekdays:/ }).click()],
    ['exercises', exercises],
    ['exercise', async page => { await exercises(page); await page.locator('section[aria-label="Exercise library"] li button').first().click() }],
  ],
  names: [
    ['heading Plan (exact)', p => p.getByRole('heading', { name: 'Plan', exact: true }), 1, 1],
    ['button Show all', p => p.getByRole('button', { name: 'Show all' }), 1, 1, onExercises],
    ['section Exercise library', p => p.locator('section[aria-label="Exercise library"]'), 1, 1, onExercises],
    ['button split and weekdays (pill)', p => p.getByRole('button', { name: /^Split and weekdays:/ }), 1, 1],
    ['heading with progress (none)', p => p.getByRole('heading', { name: /progress/i }), 0, 0],
    ...tabs, gear,
  ],
}
