import { gear, heading, inSheet, press, tabs } from './shared.mjs'

export default {
  route: '/?demo',
  async ready(page) {
    // On a stretch day Today opens on Stretch; this screen is the lifting day.
    await press(page, /^Session:/)
    await page.getByRole('group', { name: 'Session' }).getByRole('button', { name: 'Lift', exact: true }).click()
    await heading(page, /Upper|Lower|Push|Pull|Legs/)
  },
  main: page => page.locator('.td-start'),
  async extra(page, line, height) {
    const least = height >= 664 ? 3 : 2
    const n = await page.evaluate(() => {
      const floor = document.querySelector('.dock')?.getBoundingClientRect().top ?? 0
      return [...document.querySelectorAll('section[aria-label="Today\'s exercises"] > ul > li')]
        .filter(li => { const b = li.getBoundingClientRect(); return b.height > 0 && b.top >= 0 && b.bottom <= floor + 0.5 }).length
    })
    line(`${least} exercises on the first screen`, n >= least, `${n} shown`)
  },
  names: [
    ['heading day name', p => p.getByRole('heading', { name: /Upper|Lower|Push|Pull|Legs/ }), 1, Infinity],
    ['button /Start workout/', p => p.getByRole('button', { name: /Start workout/ }), 1, 1],
    inSheet(/^Time:/, '30 min'),
    inSheet(/^Time:/, '45 min'),
    ['section Today\'s exercises', p => p.locator('section[aria-label="Today\'s exercises"]'), 1, 1],
    ['.ex-row in Today\'s exercises', p => p.locator('section[aria-label="Today\'s exercises"] .ex-row'), 3, Infinity],
    ['.ex-row', p => p.locator('.ex-row'), 3, Infinity],
    ...tabs, gear,
  ],
}
