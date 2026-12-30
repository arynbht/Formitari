// The app frame: the tabs and the settings gear, Back on an open sheet, a deload week, installing to the home
// screen, working with no network, and two phones syncing while one of them is in a workout. On a real build:
// screens that load later.
import { builtApp, demoData } from './size.mjs'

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
  const phone = async (path, options) => {
    // The manifest has no controls, so nothing is noted before the filter is in place.
    const page = await open('/manifest.webmanifest', options)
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
  // Today offers no gear on a stretch day, so the demo's week has none, whatever day the check runs.
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('workstep-v1')); s.profile.stretchDays = []; localStorage.setItem('workstep-v1', JSON.stringify(s)) })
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
  const size = page.viewportSize(), cut = []
  await page.setViewportSize({ width: 360, height: 640 })
  for (const name of ['Plan', 'Progress', 'Body', 'Today']) {
    await tab(page, name).click()
    await screens[name].waitFor()
    cut.push(...await nav(page).evaluate((bar, on) => {
      const { left, right } = bar.getBoundingClientRect(), dock = document.querySelector('.dock')?.getBoundingClientRect().left ?? innerWidth
      return [...bar.querySelectorAll('button')].flatMap(button => {
        const word = button.lastElementChild, text = document.createRange(), box = button.getBoundingClientRect()
        text.selectNodeContents(word)
        const { paddingLeft, paddingRight } = getComputedStyle(word), room = word.getBoundingClientRect().width - parseFloat(paddingLeft) - parseFloat(paddingRight)
        // A hair too wide is enough for "Progre…"; browsers lay out in 64ths of a pixel.
        const whole = text.getBoundingClientRect().width <= room + 1 / 64
        return whole && box.width >= 44 && box.left >= left && box.right <= right && right <= dock ? [] : [`${word.textContent} on ${on}`]
      })
    }, name))
  }
  await page.setViewportSize(size)
  ok('every tab’s word shows whole on a small phone, beside a main button too', cut.length === 0, cut.join(', '))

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

  // ---- Each tab keeps its place, and a screen is where it will stay as soon as it shows
  const places = await phone('/?demo')
  await nav(places).waitFor()
  await places.goto(`${base}/?noauth`)
  await nav(places).waitFor()
  const layout = () => places.evaluate(() => [...document.querySelectorAll('main h1, main h2, main button')]
    .map(e => { const r = e.getBoundingClientRect(); return `${Math.round(r.x)},${Math.round(r.y + scrollY)}` }).join(' '))
  const scrolled = () => places.evaluate(() => Math.round(window.scrollY))
  const scrollTo = async y => {
    await places.evaluate(y => window.scrollTo(0, y), y)
    await places.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))
    return scrolled()
  }
  const todayAt = await scrollTo(300)
  await tab(places, 'Progress').click()
  await heading(places, 'Progress').waitFor()
  ok('a tab seen for the first time opens at the top', await scrolled() === 0)
  const first = await layout()
  await places.waitForTimeout(700)
  ok('nothing jumps after a screen shows', await layout() === first)
  const progressAt = await scrollTo(200)
  await tab(places, 'Today').click()
  ok('a tab keeps its place when you come back to it', todayAt > 0 && await scrolled() === todayAt, `${await scrolled()} instead of ${todayAt}`)
  await tab(places, 'Progress').click()
  ok('and so does the next one', progressAt > 0 && await scrolled() === progressAt, `${await scrolled()} instead of ${progressAt}`)
  // Settings is at the top of the page: scrolled further, tapping it means going back up first, and that is then the place to return to.
  const nearTop = await scrollTo(8)
  await press(places, 'Settings')
  await press(places, 'Back')
  ok('Back from Settings returns to the same place', nearTop > 0 && await scrolled() === nearTop, `${await scrolled()} instead of ${nearTop}`)

  // ---- A session put away: a bar above the tabs, timers that carry on, and the phone's Back
  const bar = places.getByRole('button', { name: /^Back to the / })
  const runner = places.locator('.sh-session')
  const seconds = text => { const m = /(\d+):(\d\d)/.exec(text); return m ? Number(m[1]) * 60 + Number(m[2]) : NaN }
  /** Once the bar has risen into place, it ends above where the tabs start. */
  const above = () => places.waitForFunction(() => document.querySelector('.sh-bar')?.getBoundingClientRect().bottom <= document.querySelector('nav[aria-label="Main"]').getBoundingClientRect().top,
    null, { timeout: 3000 }).then(() => true, () => false)
  /** Picks today's kind of session and starts it. */
  const begin = async (kind, start) => {
    await tab(places, 'Today').click()
    await press(places, /^Session:/)
    await places.getByRole('group', { name: 'Session' }).getByRole('button', { name: kind, exact: true }).click()
    await press(places, start)
    await runner.waitFor()
  }
  await begin('Lift', /Start workout/)
  ok('a running session has no tabs under it', await nav(places).count() === 0)
  const exercise = (await stored(places)).current.exercises[0].name
  await places.getByRole('button', { name: 'Complete set 1' }).first().click()
  const rest = places.getByRole('timer').locator('.ss-count')
  const restBefore = seconds(await rest.innerText())
  await places.waitForTimeout(900) // the set in hand scrolls into view
  const workoutAt = await scrolled()
  await press(places, 'Put the workout away')
  ok('a workout can be put away', await appears(bar) && await nav(places).isVisible())
  ok('the bar names the exercise and set in hand', (await bar.innerText()).includes(`${exercise}, set 2`), await bar.innerText())
  ok('the bar stands above the tabs', await above())
  const restAway = seconds(await bar.innerText())
  await places.waitForTimeout(2100)
  const restLater = seconds(await bar.innerText())
  ok('the rest time left counts down on the bar', restAway <= restBefore && restAway - restLater >= 1 && restAway - restLater <= 3, `${restBefore}, ${restAway}, ${restLater}`)
  await tab(places, 'Plan').click()
  ok('the bar stays on the other tabs', await bar.isVisible())
  await axe(places, 'a workout put away')
  await bar.click()
  await runner.waitFor()
  ok('the bar goes back to the workout where it was left', await scrolled() === workoutAt, `${await scrolled()} instead of ${workoutAt}`)
  ok('the rest timer is still right on return', Math.abs(seconds(await rest.innerText()) - restLater) <= 2, `${restLater} then ${await rest.innerText()}`)

  await places.goBack()
  ok('the phone’s Back puts a workout away', await appears(bar) && places.url().startsWith(`${base}/?noauth`))
  await tab(places, 'Workout').click()
  ok('the Workout tab goes back to it', await appears(runner))
  await press(places, /^Swap /)
  await places.locator('dialog.sheet[open]').waitFor()
  await places.goBack()
  ok('Back on a sheet in a workout only closes the sheet', await gone(places.locator('dialog.sheet[open]')) && await runner.isVisible())
  await press(places, 'Put the workout away')
  await bar.waitFor()
  await places.reload()
  ok('opening the app with a workout running opens it', await appears(runner) && await bar.count() === 0)
  await places.goBack()
  ok('Back then puts it away', await appears(bar))

  /** Throws the running session out of the saved data, as the cases below only need it to run. */
  const drop = async () => {
    await places.evaluate(() => localStorage.setItem('workstep-v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('workstep-v1')), current: null })))
    await places.reload()
    await nav(places).waitFor()
  }
  for (const [kind, start, noun] of [['Stretch', /Start stretching/, 'stretch'], ['Circuit', /Start circuit/, 'circuit']]) {
    await drop()
    await begin(kind, start)
    const step = await runner.getByRole('heading', { level: 2 }).first().innerText()
    await press(places, `Put the ${noun} away`)
    await bar.waitFor()
    const before = await bar.innerText()
    ok(`a ${noun} put away names the step in hand and its time`, before.includes(step) && seconds(before) > 0 && await above(), before)
    await places.waitForTimeout(2100)
    const after = seconds(await bar.innerText())
    ok(`a ${noun}’s clock carries on while away`, seconds(before) - after >= 1 && seconds(before) - after <= 3, `${seconds(before)} then ${after}`)
    await bar.click()
    const shown = Number(/(\d+) seconds left/.exec(await runner.getByRole('timer').getAttribute('aria-label'))[1])
    ok(`the ${noun} has the same time on return`, Math.abs(shown - after) <= 2, `${after} then ${shown}`)
  }

  // ---- Saved data that can't be read
  await drop()
  const good = await places.evaluate(() => localStorage.getItem('workstep-v1'))
  await places.evaluate(() => localStorage.setItem('workstep-v1', '{"history": broken'))
  await places.reload()
  const problem = places.getByRole('complementary', { name: 'Saved data problem' })
  ok('damaged data is reported in plain words', await appears(problem) && (await problem.innerText()).includes('couldn’t be read'))
  ok('it cannot be dismissed before it is downloaded', await problem.getByRole('button').count() === 1)
  await axe(places, 'damaged data')
  await places.evaluate(data => localStorage.setItem('workstep-v1', data), good)
  await places.reload()
  await nav(places).waitFor()
  await tab(places, 'Body').click()
  ok('the message stays until it is dealt with', await problem.isVisible())
  const [file] = await Promise.all([places.waitForEvent('download'), problem.getByRole('button', { name: 'Download it' }).click()])
  let text = ''
  for await (const chunk of await file.createReadStream()) text += chunk
  ok('the download holds the data as it was', text === '{"history": broken', text.slice(0, 40))
  await problem.getByRole('button', { name: 'Remove from this phone' }).click()
  await places.reload()
  await nav(places).waitFor()
  ok('once removed, the message is gone', await problem.count() === 0)

  // ---- Screens that load later, on a real build
  const app = await builtApp(), phones = []
  try {
    app.signedIn = true
    const data = (await demoData(open)).replace(/"stretchDays":\[[^\]]*\]/, '"stretchDays":[]') // a lift is offered whatever day it is
    /** A phone with weeks of history, on the built app. */
    const built = async options => {
      const p = await phone('/manifest.webmanifest', options)
      phones.push(p)
      await p.context().addInitScript(saved => { if (!localStorage.getItem('workstep-v1')) localStorage.setItem('workstep-v1', saved) }, data)
      return p
    }
    const today = p => p.getByRole('button', { name: /^Session:/ })

    // Slow to arrive: every script but the first is held back, and each frame is looked at for an empty screen.
    const slow = await built({ serviceWorkers: 'block' })
    await slow.route(/\/assets\/(?!index-).*\.js$/, async route => { await new Promise(r => setTimeout(r, 700)); await route.continue() })
    await slow.goto(app.url)
    await today(slow).waitFor()
    const watch = () => slow.evaluate(() => {
      window.blank = 0
      const look = () => {
        if (![...document.querySelectorAll('main, .k-state')].some(e => e.checkVisibility() && e.innerText.trim())) window.blank++
        requestAnimationFrame(look)
      }
      look()
    })
    await watch()
    await tab(slow, 'Plan').click()
    ok('a tab still on its way leaves the one on show in place', await today(slow).isVisible())
    ok('it opens when it arrives', await appears(heading(slow, 'Plan')))
    await tab(slow, 'Today').click()
    await press(slow, /Start workout/)
    ok('a workout still on its way is not a blank screen, and then opens', await appears(slow.getByRole('progressbar')))
    const blank = await slow.evaluate(() => window.blank)
    ok('no frame was blank while screens loaded', blank === 0, `${blank} blank frames`)

    // Opened once, then no network: screens never visited still open.
    const off = await built()
    await off.goto(app.url)
    await today(off).waitFor()
    await off.evaluate(() => navigator.serviceWorker.ready)
    const before = errors.length
    await off.context().setOffline(true)
    await off.reload()
    ok('the built app opens with no network', await appears(today(off)))
    for (const name of ['Plan', 'Progress', 'Body']) {
      await tab(off, name).click()
      ok(`${name} opens with no network, not visited before`, await appears(heading(off, name)))
    }
    await press(off, 'Settings')
    ok('Settings opens with no network', await appears(heading(off, 'Settings')))
    for (const [kind, start, noun] of [['Lift', /Start workout/, 'workout'], ['Stretch', /Start stretching/, 'stretch'], ['Circuit', /Start circuit/, 'circuit']]) {
      await off.evaluate(() => localStorage.setItem('workstep-v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('workstep-v1')), current: null })))
      await off.reload()
      await tab(off, 'Today').click()
      await press(off, /^Session:/)
      await off.getByRole('group', { name: 'Session' }).getByRole('button', { name: kind, exact: true }).click()
      await press(off, start)
      ok(`a ${noun} starts with no network`, await appears(off.getByRole('button', { name: `Put the ${noun} away` }))
        && await appears(off.locator('.sh-session').getByRole(kind === 'Lift' ? 'progressbar' : 'timer')))
    }
    for (let i = errors.length - 1; i >= before; i--) if (/net::ERR_(INTERNET_DISCONNECTED|FAILED)/.test(errors[i])) errors.splice(i, 1)

    // A screen's script that fails to download says so, and can be had once the network is back.
    const unopened = p => p.getByRole('heading', { name: 'Couldn’t open this screen' })
    for (const [name, opened] of [['Today', today], ['Plan', p => heading(p, 'Plan')]]) {
      const flaky = await built({ serviceWorkers: 'block' })
      const from = errors.length
      let down = true
      await flaky.route(new RegExp(`/assets/${name}-[^/]*\\.js$`), route => down ? route.abort() : route.continue())
      await flaky.goto(app.url)
      if (name !== 'Today') await tab(flaky, name).click()
      ok(`${name} whose script fails to download says it couldn’t open`, await appears(unopened(flaky)))
      down = false
      if (name === 'Today') {
        await press(flaky, 'Reload')
        ok('Reload opens Today once the network is back', await appears(opened(flaky)))
      } else {
        await tab(flaky, 'Today').click()
        ok('the other tabs still open after that', await appears(today(flaky)))
        await tab(flaky, name).click()
        ok(`tapping ${name} again fetches it once the network is back`, await appears(opened(flaky)))
      }
      // The failed download and React's report of it are expected here.
      for (let i = errors.length - 1; i >= from; i--) if (/net::ERR_FAILED|dynamically imported module/.test(errors[i])) errors.splice(i, 1)
    }
  } finally {
    // Closed first: a page fetches the other screens ahead, and would find nobody there.
    await Promise.all(phones.map(p => p.close()))
    await app.stop()
  }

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
  await heading(one, 'Set up Formitari').waitFor()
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
  await press(one, 'Finish')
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
  await press(two, 'Finish')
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
  await press(one, 'Finish')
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
