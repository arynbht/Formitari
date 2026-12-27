import { heading } from './shared.mjs'

export default {
  route: '/#privacy',
  ready: page => heading(page, 'Privacy'),
  names: [
    ['heading Privacy', p => p.getByRole('heading', { name: 'Privacy' }), 1, 1],
    ['the draft mark', p => p.getByText('Draft, waiting for approval'), 1, 1],
    ['heading How to export it', p => p.getByRole('heading', { name: 'How to export it' }), 1, 1],
    ['heading How to delete it', p => p.getByRole('heading', { name: 'How to delete it' }), 1, 1],
    ['button Back', p => p.getByRole('button', { name: 'Back', exact: true }), 1, 1],
  ],
}
