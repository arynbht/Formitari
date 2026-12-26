import { gear, heading, tabs } from './shared.mjs'

export default {
  route: '/?demo#progress',
  ready: page => heading(page, 'Progress'),
  names: [
    ['heading Progress', p => p.getByRole('heading', { name: 'Progress' }), 1, 1],
    ['text History (one)', p => p.getByText('History'), 1, 1],
    ['text /history/i (one)', p => p.getByText(/history/i), 1, 1],
    ['section History li', p => p.locator('section[aria-label="History"] li'), 3, Infinity],
    ...tabs, gear,
  ],
}
