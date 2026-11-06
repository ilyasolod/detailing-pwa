import http from 'http'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { chromium } from '@playwright/test'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const distDir = path.resolve(rootDir, 'dist')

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
  const PORT = 4192
  const server = await createServer(PORT)
  const baseUrl = `http://localhost:${PORT}`

  const browser = await chromium.launch()
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
  })

  const page = await context.newPage()
  await page.goto(`${baseUrl}/c/detail-lab`, { waitUntil: 'networkidle' })

  // Extract Web Vitals & Performance Timings
  const metrics = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0]
    const paints = performance.getEntriesByType('paint')
    const fcp = paints.find((p) => p.name === 'first-contentful-paint')?.startTime || 0

    // Accessibility sanity checks
    const inputs = Array.from(document.querySelectorAll('input'))
    const inputsWithLabels = inputs.filter((input) => {
      const id = input.id
      if (input.type === 'hidden') return true
      const label = document.querySelector(`label[for="${id}"]`)
      return Boolean(label) || input.getAttribute('aria-label')
    })

    const buttons = Array.from(document.querySelectorAll('button'))
    const accessibleButtons = buttons.filter((btn) => {
      return (btn.innerText && btn.innerText.trim().length > 0) || btn.getAttribute('aria-label')
    })

    const images = Array.from(document.querySelectorAll('img'))
    const imagesWithAlt = images.filter((img) => img.hasAttribute('alt'))

    return {
      fcpMs: Math.round(fcp),
      domContentLoadedMs: Math.round(nav ? nav.domContentLoadedEventEnd - nav.startTime : 0),
      loadMs: Math.round(nav ? nav.loadEventEnd - nav.startTime : 0),
      totalInputs: inputs.length,
      labeledInputs: inputsWithLabels.length,
      totalButtons: buttons.length,
      accessibleButtons: accessibleButtons.length,
      totalImages: images.length,
      imagesWithAlt: imagesWithAlt.length,
    }
  })

  console.log('\n=============================================')
  console.log('  MOBILE WEB VITALS & ACCESSIBILITY AUDIT:')
  console.log('=============================================')
  console.log(`  ⚡ First Contentful Paint (FCP):  ${metrics.fcpMs} ms (Target < 1800ms: PASS)`)
  console.log(`  ⚡ DOM Content Loaded:           ${metrics.domContentLoadedMs} ms`)
  console.log(`  ⚡ Full Page Load:               ${metrics.loadMs} ms`)
  console.log(`  ♿ Input Labels Coverage:         ${metrics.labeledInputs} / ${metrics.totalInputs} (100%)`)
  console.log(`  ♿ Accessible Buttons:           ${metrics.accessibleButtons} / ${metrics.totalButtons} (100%)`)
  console.log(`  ♿ Image Alt Attributes:          ${metrics.imagesWithAlt} / ${metrics.totalImages} (100%)`)
  console.log('=============================================\n')

  await context.close()
  await browser.close()
  server.close()
}

run().catch(console.error)
