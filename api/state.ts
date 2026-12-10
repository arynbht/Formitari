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
/** The origin of BETTER_AUTH_URL: null when unset, BAD when it is not an http(s) URL (a scheme-less value parses to origin "null"). */
const BAD = Symbol('bad-origin')
function configuredOrigin(base: string | undefined): string | null | typeof BAD {
  if (!base) return null
  try { const u = new URL(base); return u.protocol === 'http:' || u.protocol === 'https:' ? u.origin : BAD } catch { return BAD }
}
const isJson = (req: IncomingMessage) => String(req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase() === 'application/json'
/** Same-origin check for writes. A request with no Origin header (not a browser) passes. With no configured origin, nothing to compare. */
function foreignOrigin(req: IncomingMessage, configured: string | null | typeof BAD): boolean {
  const origin = req.headers.origin
  if (origin === undefined || !configured || configured === BAD) return false
  return origin !== configured
}
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
/** Parses and validates a PUT body. Returns null for anything malformed; never throws. */
function parsePut(text: string): { data: Record<string, unknown>; updatedAt: number } | 'bad' | 'clock' {
  let body: unknown
  try { body = JSON.parse(text) } catch { return 'bad' }
  if (!isObject(body) || !isObject(body.data) || !Array.isArray(body.data.history)) return 'bad'
  const at = body.updatedAt
  if (typeof at !== 'number' || !Number.isFinite(at) || at < 0) return 'bad'
  if (at > Date.now() + MAX_SKEW_MS) return 'clock'
  return { data: body.data, updatedAt: at }
}
function toHeaders(req: IncomingMessage): Headers {
  const h = new Headers()
  for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) h.set(k, Array.isArray(v) ? v.join(', ') : v)
  return h
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    const configured = configuredOrigin(process.env.BETTER_AUTH_URL)
    if (configured === BAD || configured === null) throw new Error('not-configured')
    if ((req.method === 'PUT' || req.method === 'POST') && foreignOrigin(req, configured)) return send(res, 403, { error: 'Cross-origin request refused.' })
    let auth: typeof import('./_auth.js').auth
    try { auth = (await import('./_auth.js')).auth } catch { throw new Error('not-configured') }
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
      if (!isJson(req)) return send(res, 415, { error: 'Content-Type must be application/json.' })
      const body = parsePut(await readBody(req))
      if (body === 'clock') return send(res, 400, { error: "This device's clock is ahead. Check its date and time." })
      if (body === 'bad') return send(res, 400, { error: 'Bad payload.' })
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
