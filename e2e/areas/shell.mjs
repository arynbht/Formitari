// The app frame: the tabs and the settings gear, Back on an open sheet, a deload week, installing to the home
// screen, working with no network, and two phones syncing while one of them is in a workout.
export const complete = true

export default async function shell({ base, open, ok, axe, errors }) {
  const email = `shell-${Date.now()}@example.test`, password = 'check-password-workstep'
  const press = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' }).click()
  const tab = (p, name) => p.locator('nav[aria-label="Main"]').getByRole('button', { name, exact: true })
  const nav = p => p.locator('nav[aria-label="Main"]')
  const heading = (p, name) => p.getByRole('heading', { name, exact: true })
  const stored = p => p.evaluate(() => JSON.parse(localStorage.getItem('workstep-v1')))
  const appears = locator => locator.waitFor().then(() => true, () => false)
  const gone = locator => locator.waitFor({ state: 'detached' }).then(() => true, () => false)

  /** A new phone on which only the tab bar and the gear count: every other control belongs to another area. */
  const phone = async path => {
    // The manifest has no controls, so nothing is noted before the filter is in place.
    const page = await open('/manifest.webmanifest')
    // A page that isn't the app asks for /favicon.ico, which there isn't; only that message is dropped.
    page.on('console', m => { if (m.location().url.endsWith('/favicon.ico')) errors.splice(errors.lastIndexOf('console: ' + m.text()), 1) })
    await page.context().addInitScript(() => {
      const tell = window.__control
      window.__control = (kind, name, shared) => shared ? tell(kind, name, shared) : undefined
    })
    await page.goto(base + path)
    return page
  }

  // ---- Tabs and the gear, for someone with weeks of history
  const page = await phone('/?demo')
  await nav(page).waitFor()
  await page.goto(`${base}/?noauth`)
  await nav(page).waitFor()
  const screens = {
    Today: page.getByRole('button', { name: /^Session:/ }),
    Plan: heading(page, 'Plan'),
    Progress: heading(page, 'Progress'),
    Body: heading(page, 'Body'),
  }
  for (const name of ['Plan', 'Progress', 'Body', 'Today']) {
    await tab(page, name).click()
    ok(`the ${name} tab opens ${name}`, await appears(screens[name]))
    ok(`the ${name} tab is marked as the current one`, await tab(page, name).getAttribute('aria-current') === 'page'
      && await nav(page).locator('[aria-current="page"]').count() === 1)
    await press(page, 'Settings')
    ok(`the gear on ${name} opens Settings`, await appears(heading(page, 'Settings')))
    await press(page, 'Back')
    ok(`Back in Settings returns to ${name}`, await appears(screens[name]))
  }
  await press(page, 'Settings')
  await tab(page, 'Plan').click()
  ok('a tab leaves Settings', await appears(screens.Plan))
  await tab(page, 'Today').click()
  await screens.Today.waitFor()
  await page.evaluate(() => window.scrollTo(0, 600))
  await tab(page, 'Today').click()
  ok('tapping the current tab goes back to the top', await page.waitForFunction(() => window.scrollY === 0).then(() => true, () => false))
  await axe(page, 'tab bar and gear')

  // ---- The phone's Back closes an open sheet and nothing else
  const sheet = page.locator('dialog.sheet[open]')
  const backCloses = async (what, opener, stillThere) => {
    await opener.click()
    await sheet.waitFor()
    await page.goBack()
    ok(`Back closes the ${what} sheet`, await gone(sheet))
    ok(`Back on the ${what} sheet stays on the same screen`, await stillThere.isVisible() && page.url().startsWith(`${base}/?noauth`))
  }
  await backCloses('time', page.getByRole('button', { name: /^Time:/ }), screens.Today)
  await backCloses('gear', page.getByRole('button', { name: /^Gear:/ }), screens.Today)
  await backCloses('kind of session', screens.Today, screens.Today)
  await screens.Today.click()
  await sheet.getByRole('button', { name: 'Close' }).click()
  await gone(sheet)
  ok('closing a sheet with its button leaves no extra Back step', await page.waitForFunction(() => !history.state?.sheet).then(() => true, () => false))
  await tab(page, 'Plan').click()
  await backCloses('split and weekdays', page.getByRole('button', { name: /^Split and weekdays:/ }), screens.Plan)

  // ---- A planned deload week, after five weeks of training
  /** Today as it looks `daysIn` days after the plan started, on a lifting day whatever the weekday. */
  const todayAfter = async daysIn => {
    await page.evaluate(days => {
      const s = JSON.parse(localStorage.getItem('workstep-v1'))
      const startedOn = new Date(Date.now() - days * 86_400_000).toLocaleDateString('sv-SE')
      localStorage.setItem('workstep-v1', JSON.stringify({ ...s, profile: { ...s.profile, startedOn, stretchDays: [] } }))
    }, daysIn)
    await page.reload()
    await screens.Today.waitFor()
    const text = await page.locator('.td-meta').innerText()
    return { sets: Number(/(\d+)\s*sets/.exec(text)?.[1]), notice: await page.getByText('Deload week', { exact: true }).count() === 1 }
  }
  /** Starts today's workout, reads what was planned, and puts it away again. */
  const started = async () => {
    await press(page, /Start workout/)
    await page.getByRole('progressbar').waitFor()
    const { current } = await stored(page)
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('workstep-v1'))
      localStorage.setItem('workstep-v1', JSON.stringify({ ...s, current: null }))
    })
    await page.reload()
    await screens.Today.waitFor()
    return current
  }
  await tab(page, 'Today').click()
  const usual = await todayAfter(21)
  const usualWorkout = await started()
  const easy = await todayAfter(35)
  ok('a normal week is not called a deload', !usual.notice && !usualWorkout.deload)
  ok('the sixth week says it is a deload week', easy.notice)
  ok('a deload week has fewer sets', easy.sets < usual.sets, `${easy.sets} instead of ${usual.sets}`)
  const easyWorkout = await started()
  const loads = w => new Map(w.exercises.map(e => [e.exerciseId, e.planned[0].weight]))
  const before = loads(usualWorkout)
  const shared = [...loads(easyWorkout)].filter(([id, kg]) => kg > 0 && before.get(id) > 0)
  ok('a deload week has lighter loads', shared.length > 0 && shared.every(([id, kg]) => kg <= before.get(id)) && shared.some(([id, kg]) => kg < before.get(id)),
    shared.map(([id, kg]) => `${id} ${kg.toFixed(1)} from ${before.get(id).toFixed(1)}`).join(', '))
  ok('a workout started in a deload week is saved as one', easyWorkout.deload === true)

  // ---- What a phone needs to put the app on its home screen
  const install = await page.evaluate(async () => {
    const link = document.querySelector('link[rel="manifest"]')?.href
    const manifest = link ? await (await fetch(link)).json() : {}
    const size = src => new Promise(done => {
      const img = new Image()
      img.onload = () => done(`${img.naturalWidth}x${img.naturalHeight}`)
      img.onerror = () => done('missing')
      img.src = src
    })
    const icons = await Promise.all((manifest.icons ?? []).map(async i => ({ sizes: i.sizes, purpose: i.purpose, real: await size(i.src) })))
    const apple = document.querySelector('link[rel="apple-touch-icon"]')?.href
    const worker = await fetch('/sw.js')
    return {
      manifest, icons,
      apple: apple ? await size(apple) : 'missing',
      meta: ['mobile-web-app-capable', 'apple-mobile-web-app-capable'].map(n => document.querySelector(`meta[name="${n}"]`)?.content),
      worker: `${worker.status} ${worker.headers.get('content-type')}`,
    }
  })
  const m = install.manifest
  ok('install: the app has a name, a start page and opens without browser bars', m.name && m.short_name && m.start_url === '/' && m.display === 'standalone', JSON.stringify(m))
  ok('install: the icons are there at the sizes they claim', ['192x192', '512x512'].every(s => install.icons.some(i => i.sizes === s && i.purpose === 'any'))
    && install.icons.some(i => i.purpose === 'maskable') && install.icons.every(i => i.real === i.sizes), JSON.stringify(install.icons))
  ok('install: iPhone has its icon and full-screen setting', install.apple !== 'missing' && install.meta.every(c => c === 'yes'), `${install.apple} ${install.meta}`)
  ok('install: the offline worker can be fetched', /^200 .*javascript/.test(install.worker), install.worker)

  // ---- A new account, for the checks that need a real sign-in
  const signIn = async (p, how) => {
    await press(p, how)
    await p.getByLabel('Account email').fill(email)
    await p.getByLabel('Account password').fill(password)
    await p.locator('form').getByRole('button', { name: how }).click()
  }
  const startLifting = async p => {
    await press(p, /^Session:/)
    await p.getByRole('group', { name: 'Session' }).getByRole('button', { name: 'Lift', exact: true }).click()
    await press(p, /Start workout/)
    await p.getByRole('progressbar').waitFor()
  }
  const completeSet = async (p, n) => {
    await p.getByRole('button', { name: `Complete set ${n}` }).first().click()
    await press(p, 'Dismiss rest timer')
  }
  const done = w => w?.exercises.flatMap(e => e.performed).filter(s => s.done).length ?? 0

  const one = await phone('/')
  await signIn(one, 'Create account')
  await heading(one, 'Set up WorkStep').waitFor()
  await one.getByRole('textbox', { name: /name/i }).fill('Robin')
  await press(one, /Get Stronger/)
  for (let i = 0; i < 3; i++) await press(one, 'Continue')
  await press(one, 'Build my plan')
  await nav(one).waitFor()

  // ---- No network. The app registers its worker only when built, so the check does it for the dev server.
  await one.evaluate(async () => { await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready })
  // The worker keeps what is fetched through it, so one visit with it in charge fills it.
  await one.reload({ waitUntil: 'networkidle' })
  await nav(one).waitFor()
  const badge = one.getByRole('status').filter({ hasText: 'Offline · saved on this phone' })
  ok('no offline badge while connected', await badge.count() === 0)
  const errorsBefore = errors.length
  await one.context().setOffline(true)
  ok('the offline badge shows when the network goes', await appears(badge))
  ok('the network really is off, for the worker too', await one.evaluate(() => fetch(`/not-kept-${Date.now()}`).then(() => false, () => true)))
  await one.reload()
  ok('the app opens with no network', await appears(nav(one)) && await badge.isVisible())
  await startLifting(one)
  await completeSet(one, 1)
  ok('a set can be logged with no network', done((await stored(one)).current) === 1)
  await one.reload()
  await one.getByRole('progressbar').waitFor()
  ok('the set is still there after reopening with no network', done((await stored(one)).current) === 1)
  await axe(one, 'offline, in a workout')
  await press(one, 'Save workout')
  await heading(one, 'Progress').waitFor()
  await one.context().setOffline(false)
  ok('the offline badge goes when the network is back', await gone(badge))
  // The browser logs each request that could not be made; anything else still fails the run.
  for (let i = errors.length - 1; i >= errorsBefore; i--) if (/net::ERR_(INTERNET_DISCONNECTED|FAILED)|\[vite\] failed to connect|Failed to send error to Vite server/.test(errors[i])) errors.splice(i, 1)

  // ---- Two phones: a workout is open on one while the other finishes a different one
  /** Waits until what this phone has saved passes `test`, then returns it either way. */
  const settles = async (p, test) => {
    for (let i = 0; i < 100; i++) {
      const s = await stored(p)
      if (s && test(s)) return s
      await p.waitForTimeout(100)
    }
    return stored(p)
  }
  const syncNow = async p => {
    await press(p, 'Settings')
    await press(p, /^Account/)
    await press(p, 'Sync now')
    await p.getByText(/^Synced/).waitFor()
  }
  await syncNow(one)
  const firstId = (await stored(one)).history[0].id
  const two = await phone('/')
  await signIn(two, 'Sign in')
  await nav(two).waitFor()
  ok('the second phone gets the workout logged with no network', (await settles(two, s => s.history.length === 1)).history[0]?.id === firstId)

  await tab(one, 'Today').click()
  await startLifting(one)
  await completeSet(one, 1)
  const openOnOne = (await stored(one)).current

  await startLifting(two)
  await completeSet(two, 1)
  await completeSet(two, 2)
  await press(two, 'Save workout')
  await heading(two, 'Progress').waitFor()
  const finishedOnTwo = (await stored(two)).history[0]
  await tab(two, 'Body').click()
  await press(two, 'Log weigh-in')
  const weighIn = (await stored(two)).bodyLog[0]
  await syncNow(two)

  // The first phone is picked up again: opening the app syncs.
  await one.reload()
  await one.getByRole('progressbar').waitFor()
  const merged = await settles(one, s => s.history.length === 2)
  ok('the open workout survives the sync', merged.current?.id === openOnOne.id && done(merged.current) === 1, `${merged.current?.id} with ${done(merged.current)} sets done`)
  ok('the first phone gets the workout finished on the second', merged.history.some(h => h.id === finishedOnTwo.id && done(h) === 2), merged.history.map(h => h.id).join())
  ok('the first phone keeps its own earlier workout', merged.history.some(h => h.id === firstId))
  ok('the first phone gets the second phone’s weigh-in', merged.bodyLog?.some(e => e.date === weighIn.date && e.kg === weighIn.kg))

  await completeSet(one, 2)
  await press(one, 'Save workout')
  await heading(one, 'Progress').waitFor()
  await syncNow(one)
  await two.reload()
  await nav(two).waitFor()
  const both = [firstId, finishedOnTwo.id, openOnOne.id].sort().join()
  const ids = s => s.history.map(h => h.id).sort().join()
  const onTwo = await settles(two, s => ids(s) === both)
  const onOne = await stored(one)
  ok('both phones end with all three workouts', ids(onOne) === both && ids(onTwo) === both, `${ids(onOne)} and ${ids(onTwo)}, expected ${both}`)
  const sets = s => done(s.history.find(h => h.id === openOnOne.id))
  ok('the workout that was open has both its sets on both phones', sets(onOne) === 2 && sets(onTwo) === 2, `${sets(onOne)} and ${sets(onTwo)}`)
}
