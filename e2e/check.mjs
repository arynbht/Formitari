// The full check: starts the app, uses it like a person would, says PASS or FAIL, stops it.
//
//   node e2e/check.mjs                     everything
//   node e2e/check.mjs --only today,plan   those areas
//   node e2e/check.mjs --list              the areas
//   node e2e/check.mjs --url <address>     an app that is already running
//
// An area is a file in e2e/areas/ that exports a function, a screen below, or both. The
// function gets { base, open, ok, axe } (see tools()). Each area runs in its own browser
// profile, so areas share nothing and run side by side.
//
// e2e/known.json lists checks that fail today and the card that fixes each. They print as
// KNOWN. One that passes again fails the run until its line is taken out.
import { execFile } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { startApp } from './app.mjs'
import { browserPath } from './browser.mjs'

/** Areas whose screens e2e/shots.mjs measures: size, overflow, axe, tap targets, names, reach. */
const SCREENS = { welcome: 'auth', setup: 'onboarding', today: 'today', workout: 'session', plan: 'plan', progress: 'progress', body: 'body', settings: 'settings' }
const PHONE = { viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true, acceptDownloads: true }

const here = new URL('./', import.meta.url)
const files = readdirSync(new URL('areas/', here)).filter(f => f.endsWith('.mjs')).map(f => f.slice(0, -4))
const all = [...new Set([...files, ...Object.keys(SCREENS)])].sort()
const args = process.argv.slice(2)
const opt = name => { const i = args.indexOf(name); return i < 0 ? undefined : args[i + 1] }
if (args.includes('--list')) { console.log(all.join('\n')); process.exit(0) }
const wanted = opt('--only')?.split(',').map(s => s.trim()).filter(Boolean) ?? all
const strange = wanted.filter(a => !all.includes(a))
if (strange.length || !wanted.length) { console.error(`No such area: ${strange.join(', ')}. The areas are: ${all.join(', ')}`); process.exit(2) }

const knownFile = new URL('known.json', here)
const known = existsSync(knownFile) ? JSON.parse(readFileSync(knownFile, 'utf8')) : []
const axeSrc = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8')
const results = []

function record(area, name, pass, detail = '') {
  const listed = known.find(k => k.area === area && k.check === name)
  const verdict = listed ? (pass ? 'FAIL' : 'KNOWN') : pass ? 'PASS' : 'FAIL'
  const why = listed ? (pass ? 'passes again: take its line out of e2e/known.json' : `${listed.card}: ${detail}`) : detail
  results.push(verdict)
  console.log(`${verdict.padEnd(5)}  ${area}: ${name}${why ? `  ${why}` : ''}`)
}

/** What an area's function is given. */
function tools(browser, base, area) {
  const errors = []
  const contexts = []
  const ok = (name, pass, detail) => record(area, name, !!pass, detail)
  return {
    base, ok, errors, contexts,
    /** A page in a new browser profile (or in `context`), at `path`, as a touch phone. */
    async open(path = '/', { context, ...options } = {}) {
      const ctx = context ?? await browser.newContext({ ...PHONE, ...options })
      if (!context) contexts.push(ctx)
      const page = await ctx.newPage()
      page.setDefaultTimeout(10_000)
      page.on('pageerror', e => errors.push(`page error: ${e.message}`))
      page.on('console', m => { if (m.type() === 'error') errors.push(`console: ${m.text()}`) })
      await page.goto(base + path)
      return page
    },
    async axe(page, label) {
      await page.evaluate(axeSrc)
      const bad = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'] }))
        .violations.map(v => `${v.id}(${v.nodes.length}) ${v.nodes[0].target.join(' ')}`))
      ok(`accessibility: ${label}`, bad.length === 0, bad.join('; '))
    },
  }
}

const measure = (base, area) => new Promise(done => {
  const argv = [fileURLToPath(new URL('shots.mjs', here)), base, '--screens', SCREENS[area], '--names', '--reach']
  execFile(process.execPath, argv, { maxBuffer: 1e7 }, (error, out, err) => {
    const lines = out.split('\n').map(l => /^(PASS|FAIL) {2}(.*?)(?: {2}(.*))?$/.exec(l)).filter(Boolean)
    for (const [, verdict, name, detail] of lines) if (!name.startsWith('stable names')) record(area, name, verdict === 'PASS', detail)
    if (!lines.length) record(area, 'its screen can be measured', false, (err || error?.message || '').slice(0, 300))
    done()
  })
})

async function runArea(browser, base, area) {
  if (files.includes(area)) {
    const t = tools(browser, base, area)
    try { await (await import(new URL(`areas/${area}.mjs`, here).href)).default(t) }
    catch (e) { t.ok('runs to its end', false, e.message.split('\n').slice(0, 3).join(' ')) }
    t.ok('no errors in the browser', t.errors.length === 0, t.errors.slice(0, 3).join(' | '))
    await Promise.all(t.contexts.map(c => c.close().catch(() => {})))
  }
  if (area in SCREENS) await measure(base, area)
}

const started = Date.now()
const given = opt('--url')
const app = given ? { url: given, stop: async () => {} } : await startApp()
const browser = await chromium.launch({ executablePath: browserPath(), headless: true })
try {
  const queue = [...wanted]
  const lanes = Math.min(queue.length, Math.max(2, Math.min(6, Math.floor(availableParallelism() / 2))))
  await Promise.all(Array.from({ length: lanes }, async () => { while (queue.length) await runArea(browser, app.url, queue.shift()) }))
} finally {
  await browser.close()
  await app.stop()
}
const count = v => results.filter(r => r === v).length
console.log(`\n${count('PASS')} passed, ${count('FAIL')} failed, ${count('KNOWN')} known · ${Math.round((Date.now() - started) / 1000)} s`)
process.exitCode = count('FAIL') || !results.length ? 1 : 0
