// Tests for the hardening of api/state.ts and api/sync.ts (T-0036). Both handlers run against a local file: database
// in a temp folder; the Better Auth instance is replaced by a stub that maps the cookie "s=<id>" to a user id.
import { Readable } from 'node:stream'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createClient } from '@libsql/client'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

const stubAuth = vi.hoisted(() => () => ({
  auth: { api: { getSession: async ({ headers }: { headers: Headers }) => {
    const m = /(?:^|;\s*)s=(\w+)/.exec(headers.get('cookie') ?? '')
    return m ? { user: { id: m[1] } } : null
  } } },
}))
vi.mock('../../api/_auth', stubAuth)

const dir = mkdtempSync(join(tmpdir(), 't0036-'))
process.env.TURSO_DATABASE_URL = 'file:' + join(dir, 't.db').split(String.fromCharCode(92)).join('/')
process.env.TURSO_AUTH_TOKEN = 'dummy'
process.env.BETTER_AUTH_URL = 'http://localhost:5436'

type Handler = (req: never, res: never) => Promise<void>
async function call(h: Handler, method: string, headers: Record<string, string>, body?: string | Buffer[]) {
  const req = Object.assign(Readable.from(body === undefined ? [] : typeof body === 'string' ? [Buffer.from(body)] : body), { method, headers: Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])) })
  const out = { code: 0, text: '', headers: {} as Record<string, string> }
  const res = { statusCode: 0, setHeader: (k: string, v: string) => { out.headers[k] = v }, end: (t?: string) => { out.code = res.statusCode; out.text = t ?? '' } }
  await h(req as never, res as never)
  return { code: out.code, json: out.text ? JSON.parse(out.text) : null }
}

const JSON_H = { 'content-type': 'application/json' }
const good = (updatedAt: number, extra: object = {}) => JSON.stringify({ data: { history: [], ...extra }, updatedAt })
const KEY = 'k7Qx2mPz9Lw4RbT8vN3j'

let state: Handler, sync: Handler
let db: ReturnType<typeof createClient>
afterAll(() => {
  db.close()
  try { rmSync(dir, { recursive: true, force: true }) } catch { /* the handlers' own clients may still hold the file on Windows; it is in the temp folder */ }
})
beforeAll(async () => {
  db = createClient({ url: process.env.TURSO_DATABASE_URL!, authToken: 'dummy' })
  await db.execute('CREATE TABLE account_state (user_id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at INTEGER NOT NULL)')
  state = (await import('../../api/state')).default as Handler
  sync = (await import('../../api/sync')).default as Handler
})

const cases: [string, () => Handler, Record<string, string>][] = [
  ['state', () => state, { cookie: 's=alice' }],
  ['sync', () => sync, { 'x-sync-key': KEY }],
]

describe.each(cases)('%s writes', (_name, h, auth) => {
  const put = (headers: Record<string, string>, body?: string) => call(h(), 'PUT', { ...auth, ...headers }, body)
  const now = Date.now()

  it('rejects a foreign Origin with 403 and accepts the configured one or none', async () => {
    expect((await put({ ...JSON_H, origin: 'https://evil.example' }, good(now))).code).toBe(403)
    expect((await put({ ...JSON_H, origin: 'http://localhost:5436' }, good(now))).code).toBe(200)
    expect((await put(JSON_H, good(now))).code).toBe(200)
    expect((await call(h(), 'POST', { ...auth, ...JSON_H, origin: 'https://evil.example' }, good(now))).code).toBe(403)
    for (const origin of ['null', 'https://localhost:5436', 'http://localhost:5437', 'http://localhost']) expect((await put({ ...JSON_H, origin }, good(now))).code, origin).toBe(403)
  })
  it('requires application/json with 415', async () => {
    expect((await put({ 'content-type': 'text/plain' }, good(now))).code).toBe(415)
    expect((await put({}, good(now))).code).toBe(415)
    for (const ct of ['application/jsonp', 'application/json-patch+json', 'text/json']) expect((await put({ 'content-type': ct }, good(now))).code, ct).toBe(415)
    expect((await put({ 'content-type': 'application/json; charset=utf-8' }, good(now))).code).toBe(200)
  })
  it('rejects bad timestamps with 400 and leaves the row alone', async () => {
    await put(JSON_H, good(now + 1000, { marker: 'kept' }))
    for (const at of [9e15, now + 6 * 60_000, -1, 'x', null]) {
      const r = await put(JSON_H, JSON.stringify({ data: { history: [], marker: 'bad' }, updatedAt: at }))
      expect(r.code).toBe(400)
    }
    expect((await put(JSON_H, JSON.stringify({ data: { history: [] }, updatedAt: 1e999 }))).code).toBe(400)
    const g = await call(h(), 'GET', auth)
    expect(g.json.data.marker).toBe('kept')
  })
  it('answers bad bodies with 400 JSON, never 500', async () => {
    for (const b of ['not json', 'null', '[]', '1', '{}', '{"updatedAt":1}', '{"data":null,"updatedAt":1}', '{"data":[],"updatedAt":1}', '{"data":{},"updatedAt":1}', '{"data":{"history":{}},"updatedAt":1}', '']) {
      const r = await put(JSON_H, b)
      expect(r.code, b).toBe(400)
      expect(typeof r.json.error).toBe('string')
    }
  })
  it('tells a device with a fast clock so, and keeps "Bad payload." for the rest', async () => {
    const ahead = await put(JSON_H, good(now + 6 * 60_000))
    expect(ahead.code).toBe(400)
    expect(ahead.json.error).toContain('clock is ahead')
    expect((await put(JSON_H, good(-1))).json.error).toBe('Bad payload.')
  })
  it('keeps the 2 MB limit for a chunked body', async () => {
    const chunk = Buffer.from('x'.repeat(700_000))
    expect((await put(JSON_H, [Buffer.from('{"data":{"history":[],"p":"'), chunk, chunk, chunk, Buffer.from('"},"updatedAt":1}')] as never)).code).toBe(413)
  })
  it('keeps the 2 MB limit', async () => {
    const r = await put(JSON_H, good(now, { pad: 'x'.repeat(2_100_000) }))
    expect(r.code).toBe(413)
  })
  it('does not echo request bodies in logs', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    await put(JSON_H, 'secret-body-text')
    expect(JSON.stringify(spy.mock.calls)).not.toContain('secret-body-text')
    spy.mockRestore()
  })
})

describe.each([['localhost:5436'], ['not a url'], ['ftp://localhost:5436']])('malformed BETTER_AUTH_URL %s', (bad) => {
  const keep = process.env.BETTER_AUTH_URL
  afterAll(() => { process.env.BETTER_AUTH_URL = keep })
  it('state answers JSON 503 for every method; sync skips the origin check', async () => {
    process.env.BETTER_AUTH_URL = bad
    for (const m of ['GET', 'PUT']) {
      const r = await call(state, m, { cookie: 's=alice', ...JSON_H, origin: 'http://localhost:5436' }, m === 'PUT' ? good(Date.now()) : undefined)
      expect(r.code).toBe(503)
      expect(typeof r.json.error).toBe('string')
    }
    const k = { 'x-sync-key': 'm7Qx2mPz9Lw4RbT8vN3j', ...JSON_H, origin: 'http://localhost:5436' }
    expect((await call(sync, 'PUT', k, good(Date.now()))).code).toBe(200)
    expect((await call(sync, 'PUT', { ...k, origin: 'null' }, good(Date.now()))).code).toBe(200)
  })
})

describe('state', () => {
  it('answers JSON 503 when the auth module fails to load', async () => {
    vi.resetModules()
    vi.doMock('../../api/_auth', () => { throw new Error('BETTER_AUTH_SECRET must be set') })
    const fresh = (await import('../../api/state')).default as Handler
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const r = await call(fresh, 'GET', { cookie: 's=alice' })
    expect(r.code).toBe(503)
    expect(typeof r.json.error).toBe('string')
    expect(JSON.stringify(spy.mock.calls)).not.toContain('SECRET')
    spy.mockRestore(); vi.doMock('../../api/_auth', stubAuth)
  })
  it('returns 401 without a session, even for writes', async () => {
    expect((await call(state, 'GET', {})).code).toBe(401)
    expect((await call(state, 'PUT', JSON_H, good(Date.now()))).code).toBe(401)
  })
  it('returns 409 when the stored row is newer, and keeps the row', async () => {
    const h = { cookie: 's=bob', ...JSON_H }
    const t = Date.now()
    expect((await call(state, 'PUT', h, good(t, { v: 1 }))).code).toBe(200)
    expect((await call(state, 'PUT', h, good(t - 10, { v: 2 }))).code).toBe(409)
    expect((await call(state, 'PUT', h, good(t, { v: 3 }))).code).toBe(200)
    expect((await call(state, 'GET', { cookie: 's=bob' })).json.data.v).toBe(3)
  })
  it('isolates accounts', async () => {
    await call(state, 'PUT', { cookie: 's=carol', ...JSON_H }, good(Date.now(), { who: 'carol' }))
    expect((await call(state, 'GET', { cookie: 's=dave' })).json).toEqual({ data: null, updatedAt: 0 })
    expect((await call(state, 'GET', { cookie: 's=carol' })).json.data.who).toBe('carol')
  })
})

describe('sync', () => {
  it('returns 401 without a key and round-trips with one', async () => {
    expect((await call(sync, 'GET', {})).code).toBe(401)
    const k = { 'x-sync-key': 'r7Qx2mPz9Lw4RbT8vN3j', ...JSON_H }
    expect((await call(sync, 'GET', k)).json).toEqual({ data: null, updatedAt: 0 })
    expect((await call(sync, 'PUT', k, good(5000, { v: 1 }))).code).toBe(200)
    expect((await call(sync, 'GET', k)).json).toEqual({ data: { history: [], v: 1 }, updatedAt: 5000 })
  })
  it('refuses a guessable key: long enough, but too few different characters', async () => {
    for (const key of ['a'.repeat(20), '1234123412341234', 'abababababababab']) expect((await call(sync, 'GET', { 'x-sync-key': key })).code).toBe(401)
  })
  it('still answers { ok: true } for an older write, and keeps the row', async () => {
    const k = { 'x-sync-key': 'o7Qx2mPz9Lw4RbT8vN3j', ...JSON_H }
    await call(sync, 'PUT', k, good(9000, { v: 1 }))
    expect((await call(sync, 'PUT', k, good(100, { v: 2 }))).json).toEqual({ ok: true })
    expect((await call(sync, 'GET', k)).json.updatedAt).toBe(9000)
  })
})
