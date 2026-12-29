// Setup: every step and every choice, going back without losing an answer, and the plan it ends on.
import { readFileSync, readdirSync } from 'node:fs'

export const complete = true
/** The stretch days button is named by the days it holds, so one control has many names. */
export const same = [/^button "Stretch days:/]

const data = new URL('../../src/data/', import.meta.url)
// Read from the source: Node can't import the app's TypeScript on every machine.
const equipmentOf = Object.fromEntries(readdirSync(data).filter(f => /^exercises.*\.ts$/.test(f))
  .flatMap(f => [...readFileSync(new URL(f, data), 'utf8').matchAll(/\['([a-z0-9-]+)', (?:'[^']+'|"[^"]+"), '[^']+', \[[^\]]*\], '([BDMCKW])'/g)].map(m => [m[1], m[2]])))

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const SPOTS = ['Hips', 'Hamstrings', 'Lower back', 'Upper back', 'Shoulders', 'Chest', 'Neck', 'Glutes', 'Inner thighs', 'Quads', 'Calves', 'Ankles', 'Wrists']
const GEAR = ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box']

export default async function setup({ open, ok, axe }) {
  /** A new phone on setup. Only controls on setup count here: Today belongs to its own area. */
  const phone = async () => {
    const page = await open('/?noauth')
    await page.context().addInitScript(() => {
      const tell = window.__control
      window.__control = (...args) => document.querySelector('.onboard:not(.welcome)') ? tell(...args) : undefined
    })
    await page.reload()
    await page.getByRole('heading', { name: 'Set up Formitari' }).waitFor()
    return page
  }
  const page = await phone()
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' })
  const press = name => button(name).click()
  const next = () => press('Continue')
  const back = () => press('Back')
  const on = async name => await button(name).getAttribute('aria-pressed') === 'true'
  const picked = group => page.getByRole('group', { name: group }).locator('[aria-pressed="true"]').allInnerTexts()
  const title = () => page.getByRole('heading', { level: 1 }).innerText()
  const is = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got) === JSON.stringify(want) ? '' : `${JSON.stringify(got)} instead of ${JSON.stringify(want)}`)
  /** Picks each choice in turn and checks it is then the only one picked. */
  const each = async (group, names) => {
    for (const name of names) {
      await press(name)
      const chosen = await picked(group)
      ok(`${group}: ${name.source ?? name} can be picked`, chosen.length === 1 && await on(name))
    }
  }
  // Stretch days and bodyweight sit one tap away, in sheets.
  const openStretch = () => press(/^Stretch days:/)
  const openWeight = () => press(/^You weigh/)
  const close = async () => {
    await press('Close')
    await page.getByRole('dialog').waitFor({ state: 'hidden' })
  }
  /** However a sheet closes, the focus goes back to what opened it. */
  const handsBack = async (sheet, opener) => {
    for (const [how, shut] of [['Escape', () => page.keyboard.press('Escape')], ['Close', () => press('Close')]]) {
      await button(opener).press('Enter')
      await page.getByRole('dialog').waitFor()
      await shut()
      await page.getByRole('dialog').waitFor({ state: 'hidden' })
      await page.waitForTimeout(100)
      const now = await page.evaluate(() => document.activeElement.tagName + ' ' + document.activeElement.textContent.slice(0, 60))
      ok(`${sheet}: ${how} gives the focus back to what opened it`, await button(opener).evaluate(b => b === document.activeElement), now)
    }
  }
  /** The stretch days picked, read from their sheet. */
  const stretch = async () => {
    const shut = !await page.getByRole('dialog').isVisible()
    if (shut) await openStretch()
    const days = await picked('Stretch days')
    if (shut) await close()
    return days
  }
  const along = async (step, want) => ok(`${step}: says how far along it is`, await page.getByText(want, { exact: true }).isVisible(), want)

  // ---- The goal
  await along('goal', '1 of 4')
  const name = page.getByRole('textbox', { name: /name/i })
  await name.fill('Sam')
  await each('Goal', [/Build Muscle/, /Lose Fat/, /General Fitness/, /Get Stronger/])
  await openWeight()
  await each('Units', ['Kilograms', 'Pounds'])
  const pounds = page.getByRole('textbox', { name: 'Bodyweight in lb' })
  await pounds.fill('180'); await pounds.press('Enter')
  await press('Kilograms')
  const weight = page.getByRole('textbox', { name: 'Bodyweight in kg' })
  is('a weight typed in pounds shows in kilograms', await weight.inputValue(), '81.5')
  await weight.fill('82'); await weight.press('Enter')
  await axe(page, 'units and bodyweight')
  await close()
  ok('the step says the bodyweight', await button('You weigh 82 kg').isVisible())
  await handsBack('units and bodyweight', /^You weigh/)
  await openWeight(); await weight.fill('83'); await page.keyboard.press('Escape')
  ok('a weight still being typed is kept when the sheet closes', await button('You weigh 83 kg').isVisible())
  await openWeight(); await weight.fill('82'); await close()
  await axe(page, 'goal')
  await next()

  // ---- Experience
  is('the second step asks about experience', await title(), 'How much have you lifted?')
  await along('experience', '2 of 4')
  await each('Experience', [/Beginner/, /Advanced/, /Intermediate/])
  await next()

  // ---- Schedule
  is('the third step asks about the week', await title(), 'How often can you train?')
  await along('schedule', '3 of 4')
  for (const [days, suggested] of [[2, ['Tue', 'Fri']], [5, ['Thu', 'Sun']], [6, ['Sun']], [3, ['Tue', 'Sat']], [4, ['Wed', 'Sat']]]) {
    await press(String(days))
    await openStretch()
    is(`${days} days a week suggests its stretch days`, await stretch(), suggested)
    const lifting = await page.getByRole('button', { name: /, lifting day$/ }).count()
    is(`${days} days a week locks that many lifting days`, lifting, days)
    await close()
  }
  await each('Session length', ['20 min', '30 min', '60 min', '75 min', '90 min', '45 min'])
  await press('3')
  await openStretch()
  await press('Thu')
  is('Thu can be a stretch day', await stretch(), ['Tue', 'Thu', 'Sat'])
  await press('Thu')
  await close()
  // With 2 lifting days (Mon, Thu), every other day can be a stretch day.
  await press('2')
  await openStretch()
  await press('Tue'); await press('Fri')
  for (const day of DAYS.filter(d => d !== 'Mon' && d !== 'Thu')) {
    await press(day)
    is(`${day} can be a stretch day`, await stretch(), [day])
    await press(day)
  }
  await press('Tue'); await press('Wed'); await press('Sun')
  ok('a fourth stretch day is refused', await button('Fri').isDisabled())
  ok('the stretch day limit is announced', await page.getByRole('status').filter({ hasText: 'That’s 3, the most.' }).isVisible())
  await axe(page, 'stretch days')
  await close()
  await handsBack('stretch days', /^Stretch days:/)
  await press('4')
  is('days picked by hand stay, except one that became a lifting day', await stretch(), ['Wed', 'Sun'])
  await axe(page, 'schedule')
  await next()

  // ---- Gear
  is('the fourth step asks about gear', await title(), 'What can you train with?')
  await along('gear', '4 of 4')
  const gear = async () => {
    const chosen = []
    for (const g of GEAR) if (await on(g)) chosen.push(g)
    return chosen
  }
  await press('Bodyweight only')
  is('the bodyweight preset clears all gear', await gear(), [])
  await press('Home dumbbells')
  is('the home preset leaves dumbbells only', await gear(), ['Dumbbell'])
  await press('Full gym')
  is('the full gym preset ticks everything', await gear(), GEAR)
  for (const g of GEAR) {
    await press(g)
    ok(`${g} can be unticked`, !await on(g))
    await press(g)
    ok(`${g} can be ticked again`, await on(g))
  }
  await press('Home dumbbells')
  await press('Bench')
  const owned = page.getByRole('textbox', { name: /Dumbbells you own/ })
  await owned.fill('20, 10, 30'); await owned.blur()
  await axe(page, 'gear')
  await press(/Training style and tight spots/)

  // ---- Training style
  is('the first optional step asks which gear comes first', await title(), 'Which gear comes first?')
  await along('training style', 'Optional 1 of 2')
  await each('Training style', [/^Any/, /^Free weights/, /^Bodyweight/, /^Dumbbells/])
  await next()

  // ---- Tight spots
  is('the last step asks about tight spots', await title(), 'Anything feel tight?')
  await along('tight spots', 'Optional 2 of 2')
  for (const spot of SPOTS) {
    await press(spot)
    ok(`${spot} can be picked`, await on(spot))
    await press(spot)
    ok(`${spot} can be cleared`, !await on(spot))
  }
  // The same spots can be tapped on the body.
  const onBody = spot => button(`${spot}, on the body`)
  for (const spot of SPOTS) {
    await onBody(spot).click()
    ok(`${spot} can be picked on the body`, await on(spot))
    await onBody(spot).click()
    ok(`${spot} can be cleared on the body`, !await on(spot))
  }
  const boxes = await Promise.all(SPOTS.map(spot => onBody(spot).boundingBox()))
  const touch = (a, b) => Math.abs(a.x - b.x) < a.width - 0.5 && Math.abs(a.y - b.y) < a.height - 0.5
  const overlaps = SPOTS.flatMap((spot, i) => SPOTS.filter((_, j) => j > i && touch(boxes[i], boxes[j])).map(other => `${spot} and ${other}`))
  ok('no two places on the body overlap', !overlaps.length, overlaps.join(', '))
  const spots = ['Hips', 'Upper back', 'Shoulders', 'Calves']
  for (const spot of spots) await press(spot)
  ok('a fifth tight spot is refused', await button('Neck').isDisabled() && await onBody('Neck').isDisabled())
  ok('the tight spot limit is announced', await page.getByRole('status').filter({ hasText: 'That’s 4, the most.' }).isVisible())
  await axe(page, 'tight spots')

  // ---- Back to the start and forward again, losing nothing
  const answers = async when => {
    is(`${when}: training style is kept`, (await picked('Training style')).map(t => t.split('\n')[0]), ['Dumbbells'])
    await back()
    is(`${when}: gear is kept`, await gear(), ['Dumbbell', 'Bench'])
    is(`${when}: dumbbells owned are kept`, await owned.inputValue(), '10, 20, 30')
    await back()
    is(`${when}: days per week are kept`, await picked('Days per week'), ['4'])
    is(`${when}: session length is kept`, await picked('Session length'), ['45 min'])
    is(`${when}: stretch days are kept`, await stretch(), ['Wed', 'Sun'])
    await back()
    is(`${when}: experience is kept`, (await picked('Experience')).map(t => t.split('\n')[0]), ['Intermediate'])
    await back()
    is(`${when}: name is kept`, await name.inputValue(), 'Sam')
    is(`${when}: goal is kept`, (await picked('Goal')).map(t => t.split('\n')[0]), ['Get Stronger'])
    await openWeight()
    is(`${when}: units are kept`, await picked('Units'), ['Kilograms'])
    is(`${when}: bodyweight is kept`, await weight.inputValue(), '82')
    await close()
  }
  await back()
  await answers('going back')
  await next(); await next(); await next()
  await press(/Training style and tight spots/)
  await next()
  is('going forward again keeps the tight spots', await picked('Tight spots'), spots)
  await back()
  await answers('a second time back')
  await next(); await next(); await next()
  await press(/Training style and tight spots/)
  await next()
  await press('Build my plan')

  // ---- Today, with a plan that fits the answers
  const stored = p => p.evaluate(() => JSON.parse(localStorage.getItem('workstep-v1')))
  /** Today's workout as it starts: the name on screen and the equipment letter of each exercise. */
  const start = async (p, stretchDays) => {
    await p.locator('nav[aria-label="Main"]').waitFor()
    const today = (new Date().getDay() + 6) % 7
    const session = p.getByRole('button', { name: /^Session:/ })
    is('today opens on the session the day calls for', await session.getAttribute('aria-label'), `Session: ${stretchDays.includes(today) ? 'Stretch' : 'Lift'}`)
    await session.click()
    await p.getByRole('group', { name: 'Session' }).getByRole('button', { name: 'Lift', exact: true }).click()
    const day = await p.getByRole('heading', { level: 1 }).innerText()
    const time = await p.getByRole('button', { name: /^Time:/ }).getAttribute('aria-label')
    const foot = await p.getByText(/^Day \d+ of \d+/).innerText()
    await p.getByRole('button', { name: /Start workout/ }).click()
    await p.getByRole('progressbar').waitFor()
    const { current } = await stored(p)
    return { day, time, foot, equipment: [...new Set(current.exercises.map(e => equipmentOf[e.exerciseId]))].sort() }
  }
  await page.locator('nav[aria-label="Main"]').waitFor()
  await page.reload()
  const { profile } = await stored(page)
  // A picked day that has since become a lifting day stays saved and has no effect.
  const inEffect = profile.stretchDays.filter(d => !profile.weekdays.includes(d))
  is('the saved plan holds every answer', [profile.name, profile.goal, profile.unit, profile.bodyweightKg, profile.experience, profile.daysPerWeek, profile.sessionMinutes, profile.weekdays, inEffect,profile.favor, profile.tightSpots],
    ['Sam', 'Get Stronger', 'kg', 82, 'Intermediate', 4, 45, [0, 1, 3, 4], [2, 6], 'dumbbells', ['Hip flexors', 'Thoracic spine', 'Shoulders', 'Calves']])
  is('the saved gear is what was ticked', [profile.equipment, profile.support, profile.dumbbells], [['Dumbbell', 'Bodyweight'], ['Bench'], [10, 20, 30]])
  const fits = await start(page, inEffect)
  is('today is the first of 4 days, 45 minutes long', [fits.day, fits.time, fits.foot.split(' · ')[0]], ['Upper A', 'Time: 45 min', 'Day 1 of 4'])
  ok('every exercise uses dumbbells or bodyweight', fits.equipment.length && fits.equipment.every(e => e === 'D' || e === 'W'), fits.equipment.join())

  // ---- Every main question answered, counting taps
  const quick = await phone()
  let taps = 0
  for (const choice of [/^Get Stronger/, 'Continue', /^Intermediate/, 'Continue', '4', '60 min', 'Continue', 'Full gym', 'Build my plan']) {
    await quick.getByRole('button', { name: choice, exact: typeof choice === 'string' }).click()
    taps++
  }
  await quick.locator('nav[aria-label="Main"]').waitFor()
  ok('setup finishes within 12 taps', taps <= 12, `${taps} taps`)
  ok('setup ends on the first day, ready to start', await quick.getByRole('button', { name: /^Start/ }).isVisible())

  // ---- The shortest way through: no name, no gear, no optional steps
  const bare = await phone()
  const tap = n => bare.getByRole('button', { name: n, exact: true }).click()
  await tap('Continue'); await tap('Continue')
  await tap('2')
  await tap('Continue')
  const dumbbells = bare.getByRole('textbox', { name: /Dumbbells you own \(lb/ })
  await dumbbells.fill('25, 15'); await dumbbells.blur()
  is('dumbbells can be listed in pounds', await dumbbells.inputValue(), '25, 15')
  await tap('Bodyweight only')
  await tap('Build my plan')
  await bare.locator('nav[aria-label="Main"]').waitFor()
  const plain = (await stored(bare)).profile
  is('untouched answers get their defaults', [plain.name, plain.goal, plain.unit, plain.experience, plain.sessionMinutes, plain.weekdays], ['Athlete', 'Build Muscle', 'lb', 'Beginner', 45, [0, 3]])
  is('choosing bodyweight only drops the listed dumbbells', plain.dumbbells, [])
  is('suggested stretch days are saved when left alone', plain.stretchDays, [1, 4])
  const two = await start(bare, plain.stretchDays)
  is('a 2-day plan starts on full body', [two.day, two.foot.split(' · ')[0]], ['Full Body A', 'Day 1 of 2'])
  is('a bodyweight plan asks for no equipment', two.equipment, ['W'])
}
