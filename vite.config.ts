import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

/** На Vercel функция api/explain.ts запускается сама. При локальной разработке её запускает этот плагин. */
function localApi(): Plugin {
  return {
    name: 'local-api',
    configureServer(server) {
      server.middlewares.use('/api/explain', async (req, res, next) => {
        try {
          const { GET, POST } = (await server.ssrLoadModule('/api/explain.ts')) as typeof import('./api/explain.js')
          const chunks: Buffer[] = []
          for await (const chunk of req) chunks.push(chunk as Buffer)
          const response =
            req.method === 'POST'
              ? await POST(new Request('http://localhost/api/explain', { method: 'POST', body: Buffer.concat(chunks).toString() }))
              : GET()
          res.statusCode = response.status
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(await response.text())
        } catch (error) {
          // Страницу закрыли посреди запроса: отвечать некому, а сервер падать не должен.
          if (!req.destroyed) next(error)
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), 'AI_'))
  // Относительные пути: сборка работает и на Vercel, и на GitHub Pages.
  return {
    base: './',
    plugins: [react(), tailwindcss(), localApi()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  }
})
