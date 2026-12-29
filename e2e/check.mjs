// The full check: starts the app, uses it like a person would, says PASS or FAIL, stops it.
//
//   node e2e/check.mjs                     everything
//   node e2e/check.mjs --only today,plan   those areas
//   node e2e/check.mjs --list              the areas
//   node e2e/check.mjs --url <address>     an app that is already running
//
//   node e2e/check.mjs --shots <folder>    also saves a picture of every screen measured
//
// An area is a file in e2e/areas/ (what a person does there: a function given
// { base, open, regular, ok, axe }, see tools()), a file in e2e/screens/ (what is measured there,
// see measure.mjs), or both. An area that has everything says `complete`, and then fails for any
// control it never used (controls.mjs). body.mjs is the example to follow. Areas share nothing, so they run side by side.
//
// e2e/known/<area>.json lists checks that fail today and the card that fixes each. They print as
// KNOWN. One that passes again fails the run until its line is taken out.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { chromium } from 'playwright-core'
import { startApp } from './app.mjs'
import { browserPath } from './browser.mjs'
import { controls } from './controls.mjs'
import { measure } from './measure.mjs'

const PHONE = { viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true, acceptDownloads: true }

const here = new URL('./', import.meta.url)
const namesIn = dir => readdirSync(new URL(dir, here)).filter(f => f.endsWith('.mjs')).map(f => f.slice(0, -4))
const files = namesIn('areas/')
const screens = namesIn('screens/').filter(n => n !== 'shared')
const all = [...new Set([...files, ...screens])].sort()
const args = process.argv.slice(2)
const opt = name => { const i = args.indexOf(name); return i < 0 ? undefined : args[i + 1] }
if (args.includes('--list')) { console.log(all.join('\n')); process.exit(0) }
const wanted = opt('--only')?.split(',').map(s => s.trim()).filter(Boolean) ?? all
const strange = wanted.filter(a => !all.includes(a))
if (strange.length || !wanted.length) { console.error(`No such area: ${strange.join(', ')}. The areas are: ${all.join(', ')}`); process.exit(2) }

const knownIn = area => { const f = new URL(`known/${area}.json`, here); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : [] }
const known = Object.fromEntries(all.map(a => [a, knownIn(a)]))
const axeSrc = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8')
const results = []
// Read from the source: Node can't import the app's TypeScript on every machine.
const exerciseNames = readdirSync(new URL('../src/data/', here)).filter(f => /^exercises.*\.ts$/.test(f))
  .flatMap(f => [...readFileSync(new URL(`../src/data/${f}`, here), 'utf8').matchAll(/\['[a-z0-9-]+', (?:'([^']+)'|"([^"]+)"), /g)].map(m => m[1] ?? m[2]))

function record(area, name, pass, detail = '') {
  const listed = known[area].find(k => k.check === name)
  const verdict = listed ? (pass ? 'FAIL' : 'KNOWN') : pass ? 'PASS' : 'FAIL'
  const why = listed ? (pass ? `passes again: take its line out of e2e/known/${area}.json` : `${listed.card}: ${detail}`) : detail
  results.push(verdict)
  console.log(`${verdict.padEnd(5)}  ${area}: ${name}${why ? `  ${why}` : ''}`)
}

/**
 * The page's load event comes before its first screen, which is fetched by itself. Opening or reloading a page also
 * waits for that screen, so a check can read it at once. A page kept from loading its screen is handed over as it is.
 */
function waitForScreen(page) {
  const arrived = () => page.waitForFunction(() => {
    const root = document.getElementById('root')
    return !root || (root.childElementCount > 0 && !root.querySelector('.k-state-loading'))
  }, null, { timeout: 3000 }).catch(() => {})
  for (const how of ['goto', 'reload']) {
    const go = page[how].bind(page)
    page[how] = async (...args) => { const response = await go(...args); if (response?.headers()['content-type']?.includes('text/html')) await arrived(); return response }
  }
}

/** What an area's function is given. */
function tools(browser, base, area, watched) {
  const errors = []
  const contexts = []
  const ok = (name, pass, detail) => record(area, name, !!pass, detail)
  const t = {
    base, ok, errors, contexts,
    /** A page in a new browser profile (or in `context`), at `path`, as a touch phone. `wait: false` doesn't wait for a screen. */
    async open(path = '/', { context, wait = true, ...options } = {}) {
      const ctx = context ?? await browser.newContext({ ...PHONE, ...options })
      if (!context) { contexts.push(ctx); await watched.follow(ctx) }
      const page = await ctx.newPage()
      page.setDefaultTimeout(10_000)
      page.on('pageerror', e => errors.push(`page error: ${e.message}`))
      page.on('console', m => { if (m.type() === 'error') errors.push(`console: ${m.text()}`) })
      if (wait) waitForScreen(page)
      await page.goto(base + path)
      return page
    },
    /**
     * A page for someone who has used the app for weeks, already past sign-in, on `tab`. What they change survives a
     * reload. `saved` adds to their saved data (an AppState from src/types.ts).
     */
    async regular(tab = 'today', saved = {}, options) {
      const context = await browser.newContext({ ...PHONE, ...options })
      contexts.push(context)
      // Getting there passes through Today, whose controls aren't this area's, so watching starts after it.
      const first = await context.newPage()
      await first.goto(`${base}/?demo`)
      await first.locator('nav[aria-label="Main"]').waitFor()
      await first.evaluate(more => localStorage.setItem('workstep-v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('workstep-v1')), ...more })), saved)
      await first.close()
      await watched.follow(context)
      const page = await t.open(`/?noauth#${tab}`, { context })
      await page.locator('nav[aria-label="Main"]').waitFor()
      return page
    },
    async axe(page, label) {
      await page.evaluate(axeSrc)
      const bad = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'] }))
        .violations.map(v => `${v.id}(${v.nodes.length}) ${v.nodes[0].target.join(' ')}`))
      ok(`accessibility: ${label}`, bad.length === 0, bad.join('; '))
    },
  }
  return t
}

async function runArea(browser, base, area) {
  const watched = controls(exerciseNames)
  let does = {}
  if (files.includes(area)) {
    const t = tools(browser, base, area, watched)
    try { does = await import(new URL(`areas/${area}.mjs`, here).href); await does.default(t) }
    catch (e) { t.ok('runs to its end', false, e.message.split('\n').slice(0, 3).join(' ')) }
    t.ok('no errors in the browser', t.errors.length === 0, t.errors.slice(0, 3).join(' | '))
    await Promise.all(t.contexts.map(c => c.close().catch(() => {})))
  }
  if (screens.includes(area)) {
    const { default: screen } = await import(new URL(`screens/${area}.mjs`, here).href)
    await measure(browser, base, screen, { line: (name, pass, detail) => record(area, name, pass, detail), shotsDir: opt('--shots'), name: area, watched })
  }
  if (does.complete) {
    const unused = watched.unused(area, does.same)
    record(area, 'every control is used', !unused.length, unused.join('; '))
  }
}

const started = Date.now()
const given = opt('--url')
const app = given ? { url: given, stop: async () => {} } : await startApp()
const browser = await chromium.launch({ executablePath: browserPath(), headless: true })
try {
  const queue = [...wanted]
  // Half the processors, but all four on a machine with four. GitHub gives a private repository two, so CI runs two lanes.
  const cores = availableParallelism()
  const lanes = Math.min(queue.length, Math.max(2, Math.min(4, cores), Math.min(6, Math.floor(cores / 2))))
  await Promise.all(Array.from({ length: lanes }, async () => { while (queue.length) await runArea(browser, app.url, queue.shift()) }))
} finally {
  await browser.close()
  await app.stop()
}
const count = v => results.filter(r => r === v).length
console.log(`\n${count('PASS')} passed, ${count('FAIL')} failed, ${count('KNOWN')} known · ${Math.round((Date.now() - started) / 1000)} s`)
process.exitCode = count('FAIL') || !results.length ? 1 : 0
