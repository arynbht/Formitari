import { gear, heading, press, tabs } from './shared.mjs'

export default {
  route: '/?demo#progress',
  ready: page => heading(page, 'Progress'),
  parts: [
    ['strength', page => press(page, 'Strength', true)],
    ['history', page => press(page, 'History', true)],
  ],
  beforeNames: page => press(page, 'History', true),
  names: [
    ['heading Progress', p => p.getByRole('heading', { name: 'Progress' }), 1, 1],
    ['text History (one)', p => p.getByText('History'), 1, 1],
    ['text /history/i (one)', p => p.getByText(/history/i), 1, 1],
    ['section History li', p => p.locator('section[aria-label="History"] li'), 3, Infinity],
    ...tabs, gear,
  ],
}
