// Builds the test database's tables. Uses DATABASE_URL_TEST only, and only a local file.
const url = process.env.DATABASE_URL_TEST
if (!url?.startsWith('file:')) {
  console.error('DATABASE_URL_TEST must be a file: URL.')
  process.exit(1)
}
process.env.TURSO_DATABASE_URL = url
await import('./migrate.mjs')
