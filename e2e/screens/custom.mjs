import { gear, heading, press, tabs } from './shared.mjs'

const custom = page => press(page, 'Custom', true)
const filled = async page => { await custom(page); await press(page, 'Start from my Auto week') }
/** A day that has a workout, picked. */
const workout = async page => {
  await filled(page)
  await page.getByRole('region', { name: 'Your week' }).getByRole('button', { name: /min,/ }).first().click()
}
const lift = async page => { await workout(page); await page.locator('.cw-lift').first().click() }
const daySheet = async page => { await workout(page); await press(page, /day: .+\. Change$/) }

export default {
  route: '/?demo#plan',
  ready: async page => { await heading(page, 'Plan', true); await custom(page) },
  main: page => page.getByRole('button', { name: 'Start from my Auto week' }),
  parts: [
    ['week', workout],
    ['empty week', page => press(page, 'Start empty')],
    ['add', async page => { await workout(page); await press(page, 'Add exercise', true) }],
    ['exercise', lift],
    ['removed', async page => { await lift(page); await press(page, /^Remove from /) }],
    ['day', daySheet],
    ['clear', async page => { await daySheet(page); await press(page, 'Clear day', true) }],
    ['copy', async page => { await workout(page); await press(page, /^Copy .+ to other days$/) }],
  ],
  names: [
    ['heading Plan (exact)', p => p.getByRole('heading', { name: 'Plan', exact: true }), 1, 1],
    ['button Auto', p => p.getByRole('button', { name: 'Auto', exact: true }), 1, 1],
    ['button Custom', p => p.getByRole('button', { name: 'Custom', exact: true }), 1, 1],
    ...tabs, gear,
  ],
}
