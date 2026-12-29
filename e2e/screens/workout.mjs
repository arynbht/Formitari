const more = page => page.locator('.ss-more').first().click()
const finish = page => page.getByRole('button', { name: 'Finish', exact: true }).click()
const back = page => page.getByRole('button', { name: 'Back to sets' }).click()

/** Opens every folded exercise. */
async function openAll(page) {
  const folded = page.locator('.ss-open[aria-expanded="false"]')
  while (await folded.count()) await folded.first().click()
}

export default {
  route: '/?demo=session',
  target: 48,
  ready: page => page.getByRole('progressbar').first().waitFor(),
  main: page => page.locator('.set-go'),
  parts: [
    ['more', more],
    ['plates and why', async page => { await more(page); await page.locator('dialog.sheet[open] .ss-why').scrollIntoViewIfNeeded() }],
    ['reps in reserve', async page => { await more(page); await page.getByRole('group', { name: /reps in reserve$/ }).scrollIntoViewIfNeeded() }],
    ['next exercises open', openAll],
    ['wrap up', finish],
  ],
  beforeNames: openAll,
  names: [
    ['role progressbar', p => p.getByRole('progressbar'), 1, 1],
    ['text /\\d+\\/\\d+ sets/', p => p.getByText(/\d+\/\d+ sets/), 1, 1],
    ['button Complete set N', p => p.getByRole('button', { name: /^(Complete|Undo) set \d+/ }), 3, Infinity],
    ['button Undo set 1', p => p.getByRole('button', { name: 'Undo set 1' }), 1, Infinity],
    ['button Complete set 3', p => p.getByRole('button', { name: 'Complete set 3' }), 1, Infinity],
    ['label Set 1 weight', p => p.getByLabel('Set 1 weight'), 1, Infinity],
    ['label Set 1 reps', p => p.getByLabel('Set 1 reps'), 1, Infinity],
    ['label /^Note for/', p => p.getByLabel(/^Note for/), 1, Infinity],
    ['button Add set', p => p.getByRole('button', { name: 'Add set' }), 1, Infinity],
    ['button /^Swap /', p => p.getByRole('button', { name: /^Swap / }), 2, Infinity],
    ['button /^Skip /', p => p.getByRole('button', { name: /^Skip / }), 3, Infinity],
    ['button Save workout', p => p.getByRole('button', { name: 'Save workout' }), 1, 1, { before: finish, after: back }],
    ['h3 exercise names', p => p.locator('h3'), 2, Infinity],
    ['.check aria-pressed', p => p.locator('.check[aria-pressed]'), 3, Infinity],
    ['.check without aria-pressed', p => p.locator('.check:not([aria-pressed])'), 0, 0],
    // finishers only exist once a weight-loss plan is started, so the demo state has none
    ['.ss-drill input (finishers, optional)', p => p.locator('.ss-after .ss-drill input'), 0, Infinity],
  ],
}
