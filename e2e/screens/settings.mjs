import { heading, press, tabs } from './shared.mjs'

/** A name on a section's own page: open it, count, go back to the list. */
const within = name => ({ before: page => press(page, new RegExp(`^${name}`)), after: page => press(page, 'Back', true) })

export default {
  route: '/?demo#settings',
  ready: page => heading(page, 'Settings'),
  parts: ['Training', 'Schedule', 'Tight spots', 'Gear', 'Units and body', 'Reminders', 'Account', 'Cloud sync', 'Your data', 'Danger zone']
    .map(name => [name, page => press(page, new RegExp(`^${name}`))]),
  extra: async (page, line) => {
    const cut = await page.locator('.st-group .k-row-meta').evaluateAll(all => all.filter(el => el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight + 1).map(el => el.textContent))
    line('every value in the list is readable in full', !cut.length, cut.join('; '))
  },
  names: [
    ['heading Settings', p => p.getByRole('heading', { name: 'Settings' }), 1, 1],
    ['button /Download calendar reminders/', p => p.getByRole('button', { name: /Download calendar reminders/ }), 1, 1, within('Reminders')],
    ['label /Sync key/', p => p.getByLabel(/Sync key/), 1, 1, within('Cloud sync')],
    ['button Connect', p => p.getByRole('button', { name: 'Connect' }), 1, 1, within('Cloud sync')],
    ['input[type=file][accept*=csv]', p => p.locator('input[type=file][accept*=csv]'), 1, 1, within('Your data')],
    ['button Back', p => p.getByRole('button', { name: 'Back', exact: true }), 1, 1],
    ...tabs,
  ],
}
