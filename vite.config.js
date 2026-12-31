import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Vercel runs api/notes.js in production; this runs the same file under `npm run dev`.
const devApi = {
  name: 'dev-api',
  configureServer(server) {
    server.middlewares.use('/api/notes', async (req, res) => {
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      const handlers = await server.ssrLoadModule('/api/notes.js')
      const handler = handlers[req.method]
      const reply = handler
        ? await handler(new Request('http://localhost/api/notes', {
            method: req.method,
            headers: { authorization: req.headers.authorization || '' },
            body: chunks.length ? Buffer.concat(chunks) : undefined,
          }))
        : new Response(null, { status: 405 })
      res.writeHead(reply.status, Object.fromEntries(reply.headers))
      res.end(await reply.text())
    })
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), devApi],
  build: {
    rollupOptions: { input: ['index.html', 'honestly.html'] },
  },
})
