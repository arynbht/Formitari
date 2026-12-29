// What a person does on Today: chooses time, gear, emphasis, focus and kind of session, reads why, logs a walk,
// skips a day and starts.
export const complete = true
// Exercise rows (numbered or not) and their close buttons are alike, as is the offer of each day, and a word of the
// sentence is one control whose name carries its value.
export const same = [/^button "#?\*# × /, /^button "Close \*/, /^button "Do .+ instead"$/, /^button "(Time|Gear|Focus|Session): /]

export default async function today({ regular, ok, axe }) {
  const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('workstep-v1')))
  const patch = async (page, profile) => {
    await page.evaluate(p => {
      const s = JSON.parse(localStorage.getItem('workstep-v1'))
      localStorage.setItem('workstep-v1', JSON.stringify({ ...s, profile: { ...s.profile, ...p } }))
    }, profile)
    await page.reload()
  }
  const button = (page, name) => page.getByRole('button', { name, exact: true })
  const heading = page => page.locator('h1').innerText()
  const sheet = page => page.locator('dialog.sheet[open]')
  const pill = (page, name) => page.getByRole('button', { name: new RegExp(`^${name}: `) })
  const pillText = (page, name) => pill(page, name).getAttribute('aria-label')
  const choose = async (page, name, option) => {
    await pill(page, name).click()
    await sheet(page).getByRole('button', { name: option, exact: true }).click()
  }
  const close = page => sheet(page).getByRole('button', { name: 'Close' }).click()
  const rows = page => page.locator('section[aria-label="Today\'s exercises"] .ex-name').allInnerTexts()
  // The screen a start button opens belongs to another area, so it is kept out of sight here.
  const start = async (page, name) => {
    await page.addStyleTag({ content: '.main:not(.main-page) { visibility: hidden !important }' })
    await page.getByRole('button', { name }).click()
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('workstep-v1')).current)
    return (await saved(page)).current
  }
  const drop = async page => {
    await page.evaluate(() => localStorage.setItem('workstep-v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('workstep-v1')), current: null })))
    await page.reload()
  }

  // Offered only when the day's muscles were trained in the last 48 hours, which depends on the date and the day up.
  const takeFresher = async page => {
    const fresher = page.getByRole('button', { name: /^Do .+ instead$/ })
    if (!await fresher.count()) return
    const was = await heading(page)
    await fresher.click()
    ok('a fresher day can be taken instead', await heading(page) !== was, `${was} then ${await heading(page)}`)
  }

  const page = await regular('today')
  await patch(page, { goal: 'Lose Fat' })
  await choose(page, 'Session', 'Lift')
  await axe(page, 'today')
  await takeFresher(page)

  // Time
  const counts = []
  for (const m of [20, 30, 45, 60, 90]) {
    await choose(page, 'Time', `${m} min`)
    ok(`time: ${m} min is picked`, (await pillText(page, 'Time')).includes(`${m} min`))
    counts.push((await rows(page)).length)
  }
  // From 30 minutes a finisher and cool-down take some of the time, so 20 is not compared with 30.
  ok('time: more time fits more exercises', counts.every((n, i) => i < 2 || n >= counts[i - 1]) && counts.at(-1) > counts[1], counts.join(', '))
  await choose(page, 'Time', '60 min')
  await page.reload()
  ok('time: the choice is still there after a reload', (await pillText(page, 'Time')).includes('60 min'))

  // Finisher and cool-down, warm-up
  const after = await page.locator('section[aria-label="Finisher and cool-down"] li').allInnerTexts()
  ok('a finisher and a cool-down follow the lifting', after.some(t => t.includes('Zone 2 cardio')) && after.length >= 2, after.join(' | '))
  const warm = page.getByRole('button', { name: /^Warm-up/ })
  await warm.click()
  const drills = await page.locator('.td-warm-list li').count()
  ok('the warm-up opens to its drills', drills > 0 && (await warm.innerText()).includes(`${drills} drills`), `${drills} drills`)
  await warm.click()
  ok('the warm-up closes again', await page.locator('.td-warm-list').count() === 0)

  // The reason behind a weight
  const row = page.locator('section[aria-label="Today\'s exercises"] .ex-row').first()
  await row.click()
  const why = await page.locator('.td-detail div').filter({ hasText: 'Why this number' }).locator('dd').innerText()
  ok('an exercise says why that weight', why.trim().length > 10, why)
  await page.locator('.td-pop').getByRole('button', { name: /^Close / }).click()
  ok('the reason closes again', await page.locator('.td-detail').count() === 0)

  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('workstep-v1'))
    const history = s.history.map(h => ({ ...h, exercises: h.exercises.map(e => ({ ...e, note: 'Seat on four' })) }))
    localStorage.setItem('workstep-v1', JSON.stringify({ ...s, history }))
  })
  await page.reload()
  await row.click()
  const opened = await page.locator('.td-detail').innerText()
  ok('an exercise shows its warm-up sets and the last note', opened.includes('then your working sets') && opened.includes('Seat on four'), opened.replace(/\s+/g, ' '))
  await page.keyboard.press('Escape')
  ok('Escape closes the details', await page.locator('.td-detail').count() === 0)

  // The one line under the name, as drawn: the day, the minutes, the number of exercises
  const line = await page.locator('.td-meta').evaluate(el => {
    const seen = el.cloneNode(true)
    seen.querySelector('.td-sr')?.remove()
    return seen.textContent
  })
  ok('under the name there is one line: day, minutes, exercises', /^\p{L}+, \d+ min, \d+ exercises$/u.test(line), line)

  // A muscle a lift is for is fully lit; one that only helps is not
  const lit = await page.evaluate(async () => {
    const { BY_ID } = await import('/src/data/exercises.ts')
    const names = [...document.querySelectorAll('.td-chart .ex-name')].map(el => el.textContent)
    const primary = new Set(names.map(n => Object.values(BY_ID).find(e => e.name === n).muscle))
    return [...document.querySelectorAll('.td-chart .bf path[data-muscle]')].flatMap(path => {
      const muscles = path.dataset.muscle.split(',')
      const full = path.style.fill === 'var(--worked)'
      return muscles.some(m => primary.has(m)) === full ? [] : [`${muscles.join('/')} ${path.style.fill || 'unlit'}`]
    })
  })
  ok('only the muscles a lift is for are fully lit', !lit.length, [...new Set(lit)].join(', '))

  const facts = await page.locator('.td-meta').innerText()
  ok('the day says its length', /\d+ min/.test(facts), facts)
  for (const name of ['Time', 'Gear', 'Focus', 'Session']) {
    ok(`${name} is one tap away and shows its value`, await pill(page, name).isVisible() && (await pill(page, name).innerText()).trim().length > 2, await pillText(page, name))
  }

  // Muscles worked
  const muscles = await page.locator('section[aria-label="Muscles worked today"] li').allInnerTexts()
  ok('muscles worked today are listed', muscles.length > 0, muscles.join(', '))

  // Gear, all four
  const equipment = names => page.evaluate(async names => {
    const { BY_ID } = await import('/src/data/exercises.ts')
    return names.map(n => Object.values(BY_ID).find(e => e.name === n)?.equipment)
  }, names)
  await pill(page, 'Gear').click()
  for (const [gear, allowed] of [['Dumbbells only', ['Dumbbell', 'Bodyweight']], ['Hotel', ['Dumbbell', 'Bodyweight', 'Cable', 'Machine']], ['Bodyweight', ['Bodyweight']], ['My gear', null]]) {
    await button(sheet(page), gear).click()
    ok(`gear: ${gear} is picked`, await button(sheet(page), gear).getAttribute('aria-pressed') === 'true' && (await saved(page)).todayMinutes.setup === { 'My gear': 'home', 'Dumbbells only': 'dumbbells', Hotel: 'hotel', Bodyweight: 'bodyweight' }[gear])
    const used = await equipment(await rows(page))
    if (allowed) ok(`gear: ${gear} only lists what that gear can do`, used.length > 0 && used.every(e => allowed.includes(e)), used.join(', '))
  }
  await close(page)
  // Emphasis, behind Focus
  await pill(page, 'Focus').click()
  for (const label of ['Arms', 'Shoulders', 'Chest', 'Back', 'Glutes', 'Legs', 'Core', 'Grip', 'None']) {
    const option = sheet(page).getByRole('button', { name: new RegExp(`^${label}`) })
    await option.click()
    ok(`emphasis: ${label} is picked`, await option.getAttribute('aria-pressed') === 'true')
  }
  await close(page)
  await choose(page, 'Gear', 'Bodyweight')
  await close(page)
  await page.reload()
  ok('gear: the choice is still there after a reload', (await pillText(page, 'Gear')).includes('Bodyweight'))
  const dumbbellsOnly = button(page, 'Use dumbbells only')
  if (await dumbbellsOnly.count()) {
    await dumbbellsOnly.first().click()
    ok('a short session can switch to dumbbells', (await saved(page)).todayMinutes.setup === 'dumbbells')
  }
  await choose(page, 'Gear', 'My gear')
  await close(page)

  // Skip this day
  const day = await heading(page), cursor = (await saved(page)).cursor
  await button(page, 'Skip this day').click()
  ok('skipping moves to the next day', await heading(page) !== day && (await saved(page)).cursor === cursor + 1, `${day} then ${await heading(page)}`)
  const next = await heading(page)
  await page.reload()
  ok('the skipped day stays skipped after a reload', await heading(page) === next)
  await takeFresher(page)

  // Start a workout
  await choose(page, 'Time', '30 min')
  const listed = await rows(page)
  const lift = await start(page, /^Start workout/)
  ok('start opens that workout', lift.minutes === 30 && lift.setup === 'home' && lift.exercises.map(e => e.name).join() === listed.join(), `${lift.name}, ${lift.exercises.length} exercises`)
  await drop(page)

  // Stretch: kind of session, time and focus
  await choose(page, 'Session', 'Stretch')
  ok('kind of session: Stretch', (await heading(page)).startsWith('Stretch') && await page.locator('section[aria-label="Today\'s stretches"] li').count() > 0)
  for (const m of [10, 15, 20, 30, 45]) {
    await choose(page, 'Time', `${m} min`)
    ok(`stretch time: ${m} min is picked`, (await pillText(page, 'Time')).includes(`${m} min`))
  }
  await choose(page, 'Time', '15 min')
  await pill(page, 'Focus').click()
  for (const area of ['Neck', 'Shoulders', 'Chest and arms', 'Upper back', 'Lower back', 'Hips', 'Hamstrings', 'Quads', 'Calves and ankles']) {
    const chip = button(sheet(page), area)
    await chip.click()
    const on = await chip.getAttribute('aria-pressed') === 'true'
    await chip.click()
    ok(`focus: ${area} can be picked and dropped`, on && await chip.getAttribute('aria-pressed') === 'false')
  }
  await button(sheet(page), 'Hips').click()
  await close(page)
  ok('focus: the pick shows on Today', (await pillText(page, 'Focus')).includes('Hips'))
  await page.reload()
  ok('kind of session: Stretch is still picked after a reload', (await heading(page)).startsWith('Stretch'))
  const stretch = await start(page, /^Start stretching/)
  ok('start opens a stretch session', stretch.kind === 'mobility' && stretch.extras.length > 0)
  await drop(page)

  // Circuit
  await choose(page, 'Session', 'Circuit')
  ok('kind of session: Circuit', await heading(page) === 'Circuit')
  for (const m of [10, 15, 20, 30]) {
    await choose(page, 'Time', `${m} min`)
    ok(`circuit time: ${m} min is picked`, (await pillText(page, 'Time')).includes(`${m} min`))
  }
  const circuit = await start(page, /^Start circuit/)
  ok('start opens a circuit', circuit.kind === 'circuit' && circuit.circuit.stations.length > 0)
  await drop(page)
  await choose(page, 'Session', 'Lift')
  ok('kind of session: back to Lift', await page.getByRole('button', { name: /^Start workout/ }).isVisible())

  // A day off the plan says it is one, and the next lift is still there
  const rester = await regular('today')
  const off = (new Date().getDay() + 6) % 7
  await rester.evaluate(() => localStorage.setItem('workstep-v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('workstep-v1')), todayMinutes: undefined, history: [] })))
  await patch(rester, { weekdays: [1, 3, 5].map(n => (off + n) % 7), daysPerWeek: 3, stretchDays: [] })
  ok('a rest day says so and can still be trained', await rester.getByText('Rest day.').isVisible() && await rester.getByRole('button', { name: /^Start workout/ }).isVisible())
  await axe(rester, 'rest day')

  // Too little gear
  // A pull day with bodyweight only can't be filled.
  await rester.evaluate(() => localStorage.setItem('workstep-v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('workstep-v1')), cursor: 1 })))
  await patch(rester, { equipment: ['Bodyweight'], support: [], split: 'ppl' })
  const short = rester.getByText(/Limited session|Not enough equipment|Nothing to build yet/).first()
  ok('a day with too little gear says so', await short.isVisible())

  // A long day on a small phone is numbered, and every number can be read
  const small = await regular('today')
  await small.setViewportSize({ width: 360, height: 640 })
  await choose(small, 'Session', 'Lift')
  await choose(small, 'Time', '90 min')
  const hidden = []
  let tallest = 0
  for (const split of ['ppl', 'upper-lower']) for (const cursor of [0, 1, 2, 3]) for (const focus of ['None', 'Back']) {
    await small.evaluate(c => localStorage.setItem('workstep-v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('workstep-v1')), cursor: c })), cursor)
    await patch(small, { split })
    await pill(small, 'Focus').click()
    await sheet(small).getByRole('button', { name: new RegExp(`^${focus}`) }).click()
    await close(small)
    const seen = await small.evaluate(() => {
      const chart = document.querySelector('.td-numbered')
      if (!chart) return null
      const all = [...chart.querySelectorAll('.td-badge')].map(b => ({ n: b.textContent, ...b.getBoundingClientRect().toJSON() }))
      const bad = all.flatMap((a, i) => all.slice(i + 1).filter(b => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom).map(b => `${a.n} on ${b.n}`))
      bad.push(...all.filter(a => a.left < 0 || a.right > innerWidth).map(a => `${a.n} off the screen`))
      if (all.length !== chart.querySelectorAll('.ex-row').length) bad.push('a number is missing')
      // The front is the figure's left half, the back its right.
      const figure = chart.querySelector('.bf').getBoundingClientRect()
      const front = all.filter(a => a.left + a.width / 2 < figure.left + figure.width / 2).length
      return { bad, side: Math.max(front, all.length - front) }
    })
    if (!seen) continue
    tallest = Math.max(tallest, seen.side)
    if (seen.bad.length) hidden.push(`${split} ${cursor} ${focus}: ${seen.bad.join(', ')}`)
  }
  ok('every number beside the small body can be read', tallest >= 5 && !hidden.length, hidden.join(' | ') || `up to ${tallest} on a side`)

  // Seven lifts or more: the body about half the screen, each number on its own muscle, the lifts in two columns
  const numbered = await regular('today')
  await choose(numbered, 'Session', 'Lift')
  await choose(numbered, 'Time', '90 min')
  const look = () => numbered.evaluate(() => {
    const chart = document.querySelector('.td-numbered')
    if (!chart) return null
    const badges = [...chart.querySelectorAll('.td-badge')]
    const off = badges.filter(badge => {
      const b = badge.getBoundingClientRect()
      const at = new DOMPoint(b.x + b.width / 2, b.y + b.height / 2)
      return ![...chart.querySelectorAll('.bf path[data-muscle]')]
        .some(path => path.dataset.muscle.split(',').includes(badge.dataset.muscle) && path.isPointInFill(at.matrixTransform(path.getScreenCTM().inverse())))
    }).map(b => `${b.textContent} is off its ${b.dataset.muscle}`)
    const boxes = [...badges, ...chart.querySelectorAll('.td-item .td-row-main')].map(el => [el.textContent.slice(0, 24), el.getBoundingClientRect()])
    const clashes = boxes.flatMap(([a, p], i) => boxes.slice(i + 1)
      .filter(([, q]) => p.left < q.right - 0.5 && q.left < p.right - 0.5 && p.top < q.bottom - 0.5 && q.top < p.bottom - 0.5)
      .map(([b]) => `${a} on ${b}`))
    const lifts = chart.querySelectorAll('.td-item').length
    const figure = chart.querySelector('.bf')
    return {
      crop: figure.dataset.crop,
      lifts,
      height: figure.getBoundingClientRect().height / innerHeight,
      first: chart.querySelector('.td-item').getBoundingClientRect().bottom / innerHeight,
      columns: new Set([...chart.querySelectorAll('.td-item')].map(li => Math.round(li.getBoundingClientRect().left))).size,
      bad: [...off, ...clashes, ...(badges.length === lifts ? [] : ['a number is missing'])],
    }
  })
  for (const [kind, split, cursor, crop] of [['upper', 'upper-lower', 0, 'upper'], ['leg', 'upper-lower', 1, 'legs'], ['full-body', 'full-body', 0, 'full']]) {
    await numbered.evaluate(c => localStorage.setItem('workstep-v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('workstep-v1')), cursor: c })), cursor)
    await patch(numbered, { split })
    for (const [width, height] of [[390, 664], [360, 640], [430, 739]]) {
      await numbered.setViewportSize({ width, height })
      await numbered.waitForTimeout(200)
      const seen = await look()
      ok(`a long ${kind} day has each number on its muscle and nothing overlapping @${width}x${height}`,
        seen && seen.crop === crop && seen.lifts >= 7 && !seen.bad.length, seen ? `${seen.crop}, ${seen.lifts} lifts ${seen.bad.join(', ')}` : 'not numbered')
      ok(`a long ${kind} day has the body about half the screen and two columns @${width}x${height}`,
        seen && seen.height > 0.39 && seen.height < 0.62 && seen.columns === 2, seen ? `${seen.height.toFixed(2)} of the screen, ${seen.columns} columns` : 'not numbered')
    }
    await numbered.evaluate(() => { document.documentElement.style.fontSize = '200%'; dispatchEvent(new Event('resize')) })
    await numbered.waitForTimeout(200)
    const large = await look()
    ok(`a long ${kind} day with large text is one column`, large && large.columns === 1 && !large.bad.length, large ? `${large.columns} columns ${large.bad.join(', ')}` : 'not numbered')
    await numbered.evaluate(() => { document.documentElement.style.fontSize = '' })
    await numbered.setViewportSize({ width: 390, height: 664 })
  }

  // A focus adds lifts for a few muscles, so more numbers share them: the body still stays about half the screen
  await numbered.evaluate(() => localStorage.setItem('workstep-v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('workstep-v1')), history: [] })))
  await numbered.reload()
  await choose(numbered, 'Time', '60 min')
  for (const [split, cursor, focus] of [['upper-lower', 1, 'Arms'], ['ppl', 0, 'Legs'], ['ppl', 1, 'Legs'], ['full-body', 1, 'Shoulders']]) {
    await numbered.evaluate(c => localStorage.setItem('workstep-v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('workstep-v1')), cursor: c })), cursor)
    await patch(numbered, { split })
    await pill(numbered, 'Focus').click()
    await sheet(numbered).getByRole('button', { name: new RegExp(`^${focus}`) }).click()
    await close(numbered)
    await numbered.waitForTimeout(200)
    const seen = await look()
    ok(`${split} day ${cursor + 1} with a ${focus} focus has each number on its muscle and the first lift in view`,
      seen && !seen.bad.length && seen.height < 0.56 && seen.first < 1, seen ? `${seen.lifts} lifts, body ${seen.height.toFixed(2)}, first lift at ${seen.first.toFixed(2)} of the screen ${seen.bad.join(', ')}` : 'not numbered')
  }

  // Logging cardio, which the program with a movement target shows on Today
  const walker = await regular('today')
  await patch(walker, { split: 'special' })
  await choose(walker, 'Session', 'Lift')
  await takeFresher(walker)
  const minutes = async () => Number(await walker.locator('.fd-move-num b').innerText())
  const before = await minutes()
  for (const n of [10, 20, 30]) await button(walker, `+${n} min of walking or cardio`).click()
  ok('cardio: what is logged adds up', await minutes() === before + 60, `${before} then ${await minutes()}`)
  await walker.getByRole('button', { name: /^Undo the 30 min/ }).click()
  ok('cardio: the last one can be undone', await minutes() === before + 30)
  await walker.reload()
  ok('cardio: still counted after a reload', await minutes() === before + 30)
  await axe(walker, 'today with movement')
}
