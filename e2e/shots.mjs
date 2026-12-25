// Read-only UI harness: screenshots, overflow, axe, target size, input font size, stable names.
// Drives the dev server (the ?demo state exists only under `vite dev`) with Edge via playwright-core + axe-core.
// It never writes app state anywhere but the browser's own throwaway profile.
import { chromium } from 'playwright-core'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const CONTRACT = `Usage: node e2e/shots.mjs <url> [options]

  url                      dev server, for example http://localhost:5233
  --screens a,b,c          auth,onboarding,today,session,plan,progress,body,settings (default: all eight)
  --out dir                write <screen>-<width>[-dark].png into dir (no screenshots without it)
  --pair baselineDir       with --out: also write <screen>-<width>-pair.png, baselineDir (before) | new (after)
  --names                  assert the stable accessible names and selectors (brief, section 5)
  --dark                   emulate a dark colour scheme (files get a -dark suffix)
  --full                   full-page screenshots instead of the top of the screen
  --sizes WxH,...          viewports (default 390x664,360x640,430x739: phones, browser bars showing)
  --text-zoom N            text size in percent (200 = 200%) via the root font size
  --reach                  assert each screen's main action is on screen and uncovered, unscrolled
  --help                   this text

Pages open as a touch phone (isMobile, hasTouch).
Checks, one PASS or FAIL line each: overflow, axe (wcag2a, wcag2aa, wcag21aa), target size under
44px (48px in session), input font under 16px, stable names (with --names), reach (with --reach).
Exit 1 on any FAIL.`

const argv = process.argv.slice(2)
if (argv.includes('--help') || argv.includes('-h')) { console.log(CONTRACT); process.exit(0) }
const BASE = argv.find(a => /^https?:\/\//.test(a))
if (!BASE) { console.error(CONTRACT); process.exit(2) }
const opt = name => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1] }
const flag = name => argv.includes(name)
const ALL = ['auth', 'onboarding','today', 'session', 'plan', 'progress', 'body', 'settings']
const screens = (opt('--screens') ?? ALL.join(',')).split(',').map(s => s.trim()).filter(Boolean)
for (const s of screens) if (!ALL.includes(s)) { console.error(`unknown screen: ${s}`); process.exit(2) }
const sizes = (opt('--sizes') ?? '390x664,360x640,430x739').split(',').map(s => s.split('x').map(Number))
const OUT = opt('--out'), PAIR = opt('--pair'), NAMES = flag('--names'), DARK = flag('--dark'), FULL = flag('--full')
const ZOOM = opt('--text-zoom') ? Number(opt('--text-zoom')) : 0
const REACH = flag('--reach')
if (PAIR && !OUT) { console.error('--pair needs --out'); process.exit(2) }

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const axeSrc = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8')
const results = []
const line = (pass, name, detail = '') => { results.push(pass); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }

const route = s => s === 'auth' ? '/' : s === 'onboarding' ? '/?noauth' : s === 'session' ? '/?demo=session' : s === 'settings' ? '/?demo' : `/?demo#${s}`
const ready = async (page, s) => {
  const h = (name, exact) => page.getByRole('heading', { name, exact }).first().waitFor({ timeout: 15000 })
  if (s === 'auth') await h('Know what to lift today')
  else if (s === 'onboarding') await h('Set up WorkStep')
  else if (s === 'session') { await page.getByRole('progressbar').first().waitFor({ timeout: 15000 }); await page.locator('.ss-more').first().click().catch(() => {}) } // the note and Add set live in the card's More drawer
  else if (s === 'today') {
    // Stretch days open Today on Stretch; the checks below are for the lift preview, whatever the weekday.
    await page.getByRole('button', { name: /^Session:/ }).click({ timeout: 15000 })
    await page.getByRole('group', { name: 'Session' }).getByRole('button', { name: 'Lift', exact: true }).click({ timeout: 15000 })
    await h(/Upper|Lower|Push|Pull|Legs/)
  }
  else if (s === 'plan') await h('Plan', true)
  else if (s === 'settings') { await page.getByRole('button', { name: 'Settings', exact: true }).click({ timeout: 15000 }); await h('Settings') }
  else await h(s === 'progress' ? 'Progress' : /Body|Weight/i)
  // Settings sections open in place; open the ones whose controls are checked below.
  if (s === 'settings') for (const n of [/^Reminders/, /^Cloud sync/, /^Your data/]) await page.getByRole('button', { name: n }).click()
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(400)
}

// ---- checks
async function overflow(page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}
async function axeCheck(page) {
  await page.evaluate(axeSrc)
  return page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'] }))
    .violations.map(v => `${v.id}(${v.nodes.length}) ${v.nodes[0].target.join(' ')}`))
}
async function smallTargets(page, min) {
  return page.evaluate(min => {
    const out = []
    const sel = 'a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab], [role=checkbox], [role=switch]'
    for (const el of document.querySelectorAll(sel)) {
      if (el.closest('[inert], [hidden]') || (el.disabled)) continue
      const cs = getComputedStyle(el)
      if (cs.visibility === 'hidden' || cs.display === 'none') continue
      let box = el
      // a visually hidden checkbox or radio is operated through its label
      if (el.matches('input[type=checkbox], input[type=radio], input[type=file]')) {
        const r0 = el.getBoundingClientRect()
        if (r0.width < 2 || r0.height < 2 || cs.opacity === '0' || cs.position === 'absolute') box = el.closest('label') ?? el
      }
      const r = box.getBoundingClientRect()
      if (r.width === 0 && r.height === 0) continue
      if (r.right < 0 || r.bottom < 0) continue
      if (r.width < min - 0.5 || r.height < min - 0.5) {
        const name = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('name') || '').trim().slice(0, 24)
        out.push(`${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : ''} "${name}" ${Math.round(r.width)}x${Math.round(r.height)}`)
      }
    }
    return out
  }, min)
}
async function smallInputs(page) {
  return page.evaluate(() => {
    const out = []
    for (const el of document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]), select, textarea')) {
      const cs = getComputedStyle(el)
      if (cs.display === 'none' || cs.visibility === 'hidden') continue
      const fs = parseFloat(cs.fontSize)
      if (fs < 16) out.push(`${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.name || el.type || '').slice(0, 24)}" ${fs}px`)
    }
    return out
  })
}

// ---- reach: the main action is wholly on screen at scroll 0, with nothing over its centre
const MAIN = {
  today: p => p.locator('.td-start'),
  session: p => p.locator('.set-go'),
  body: p => p.getByRole('button', { name: 'Log weigh-in' }),
  onboarding: p => p.getByRole('button', { name: 'Continue' }),
  auth: p => p.getByRole('button', { name: 'Sign in', exact: true }),
}
async function reach(page, s, tag, w, h) {
  if (!MAIN[s]) return line(true, `reach ${tag}`, 'no main action')
  // ready() opens the session card's More drawer for the other checks; measure it closed, as first seen
  if (s === 'session') for (const more of await page.locator('.ss-more[aria-expanded="true"]').all()) await more.click()
  const main = MAIN[s](page).first()
  if (!(await main.count())) return line(false, `reach ${tag}`, 'main action not found')
  await page.evaluate(() => {
    document.activeElement?.blur()
    for (const el of document.querySelectorAll('*')) if (el.scrollTop || el.scrollLeft) el.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  })
  await page.waitForTimeout(400)
  const r = await main.evaluate(el => {
    const b = el.getBoundingClientRect()
    const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)
    const cls = hit && typeof hit.className === 'string' && hit.className ? '.' + hit.className.split(' ')[0] : ''
    return {
      left: b.left, top: b.top, right: b.right, bottom: b.bottom, empty: !b.width || !b.height,
      cover: hit && !el.contains(hit) ? hit.tagName.toLowerCase() + cls : '',
    }
  })
  const why = []
  if (r.empty) why.push('main action is not rendered')
  else {
    if (r.bottom > h + 0.5) why.push(`ends ${Math.round(r.bottom - h)}px below the screen (bottom ${Math.round(r.bottom)}px of ${h}px)`)
    if (r.top < -0.5) why.push(`starts ${Math.round(-r.top)}px above the screen`)
    if (r.left < -0.5 || r.right > w + 0.5) why.push(`off the side (${Math.round(r.left)} to ${Math.round(r.right)}px of ${w}px)`)
    if (r.cover) why.push(`centre covered by ${r.cover}`)
  }
  line(why.length === 0, `reach ${tag}`, why.join('; '))
  if (s === 'today') await rows(page, tag, h)
}

// Today's first screen: whole exercise rows (the warm-up row counts) above the Start dock, unscrolled
async function rows(page, tag, h) {
  const min = h >= 664 ? 3 : 2
  const n = await page.evaluate(() => {
    const dock = document.querySelector('.dock')
    const floor = dock ? dock.getBoundingClientRect().top : 0
    return [...document.querySelectorAll('section[aria-label="Today\'s exercises"] > ul > li')]
      .filter(li => { const b = li.getBoundingClientRect(); return b.height > 0 && b.top >= 0 && b.bottom <= floor + 0.5 }).length
  })
  line(n >= min, `rows above the dock ${tag}`, `${n} visible, need ${min}`)
}

// ---- stable names (brief, section 5). Each: [description, locator factory, min, max, pill that opens its sheet]
const inSheet = name => p => p.locator('dialog.sheet[open]').getByRole('button', { name })
const TABS = ['Today', 'Plan', 'Progress', 'Body']
const tabLocs = TABS.map(t => [`button ${t} (nav, last)`, p => p.getByRole('button', { name: t }).last(), 1, 1])
// Plan opens on Week; an entry that lives behind the other segment names it last.
const segment = (page, name) => page.getByRole('group', { name: 'Plan view' }).getByRole('button', { name, exact: true }).click()
const gearLoc =['button Settings (gear)', p => p.getByRole('button', { name: 'Settings', exact: true }), 1, 1]
const NAMED = {
  auth: [
    ['heading Know what to lift today', p => p.getByRole('heading', { name: 'Know what to lift today' }), 1, 1],
    ['button Sign in', p => p.getByRole('button', { name: 'Sign in', exact: true }), 1, 1],
    ['button Create account', p => p.getByRole('button', { name: 'Create account', exact: true }), 1, 1],
  ],
  onboarding: [
    ['heading Set up WorkStep', p => p.getByRole('heading', { name: 'Set up WorkStep' }), 1, 1],
    ['textbox /name/i', p => p.getByRole('textbox', { name: /name/i }), 1, 1],
    ['button /Get Stronger/', p => p.getByRole('button', { name: /Get Stronger/ }), 1, 1],
    ['button Continue', p => p.getByRole('button', { name: 'Continue' }), 1, 1],
  ],
  today: [
    ['heading day name', p => p.getByRole('heading', { name: /Upper|Lower|Push|Pull|Legs/ }), 1, Infinity],
    ['button /Start workout/', p => p.getByRole('button', { name: /Start workout/ }), 1, 1],
    ['button 30 min', inSheet('30 min'), 1, 1, /^Time:/],
    ['button 45 min', inSheet('45 min'), 1, 1, /^Time:/],
    ['section Today\'s exercises', p => p.locator('section[aria-label="Today\'s exercises"]'), 1, 1],
    ['.ex-row in Today\'s exercises', p => p.locator('section[aria-label="Today\'s exercises"] .ex-row'), 3, Infinity],
    ['.ex-row', p => p.locator('.ex-row'), 3, Infinity],
    ...tabLocs, gearLoc,
  ],
  session: [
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
    ['button Save workout', p => p.getByRole('button', { name: 'Save workout' }), 1, 1],
    ['h3 exercise names', p => p.locator('h3'), 2, Infinity],
    ['.check aria-pressed', p => p.locator('.check[aria-pressed]'), 3, Infinity],
    ['.check without aria-pressed', p => p.locator('.check:not([aria-pressed])'), 0, 0],
    // finishers only exist once a weight-loss plan is started, so the demo state has none
    ['.check-row input (finishers, optional)', p => p.locator('.check-row input'), 0, Infinity],
  ],
  plan: [
    ['heading Plan (exact)', p => p.getByRole('heading', { name: 'Plan', exact: true }), 1, 1],
    ['button Show all', p => p.getByRole('button', { name: 'Show all' }), 1, 1, null, 'Exercises'],
    ['section Exercise library', p => p.locator('section[aria-label="Exercise library"]'), 1, 1, null, 'Exercises'],
    ['button split and weekdays (pill)', p => p.getByRole('button', { name: /^Split and weekdays:/ }), 1, 1],
    ['heading with progress (none)', p => p.getByRole('heading', { name: /progress/i }), 0, 0],
    ...tabLocs, gearLoc,
  ],
  progress: [
    ['heading Progress', p => p.getByRole('heading', { name: 'Progress' }), 1, 1],
    ['text History (one)', p => p.getByText('History'), 1, 1],
    ['text /history/i (one)', p => p.getByText(/history/i), 1, 1],
    ['section History li', p => p.locator('section[aria-label="History"] li'), 3, Infinity],
    ...tabLocs, gearLoc,
  ],
  body: [
    ['button Log weigh-in', p => p.getByRole('button', { name: 'Log weigh-in' }), 1, 1],
    ['button Start this plan', p => p.getByRole('button', { name: 'Start this plan' }), 0, 1],
    ['heading with settings (none)', p => p.getByRole('heading', { name: /settings/i }), 0, 0],
    ...tabLocs, gearLoc,
  ],
  settings: [
    ['heading Settings', p => p.getByRole('heading', { name: 'Settings' }), 1, 1],
    ['button /Download calendar reminders/', p => p.getByRole('button', { name: /Download calendar reminders/ }), 1, 1],
    ['label /Sync key/', p => p.getByLabel(/Sync key/), 1, 1],
    ['button Connect', p => p.getByRole('button', { name: 'Connect' }), 1, 1],
    ['input[type=file][accept*=csv]', p => p.locator('input[type=file][accept*=csv]'), 1, 1],
    ['button Back', p => p.getByRole('button', { name: 'Back', exact: true }), 1, 1],
    ...tabLocs,
  ],
}
let nameTotal = 0, nameFailed = 0
async function names(page, s, tag) {
  // Upcoming exercises are folded, with their Swap and Skip: open them to count, then fold them again.
  const folded = s === 'session' ? await page.locator('.ss-open[aria-expanded="false"]').all() : []
  const opened = s === 'session' ? page.locator('.ss-open[aria-expanded="true"]') : null
  for (let i = folded.length; i > 0; i--) await page.locator('.ss-open[aria-expanded="false"]').first().click()
  for (const [desc, mk, min, max, pill, seg] of NAMED[s]) {
    nameTotal++
    if (seg) await segment(page, seg)
    if (pill) await page.getByRole('button', { name: pill }).click()
    const n = await mk(page).count()
    if (pill) await page.locator('dialog.sheet[open]').getByRole('button', { name: 'Close' }).click()
    if (seg) await segment(page, 'Week')
    const pass = n >= min && n <= max
    if (!pass) { nameFailed++; line(false, `names ${tag} ${desc}`, `found ${n}, expected ${min}${max === Infinity ? '+' : max === min ? '' : '..' + max}`) }
  }
  if (opened) while (await opened.count()) await opened.first().click()
}

// ---- the per-page checks
async function checks(page, s, tag) {
  const over = await overflow(page)
  line(over <= 0, `overflow ${tag}`, over > 0 ? `${over}px` : '')
  const ax = await axeCheck(page)
  line(ax.length === 0, `axe ${tag}`, ax.join('; '))
  const small = await smallTargets(page, s === 'session' ? 48 : 44)
  line(small.length === 0, `target size ${tag} (min ${s === 'session' ? 48 : 44}px)`, small.length ? `${small.length}: ` + small.slice(0, 6).join('; ') : '')
  const inputs = await smallInputs(page)
  line(inputs.length === 0, `input font ${tag} (min 16px)`, inputs.slice(0, 6).join('; '))
}

// Plan's Exercises segment and its two sheets get the same checks (and a screenshot each) as the screen itself.
async function planParts(page, tag, w) {
  const part = async name => {
    await page.waitForTimeout(400)
    await checks(page, 'plan', `${tag} ${name}`)
    if (OUT) await page.screenshot({ path: join(OUT, `plan-${name}-${w}${DARK ? '-dark' : ''}.png`), fullPage: FULL })
  }
  const close = () => page.locator('dialog.sheet[open]').getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: /^Split and weekdays:/ }).click()
  await part('split-sheet')
  await close()
  await segment(page, 'Exercises')
  await part('exercises')
  await page.locator('section[aria-label="Exercise library"] li button').first().click()
  await part('exercise-sheet')
  await close()
  await segment(page, 'Week')
}

// ---- pair image: before | after, side by side, drawn in the browser (no image library)
async function pair(browser, beforeFile, afterFile, outFile) {
  const b = readFileSync(beforeFile).toString('base64'), a = readFileSync(afterFile).toString('base64')
  const pg = await browser.newPage({ viewport: { width: 400, height: 400 } })
  await pg.setContent(`<body style="margin:0;background:#888;display:flex;gap:16px;align-items:flex-start;width:max-content"><img id=b src="data:image/png;base64,${b}"><img id=a src="data:image/png;base64,${a}"></body>`)
  await pg.evaluate(() => Promise.all([...document.images].map(i => i.decode())))
  const dim = await pg.evaluate(() => ({ w: document.body.scrollWidth, h: document.body.scrollHeight }))
  await pg.setViewportSize({ width: dim.w, height: dim.h })
  await pg.screenshot({ path: outFile, fullPage: true })
  await pg.close()
}

// ---- run
if (OUT) mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ executablePath: EDGE, headless: true })
for (const s of screens) {
  for (const [w, h] of sizes) {
    const tag = `${s}@${w}x${h}${DARK ? ' dark' : ''}`
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, colorScheme: DARK ? 'dark' : 'light', reducedMotion: 'reduce' })
    const page = await ctx.newPage()
    try {
      await page.goto(BASE + route(s))
      await ready(page, s)
      if (ZOOM) { await page.addStyleTag({ content: `html{font-size:${ZOOM}% !important}` }); await page.waitForTimeout(200) }
      await checks(page, s, tag)
      if (NAMES && w === sizes[0][0]) await names(page, s, tag)
      if (OUT) {
        const file = join(OUT, `${s}-${w}${DARK ? '-dark' : ''}.png`)
        await page.evaluate(() => window.scrollTo(0, 0))
        await page.screenshot({ path: file, fullPage: FULL })
        if (PAIR) {
          const before = join(PAIR, `${s}-${w}${DARK ? '-dark' : ''}.png`)
          if (existsSync(before)) { await pair(browser, before, file, join(OUT, `${s}-${w}${DARK ? '-dark' : ''}-pair.png`)); line(true, `pair ${tag}`) }
          else line(false, `pair ${tag}`, `no baseline ${before}`)
        }
      }
      if (s === 'plan') await planParts(page, tag, w)
      if (REACH) await reach(page, s, tag, w, h) // last: it closes drawers and resets scroll
    } catch (e) {
      line(false, `run ${tag}`, String(e.message).split('\n')[0])
    }
    await ctx.close()
  }
}
await browser.close()
if (NAMES) line(nameFailed === 0, `stable names: ${nameTotal} locators, ${nameFailed} failed`)
const failed = results.filter(r => !r).length
console.log(`\n${results.length - failed}/${results.length} passed${NAMES ? `; ${nameTotal} locators, ${nameFailed} failed` : ''}`)
process.exit(failed ? 1 : 0)
