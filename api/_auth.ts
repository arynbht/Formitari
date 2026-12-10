import { betterAuth } from 'better-auth'
import { LibsqlDialect } from '@libsql/kysely-libsql'

/** Server-only Better Auth instance (email and password). Files starting with `_` are not served as routes. */
const secret = process.env.BETTER_AUTH_SECRET
if (!secret || secret.length < 32) throw new Error('BETTER_AUTH_SECRET must be set to a random string of 32 or more characters.')
const baseURL = process.env.BETTER_AUTH_URL
if (!baseURL) throw new Error('BETTER_AUTH_URL is not set.')
const url = process.env.TURSO_DATABASE_URL, authToken = process.env.TURSO_AUTH_TOKEN
if (!url) throw new Error('TURSO_DATABASE_URL is not set.')

export const auth = betterAuth({
  secret,
  baseURL,
  database: { dialect: new LibsqlDialect({ url, authToken }), type: 'sqlite' },
  emailAndPassword: { enabled: true, requireEmailVerification: false, disableSignUp: false, minPasswordLength: 8 },
  // A sign-in lasts 24 hours from the moment it happens; using the app never extends it.
  session: { expiresIn: 60 * 60 * 24, disableSessionRefresh: true },
})
