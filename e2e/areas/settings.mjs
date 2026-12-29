// Settings: every section, and what it changes where it shows. Then the calendar file, backup,
// reset, CSV import, sync with a key, and the account signed in and out.
import { readFileSync, readdirSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'

export const complete = true
/** A section's row is named by its title and current value, so one control has many names. */
export const same = ['Training', 'Schedule', 'Tight spots', 'Gear', 'Units and body', 'Reminders', 'Account', 'Cloud sync', 'Your data', 'Danger zone']
  .map(title => new RegExp(`^button "${title}`))

const data = new URL('../../src/data/', import.meta.url)
// Read from the source: Node can't import the app's TypeScript on every machine.
const equipmentOf = Object.fromEntries(readdirSync(data).filter(f => /^exercises.*\.ts$/.test(f))
  .flatMap(f => [...readFileSync(new URL(f, data), 'utf8').matchAll(/\['[a-z0-9-]+', (?:'([^']+)'|"([^"]+)"), '[^']+', \[[^\]]*\], '([BDMCKW])'/g)].map(m => [m[1] ?? m[2], m[3]])))

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const ICS_DAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']
const SPOTS = ['Hips', 'Hamstrings', 'Lower back', 'Upper back', 'Shoulders', 'Chest', 'Neck', 'Glutes', 'Inner thighs', 'Quads', 'Calves', 'Ankles', 'Wrists']
const weekday = date => (date.getDay() + 6) % 7
const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

export default async function settings({ base, regular, ok, axe, errors }) {
  /** A regular on Settings. Only controls on Settings count here: the screens its changes show on belong to other areas. */
  const phone = async saved => {
    const page = await regular('settings', saved)
    await page.context().addInitScript(() => {
      const tell = window.__control
      window.__control = (...args) => document.querySelector('.st-page') ? tell(...args) : undefined
    })
    await page.reload()
    await page.getByRole('heading', { name: 'Settings', exact: true }).waitFor()
    return page
  }
  const page = await phone({ bodyLog: [{ date: daysAgo(3), kg: 80 }] })
  const button = (name, within = page) => within.getByRole('button', { name, exact: typeof name === 'string' })
  const press = (name, within) => button(name, within).click()
  const section = id => page.locator(`#${id}-body`)
  const row = id => page.locator(`#${id}-h button`)
  const toList = async () => {
    if (await page.getByRole('heading', { name: 'Settings', exact: true }).count()) return
    await press('Back')
    await page.getByRole('heading', { name: 'Settings', exact: true }).waitFor()
  }
  /** Opens a section's own page, from the list or from another page. */
  const unfold = async id => {
    if (await section(id).count()) return
    await toList()
    await row(id).click()
    await section(id).waitFor()
  }
  const scrolled = () => page.evaluate(() => window.scrollY)
  const pressed = async (name, within) => await button(name, within).getAttribute('aria-pressed') === 'true'
  const stored = (p = page) => p.evaluate(() => JSON.parse(localStorage.getItem('workstep-v1')))
  const profile = async () => (await stored()).profile
  const squash = text => text.replace(/\s+/g, ' ').trim()
  const shows = async (name, locator) => {
    const found = await locator.first().waitFor().then(() => true, () => false)
    ok(name, found, found ? '' : squash(await page.locator('body').innerText()).slice(0, 200))
  }
  const tab = name => page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name }).click()
  const toSettings = async () => { await press('Settings'); await page.getByRole('heading', { name: 'Settings', exact: true }).waitFor() }
  /** What Today offers right now, then back to Settings. */
  const today = async () => {
    await tab('Today')
    const list = page.locator('section[aria-label="Today\'s exercises"]')
    await list.waitFor()
    await list.locator('.td-warm').click()
    const seen = {
      exercises: await list.locator('.ex-row').evaluateAll(rows => rows.map(r => ({
        name: r.querySelector('.td-name').textContent,
        sets: r.querySelector('.td-row-meta .num').textContent,
        load: r.querySelector('.td-load').textContent,
        paired: !!r.querySelector('.td-pair'),
      }))),
      time: await page.getByRole('button', { name: /^Time:/ }).getAttribute('aria-label'),
      mobility: squash([...await list.locator('.td-warm-list li').allInnerTexts(), ...await page.locator('section[aria-label="Finisher and cool-down"] li').allInnerTexts()].join(' | ')),
    }
    await toSettings()
    return seen
  }
  const names = seen => seen.exercises.map(e => e.name).join(', ')
  const reload = async () => { await page.reload(); await page.getByRole('heading', { name: 'Settings', exact: true }).waitFor() }

  await press('Back')
  ok('back leaves Settings', await page.getByRole('heading', { name: 'Settings', exact: true }).waitFor({ state: 'detached' }).then(() => true, () => false))
  await tab('Plan')
  await toSettings()
  await press('Back')
  await shows('back returns to the screen Settings was opened from', page.getByRole('heading', { name: 'Plan', exact: true }))
  await toSettings()

  // ---- Each section has its own page
  await page.setViewportSize({ width: 360, height: 640 })
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  const listAt = await scrolled()
  await row('danger').click()
  await section('danger').waitFor()
  ok('a section opens at its top', listAt > 0 && await scrolled() === 0, `the list was at ${listAt}, the page at ${await scrolled()}`)
  await page.goBack()
  await row('danger').waitFor()
  ok('the phone’s Back returns to the list, where it was', await scrolled() === listAt, `${await scrolled()} instead of ${listAt}`)
  for (const id of ['training', 'schedule', 'tight', 'gear', 'units', 'reminders', 'account', 'sync', 'data', 'danger']) {
    const value = await row(id).locator('.k-row-meta').evaluate(el => ({ text: el.textContent, whole: el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight + 1 }))
    ok(`the list shows the value of ${id} in full`, value.text.length > 0 && value.whole, value.text)
  }
  await page.setViewportSize({ width: 390, height: 664 })

  // ---- Schedule
  await unfold('schedule')
  const stretchChips = section('schedule').getByRole('group', { name: 'Stretch days' })
  // No stretch days to start with, so Today is a lifting day whenever this runs.
  for (const d of (await profile()).stretchDays) await press(DAYS[d], stretchChips)
  const perWeek = section('schedule').getByRole('group', { name: 'Days per week' })
  await press('2', perWeek)
  // Two lifting days leave the most days free to pick.
  for (const chip of await stretchChips.locator('button:enabled').all()) { await chip.click(); await chip.click() }
  for (const n of ['3', '6', '5']) await press(n, perWeek)
  for (const m of [20, 30, 60, 75, 90, 45]) await press(`${m} min`, section('schedule').getByRole('group', { name: 'Session length' }))
  const lifting = (await profile()).weekdays
  const free = DAYS.map((_, d) => d).filter(d => !lifting.includes(d))
  // Plan names a day after its finished workout, so take the latest free day: Sunday, or Thursday on a Sunday. Neither has one this week.
  const stretchDay = free.findLast(d => d !== weekday(new Date())) ?? free[0]
  // The other free days go on and off again, so their chips are used whichever one is kept.
  for (const d of free.filter(d => d !== stretchDay)) { await press(DAYS[d], stretchChips); await press(DAYS[d], stretchChips) }
  await press(DAYS[stretchDay], stretchChips)
  await reload()
  await unfold('schedule')
  ok('the schedule is still set after a reload', await pressed('5', section('schedule')) && await pressed('45 min', section('schedule')) && await pressed(DAYS[stretchDay], stretchChips))
  await tab('Plan')
  await shows('days per week show on Plan', page.getByText(/^5 days a week/))
  await shows('a stretch day shows on Plan', page.getByRole('button',{ name: `${DAYS[stretchDay]}: stretch day` }))
  await toSettings()
  let before = await today()
  ok('the session length shows on Today', before.time === 'Time: 45 min', before.time)

  // ---- Training
  await unfold('training')
  for (const goal of [/^Lose Fat/, /^General Fitness/, /^Build Muscle/, /^Get Stronger/]) await press(goal, section('training'))
  let after = await today()
  ok('the goal changes the sets and reps on Today', after.exercises[0].sets !== before.exercises[0].sets, `${before.exercises[0].sets} then ${after.exercises[0].sets}`)
  await unfold('training')
  await press(/^Advanced/, section('training'))
  await press(/^Beginner/, section('training'))
  after = await today()
  ok('a beginner gets no more than 6 exercises and no supersets', after.exercises.length <= 6 && !after.exercises.some(e => e.paired), names(after))
  await unfold('training')
  await press(/^Intermediate/, section('training'))
  const supersets = page.locator('label.ss-switch')
  before = await today()
  ok('supersets show on Today', before.exercises.some(e => e.paired), names(before))
  await unfold('training')
  await supersets.click()
  after = await today()
  ok('turning supersets off takes them off Today', !after.exercises.some(e => e.paired), names(after))
  await unfold('training')
  const style = section('training').getByRole('group', { name: 'Training style' })
  for (const s of [/^Any/, /^Free weights/, /^Bodyweight/]) await press(s, style)
  before = await today()
  ok('bodyweight first puts bodyweight moves on Today', before.exercises.some(e => equipmentOf[e.name] === 'W'), names(before))
  await unfold('training')
  await press(/^Dumbbells/, style)
  after = await today()
  ok('dumbbells first leads with a dumbbell lift on Today', equipmentOf[after.exercises[0].name] === 'D', names(after))
  await reload()
  await unfold('training')
  ok('training choices are still set after a reload', await pressed(/^Get Stronger/, section('training')) && await pressed(/^Intermediate/, section('training'))
    && await pressed(/^Dumbbells/, style) && !await supersets.locator('input').isChecked())

  // ---- Tight spots
  before = await today()
  await unfold('tight')
  const spots = section('tight').getByRole('group', { name: 'Tight spots' })
  for (let i = 0; i < SPOTS.length; i += 4) {
    const some = SPOTS.slice(i, i + 4)
    for (const s of some) await press(s, spots)
    if (some.length === 4) ok(`no fifth tight spot after ${some.join(', ')}`, await button(SPOTS[(i + 4) % SPOTS.length], spots).isDisabled())
    for (const s of some) await press(s, spots)
  }
  await press('Neck', spots)
  await press('Ankles', spots)
  after = await today()
  ok('tight spots change the warm-up or cool-down on Today', after.mobility !== before.mobility, after.mobility)
  await reload()
  await unfold('tight')
  const spotsKept = await pressed('Neck', spots) && await pressed('Ankles', spots)
  await toList()
  ok('tight spots are still set after a reload', spotsKept && /Neck, Ankles/.test(await row('tight').innerText()))

  // ---- Gear
  await unfold('gear')
  const gear = section('gear')
  await press('Bodyweight only', gear)
  after = await today()
  ok('bodyweight only leaves only bodyweight moves on Today', after.exercises.every(e => equipmentOf[e.name] === 'W'), names(after))
  await unfold('gear')
  await press('Full gym', gear)
  for (const item of ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bench', 'Rack', 'Pull-up bar', 'Dip bars', 'Box']) {
    await press(item, gear)
    const off = !await pressed(item, gear)
    await press(item, gear)
    ok(`${item} can be turned off and on`, off && await pressed(item, gear))
  }
  await press('Home dumbbells', gear)
  before = await today()
  await unfold('gear')
  const owned = gear.getByLabel(/Dumbbells you own/)
  await owned.fill('12, 27, 41')
  await owned.blur()
  after = await today()
  const loadsOf = seen => seen.exercises.map(e => e.load).join(', ')
  ok('the owned dumbbells change the loads on Today', loadsOf(after) !== loadsOf(before), `${loadsOf(before)} then ${loadsOf(after)}`)
  const dumbbells = after.exercises.filter(e => equipmentOf[e.name] === 'D')
  ok('home dumbbells leaves only dumbbell and bodyweight moves on Today', after.exercises.every(e => 'DW'.includes(equipmentOf[e.name])), names(after))
  ok('Today only asks for dumbbells that are owned', dumbbells.length > 0 && dumbbells.every(e => /^(12|27|41) lb$/.test(e.load)), dumbbells.map(e => `${e.name} ${e.load}`).join(', '))
  await reload()
  await unfold('gear')
  ok('the gear is still set after a reload', await pressed('Dumbbell', gear) && !await pressed('Barbell', gear) && await owned.inputValue() === '12, 27, 41', await owned.inputValue())

  // ---- Units and body
  await unfold('gear')
  ok('the dumbbell field opens the number keyboard', await owned.getAttribute('inputmode') === 'decimal')
  await unfold('units')
  const units = section('units')
  ok('the bodyweight field opens the number keyboard', await units.getByRole('textbox', { name: /^Bodyweight in/ }).getAttribute('inputmode') === 'decimal')
  await press('Kilograms', units)
  after = await today()
  const loads = after.exercises.map(e => e.load).filter(l => /\d/.test(l))
  ok('kilograms show on Today', loads.length > 0 && loads.every(l => l.endsWith(' kg')), loads.join(', '))
  await unfold('gear')
  ok('the owned dumbbells are listed in kilograms', await owned.inputValue() === '5.4, 12.2, 18.6', await owned.inputValue())
  await owned.fill('6, 12, 18')
  await owned.blur()
  await reload()
  await unfold('gear')
  ok('dumbbells typed in kilograms are still set after a reload', await owned.inputValue() === '6, 12, 18', await owned.inputValue())
  await unfold('units')
  await units.getByRole('textbox', { name: 'Bodyweight in kg' }).fill('91')
  await units.getByRole('textbox', { name: 'Bodyweight in kg' }).press('Enter')
  await reload()
  await unfold('units')
  ok('units and bodyweight are still set after a reload', await pressed('Kilograms', units) && await units.getByRole('textbox', { name: 'Bodyweight in kg' }).inputValue() === '91')
  await press('Pounds', units)
  ok('pounds convert the bodyweight back', await units.getByRole('textbox', { name: 'Bodyweight in lb' }).inputValue() === '201', await units.getByRole('textbox', { name: 'Bodyweight in lb' }).inputValue())

  const pounds = units.getByRole('textbox', { name: 'Bodyweight in lb' })
  await pounds.fill('180')
  await pounds.press('Enter')
  await reload()
  await unfold('units')
  ok('a bodyweight typed in pounds is still set after a reload', await pounds.inputValue() === '180', await pounds.inputValue())

  // The phone's Back leaves a page while the field being typed in still has focus.
  await pounds.fill('150')
  await page.goBack()
  await row('units').waitFor()
  await reload()
  await unfold('units')
  ok('a bodyweight left with the phone’s Back is saved', await pounds.inputValue() === '150', await pounds.inputValue())
  await unfold('gear')
  await owned.fill('15, 30, 45')
  await page.goBack()
  await row('gear').waitFor()
  await reload()
  await unfold('gear')
  ok('dumbbells left with the phone’s Back are saved', await owned.inputValue() === '15, 30, 45', await owned.inputValue())

  // ---- The calendar file
  const download = async name => {
    const [file] = await Promise.all([page.waitForEvent('download'), press(name)])
    return { name: file.suggestedFilename(), text: readFileSync(await file.path(), 'utf8') }
  }
  await unfold('reminders')
  const time = page.getByLabel('Usual start time')
  ok('the start time uses the phone’s time picker', await time.getAttribute('type') === 'time')
  await time.fill('')
  // The picker drops a time that doesn't exist, which leaves nothing to download.
  await time.evaluate(el => { el.value = '25:00' })
  ok('a time that doesn’t exist can’t be downloaded', await time.inputValue() === '' && await button(/Download calendar reminders/).isDisabled())
  await time.fill('07:50')
  const calendar = await download(/Download calendar reminders/)
  const events = calendar.text.split('BEGIN:VEVENT').slice(1).map(e => {
    const get = key => e.match(new RegExp(`^${key}[:=](.*?)\\r?$`, 'm'))?.[1] ?? ''
    const at = key => { const [, y, mo, d, h, mi] = get(key).match(/(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)/); return new Date(y, mo - 1, d, h, mi) }
    const start = at('DTSTART')
    return { day: get('RRULE').split('BYDAY=')[1], starts: `${start.getHours()}:${start.getMinutes()}`, on: ICS_DAYS[weekday(start)], minutes: (at('DTEND') - start) / 60_000, soon: (start - new Date().setHours(0, 0, 0, 0)) / 86_400_000 < 7 }
  })
  const chosen = await profile()
  const expected = [...chosen.weekdays.map(d => [ICS_DAYS[d], 60]), [ICS_DAYS[stretchDay], 15]]
  ok('the calendar has the training and stretch days', calendar.name.endsWith('.ics') && isDeepStrictEqual(events.map(e => [e.day, e.minutes]), expected), JSON.stringify(events))
  ok('every calendar event starts at the chosen time, on its own day, this week', events.every(e => e.starts === '7:50' && e.on === e.day && e.soon), JSON.stringify(events))

  // ---- Backup, reset, restore
  const pick = async (name, file, text) => {
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), press(name)])
    await chooser.setFiles({ name: file, mimeType: file.endsWith('.csv') ? 'text/csv' : 'application/json', buffer: Buffer.from(text) })
  }
  const content = state => ({ ...state, updatedAt: 0 })
  await unfold('data')
  const backup = await download('Export backup')
  await shows('exporting says the backup was downloaded', page.getByText('Backup downloaded.'))
  const kept = await stored()
  ok('the backup holds what is on the phone', isDeepStrictEqual(content(JSON.parse(backup.text)), content(kept)) && kept.history.length > 0, backup.name)

  await unfold('danger')
  // However the sheet closes, the focus goes back to what opened it.
  for (const [how, shut] of [['Escape', () => page.keyboard.press('Escape')], ['Close', () => page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()], ['the phone’s Back', () => page.goBack()]]) {
    const opener = page.getByRole('button', { name: 'Reset everything', exact: true })
    await opener.press('Enter')
    await page.getByRole('dialog').waitFor()
    await shut()
    await page.getByRole('dialog').waitFor({ state: 'hidden' })
    await page.waitForTimeout(300)
    ok(`reset: ${how} gives the focus back to what opened it`, await opener.evaluate(b => b === document.activeElement), await page.evaluate(() => document.activeElement.tagName))
  }
  await press('Reset everything')
  const sheet = page.locator('dialog.sheet[open]')
  const warning = squash(await sheet.innerText())
  ok('resetting says what will be lost', warning.includes(`${kept.history.length} workout`) && warning.includes(`${kept.bodyLog.length} weigh-in`), warning)
  const [offered] = await Promise.all([page.waitForEvent('download'), press('Export backup', sheet)])
  ok('resetting offers a backup', isDeepStrictEqual(content(JSON.parse(readFileSync(await offered.path(), 'utf8'))), content(kept)))
  await press('Close', sheet)
  await press('Reset everything')
  await press('Keep my data')
  await reload()
  ok('backing out of a reset changes nothing', isDeepStrictEqual(await stored(), kept))
  await unfold('danger')
  await press('Reset everything')
  await axe(page, 'reset, asking first')
  await press('Delete everything')
  const setup = page.getByRole('heading', { name: 'Set up Formitari' })
  await shows('reset goes back to setup', setup)
  await reload().catch(() => {})
  await setup.waitFor()
  const emptied = await stored()
  ok('everything is gone after a reload', !emptied.profile && !emptied.history.length && !emptied.bodyLog)
  for (let i = 0; i < 3; i++) await press('Continue')
  await press('Build my plan')
  await page.locator('nav[aria-label="Main"]').waitFor()
  await page.reload()
  await page.getByRole('heading', { name: 'Settings', exact: true }).waitFor()

  await unfold('data')
  const fresh = await stored()
  await shows('restoring a backup says what it will replace', section('data').getByText(/^Restoring a backup replaces what is on this phone: your plan and settings, \d+ workouts? and \d+ weigh-ins?\./))
  for (const [what, text] of [['cut short', backup.text.slice(0, backup.text.length / 2)], ['with the wrong shape', '{"history":"none","profile":{}}']]) {
    await pick('Import backup', 'damaged.json', text)
    await shows(`a backup ${what} says it isn’t one`, page.getByRole('alert').filter({ hasText: 'That file isn’t a Formitari backup, so nothing changed.' }))
    ok(`a backup ${what} changes nothing`, isDeepStrictEqual(await stored(), fresh))
    await reload()
    await unfold('data')
  }
  await pick('Import backup', backup.name, backup.text)
  await shows('restoring says so', page.getByText('Backup restored.'))
  await reload()
  const restored = await stored()
  ok('the backup brings everything back', isDeepStrictEqual(content(restored), content(kept)))
  await tab('Plan')
  await shows('the restored schedule shows on Plan', page.getByText(/^5 days a week/))
  await toSettings()

  // ---- CSV history
  await unfold('data')
  await pick('Import CSV history', 'wrong.csv', 'Name,Colour\nSomething,Blue')
  await shows('a CSV file without the columns says what it needs', page.getByText('Needs columns for date, exercise and reps (weight is optional).'))
  ok('a CSV file without the columns changes nothing', isDeepStrictEqual(await stored(), restored))
  const csv = ['Date,Exercise Name,Weight (lb),Reps',
    `${daysAgo(1)},Barbell Bench Press,135,5`, `${daysAgo(1)},Barbell Bench Press,135,5`, `${daysAgo(1)},Back Squat,185,5`,
    `${daysAgo(3)},Lat Pulldown,100,10`, `${daysAgo(3)},Lat Pulldown,100,8`,
    `${daysAgo(3)},Underwater Basket Press,50,8`, 'someday,Deadlift,225,5', `${daysAgo(3)},Deadlift,225,0`].join('\n')
  await pick('Import CSV history', 'history.csv', csv)
  await shows('a CSV import reports what it took and what it skipped', page.getByText('Imported 5 sets across 2 workout days. 3 rows skipped. Not recognised: Underwater Basket Press.'))
  await reload()
  await tab('Progress')
  await page.getByRole('button', { name: 'History', exact: true }).click()
  const imported = page.locator('section[aria-label="History"] li').filter({ hasText: 'Imported' })
  await shows('the imported workouts are in the history on Progress', imported)
  ok('both imported days are there', await imported.count() === 2, String(await imported.count()))
  await toSettings()

  // ---- Sync with a key
  const key = `check-key-${Date.now()}-abcdefgh`
  const server = () => page.evaluate(async k => (await (await fetch('/api/sync', { headers: { 'x-sync-key': k } })).json()).data, key)
  await unfold('sync')
  const keyField = page.getByLabel(/Sync key/)
  await keyField.fill('too-short')
  ok('a short sync key can’t be used', await button('Connect').isDisabled())
  await keyField.fill('aaaaaaaaaaaaaaaaaaaa')
  await press('Connect')
  await shows('a guessable sync key is refused in plain words', page.getByRole('alert').filter({ hasText: 'at least 8 different ones' }))
  await reload()
  ok('a refused key leaves sync off', /Off/.test(await row('sync').innerText()))
  await unfold('sync')
  await keyField.fill(key)
  await press('Connect')
  await shows('connecting with a key syncs', section('sync').getByText(/^Synced/))
  ok('the server has what is on the phone', (await server())?.history.length === (await stored()).history.length)
  await axe(page, 'sync connected')
  await reload()
  await unfold('sync')
  await shows('sync stays connected after a reload', section('sync').getByText(/^Synced/))
  const [sent] = await Promise.all([page.waitForResponse(r => r.url().endsWith('/api/sync') && r.request().method() === 'GET'), press('Sync now', section('sync'))])
  ok('sync now asks the server again', sent.ok())
  await press('Disconnect')
  await reload()
  const off = /Off/.test(await row('sync').innerText())
  await unfold('sync')
  ok('disconnecting lasts after a reload', await keyField.isVisible() && off)

  // ---- The account: signed out, then signed in
  await unfold('account')
  await shows('signed out, the account section says so', section('account').getByText(/You’re offline/))
  ok('signed out, there is no sign out button', await button('Sign out').count() === 0)

  const email = `settings-${Date.now()}@example.test`
  const signUp = await page.request.post(`${base}/api/auth/sign-up/email`, { headers: { origin: base }, data: { email, password: 'check-password-workstep', name: 'Settings' } })
  ok('an account can be made', signUp.ok(), String(signUp.status()))
  await reload()
  await unfold('account')
  await shows('signed in, the account section says who', section('account').getByText(email))
  await shows('the account syncs', section('account').getByText(/^Synced/))
  await toList()
  ok('signed in, there is no sync key section', await row('sync').count() === 0)
  await unfold('account')
  const [synced] = await Promise.all([page.waitForResponse(r => r.url().endsWith('/api/state') && r.request().method() === 'GET'), press('Sync now', section('account'))])
  ok('sync now asks for the account’s copy', synced.ok())
  await axe(page, 'signed in')

  await page.route('**/api/state', route => route.fulfill({ status: 401, contentType: 'application/json', body: '{"error":"Sign in to sync."}' }))
  await press('Sync now', section('account'))
  await press('Sign in again')
  await shows('signing in again starts by signing out', section('account').getByText(/You’re offline/))
  await page.unroute('**/api/state')

  await page.request.post(`${base}/api/auth/sign-in/email`, { headers: { origin: base }, data: { email, password: 'check-password-workstep' } })
  await reload()
  await unfold('account')
  await press('Sign out')
  await shows('signing out shows the signed-out account section', section('account').getByText(/You’re offline/))
  await reload()
  await unfold('account')
  await shows('signing out lasts after a reload', section('account').getByText(/You’re offline/))
  ok('signing out keeps the history on the phone', (await stored()).history.length === restored.history.length + 2)

  // The browser logs the two refusals above (the guessable key, the ended session); anything else still fails the run.
  for (let i = 0; i < 2; i++) {
    const at = errors.findIndex(e => e.includes('status of 401 '))
    if (at >= 0) errors.splice(at, 1)
  }
}
