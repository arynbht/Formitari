import type { IncomingMessage, ServerResponse } from 'node:http'
import { createClient, type Client } from '@libsql/client'

/**
 * Whole-state sync for a signed-in account. The row id is the Better Auth session's user id, read server-side
 * on every request, so an account only ever sees its own row. Only the `account_state` table is touched.
 */
let db: Client | null = null
function client(): Client {
  const url = process.env.TURSO_DATABASE_URL, authToken = process.env.TURSO_AUTH_TOKEN
  if (!url) throw new Error('not-configured')
  db ??= createClient({ url, authToken })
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
function toHeaders(req: IncomingMessage): Headers {
  const h = new Headers()
  for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) h.set(k, Array.isArray(v) ? v.join(', ') : v)
  return h
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    const write = req.method === 'PUT' || req.method === 'POST'
    if (write) {
      const base = process.env.BETTER_AUTH_URL
      let configured: string | null = null
      try { configured = base ? new URL(base).origin : null } catch { return send(res, 503, { error: 'Accounts are not configured on the server.' }) }
      if (foreignOrigin(req, configured)) return send(res, 403, { error: 'Cross-origin request refused.' })
    }
    let auth: typeof import('./_auth').auth
    try { auth = (await import('./_auth')).auth } catch { throw new Error('not-configured') }
    const session = await auth.api.getSession({ headers: toHeaders(req) })
    if (!session?.user?.id) return send(res, 401, { error: 'Sign in to sync.' })
    const userId = session.user.id
    const c = client()

    if (req.method === 'GET') {
      const r = await c.execute({ sql: 'SELECT data, updated_at FROM account_state WHERE user_id = ?', args: [userId] })
      if (!r.rows.length) return send(res, 200, { data: null, updatedAt: 0 })
      return send(res, 200, { data: JSON.parse(String(r.rows[0].data)), updatedAt: Number(r.rows[0].updated_at) })
    }
    if (req.method === 'PUT') {
      if (!String(req.headers['content-type'] ?? '').toLowerCase().startsWith('application/json')) return send(res, 415, { error: 'Content-Type must be application/json.' })
      const body = parsePut(await readBody(req))
      if (!body) return send(res, 400, { error: 'Bad payload.' })
      // Last write wins, but never let an older device overwrite a newer one.
      const w = await c.execute({
        sql: `INSERT INTO account_state (user_id, data, updated_at) VALUES (?, ?, ?)
              ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at WHERE excluded.updated_at >= account_state.updated_at`,
        args: [userId, JSON.stringify(body.data), body.updatedAt],
      })
      // Nothing written: the stored row is newer. Tell the caller so it merges again.
      if (w.rowsAffected === 0) return send(res, 409, { error: 'Stored data is newer. Merge and try again.' })
      return send(res, 200, { ok: true })
    }
    res.setHeader('allow', 'GET, PUT'); return send(res, 405, { error: 'Method not allowed.' })
  } catch (e) {
    const m = e instanceof Error ? e.message : ''
    if (m === 'not-configured') { console.error('state error: not-configured'); return send(res, 503, { error: 'Accounts are not configured on the server.' }) }
    if (m === 'too-large') return send(res, 413, { error: 'Too much data.' })
    console.error('state error: unexpected') // fixed code: error messages can echo request data
    return send(res, 500, { error: 'Sync failed.' })
  }
}
