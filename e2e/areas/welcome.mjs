// Welcome and accounts: a new account, the ways it can be refused, signing out and back in,
// and a second phone that gets everything back.
export const complete = true

export default async function welcome({ open, ok, axe, errors }) {
  const email = `welcome-${Date.now()}@example.test`, password = 'check-password-workstep'
  const landing = p => p.getByRole('heading', { name: 'Know what to lift today' })
  const setup = p => p.getByRole('heading', { name: 'Set up WorkStep' })
  const failed = p => p.getByRole('heading', { name: 'Couldn’t load your account' })
  const press = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' }).click()
  const submit = (p, name) => p.locator('form').getByRole('button', { name })
  const fill = async (p, address, secret) => {
    await p.getByLabel('Account email').fill(address)
    await p.getByLabel('Account password').fill(secret)
  }
  const says = async (p, name, text) => {
    const found = await p.getByText(text).waitFor().then(() => true, () => false)
    ok(name, found, found ? '' : (await p.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 200))
  }
  const stored = p => p.evaluate(() => JSON.parse(localStorage.getItem('workstep-v1')))
  const kept = s => JSON.stringify({ profile: s.profile, history: s.history.map(h => h.id), bodyLog: s.bodyLog })

  /** A new phone. Only controls on the welcome screens count here: what comes after sign-in belongs to other areas. */
  const phone = async () => {
    const page = await open('/')
    await page.context().addInitScript(() => {
      const tell = window.__control
      window.__control = (...args) => document.querySelector('.welcome, .welcome-wait') ? tell(...args) : undefined
    })
    await page.reload()
    await landing(page).waitFor()
    return page
  }
  const signIn = async (p, secret = password) => {
    await press(p, 'Sign in')
    await fill(p, email, secret)
    await submit(p, 'Sign in').click()
  }

  // ---- Create an account
  const one = await phone()
  await press(one, 'Create account')
  await press(one, 'Back')
  ok('back from the form returns to the first screen', await landing(one).isVisible())
  await press(one, 'Sign in')
  await press(one, 'Create an account instead')
  await press(one, 'I already have an account')
  ok('the two forms lead to each other', await one.getByRole('heading', { name: 'Sign in' }).isVisible())
  await press(one, 'Create an account instead')
  ok('nothing can be sent while the fields are empty', await submit(one, 'Create account').isDisabled())
  await fill(one, email, 'short')
  await submit(one, 'Create account').click()
  await says(one, 'a short password is refused in plain words', 'Use a password of at least 8 characters.')
  await axe(one, 'sign-up, refused')
  await fill(one, email, password)
  await submit(one, 'Create account').click()
  await setup(one).waitFor()
  ok('a new account goes to setup', true)

  // ---- Something to get back later: a plan, a finished workout and a weigh-in
  await one.getByRole('textbox', { name: /name/i }).fill('Robin')
  await press(one, /Get Stronger/)
  for (let i = 0; i < 3; i++) await press(one, 'Continue')
  await press(one, 'Build my plan')
  await press(one, /^Session:/)
  await one.getByRole('group', { name: 'Session' }).getByRole('button', { name: 'Lift', exact: true }).click()
  await press(one, /Start workout/)
  await one.getByRole('button', { name: 'Complete set 1' }).first().click()
  await press(one, 'Dismiss rest timer')
  await press(one, 'Save workout')
  await one.getByRole('heading', { name: 'Progress' }).waitFor()
  await one.getByRole('button', { name: 'Body' }).last().click()
  await press(one, 'Log weigh-in')
  await one.reload()
  await one.locator('nav[aria-label="Main"]').waitFor()
  ok('a reload stays signed in', await landing(one).count() === 0)
  const saved = await stored(one)
  ok('there is a plan, a workout and a weigh-in to keep', saved.profile?.name === 'Robin' && saved.history.length === 1 && saved.bodyLog?.length === 1)

  // ---- Sign out
  await press(one, 'Settings')
  await press(one, /^Account/)
  ok('settings says who is signed in', await one.getByText(email).last().isVisible())
  await press(one, 'Sync now')
  await one.getByText(/^Synced/).waitFor()
  await press(one, 'Sign out')
  await landing(one).waitFor()
  await one.reload()
  await landing(one).waitFor()
  ok('signing out lasts after a reload', true)
  ok('signing out keeps the workouts on the phone', kept(await stored(one)) === kept(saved))

  // ---- An email already used, and a wrong password
  await press(one, 'Create account')
  await says(one, 'creating an account warns that this phone holds another’s workouts', /Creating an account clears them from this phone/)
  await fill(one, email, password)
  await submit(one, 'Create account').click()
  await says(one, 'an email already used is refused', 'That email already has an account. Try signing in instead.')
  ok('a refused sign-up clears nothing', kept(await stored(one)) === kept(saved))
  await press(one, 'I already have an account')
  await says(one, 'signing in warns about a different account', /Signing in to a different account than last time/)
  await fill(one, email, 'not-the-password')
  await submit(one, 'Sign in').click()
  await says(one, 'a wrong password is refused', 'Wrong email or password. Check both and try again.')

  // ---- Sign in again
  await fill(one, email, password)
  await submit(one, 'Sign in').click()
  await one.locator('nav[aria-label="Main"]').waitFor()
  ok('signing in again opens the app, not setup', await setup(one).count() === 0)

  // ---- A second phone
  const two = await phone()
  await signIn(two)
  await two.locator('nav[aria-label="Main"]').waitFor()
  ok('a second phone skips setup', await setup(two).count() === 0)
  await two.reload()
  await two.locator('nav[aria-label="Main"]').waitFor()
  const got = await stored(two)
  ok('a second phone gets the plan, the workout and the weigh-in back', kept(got) === kept(saved), kept(got) === kept(saved) ? '' : `${kept(got)} instead of ${kept(saved)}`)
  await two.getByRole('button', { name: 'Progress' }).last().click()
  await press(two, 'History')
  ok('the workout is in the second phone’s history', await two.locator('section[aria-label="History"] li').count() === 1)
  await two.getByRole('button', { name: 'Body' }).last().click()
  ok('the weigh-in is on the second phone’s Body screen', await two.locator('section[aria-label="Weigh-ins"] li').count() === 1)
  await press(two, 'Settings')
  await press(two, /^Account/)
  await press(two, 'Sign out')
  await landing(two).waitFor()

  // ---- A phone that signs in while the account can't be loaded
  const three = await phone()
  await three.route('**/api/state', route => route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"Sync failed."}' }))
  await signIn(three)
  await failed(three).waitFor()
  ok('a failed load says so instead of starting setup', await setup(three).count() === 0)
  await axe(three, 'account not loaded')
  await press(three, 'Sign out')
  await landing(three).waitFor()
  ok('a failed load can be left by signing out', true)
  await signIn(three)
  await failed(three).waitFor()
  await three.unroute('**/api/state')
  await press(three, 'Try again')
  await three.locator('nav[aria-label="Main"]').waitFor()
  ok('try again loads the account', kept(await stored(three)) === kept(saved))

  // The browser logs each refusal above; anything beyond them still fails the run.
  for (const status of [400, 422, 401, 500, 500]) {
    const i = errors.findIndex(e => e.includes(`status of ${status} `))
    if (i >= 0) errors.splice(i, 1)
  }
}
