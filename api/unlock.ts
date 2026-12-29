import type { IncomingMessage, ServerResponse } from 'node:http'
import { createClient, type Client } from '@libsql/client'
import { auth } from './_auth.js'
import { noteWrong, programForCode, tooManyTries } from './_programs.js'

/**
 * Programs unlocked with a code, kept on the signed-in account for good. GET lists them; POST { code }
 * checks the code server-side and records the unlock. The user id always comes from the session.
 * Only the `program_unlock` table is touched.
 */
let db: Client | null = null
function client(): Client {
  const url = process.env.TURSO_DATABASE_URL, authToken = process.env.TURSO_AUTH_TOKEN
  if (!url) throw new Error('not-configured')
  db ??= createClient({ url, authToken })
  return db
}

const send = (res: ServerResponse, code: number, body: unknown) => {
  res.statusCode = code; res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(body))
}
async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = []; let size = 0
  for await (const c of req) { size += (c as Buffer).length; if (size > 2_000) throw new Error('too-large'); chunks.push(c as Buffer) }
  return Buffer.concat(chunks).toString('utf8')
}
function toHeaders(req: IncomingMessage): Headers {
  const h = new Headers()
  for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) h.set(k, Array.isArray(v) ? v.join(', ') : v)
  return h
}
async function list(c: Client, userId: string): Promise<string[]> {
  const r = await c.execute({ sql: 'SELECT program FROM program_unlock WHERE user_id = ? ORDER BY unlocked_at', args: [userId] })
  return r.rows.map(row => String(row.program))
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    const session = await auth.api.getSession({ headers: toHeaders(req) })
    if (!session?.user?.id) return send(res, 401, { error: 'Sign in first, then enter the code.' })
    const userId = session.user.id
    const c = client()

    if (req.method === 'GET') return send(res, 200, { programs: await list(c, userId) })
    if (req.method === 'POST') {
      if (tooManyTries(userId)) return send(res, 429, { error: 'Too many tries. Wait 15 minutes and try again.' })
      let code = ''
      try { const b = JSON.parse(await readBody(req)) as { code?: unknown }; if (typeof b.code === 'string') code = b.code } catch (e) {
        if (e instanceof Error && e.message === 'too-large') throw e
      }
      const program = code && code.length <= 100 ? programForCode(code) : null
      if (!program) { noteWrong(userId); return send(res, 400, { error: 'That code didn’t work. Check it and try again.' }) }
      await c.execute({
        sql: 'INSERT INTO program_unlock (user_id, program, unlocked_at) VALUES (?, ?, ?) ON CONFLICT(user_id, program) DO NOTHING',
        args: [userId, program, Date.now()],
      })
      return send(res, 200, { programs: await list(c, userId), unlocked: program })
    }
    res.setHeader('allow', 'GET, POST'); return send(res, 405, { error: 'Method not allowed.' })
  } catch (e) {
    const m = e instanceof Error ? e.message : ''
    if (m === 'not-configured') return send(res, 503, { error: 'Accounts are not configured on the server.' })
    if (m === 'too-large') return send(res, 413, { error: 'Too much data.' })
    console.error('unlock error:', m)
    return send(res, 500, { error: 'Couldn’t check the code. Try again soon.' })
  }
}
