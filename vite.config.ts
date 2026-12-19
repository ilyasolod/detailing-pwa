import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig, type Plugin } from 'vite'
import path from 'path'
import fs from 'fs'

// Central synchronization plugin for multi-device real-time testing across LAN/Wi-Fi
function centralSyncPlugin(): Plugin {
  const dataDir = path.resolve(import.meta.dirname, './data')
  const storeFile = path.resolve(dataDir, 'central-store.json')

  return {
    name: 'central-sync-plugin',
    configureServer(server) {
      server.middlewares.use('/api/sync', (req, res) => {
        if (!fs.existsSync(dataDir)) {
          fs.mkdirSync(dataDir, { recursive: true })
        }

        if (req.method === 'GET') {
          if (fs.existsSync(storeFile)) {
            try {
              const content = fs.readFileSync(storeFile, 'utf-8')
              res.setHeader('Content-Type', 'application/json')
              res.end(content || '{}')
              return
            } catch {
              // fallback
            }
          }
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ bookings: [], occupancies: [], payments: [] }))
          return
        }

        if (req.method === 'POST') {
          let body = ''
          req.on('data', (chunk: Buffer) => {
            body += chunk.toString()
          })
          req.on('end', () => {
            try {
              const data = JSON.parse(body)
              let current: { bookings?: unknown[]; occupancies?: unknown[]; payments?: unknown[] } = {
                bookings: [],
                occupancies: [],
                payments: [],
              }
              if (fs.existsSync(storeFile)) {
                try {
                  current = JSON.parse(fs.readFileSync(storeFile, 'utf-8'))
                } catch {
                  // ignore
                }
              }

              if (Array.isArray(data.bookings)) current.bookings = data.bookings
              if (Array.isArray(data.occupancies)) current.occupancies = data.occupancies
              if (Array.isArray(data.payments)) current.payments = data.payments

              fs.writeFileSync(storeFile, JSON.stringify(current, null, 2), 'utf-8')
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ ok: true, timestamp: Date.now() }))
            } catch (err: unknown) {
              res.statusCode = 400
              res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Invalid JSON' }))
            }
          })
          return
        }

        res.statusCode = 405
        res.end('Method Not Allowed')
      })
    },
  }
}

// Plugin to serve clients/<slug>/ files dynamically during local development
function clientsStaticPlugin(): Plugin {
  const clientsRootDir = path.resolve(import.meta.dirname, 'clients')

  return {
    name: 'clients-static-plugin',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url) return next()

        // 1. Прямой запрос к /clients/<slug>/...
        if (req.url.startsWith('/clients/')) {
          // Если Vite импортирует файл как JS-модуль (?import), отдаём управление Vite
          if (req.url.includes('import')) {
            return next()
          }

          let cleanPath = '';
          try {
            cleanPath = decodeURIComponent(
              req.url.split('?')[0].replace(/^\/clients\//, ''),
            );
          } catch {
            res.statusCode = 400;
            res.end('Bad Request');
            return;
          }
          const filePath = path.resolve(clientsRootDir, cleanPath);
          // Prevent path traversal outside the clients/ directory in dev server
          const isInsideClients =
            filePath === clientsRootDir ||
            filePath.startsWith(clientsRootDir + path.sep);
          if (
            isInsideClients &&
            fs.existsSync(filePath) &&
            fs.statSync(filePath).isFile()
          ) {
            const ext = path.extname(filePath).toLowerCase()
            const mimeTypes: Record<string, string> = {
              '.json': 'application/json',
              '.webp': 'image/webp',
              '.png': 'image/png',
              '.jpg': 'image/jpeg',
              '.jpeg': 'image/jpeg',
              '.svg': 'image/svg+xml',
            }
            res.setHeader('Content-Type', mimeTypes[ext] || 'application/octet-stream')
            fs.createReadStream(filePath).pipe(res)
            return
          }
        }

        // 2. Запрос к /client.json в режиме конкретного клиента
        if (req.url === '/client.json' || req.url.startsWith('/client.json?')) {
          const defaultSlug = process.env.VITE_DEFAULT_COMPANY_SLUG
          if (defaultSlug && /^[a-z0-9-]+$/i.test(defaultSlug)) {
            const clientJsonPath = path.resolve(clientsRootDir, defaultSlug, 'client.json')
            if (fs.existsSync(clientJsonPath)) {
              res.setHeader('Content-Type', 'application/json')
              fs.createReadStream(clientJsonPath).pipe(res)
              return
            }
          }
        }

        next()
      })
    },
  }
}

const basePath = process.env.VITE_BASE_PATH || '/'

// https://vite.dev/config/
export default defineConfig({
  base: basePath,
  server: {
    fs: {
      allow: ['.', 'clients'],
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    centralSyncPlugin(),
    clientsStaticPlugin(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
      },
      manifest: {
        name: 'Detailing PWA — Онлайн-запись и управление',
        short_name: 'Detailing PWA',
        description: 'Премиальная система онлайн-записи и управления для детейлинг-центров',
        theme_color: '#0A0A0C',
        background_color: '#0A0A0C',
        display: 'standalone',
        orientation: 'portrait',
        start_url: basePath,
        scope: basePath,
        icons: [
          {
            src: `${basePath.replace(/\/$/, '')}/favicon.svg`,
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      devOptions: {
        enabled: true,
        type: 'module',
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('@phosphor-icons')) return 'icons'
            if (id.includes('@supabase')) return 'supabase'
            if (id.includes('react') || id.includes('react-dom') || id.includes('react-router') || id.includes('@tanstack')) {
              return 'vendor'
            }
          }
        },
      },
    },
  },
})
