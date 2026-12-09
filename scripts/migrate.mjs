// Applies migrations/*.sql in name order to TURSO_DATABASE_URL (a file: URL needs no token).
// Applied names are recorded in _migrations; applied files are skipped.
import { createClient } from '@libsql/client'
import { readdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const url = process.env.TURSO_DATABASE_URL
if (!url) {
  console.error('TURSO_DATABASE_URL is not set.')
  process.exit(1)
}
// MIGRATIONS_DIR overrides the folder (used to test failure handling).
const dir = process.env.MIGRATIONS_DIR ? process.env.MIGRATIONS_DIR.replace(/[\/]*$/, '/') : fileURLToPath(new URL('../migrations/', import.meta.url))
const u = new URL(url)
console.log(`target: ${u.protocol === 'file:' ? url : `${u.protocol}//${u.host}`}`)
const db = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN })
try {
  await db.execute('CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)')
  const done = new Set((await db.execute('SELECT name FROM _migrations')).rows.map((r) => String(r.name)))
  const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()
  for (const f of files) {
    if (done.has(f)) {
      console.log(`skipped ${f} (already applied)`)
      continue
    }
    // One transaction per file: the statements and the _migrations row commit together or not at all.
    // The file is run whole (not split on ';') so triggers and quoted semicolons stay safe.
    const tx = await db.transaction('write')
    try {
      await tx.executeMultiple(await readFile(dir + f, 'utf8'))
      await tx.execute({ sql: 'INSERT INTO _migrations (name, applied_at) VALUES (?, ?)', args: [f, new Date().toISOString()] })
      await tx.commit()
    } catch (e) {
      await tx.rollback()
      throw new Error(`${f}: ${e instanceof Error ? e.message : e}`)
    } finally {
      tx.close()
    }
    console.log(`applied ${f}`)
  }
} catch (e) {
  console.error('migration failed:', e instanceof Error ? e.message : e)
  process.exitCode = 1
} finally {
  db.close()
}
