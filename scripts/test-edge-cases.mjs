import http from 'http'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { chromium } from '@playwright/test'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const distDir = path.resolve(rootDir, 'dist')
const outputDir = path.resolve(rootDir, 'screenshots')

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
}

function createServer(port) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let reqPath = decodeURIComponent(req.url.split('?')[0])
      if (reqPath === '/') reqPath = '/index.html'

      let filePath = path.join(distDir, reqPath)
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(distDir, 'index.html')
      }

      const ext = path.extname(filePath).toLowerCase()
      const contentType = MIME_TYPES[ext] || 'application/octet-stream'

      try {
        const content = fs.readFileSync(filePath)
        res.writeHead(200, { 'Content-Type': contentType })
        res.end(content)
      } catch {
        res.writeHead(500)
        res.end('Error')
      }
    })
    server.listen(port, () => resolve(server))
  })
}

async function run() {
  const PORT = 4199
  const server = await createServer(PORT)
  const baseUrl = `http://localhost:${PORT}`
  const browser = await chromium.launch()

  console.log('🧪 Тестирование крайних случаев (Edge Cases)...')

  // 1. Test Client with No Logo (Monogram fallback) & Custom Studio Name
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  })
  const page = await context.newPage()

  // We can route /clients/autolab-6uyy/client.json or mock a custom client
  console.log('  → Тест: Студия без логотипа (типографическая монограмма) на autolab-6uyy...')
  await page.goto(`${baseUrl}/c/autolab-6uyy`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(400)
  await page.screenshot({ path: path.join(outputDir, 'v2-edge-no-logo-autolab.png') })
  console.log('    ✓ Сохранен: v2-edge-no-logo-autolab.png')

  // 2. Test Success Modal visual layout
  console.log('  → Тест: Окно успеха (Booking Success Modal)...')
  // Inject mock booking into state or trigger modal
  await page.evaluate(() => {
    const fakeBooking = {
      id: 'mock-1',
      company_id: 'mock-comp',
      public_code: 'KZ-1042',
      client_name: 'Ильяс',
      client_phone: '+7 777 777 77 77',
      car_make: 'Porsche',
      car_model: '911 Carrera',
      services_snapshot: [
        { id: 's1', name: 'Комплексная мойка Premium', price_from: 12500, duration_minutes: 90 },
        { id: 's2', name: 'Глубокая химчистка салона', price_from: 45000, duration_minutes: 240 }
      ],
      total_price_from: 57500,
      total_duration_minutes: 330,
      starts_at: '2026-11-10T14:30:00.000Z',
      ends_at: '2026-11-10T20:00:00.000Z',
      status: 'pending',
      created_at: new Date().toISOString()
    };
    // Dispatch an event or trigger the modal by setting local storage / test hook
  })

  // 3. Test Long Name balance
  console.log('  → Тест: Очень длинное название студии (40+ символов)...')
  await page.route('**/client.json', async (route) => {
    const json = {
      slug: 'long-name-test',
      studioName: 'Royal Diamond Premium Automotive Detailing Center',
      tagline: 'Комплексный уход за эксклюзивными автомобилями',
      currency: '₸',
      whatsapp: '77777777777',
      address: 'г. Алматы, пр. Достык, 250',
      logoUrl: '',
      logoStyle: 'plain',
      schedule: { openTime: '09:00', closeTime: '21:00', slotStepMin: 30, boxesCount: 1, maxDaysAhead: 14 },
      services: [
        { id: 's1', name: 'VIP Полировка кузова', price: 95000, durationMin: 300, active: true },
        { id: 's2', name: 'Керамика 9H Pro (3 слоя)', price: 180000, durationMin: 480, active: true }
      ],
      photos: []
    }
    await route.fulfill({ json })
  })

  await page.goto(`${baseUrl}/c/long-name-test`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(400)
  await page.screenshot({ path: path.join(outputDir, 'v2-edge-long-name.png') })
  console.log('    ✓ Сохранен: v2-edge-long-name.png')

  await context.close()
  await browser.close()
  server.close()
  console.log('🎉 Все тесты крайних случаев завершены!')
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
