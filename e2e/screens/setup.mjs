import { heading } from './shared.mjs'

const press = (page, name) => page.getByRole('button', { name }).click()
const forward = async (page, steps) => {
  for (let i = 0; i < steps; i++) await press(page, 'Continue')
}

export default {
  route: '/?noauth',
  ready: page => heading(page, 'Set up Formitari'),
  main: page => page.getByRole('button', { name: 'Continue' }),
  names: [
    ['heading Set up Formitari', p => p.getByRole('heading', { name: 'Set up Formitari' }), 1, 1],
    ['textbox /name/i', p => p.getByRole('textbox', { name: /name/i }), 1, 1],
    ['button /Get Stronger/', p => p.getByRole('button', { name: /Get Stronger/ }), 1, 1],
    ['button Continue', p => p.getByRole('button', { name: 'Continue' }), 1, 1],
  ],
  parts: [
    ['weight', p => press(p, /^You weigh/)],
    ['schedule', p => forward(p, 2)],
    ['stretch', async p => { await forward(p, 2); await press(p, /^Stretch days:/) }],
    ['gear', p => forward(p, 3)],
    ['tight', async p => { await forward(p, 3); await press(p, /Training style and tight spots/); await forward(p, 1) }],
  ],
}
