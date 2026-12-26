import { heading } from './shared.mjs'

export default {
  route: '/?noauth',
  ready: page => heading(page, 'Set up WorkStep'),
  main: page => page.getByRole('button', { name: 'Continue' }),
  names: [
    ['heading Set up WorkStep', p => p.getByRole('heading', { name: 'Set up WorkStep' }), 1, 1],
    ['textbox /name/i', p => p.getByRole('textbox', { name: /name/i }), 1, 1],
    ['button /Get Stronger/', p => p.getByRole('button', { name: /Get Stronger/ }), 1, 1],
    ['button Continue', p => p.getByRole('button', { name: 'Continue' }), 1, 1],
  ],
}
