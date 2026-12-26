import { heading, press, tabs } from './shared.mjs'

const within = name => ({ before: page => press(page, new RegExp(`^${name}`)) })

export default {
  route: '/?demo#settings',
  ready: page => heading(page, 'Settings'),
  parts: ['Training', 'Schedule', 'Tight spots', 'Gear', 'Units and body', 'Reminders', 'Account', 'Cloud sync', 'Your data', 'Danger zone']
    .map(name => [name, page => press(page, new RegExp(`^${name}`))]),
  names: [
    ['heading Settings', p => p.getByRole('heading', { name: 'Settings' }), 1, 1],
    ['button /Download calendar reminders/', p => p.getByRole('button', { name: /Download calendar reminders/ }), 1, 1, within('Reminders')],
    ['label /Sync key/', p => p.getByLabel(/Sync key/), 1, 1, within('Cloud sync')],
    ['button Connect', p => p.getByRole('button', { name: 'Connect' }), 1, 1],
    ['input[type=file][accept*=csv]', p => p.locator('input[type=file][accept*=csv]'), 1, 1],
    ['button Back', p => p.getByRole('button', { name: 'Back', exact: true }), 1, 1],
    ...tabs,
  ],
}
