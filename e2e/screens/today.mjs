import { gear, heading, inSheet, press, tabs } from './shared.mjs'

// Nothing on the chart may lie on anything else: not the numbers, not the lifts beside the body.
async function pickTime(page, time) {
  await press(page, /^Time:/)
  await page.locator('dialog.sheet[open]').getByRole('button', { name: time }).click()
  await page.waitForTimeout(400)
  const clashes = await page.evaluate(() => {
    const boxes = [...document.querySelectorAll('.td-badge, .td-call .td-row-main, .td-item .td-row-main')].map(el => [el.textContent.slice(0, 24), el.getBoundingClientRect()])
    return boxes.flatMap(([a, p], i) => boxes.slice(i + 1)
      .filter(([, q]) => p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1)
      .map(([b]) => `${a} on ${b}`))
  })
  if (clashes.length) throw new Error(`overlap: ${clashes.join('; ')}`)
}

// The room the drawing leaves goes to the exercises.
async function longDay(page) {
  await pickTime(page, '90 min')
  if (page.viewportSize().height !== 664) return
  const n = await page.evaluate(() => {
    const floor = document.querySelector('.dock').getBoundingClientRect().top
    return [...document.querySelectorAll('.td-item')].filter(li => li.getBoundingClientRect().bottom <= floor).length
  })
  if (n < 4) throw new Error(`only ${n} of a long day's exercises in view`)
}

export default {
  route: '/?demo',
  async ready(page) {
    // On a stretch day Today opens on Stretch; this screen is the lifting day.
    await press(page, /^Session:/)
    await page.getByRole('group', { name: 'Session' }).getByRole('button', { name: 'Lift', exact: true }).click()
    await heading(page, /Upper|Lower|Push|Pull|Legs/)
  },
  main: page => page.locator('.td-start'),
  // A short session has few enough lifts to sit around the body; a long one is numbered under it.
  parts: [
    ['around the body', page => pickTime(page, '30 min')],
    ['numbered', longDay],
    ['why', page => page.locator('.ex-row').first().click()],
  ],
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
