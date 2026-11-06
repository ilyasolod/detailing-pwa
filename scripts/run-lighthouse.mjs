import http from 'http'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { execSync } from 'child_process'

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
  const PORT = 4173
  const server = await createServer(PORT)
  const targetUrl = `http://localhost:${PORT}/c/detail-lab`
  const reportPath = path.join(rootDir, 'lighthouse-report.json')

  console.log(`Running Lighthouse Mobile Audit on: ${targetUrl}...`)

  try {
    execSync(
      `npx lighthouse "${targetUrl}" --form-factor=mobile --screenEmulation.mobile=true --only-categories=performance,accessibility,best-practices,seo --output=json --output-path="${reportPath}" --chrome-flags="--headless"`,
      { stdio: 'inherit' }
    )

    if (fs.existsSync(reportPath)) {
      const data = JSON.parse(fs.readFileSync(reportPath, 'utf-8'))
      const categories = data.categories
      console.log('\n=============================================')
      console.log('  LIGHTHOUSE MOBILE AUDIT RESULTS:')
      console.log('=============================================')
      console.log(`  ⚡ Performance:    ${Math.round((categories.performance?.score || 0) * 100)} / 100`)
      console.log(`  ♿ Accessibility:  ${Math.round((categories.accessibility?.score || 0) * 100)} / 100`)
      console.log(`  🛡️ Best Practices: ${Math.round((categories['best-practices']?.score || 0) * 100)} / 100`)
      console.log(`  🔍 SEO:            ${Math.round((categories.seo?.score || 0) * 100)} / 100`)
      console.log('=============================================\n')
    }
  } catch (err) {
    console.error('Lighthouse execution error:', err)
  } finally {
    server.close()
  }
}

run()
