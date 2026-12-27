// Body: weigh-ins, the trend, and the weight-loss plan from start to stop. This is the example
// for the other areas: each step does what a person would, then checks what it led to, and
// what should last is checked again after a reload.
export const complete = true
/** One of these stands for the rest: they are the same kind of row or choice. */
export const same = [/^button "Delete weigh-in/]

/** Whether all of it is on the screen with nothing over it, without scrolling. */
const inView = locator => locator.evaluate(el => {
  const b = el.getBoundingClientRect()
  return b.width > 0 && [b.top + 2, b.bottom - 2].every(y => el.contains(document.elementFromPoint(b.left + b.width / 2, y)))
})

export default async function body({ regular, ok, axe }) {
  const bodyLog = [1, 2, 3].map(n => ({ date: new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10), kg: 80 + n / 5 }))
  const page = await regular('body', { bodyLog })
  const press = name => page.getByRole('button', { name, exact: typeof name === 'string' }).click()
  const view = name => page.getByRole('group', { name: 'Body view' }).getByRole('button', { name, exact: true }).click()
  const field = name => page.getByRole('textbox', { name }).or(page.getByRole('spinbutton', { name })).first()
  const set = async (name, value) => { await field(name).fill(String(value)); await field(name).press('Enter') }
  const list = page.locator('section[aria-label="Weigh-ins"] li')
  const plan = page.locator('section[aria-label="Weight-loss plan"]')
  const fact = name => plan.locator('.facts > div', { hasText: name }).locator('dd').innerText()
  const start = page.getByRole('button', { name: 'Start this plan' })
  const asked = page.locator('dialog.sheet[open]')

  // ---- Weigh-ins
  const weight = field(/^Weight in/)
  await list.first().waitFor()
  for (const [width, height] of [[390, 664], [360, 640]]) {
    await page.setViewportSize({ width, height })
    const seen = []
    for (const part of [weight, page.getByRole('button', { name: /^Less weight/ }), page.getByRole('button', { name: /^More weight/ }), page.getByRole('button', { name: 'Log weigh-in' }), page.locator('section[aria-label="Weigh-ins"] figcaption')]) seen.push(await inView(part))
    ok(`the number, its steppers, Log weigh-in and the start of the trend show without scrolling @${width}x${height}`, seen.every(Boolean), seen.join())
  }
  await page.setViewportSize({ width: 390, height: 664 })
  await set(/^Weight in/, 180)
  await press(/^More weight/)
  ok('plus adds one step', await weight.inputValue() === '180.2', await weight.inputValue())
  await press(/^Less weight/); await press(/^Less weight/)
  ok('minus takes one step off', await weight.inputValue() === '179.8', await weight.inputValue())
  await press('Add waist')
  await set(/^Waist in/, 34)
  await press('Done')
  await press('Waist 34 in')
  ok('the waist typed is there to change', await field(/^Waist in/).inputValue() === '34')
  await press('Done')
  await press('Log weigh-in')
  const logged = async () => (await list.first().innerText()).replace(/\s+/g, ' ')
  ok('a weigh-in with a waist is in the list', await list.count() === 4 && /34\.0 in waist/.test(await logged()), await logged())
  ok('the list shows the weight that was logged', /179\.8 lb/.test(await logged()), await logged())
  await page.reload()
  ok('the weigh-in is still there after a reload', /34\.0 in waist/.test(await logged()), await logged())
  ok('the trend is drawn', await page.getByRole('img', { name: /Body weight/ }).count() === 1)
  await list.first().getByRole('button', { name: /^Delete weigh-in/ }).click()
  await page.reload()
  await list.first().waitFor()
  ok('a deleted weigh-in stays deleted', await list.count() === 3 && !/waist/.test((await list.allInnerTexts()).join()))
  await press('Add waist')
  await asked.getByRole('button', { name: 'Close' }).click()

  // ---- The weight-loss plan
  await view('Plan')
  await press('Male'); await press('Female')
  await set('Height', 66)
  await plan.getByRole('combobox').selectOption('moderate')
  await set('Age', 15)
  ok('it refuses anyone under 18', await start.isDisabled())
  await set('Age', 35)
  await set('Target weight', 160)
  for (const pace of ['0.25%', '0.75%', '1%', '0.5%']) {
    await press(pace)
    ok(`pace ${pace} can be picked`, await page.getByRole('button', { name: pace, exact: true }).getAttribute('aria-pressed') === 'true')
  }
  // Each field, brought to where the browser puts a focused one, has nothing over it, and nothing on Plan floats.
  const covered = []
  for (const input of await plan.locator('input, select').all()) {
    await input.focus()
    if (!await inView(input)) covered.push(await input.getAttribute('aria-label') ?? 'Activity')
  }
  const floating = await plan.locator('*').evaluateAll(els => els.filter(el => ['fixed', 'sticky'].includes(getComputedStyle(el).position)).length)
  ok('no field is covered by the preview or a button', !covered.length && !floating, `${covered.join()} ${floating}`)
  await view('Weight'); await view('Plan')
  ok('what was typed is still there after looking at Weight', await field('Age').inputValue() === '35')
  await press('Start this plan')
  await plan.getByText('kcal / day').waitFor()
  const clear = await plan.locator('.body-facts > div:first-child dd').evaluate(dd => {
    // The lowest ink of the number, comma included, and the top of the words under it.
    const { fontWeight, fontSize, fontFamily } = getComputedStyle(dd), ctx = document.createElement('canvas').getContext('2d')
    ctx.font = `${fontWeight} ${fontSize} ${fontFamily}`
    const number = document.createRange(); number.selectNode(dd.firstChild)
    const m = ctx.measureText(dd.firstChild.textContent), base = number.getBoundingClientRect().top + m.fontBoundingBoxAscent
    return dd.querySelector('small').getBoundingClientRect().top - (base + m.actualBoundingBoxDescent)
  })
  ok('the calories’ comma stays clear of the words under it', clear >= 2, `${clear.toFixed(1)} px`)
  const calories = await fact('Eat about')
  await page.reload()
  await view('Plan')
  ok('the plan is still there after a reload', await fact('Eat about') === calories, calories)
  await axe(page, 'with a plan')
  await press('Edit plan')
  await press('1%')
  await press('Start this plan')
  ok('a faster pace means fewer calories', parseInt((await fact('Eat about')).replace(/\D/g, '')) < parseInt(calories.replace(/\D/g, '')), `${calories} then ${await fact('Eat about')}`)
  await press('Stop plan')
  await asked.getByRole('button', { name: 'Keep plan' }).click()
  ok('stopping asks first, and the plan can be kept', await plan.getByText('kcal / day').isVisible())
  await press('Stop plan')
  await asked.getByRole('button', { name: 'Stop plan' }).click()
  await page.reload()
  await view('Plan')
  ok('stopping the plan offers a new one', await start.isVisible())
}
