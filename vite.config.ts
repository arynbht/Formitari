import { defineConfig, loadEnv } from 'vite'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'

/**
 * Serves api/<name>.ts at /api/<name>, and api/<name>/[...all].ts at /api/<name>/*, in `vite dev`
 * (production runs the same files as serverless functions). Files starting with `_` are never routes.
 */
const notFound = (res: import('node:http').ServerResponse) => { res.statusCode = 404; res.end() }
const devApi = (env: Record<string, string>) => ({
  name: 'dev-api',
  configureServer(server: import('vite').ViteDevServer) {
    Object.assign(process.env, env)
    server.middlewares.use('/api', async (req, res) => {
      const [name, ...rest] = (req.url ?? '').split('?')[0].split('/').filter(Boolean)
      if (!name || !/^[\w-]+$/.test(name) || name.startsWith('_')) return notFound(res)
      const file = !rest.length && existsSync(`api/${name}.ts`) ? `/api/${name}.ts` : existsSync(`api/${name}/[...all].ts`) ? `/api/${name}/[...all].ts` : null
      if (!file) return notFound(res)
      req.url = req.originalUrl // route handlers expect the full /api/... path
      try {
        await (await server.ssrLoadModule(file)).default(req, res)
      } catch (e) {
        console.error('api error:', e instanceof Error ? e.message : e)
        if (!res.headersSent) { res.statusCode = 500; res.end('Server error') }
      }
    })
  },
})

/** Lists the build's files in the built offline worker, so screens not opened yet work offline too. */
const precache = () => ({
  name: 'precache',
  writeBundle({ dir }: { dir?: string }, bundle: Record<string, unknown>) {
    const sw = `${dir}/sw.js`
    const files = Object.keys(bundle).filter(f => f.startsWith('assets/')).map(f => `/${f}`)
    writeFileSync(sw, readFileSync(sw, 'utf8').replace('const FILES = []', `const FILES = ${JSON.stringify(files)}`))
  },
})

// The full check (e2e/app.mjs) brings its own settings, so .env.local and the live database stay out of it.
export default defineConfig(({ mode }) => ({
  plugins: [react(), precache(), devApi(process.env.WORKSTEP_CHECK ? {} : loadEnv(mode, process.cwd(), ''))],
  envDir: process.env.WORKSTEP_CHECK ? false : undefined,
  cacheDir: process.env.VITE_CACHE_DIR ?? 'node_modules/.vite',
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
}))
