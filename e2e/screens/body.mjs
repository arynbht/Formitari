import { gear, heading, tabs } from './shared.mjs'

export default {
  route: '/?demo#body',
  ready: page => heading(page, /Body|Weight/i),
  main: page => page.getByRole('button', { name: 'Log weigh-in' }),
  names: [
    ['button Log weigh-in', p => p.getByRole('button', { name: 'Log weigh-in' }), 1, 1],
    ['button Start this plan', p => p.getByRole('button', { name: 'Start this plan' }), 0, 1],
    ['heading with settings (none)', p => p.getByRole('heading', { name: /settings/i }), 0, 0],
    ...tabs, gear,
  ],
}
