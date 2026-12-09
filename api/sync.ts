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
const MAX_SKEW_MS = 5 * 60 * 1000
const send = (res: ServerResponse, code: number, body: unknown) => {
  res.statusCode = code; res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(body))
}
async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = []; let size = 0
  for await (const c of req) { size += (c as Buffer).length; if (size > MAX_BYTES) throw new Error('too-large'); chunks.push(c as Buffer) }
  return Buffer.concat(chunks).toString('utf8')
}
/** Same-origin check for writes. A request with no Origin header (not a browser) passes. With no configured origin, nothing to compare. */
function foreignOrigin(req: IncomingMessage, configured: string | null): boolean {
  const origin = req.headers.origin
  if (origin === undefined || !configured) return false
  return origin !== configured
}
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
/** Parses and validates a PUT body. Returns null for anything malformed; never throws. */
function parsePut(text: string): { data: Record<string, unknown>; updatedAt: number } | null {
  let body: unknown
  try { body = JSON.parse(text) } catch { return null }
  if (!isObject(body) || !isObject(body.data) || !Array.isArray(body.data.history)) return null
  const at = body.updatedAt
  if (typeof at !== 'number' || !Number.isFinite(at) || at < 0 || at > Date.now() + MAX_SKEW_MS) return null
  return { data: body.data, updatedAt: at }
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    const write = req.method === 'PUT' || req.method === 'POST'
    if (write) {
      // Sync has no BETTER_AUTH_URL dependency: compare only when it is set.
      const base = process.env.BETTER_AUTH_URL
      let configured: string | null = null
      try { configured = base ? new URL(base).origin : null } catch { configured = null }
      if (foreignOrigin(req, configured)) return send(res, 403, { error: 'Cross-origin request refused.' })
    }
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
      if (!String(req.headers['content-type'] ?? '').toLowerCase().startsWith('application/json')) return send(res, 415, { error: 'Content-Type must be application/json.' })
      const body = parsePut(await readBody(req))
      if (!body) return send(res, 400, { error: 'Bad payload.' })
      // Last write wins, but never let an older device overwrite a newer one.
      // A write ignored for being older still answers { ok: true }: the client (src/lib/sync.ts) treats any non-2xx as a sync error. See T-0036 Q1.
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
    console.error('sync error: unexpected') // fixed code: error messages can echo request data
    return send(res, 500, { error: 'Sync failed.' })
  }
}
