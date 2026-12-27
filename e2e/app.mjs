// Starts Formitari for a check, on a free port, with a new database in a temporary folder.
// It never reads .env.local (vite.config.ts skips it when WORKSTEP_CHECK is set), and it
// refuses any database that isn't a local file.
import { execFileSync, spawn } from 'node:child_process'
import { mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

const freePort = () => new Promise((done, fail) => {
  const s = createServer().once('error', fail)
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)) })
})

export async function startApp() {
  // The long form of the path: Windows can hand out a shortened one that Vite doesn't recognise as the same folder.
  const dir = realpathSync.native(mkdtempSync(join(tmpdir(), 'workstep-check-')))
  const port = await freePort()
  const url = `http://localhost:${port}`
  const env = {
    ...process.env,
    WORKSTEP_CHECK: '1',
    // Not file:///C:/...: the database client would look for a folder called "/C:".
    TURSO_DATABASE_URL: `file:${join(dir, 'check.db').replaceAll('\\', '/')}`,
    TURSO_AUTH_TOKEN: 'a-file-needs-none', // api/sync.ts wants one to be set
    BETTER_AUTH_SECRET: 'only-for-checks-on-this-machine-0123456789',
    BETTER_AUTH_URL: url,
    // Cards run side by side and share node_modules, so each check keeps its own cache.
    VITE_CACHE_DIR: join(dir, 'vite'),
  }
  if (!env.TURSO_DATABASE_URL.startsWith('file:')) throw new Error('The check only runs on a local file: database.')
  execFileSync(process.execPath, ['scripts/migrate.mjs'], { cwd: ROOT, env, stdio: 'pipe' })

  let log = ''
  const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(port), '--strictPort'], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] })
  vite.stdout.on('data', d => { log += d })
  vite.stderr.on('data', d => { log += d })
  const stop = async () => {
    if (vite.exitCode === null) { const gone = new Promise(r => vite.once('exit', r)); vite.kill(); await gone }
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) } catch { /* Windows can hold the file a little longer; it is in the temp folder */ }
  }
  for (let i = 0; i < 150; i++) {
    if (vite.exitCode !== null) break
    if (await fetch(url).then(r => r.ok, () => false)) return { url, stop, log: () => log }
    await new Promise(r => setTimeout(r, 200))
  }
  await stop()
  throw new Error(`The app didn't start:\n${log.slice(-2000)}`)
}
