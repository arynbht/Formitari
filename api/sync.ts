import { createHash } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { createClient, type Client } from '@libsql/client'

/**
 * Whole-state sync for one person. The caller's sync key (never stored) is hashed into the row id,
 * so each key sees only its own row. Only the `workstep_state` table is ever touched.
 */
let db: Client | null = null
let ready: Promise<unknown> | null = null
function client(): Client {
  const url = process.env.TURSO_DATABASE_URL, authToken = process.env.TURSO_AUTH_TOKEN
  if (!url || !authToken) throw new Error('not-configured')
  db ??= createClient({ url, authToken })
  ready ??= db.execute('CREATE TABLE IF NOT EXISTS workstep_state (user_id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at INTEGER NOT NULL)')
  return db
}

const MAX_BYTES = 2_000_000
const send = (res: ServerResponse, code: number, body: unknown) => {
  res.statusCode = code; res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(body))
}
async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = []; let size = 0
  for await (const c of req) { size += (c as Buffer).length; if (size > MAX_BYTES) throw new Error('too-large'); chunks.push(c as Buffer) }
  return Buffer.concat(chunks).toString('utf8')
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    const key = String(req.headers['x-sync-key'] ?? '')
    if (key.length < 16) return send(res, 401, { error: 'A sync key of at least 16 characters is required.' })
    const userId = createHash('sha256').update(key).digest('hex')
    const c = client(); await ready

    if (req.method === 'GET') {
      const r = await c.execute({ sql: 'SELECT data, updated_at FROM workstep_state WHERE user_id = ?', args: [userId] })
      if (!r.rows.length) return send(res, 200, { data: null, updatedAt: 0 })
      return send(res, 200, { data: JSON.parse(String(r.rows[0].data)), updatedAt: Number(r.rows[0].updated_at) })
    }
    if (req.method === 'PUT') {
      const body = JSON.parse(await readBody(req)) as { data?: unknown; updatedAt?: number }
      if (!body.data || typeof body.data !== 'object' || typeof body.updatedAt !== 'number') return send(res, 400, { error: 'Bad payload.' })
      // Last write wins, but never let an older device overwrite a newer one.
      await c.execute({
        sql: `INSERT INTO workstep_state (user_id, data, updated_at) VALUES (?, ?, ?)
              ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at WHERE excluded.updated_at >= workstep_state.updated_at`,
        args: [userId, JSON.stringify(body.data), body.updatedAt],
      })
      return send(res, 200, { ok: true })
    }
    res.setHeader('allow', 'GET, PUT'); return send(res, 405, { error: 'Method not allowed.' })
  } catch (e) {
    const m = e instanceof Error ? e.message : ''
    if (m === 'not-configured') return send(res, 503, { error: 'Sync is not configured on the server.' })
    if (m === 'too-large') return send(res, 413, { error: 'Too much data.' })
    console.error('sync error:', m)
    return send(res, 500, { error: 'Sync failed.' })
  }
}
