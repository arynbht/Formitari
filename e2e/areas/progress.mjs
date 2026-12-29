// Progress: the weekly review, sets per muscle, the strength chart, strength by muscle, history
// and its details, records and the streak, all from a history whose numbers are known.
export const complete = true
/** A history row is one kind of row, whether it was lifting, stretching or a circuit. */
export const same = [/^button ".*· (# sets|# stretch|# of # stations)/]

const iso = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-')
const lb = kg => Math.round(kg / 0.45359237)
const e1rm = (kg, reps) => kg * (1 + reps / 30)

const NAMES = {
  'barbell-bench-press': 'Barbell Bench Press', 'back-squat': 'Back Squat', 'overhead-press': 'Overhead Press',
  'barbell-row': 'Barbell Row', 'barbell-curl': 'Barbell Curl', 'triceps-pushdown': 'Triceps Pushdown',
}
const lifted = (id, kg, reps, sets) => {
  const set = { weight: kg, reps }
  return { exerciseId: id, name: NAMES[id], role: 'compound', planned: Array(sets).fill(set), performed: Array(sets).fill({ ...set, done: true }), restSec: 90, basis: 'repeat', why: '' }
}

/** Newest first: today's lift, stretch and circuit, three lifts in each of the last three weeks, and one the week before. */
function past() {
  const now = new Date()
  const day = back => { const d = new Date(now); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - back); return iso(d) }
  const sinceMonday = (now.getDay() + 6) % 7
  const record = (id, back, name, more) => ({
    id, date: day(back), slotSeq: 0, name, status: 'completed', setup: 'home', minutes: 45, deload: false,
    startedAt: now.getTime() - back * 86_400_000 - 45 * 60_000, endedAt: now.getTime() - back * 86_400_000, exercises: [], ...more,
  })
  const extra = (id, name, kind) => ({ id, name, kind, seconds: 30, cue: '', done: true })
  const today = [
    record('circuit', 0, 'Circuit A', {
      kind: 'circuit', circuit: { stations: [{ exerciseId: 'push-up', name: 'Push-Up', group: 'push', weight: 0, cue: '' }], rounds: 2, work: 30, rest: 15, roundRest: 60 },
      extras: [extra('s1', 'Push-Up', 'station'), extra('s2', 'Push-Up', 'station')],
    }),
    record('stretch', 0, 'Stretch A', { kind: 'mobility', extras: [extra('check-hips', 'Hip opener', 'mobility'), extra('check-calves', 'Calf reach', 'mobility')] }),
    record('newest', 0, 'Newest Day', {
      feedback: 'too-much', exercises: [
        lifted('barbell-bench-press', 60, 8, 3), lifted('back-squat', 80, 5, 2), lifted('overhead-press', 40, 8, 2),
        lifted('barbell-row', 50, 8, 2), lifted('barbell-curl', 25, 10, 2), lifted('triceps-pushdown', 20, 12, 2),
      ],
    }),
  ]
  // Bench goes up every session but the last one before today, which repeats the one before it.
  const bench = [55, 55, 52.5, 50, 48, 46, 44, 42, 41]
  const weeks = bench.map((kg, i) => {
    const week = 1 + Math.floor(i / 3), weekday = 2 - (i % 3)
    return record(`week${i}`, sinceMonday + 7 * week - weekday, `Week Day ${i}`, {
      exercises: [lifted('barbell-bench-press', kg, 8, 3), ...(i === 0 ? [lifted('back-squat', 80, 5, 2)] : [])],
    })
  })
  const first = record('first', sinceMonday + 28, 'First Day', { exercises: [lifted('barbell-bench-press', 40, 8, 3)] })
  return { history: [...today, ...weeks, first], day, sinceMonday }
}

export default async function progress({ base, errors, regular, ok, axe }) {
  const { history, day, sinceMonday } = past()
  const page = await regular('progress', { history })
  const is = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got) === JSON.stringify(want) ? '' : `${JSON.stringify(got)} instead of ${JSON.stringify(want)}`)
  const press = name => page.getByRole('button', { name, exact: typeof name === 'string' }).click()
  const section = name => page.locator(`section[aria-label="${name}"]`)
  const flat = async locator => (await locator.innerText()).replace(/\s+/g, ' ')

  /** Whether all of it shows above the tab bar with the screen unscrolled. */
  const above = async (name, ...locators) => {
    const floor = (await page.locator('nav[aria-label="Main"]').boundingBox()).y
    const bottoms = await Promise.all(locators.map(async l => { const b = await l.boundingBox(); return b.y + b.height }))
    const scrolled = await page.evaluate(() => window.scrollY)
    ok(name, scrolled === 0 && Math.max(...bottoms) <= floor, `ends at ${Math.round(Math.max(...bottoms))}, tabs start at ${Math.round(floor)}, scrolled ${scrolled}`)
  }
  const view = async name => { await press(name); await page.evaluate(() => window.scrollTo(0, 0)) }

  // ---- The weekly review and the streak
  await above('the week shows its numbers and body map without scrolling', section('Weekly review').locator('.prog-nums'), section('Weekly volume').locator('.prog-map'))
  // The review counts lifting sessions from Monday; sets per muscle cover the last 7 days.
  const lifts = history.filter(h => !h.kind)
  const thisWeek = lifts.filter(h => h.date >= day(sinceMonday))
  const lastSeven = history.filter(h => h.date >= day(6))
  const setsIn = rs => rs.reduce((n, r) => n + r.exercises.reduce((m, e) => m + e.performed.length, 0), 0)
  const bestBench = before => Math.max(0, ...history.filter(h => h.date < before).flatMap(h => h.exercises).filter(e => e.exerciseId === 'barbell-bench-press').map(e => e.performed[0].weight))
  // Only the bench ever gets heavier.
  const records = thisWeek.filter(h => h.exercises.some(e => e.exerciseId === 'barbell-bench-press' && bestBench(h.date) > 0 && e.performed[0].weight > bestBench(h.date))).length
  const nums = () => section('Weekly review').locator('.prog-num').allInnerTexts()
  const counts = [thisWeek.length, setsIn(thisWeek), records].map(String)
  is('the weekly review counts sessions, sets and records', await nums(), counts)
  const average = setsIn(lifts.filter(h => h.date < day(sinceMonday) && h.date >= day(sinceMonday + 28))) / 4
  const compared = setsIn(thisWeek) >= average * 1.2
    ? `about ${Math.round((setsIn(thisWeek) / average - 1) * 100)}% above your 4-week average`
    : `Your 4-week average is ${Math.round(average)} sets a week.`
  const review = await flat(section('Weekly review'))
  ok('the week is compared with the 4-week average', review.includes(compared), review)
  ok('the streak counts the three full weeks before this one', review.includes('3-week streak (a week counts at 3+ sessions)'), review)

  // ---- Sets per muscle
  const volume = section('Weekly volume')
  is('every muscle has its sets beside the body', await volume.locator('.prog-vol').count(), 16)
  const sets = muscle => volume.locator('.prog-vol', { has: page.getByText(muscle, { exact: true }) }).locator('.prog-val').innerText()
  const done = id => lastSeven.flatMap(h => h.exercises).filter(e => e.exerciseId === id).reduce((n, e) => n + e.performed.length, 0)
  is('chest counts the bench sets of the last 7 days', await sets('Chest'), `${done('barbell-bench-press')} / 12`)
  is('a secondary muscle counts half', await sets('Core'), `${done('back-squat') / 2} / 6`)
  is('an untrained muscle shows none', await sets('Calves'), '0 / 12')
  const extra_ = volume.locator('.prog-vol', { has: page.locator('.prog-extra') })
  is('muscles without a target are marked extra', (await extra_.locator('.prog-muscle').allInnerTexts()).sort(), ['Abductors', 'Adductors', 'Forearms', 'Traps'])
  const shown = await extra_.locator('.prog-val').allInnerTexts()
  ok('an extra muscle shows no target to miss', shown.every(v => !v.includes('/')), shown.join(', '))
  await axe(page, 'the week')

  // ---- Strength by muscle
  await view('Strength')
  await above('the chart shows without scrolling', section('Strength over time').getByRole('img'))
  const strength = section('Strength by muscle').locator('li')
  is('strength by muscle starts with four', await strength.count(), 4)
  await press('Show all 6 muscles')
  const levels = (await strength.allInnerTexts()).map(t => t.replace(/\s+/g, ' '))
  is('show all lists every trained muscle', levels.map(t => t.split(' ')[0]).sort(), ['Back', 'Biceps', 'Chest', 'Quads', 'Shoulders', 'Triceps'])
  ok('each is rated by its best lift', levels.includes('Chest Barbell Bench Press Strong') && levels.includes('Quads Back Squat Solid'), levels.join('; '))
  await section('Strength by muscle').getByRole('button', { name: 'Show fewer' }).click()
  is('strength by muscle can be shortened again', await strength.count(), 4)

  // ---- The strength chart
  const over = section('Strength over time')
  const exercise = over.getByRole('combobox', { name: 'Exercise' })
  const chart = () => over.getByRole('img').getAttribute('aria-label')
  const line = (sessions, from, to) => `Estimated one-rep max over ${sessions} sessions, from ${lb(from)} to ${lb(to)} lb`
  is('the chart opens on the lift done most', [await exercise.inputValue(), await chart()], ['barbell-bench-press', line(11, e1rm(40, 8), e1rm(60, 8))])
  is('the best set and estimated max are given', await flat(over.locator('.prog-best')), `Best top set ${lb(60)} lb · estimated 1RM ${lb(e1rm(60, 8))} lb`)
  is('the chart names its line and unit', await over.locator('figcaption').innerText(), 'Estimated one-rep max, lb')
  await axe(page, 'strength')
  await exercise.selectOption('back-squat')
  is('the chart follows the chosen exercise', await chart(), line(2, e1rm(80, 5), e1rm(80, 5)))
  await exercise.selectOption('barbell-curl')
  ok('one session of a lift draws no line yet', await over.getByRole('img').count() === 0 && (await flat(over)).includes(`Estimated 1RM so far: ${lb(e1rm(25, 10))} lb`), await flat(over))

  // ---- History, its details and records
  const rows = section('History').locator('li')
  const row = name => rows.filter({ has: page.getByText(name, { exact: true }) })
  const details = name => row(name).locator('.ex-detail > span').allInnerTexts()
  const toggle = name => row(name).getByRole('button').click()
  await view('History')
  await above('five workouts show without scrolling', rows.nth(4))
  is('history starts with the newest five', await rows.locator('.ex-name').allInnerTexts(), ['Circuit A', 'Stretch A', 'Newest Day', 'Week Day 0', 'Week Day 1'])
  is('a row says when, how much and how long', await flat(row('Newest Day').locator('.ex-meta')), 'Today · 13 sets · 45 min')
  is('a record and hard feedback are tagged', await row('Newest Day').locator('.tag').allInnerTexts(), ['PR', 'Too much'])
  is('a session that only matched a best is not tagged', await row('Week Day 0').locator('.tag').count(), 0)
  is('a session that beat a best is tagged', await row('Week Day 1').locator('.tag').allInnerTexts(), ['PR'])
  await toggle('Newest Day')
  const lines = await details('Newest Day')
  is('a workout’s details list every set', [lines.length, lines[0]], [6, `Barbell Bench Press · ${Array(3).fill(`${lb(60)}×8`).join(', ')}`])
  await axe(page, 'history details')
  await toggle('Newest Day')
  is('the details close again', await row('Newest Day').locator('.ex-detail').count(), 0)
  await toggle('Stretch A')
  is('a stretch session lists what was held', await details('Stretch A'), ['Hip opener · 30s', 'Calf reach · 30s'])
  await toggle('Circuit A')
  is('a circuit lists its stations and rounds', await details('Circuit A'), ['Push-Up · 2 of 2 rounds'])
  await press(`Show ${history.length - 5} more`)
  is('show more lists the rest', await rows.locator('.ex-name').allInnerTexts(), history.map(h => h.name))
  await section('History').getByRole('button', { name: 'Show fewer' }).click()
  is('history can be shortened again', await rows.count(), 5)
  await page.reload()
  await section('Weekly review').waitFor()
  const after = await nums()
  await view('History')
  is('the numbers are the same after a reload', [after, await rows.count()], [counts, 5])
  await press('Week')
  is('Week can be picked again', await section('Weekly review').count(), 1)

  // ---- Two sessions close together: the axis numbers stay apart
  const near = await regular('progress', { history: [[0, 60.4], [7, 60]].map(([back, kg]) => ({
    ...history.at(-1), id: `near${back}`, date: day(back), exercises: [lifted('barbell-bench-press', kg, 8, 3)],
  })) })
  await near.getByRole('button', { name: 'Strength', exact: true }).click()
  const axis = await near.locator('section[aria-label="Strength over time"] svg text[x="0"]').evaluateAll(all => all.map(t => t.getBoundingClientRect().toJSON()).sort((a, b) => a.top - b.top))
  ok('close values have axis numbers that don’t overlap', axis.length === 2 && axis[0].bottom <= axis[1].top, axis.map(b => `${Math.round(b.top)} to ${Math.round(b.bottom)}`).join(', '))

  // ---- Before the first workout
  // On a second page that isn't watched: following the way to start lands on Today, whose controls aren't this area's.
  const context = await page.context().browser().newContext({ viewport: page.viewportSize(), isMobile: true, hasTouch: true, storageState: await page.context().storageState() })
  try {
    const fresh = await context.newPage()
    fresh.on('pageerror', e => errors.push(`page error: ${e.message}`))
    await fresh.goto(`${base}/?noauth#progress`)
    await fresh.evaluate(() => localStorage.setItem('workstep-v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('workstep-v1')), history: [] })))
    await fresh.reload()
    await fresh.locator('main h1').first().waitFor()
    ok('with nothing logged it says what will show up', await fresh.getByRole('heading', { name: 'Log your first workout to see your numbers here' }).isVisible())
    await axe(fresh, 'before the first workout')
    await fresh.getByRole('button', { name: 'Go to Today' }).click()
    await fresh.getByRole('button', { name: /^Session:/ }).waitFor()
    is('it offers a way to start', await fresh.locator('nav[aria-label="Main"] button[aria-current="page"]').innerText(), 'Today')
  } finally {
    await context.close()
  }
}
