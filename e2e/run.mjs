// End-to-end check in a real browser (Edge via playwright-core). Usage: node e2e/run.mjs [baseUrl]
import { chromium } from 'playwright-core'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { existsSync } from 'node:fs'
import { createClient } from '@libsql/client'

const BASE = process.argv[2] ?? 'http://localhost:5199'
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const axeSrc = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8')
const results = []
const ok = (name, pass, detail = '') => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const EMAIL = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`, PASSWORD = 'e2e-password-workstep'

const browser = await chromium.launch({ executablePath: EDGE, headless: true })
const errors = []
async function newPage(ctx) {
  const page = await ctx.newPage()
  page.on('pageerror', e => errors.push('pageerror: ' + e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()) })
  return page
}
async function axe(page, label) {
  await page.evaluate(axeSrc)
  const r = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'] })).violations.map(v => ({ id: v.id, n: v.nodes.length, impact: v.impact, sample: v.nodes[0].target.join(' ') })))
  ok(`a11y: ${label}`, r.length === 0, r.map(v => `${v.id}(${v.n}) ${v.sample}`).join('; '))
}

const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true })
const page = await newPage(ctx)
await page.goto(BASE)

// ---- Sign-up (T-0039: the app opens on sign-in; setup follows a new account)
await page.getByRole('heading', { name: 'Know what to lift today' }).waitFor()
await axe(page, 'landing')
await page.getByRole('button', { name: 'Create account' }).click()
await page.getByLabel('Account email').fill(EMAIL)
await page.getByLabel('Account password').fill(PASSWORD)
await page.waitForTimeout(300) // the submit button fades in once enabled
await axe(page, 'sign-up')
await page.locator('form').getByRole('button', { name: 'Create account' }).click()

// ---- Onboarding
await page.getByRole('heading', { name: 'Set up WorkStep' }).waitFor()
await axe(page, 'onboarding')
await page.getByRole('textbox', { name: /name/i }).fill('Test')
await page.getByRole('button', { name: /Get Stronger/ }).click()
await page.getByRole('button', { name: 'Continue' }).click()
await page.getByRole('button', { name: /Intermediate/ }).click()
await page.getByRole('button', { name: 'Continue' }).click()
await page.getByRole('button', { name: '4', exact: true }).click()
await page.getByRole('button', { name: '45 min' }).click()
await page.getByRole('button', { name: 'Continue' }).click()
await page.getByRole('button', { name: 'Full gym' }).click()
await page.getByRole('button', { name: 'Build my plan' }).click()
// Stretch days open Today on Stretch; the lift checks below need Lift, whatever the weekday.
await page.getByRole('button', { name: /^Session:/ }).click()
await page.getByRole('group', { name: 'Session' }).getByRole('button', { name: 'Lift', exact: true }).click()
await page.getByRole('heading', { name: 'Upper A' }).waitFor()
ok('onboarding completes and shows the first day', true)
await axe(page, 'today')

// ---- Today
const rows = await page.locator('.ex-row').count()
ok('today lists exercises', rows >= 4, `${rows} rows`)
await page.locator('.ex-row').first().click()
ok('why-this-number expands', await page.getByText('Why this number').first().isVisible())
// Time lives in a sheet behind its pill; picking one closes it.
const pickTime = async name => {
  await page.getByRole('button', { name: /^Time:/ }).click()
  await page.locator('dialog.sheet[open]').getByRole('button', { name }).click()
}
await pickTime('30 min')
const rows30 = await page.locator('section[aria-label="Today\'s exercises"] .ex-row').count()
ok('shorter session trims exercises', rows30 <= rows, `${rows30} <= ${rows}`)
await pickTime('45 min')

// ---- Session
await page.getByRole('button', { name: /Start workout/ }).click()
await page.getByRole('progressbar').waitFor()
await axe(page, 'session')
const total = await page.locator('.check').count()
await page.getByRole('button', { name: 'Complete set 1' }).first().click()
await page.getByRole('timer').waitFor()
ok('rest timer starts after completing a set', true)
ok('progress counts the set', (await page.getByText(/1\/\d+ sets/).count()) > 0)
await page.getByRole('button', { name: 'Dismiss rest timer' }).click()
// weight edit carries forward to untouched sets
// Set 2 is the active set now; the sets after it are one line ("Then 2 more · 77 lb × n").
const w2 = page.getByLabel('Set 2 weight').first()
await w2.fill('77'); await w2.press('Enter')
ok('changed load carries to later sets', (await page.locator('.ss-later').first().innerText()).includes('77'), await page.locator('.ss-later').first().innerText())
// note (inside the card's More drawer)
await page.locator('.ss-more').first().click()
const note = page.getByLabel(/^Note for/).first()
await note.fill('seat 4'); 
ok('note field accepts text', (await note.inputValue()) === 'seat 4')
// add set
const laterBefore = await page.locator('.ss-later').first().innerText()
await page.getByRole('button', { name: 'Add set' }).first().click()
ok('add set', (await page.locator('.ss-later').first().innerText()) !== laterBefore, laterBefore)
// swap
await page.getByRole('button', { name: /^Swap / }).nth(1).click()
const sheetItems = page.locator('dialog.sheet[open] .ex-row')
await sheetItems.first().waitFor()
ok('swap sheet lists alternatives', (await sheetItems.count()) > 0)
await axe(page, 'swap sheet')
const swapName = await sheetItems.first().locator('.ex-name').innerText()
await sheetItems.first().click()
ok('swap replaces the exercise', (await page.getByRole('heading', { name: new RegExp(swapName) }).count()) > 0, swapName)
// skip + restore
await page.getByRole('button', { name: /^Skip / }).nth(2).click()
ok('skip marks exercise skipped', (await page.locator('.ex-skipped').count()) === 1)
await page.getByRole('button', { name: /^Restore / }).first().click()
// reload keeps the workout
await page.reload()
await page.getByRole('progressbar').waitFor()
await page.locator('.ss-more').first().click()
ok('reload keeps the active workout and the note', (await page.getByLabel(/^Note for/).first().inputValue()) === 'seat 4')
// complete everything
const checks = page.locator('.check[aria-pressed="false"]')
for (let guard = 0; (await checks.count()) > 0 && guard < 200; guard++) { await checks.first().click(); await page.getByRole('button', { name: 'Dismiss rest timer' }).click().catch(() => {}) }
await page.getByRole('button', { name: 'Dismiss rest timer' }).click().catch(() => {})
for (const cb of await page.locator('.check-row input').all()) await cb.check()
ok('all sets can be completed', (await page.locator('.check[aria-pressed="false"]').count()) === 0)
await page.getByRole('button', { name: 'Save workout' }).click()
await page.getByRole('heading', { name: 'Progress' }).waitFor()
ok('finishing saves history and opens Progress', (await page.getByText('History').count()) > 0)
await axe(page, 'progress')

// ---- Next day advanced + PR/recovery on Today
await page.getByRole('button', { name: 'Today' }).last().click()
await page.getByRole('heading', { name: 'Lower A' }).waitFor()
ok('plan advanced to the next day', true)

// ---- Plan tab
await page.getByRole('button', { name: 'Plan' }).last().click()
await page.getByRole('heading', { name: 'Plan', exact: true }).waitFor()
await axe(page, 'plan')
// The library is behind the Exercises segment.
await page.getByRole('button', { name: 'Exercises', exact: true }).click()
await axe(page, 'plan exercises')
await page.getByRole('button', { name: 'Show all' }).click()
ok('library expands', (await page.locator('section[aria-label="Exercise library"] li').count()) > 100)

// ---- Body tab: weigh-in + weight-loss plan
await page.getByRole('button', { name: 'Body' }).last().click()
await page.getByRole('button', { name: 'Log weigh-in' }).click()
ok('weigh-in logs', (await page.getByRole('button', { name: /Delete weigh-in/ }).count()) === 1)
await page.getByRole('button', { name: 'Start this plan' }).click()
await page.getByText('kcal / day').waitFor()
ok('weight-loss plan shows calories, protein and steps', (await page.locator('.facts dd').count()) === 4)
await axe(page, 'body')
await page.getByRole('button', { name: 'Today' }).last().click()
await page.getByText('After the lifting').waitFor()
ok('plan adds a finisher and cool-down to the workout', true)

// ---- Settings: ICS, CSV, sync
await page.getByRole('button', { name: 'Settings' }).last().click()
await page.getByRole('heading', { name: 'Settings' }).waitFor()
await axe(page, 'settings')
await page.getByRole('button', { name: /^Reminders/ }).click()
const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Download calendar reminders/ }).click()])
const ics = readFileSync(await dl.path(), 'utf8')
// Setup suggests 2 stretch days for a 4-day plan; they get their own weekly events next to the 4 lifting ones.
const stretchEvents = (ics.match(/UID:workstep-stretch-/g) || []).length
ok('calendar download has 4 weekly lifting events', (ics.match(/BEGIN:VEVENT/g) || []).length - stretchEvents === 4)
ok('calendar download has the 2 suggested stretch days', stretchEvents === 2)
const dir = mkdtempSync(join(tmpdir(), 'ws-e2e-')); const csv = join(dir, 'h.csv')
writeFileSync(csv, 'Date,Exercise Name,Weight (kg),Reps\n2025-12-01,Back Squat,100,5\n2025-12-01,Back Squat,100,5\n2025-12-03,Barbell Bench Press,80,6\n2025-12-03,Zzz Unknown,10,10\n')
await page.getByRole('button', { name: /^Your data/ }).click()
await page.locator('input[type=file][accept*=csv]').setInputFiles(csv)
await page.getByText(/Imported 3 sets/).waitFor()
ok('csv import reports imported and unmatched rows', (await page.getByText(/Zzz Unknown/).count()) > 0)

await page.getByRole('button', { name: /^Account/ }).click()
await page.getByRole('button', { name: 'Sync now' }).click() // the CSV import above may still be inside the push debounce
await page.getByText(/^Synced/).waitFor({ timeout: 15000 })
ok('account sync pushes', true)

// ---- Second device signs in and pulls everything, with no setup
const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 } })
const p2 = await newPage(ctx2)
await p2.goto(BASE)
await p2.getByRole('button', { name: 'Sign in', exact: true }).click()
await p2.getByLabel('Account email').fill(EMAIL)
await p2.getByLabel('Account password').fill(PASSWORD)
await p2.locator('form').getByRole('button', { name: 'Sign in' }).click()
await p2.getByRole('button', { name: 'Progress' }).last().click()
await p2.getByText('History').waitFor()
const hist2 = await p2.locator('section[aria-label="History"] li').count()
ok('second device receives history from the first (merged, nothing lost)', hist2 >= 3, `${hist2} entries`)
ok('second device skipped setup', (await p2.getByRole('heading', { name: 'Set up WorkStep' }).count()) === 0)
await ctx2.close()

// ---- Layout at narrow and landscape sizes
for (const [w, h] of [[320, 568], [390, 844], [844, 390], [1280, 800]]) {
  const c = await browser.newContext({ viewport: { width: w, height: h } })
  const p = await newPage(c)
  await p.goto(BASE + '/?demo')
  await p.getByRole('heading', { name: /Upper|Lower|Push|Pull|Legs/ }).first().waitFor()
  for (const tab of ['Today', 'Plan', 'Progress', 'Body', 'Settings']) {
    await p.getByRole('button', { name: tab }).last().click()
    const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    ok(`no horizontal overflow: ${tab} @${w}x${h}`, over <= 0, over > 0 ? `${over}px` : '')
    if (tab === 'Plan') {
      await p.getByRole('button', { name: 'Exercises', exact: true }).click()
      const lib = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      ok(`no horizontal overflow: Plan exercises @${w}x${h}`, lib <= 0, lib > 0 ? `${lib}px` : '')
    }
  }
  await c.close()
}
ok('no console or page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
await browser.close()
// Remove the account this run created (its session and account_state rows cascade). Only this run's own email.
export async function cleanup(email) {
  const f = new URL('../.env.local', import.meta.url)
  const env = !existsSync(f) ? process.env : Object.fromEntries(readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]))
  const db = createClient({ url: env.TURSO_DATABASE_URL, authToken: env.TURSO_AUTH_TOKEN })
  await db.execute('PRAGMA foreign_keys = ON')
  await db.execute({ sql: 'DELETE FROM "user" WHERE email = ?', args: [email] })
}
await cleanup(EMAIL).catch(e => console.log('cleanup skipped:', e.message))
const failed = results.filter(r => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
