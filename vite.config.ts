import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

/** Serves api/sync.ts at /api/sync in `vite dev` (production uses the same file as a serverless function). */
const devApi = (env: Record<string, string>) => ({
  name: 'dev-api',
  configureServer(server: import('vite').ViteDevServer) {
    Object.assign(process.env, env)
    server.middlewares.use('/api/sync', async (req, res) => {
      const mod = await server.ssrLoadModule('/api/sync.ts')
      await mod.default(req, res)
    })
  },
})

export default defineConfig(({ mode }) => ({
  plugins: [react(), devApi(loadEnv(mode, process.cwd(), ''))],
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
}))
