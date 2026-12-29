import { gear, heading, press, tabs } from './shared.mjs'

const toPlan = page => page.getByRole('group', { name: 'Body view' }).getByRole('button', { name: 'Plan', exact: true }).click()
const start = page => page.getByRole('button', { name: 'Start this plan' })
const running = async page => { await toPlan(page); await start(page).click() }

export default {
  route: '/?demo#body',
  ready: page => heading(page, /Body|Weight/i),
  main: page => page.getByRole('button', { name: 'Log weigh-in' }),
  names: [
    ['button Log weigh-in', p => p.getByRole('button', { name: 'Log weigh-in' }), 1, 1],
    ['button Start this plan on Weight (none)', start, 0, 0],
    ['heading with settings (none)', p => p.getByRole('heading', { name: /settings/i }), 0, 0],
    ...tabs, gear,
    ['button Start this plan on Plan', start, 1, 1, { before: toPlan }],
  ],
  parts: [
    ['plan', toPlan],
    ['waist sheet', page => press(page, 'Add waist', true)],
    ['running plan', running],
    ['stop sheet', async page => { await running(page); await press(page, 'Stop plan', true) }],
  ],
}
