// How much script a phone downloads before the first screen shows, measured on a real build.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }

/**
 * Builds the app and serves it as production does. There is no server behind it: `/api` says who is signed in
 * (`signedIn`, which the caller sets) and accepts everything else.
 */
export async function builtApp() {
  const dir = mkdtempSync(join(tmpdir(), 'workstep-build-'))
  execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', dir, '--emptyOutDir'], { cwd: ROOT, env: { ...process.env, WORKSTEP_CHECK: '1' }, stdio: 'pipe' })
  const app = { signedIn: false }
  const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname
    if (path.startsWith('/api/')) {
      const session = app.signedIn ? { user: { id: 'check', email: 'check@example.test' }, session: { expiresAt: new Date(Date.now() + 86_400_000).toISOString() } } : null
      res.writeHead(200, { 'content-type': 'application/json' })
      return res.end(JSON.stringify(path.endsWith('/get-session') ? session : {}))
    }
    let file = join(dir, path)
    if (!existsSync(file) || !statSync(file).isFile()) file = join(dir, 'index.html')
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
    res.end(readFileSync(file))
  })
  await new Promise(done => server.listen(0, '127.0.0.1', done))
  app.url = `http://localhost:${server.address().port}`
  app.sheets = readdirSync(join(dir, 'assets')).filter(f => f.endsWith('.css')).length
  app.stop = async () => {
    server.closeAllConnections()
    await new Promise(done => server.close(done))
    rmSync(dir, { recursive: true, force: true })
  }
  return app
}

/** What a phone holds after weeks of use, made by the dev app's demo. `session` leaves a workout running. */
export async function demoData(open, session = false) {
  const page = await open(session ? '/?demo=session' : '/?demo', { wait: false }) // left before its screen shows
  await page.waitForFunction(() => localStorage.getItem('workstep-v1'))
  const data = await page.evaluate(() => localStorage.getItem('workstep-v1'))
  await page.close()
  return data
}

/** Runs in the page: notes the moment the first screen shows, so what is fetched ahead after it is not counted. */
const noteFirst = ({ selector, says }) => {
  const watch = new MutationObserver(() => {
    if (![...document.querySelectorAll(selector)].some(el => el.getClientRects().length && el.innerText.includes(says))) return
    window.__first = performance.now()
    watch.disconnect()
  })
  watch.observe(document, { childList: true, subtree: true, attributes: true })
}

export default async function size({ open, ok }) {
  const app = await builtApp()
  try {
    // The app when it was measured, and a little room: a screen may not quietly grow past it.
    const firstScreens = [
      { who: 'signed out', limit: 410, selector: 'button', says: 'Sign in' },
      { who: 'setting up a new account', limit: 425, signedIn: true, selector: 'h2', says: 'Set up Formitari' },
      { who: 'on Today', limit: 505, data: await demoData(open), selector: '.td button', says: '' },
      { who: 'in a workout', limit: 535, data: await demoData(open, true), selector: '[role="progressbar"]', says: '' },
    ]
    for (const { who, limit, data, signedIn = !!data, selector, says } of firstScreens) {
      app.signedIn = signedIn
      // No offline worker: what it keeps for later is not waited for.
      const page = await open('/', { serviceWorkers: 'block' })
      await page.context().addInitScript(saved => { if (saved) localStorage.setItem('workstep-v1', saved) }, data)
      await page.context().addInitScript(noteFirst, { selector, says })
      await page.goto(app.url)
      await page.waitForFunction(() => window.__first)
      await page.waitForLoadState('networkidle')
      const kB = await page.evaluate(() => performance.getEntriesByType('resource')
        .filter(r => r.name.endsWith('.js') && r.startTime <= window.__first).reduce((sum, r) => sum + r.decodedBodySize, 0)) / 1000
      ok(`under ${limit} kB of script before the first screen, ${who}`, kB > 0 && kB < limit, `${kB.toFixed(1)} kB`)
    }
    // A stylesheet App.tsx doesn't list would arrive with its screen and win over the ones after it.
    ok('every style comes in the one first sheet', app.sheets === 1, `${app.sheets} sheets`)
  } finally {
    await app.stop()
  }
}
