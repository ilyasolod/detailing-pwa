import http from 'http'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { chromium } from '@playwright/test'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const distDir = path.resolve(rootDir, 'dist')
const outputDir = path.resolve(rootDir, 'screenshots')

if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true })
}

// Simple MIME types map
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

// Minimal static HTTP server with SPA fallback
function createServer(port) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let reqPath = decodeURIComponent(req.url.split('?')[0])
      if (reqPath === '/') reqPath = '/index.html'

      let filePath = path.join(distDir, reqPath)

      // SPA fallback
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(distDir, 'index.html')
      }

      const ext = path.extname(filePath).toLowerCase()
      const contentType = MIME_TYPES[ext] || 'application/octet-stream'

      try {
        const content = fs.readFileSync(filePath)
        res.writeHead(200, { 'Content-Type': contentType })
        res.end(content)
      } catch (err) {
        res.writeHead(500)
        res.end('Error loading file')
      }
    })

    server.listen(port, () => resolve(server))
  })
}

async function run() {
  const PORT = 4188
  console.log('🚀 Запуск статического сервера...')
  const server = await createServer(PORT)
  const baseUrl = `http://localhost:${PORT}`

  console.log('🌐 Запуск Chromium headless...')
  const browser = await chromium.launch()

  const viewports = [
    { name: '360-mobile-compact', width: 360, height: 780 },
    { name: '390-mobile-iphone', width: 390, height: 844 },
    { name: '430-mobile-promax', width: 430, height: 932 },
    { name: '768-tablet', width: 768, height: 1024 },
    { name: '1280-desktop', width: 1280, height: 900 },
  ]

  console.log('📸 Снятие скриншотов по адаптивным брейкпоинтам...')
  for (const vp of viewports) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: 2,
    })
    const page = await context.newPage()
    await page.goto(`${baseUrl}/c/detail-lab`, { waitUntil: 'networkidle' })

    // Give time for fonts and images to settle
    await page.waitForTimeout(500)

    // Full page screenshot
    const fullPath = path.join(outputDir, `v2-${vp.name}-full.png`)
    await page.screenshot({ path: fullPath, fullPage: true })
    console.log(`  ✓ Сохранен: screenshots/v2-${vp.name}-full.png`)

    // Hero viewport screenshot
    const heroPath = path.join(outputDir, `v2-${vp.name}-hero.png`)
    await page.screenshot({ path: heroPath })
    console.log(`  ✓ Сохранен: screenshots/v2-${vp.name}-hero.png`)

    await context.close()
  }

  // Edge Case 1: Test with services selected & sticky bottom bar visible
  console.log('📸 Скриншот: выбор нескольких услуг (липкая нижняя панель)...')
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  })
  const testPage = await mobileContext.newPage()
  await testPage.goto(`${baseUrl}/c/detail-lab`, { waitUntil: 'networkidle' })
  await testPage.waitForTimeout(500)

  // Scroll to services
  await testPage.locator('#services-section').scrollIntoViewIfNeeded()
  await testPage.waitForTimeout(300)
  await testPage.screenshot({ path: path.join(outputDir, 'v2-services-selection.png') })
  console.log('  ✓ Сохранен: screenshots/v2-services-selection.png')

  // Scroll to booking section
  await testPage.locator('#booking-section').scrollIntoViewIfNeeded()
  await testPage.waitForTimeout(300)
  await testPage.screenshot({ path: path.join(outputDir, 'v2-booking-section.png') })
  console.log('  ✓ Сохранен: screenshots/v2-booking-section.png')

  await mobileContext.close()
  await browser.close()
  server.close()

  console.log('\n🎉 Все скриншоты успешно сгенерированы в папке screenshots/')
}

run().catch((err) => {
  console.error('Ошибка создания скриншотов:', err)
  process.exit(1)
})
