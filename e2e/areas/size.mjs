// How much script a phone downloads before the first screen shows, measured on a real build.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const LIMIT = 400_000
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
  app.stop = async () => {
    server.closeAllConnections()
    await new Promise(done => server.close(done))
    rmSync(dir, { recursive: true, force: true })
  }
  return app
}

/** What a phone holds after weeks of use, made by the dev app's demo. `session` leaves a workout running. */
export async function demoData(open, session = false) {
  const page = await open(session ? '/?demo=session' : '/?demo')
  await page.waitForFunction(() => localStorage.getItem('workstep-v1'))
  const data = await page.evaluate(() => localStorage.getItem('workstep-v1'))
  await page.close()
  return data
}

export default async function size({ open, ok }) {
  const app = await builtApp()
  try {
    const firstScreens = [
      { who: 'signed out', first: page => page.getByRole('button', { name: 'Sign in', exact: true }) },
      { who: 'setting up a new account', signedIn: true, first: page => page.getByRole('heading', { name: 'Set up WorkStep' }) },
      { who: 'on Today', data: await demoData(open), first: page => page.getByRole('button', { name: /^Session:/ }) },
      { who: 'in a workout', data: await demoData(open, true), first: page => page.getByRole('progressbar') },
    ]
    for (const { who, data, signedIn = !!data, first } of firstScreens) {
      app.signedIn = signedIn
      // No offline worker: what it keeps for later is not waited for.
      const page = await open('/', { serviceWorkers: 'block' })
      await page.context().addInitScript(saved => { if (saved) localStorage.setItem('workstep-v1', saved) }, data)
      const scripts = []
      page.on('response', r => { if (new URL(r.url()).pathname.endsWith('.js')) scripts.push(r.body().then(b => b.length)) })
      await page.goto(app.url)
      await first(page).first().waitFor()
      const bytes = (await Promise.all(scripts)).reduce((a, b) => a + b, 0)
      ok(`under 400 kB of script before the first screen, ${who}`, bytes > 0 && bytes < LIMIT, `${(bytes / 1000).toFixed(1)} kB`)
    }
  } finally {
    await app.stop()
  }
}
