import { heading } from './shared.mjs'

export default {
  route: '/',
  ready: page => heading(page, 'Know what to lift today'),
  main: page => page.getByRole('button', { name: 'Sign in', exact: true }),
  parts: [
    ['sign in', page => page.getByRole('button', { name: 'Sign in', exact: true }).click()],
    ['create account', page => page.getByRole('button', { name: 'Create account', exact: true }).click()],
  ],
  names: [
    ['heading Know what to lift today', p => p.getByRole('heading', { name: 'Know what to lift today' }), 1, 1],
    ['button Sign in', p => p.getByRole('button', { name: 'Sign in', exact: true }), 1, 1],
    ['button Create account', p => p.getByRole('button', { name: 'Create account', exact: true }), 1, 1],
  ],
}
