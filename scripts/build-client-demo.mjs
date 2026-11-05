#!/usr/bin/env node
import { spawnSync } from 'child_process'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')

// 1. Parse arguments and configuration
const rawSlug = process.argv[2] || process.env.CLIENT_SLUG
if (!rawSlug) {
  console.error('\n❌ Ошибка: укажите slug клиента для сборки.')
  console.log('Использование:')
  console.log('  pnpm run build:demo <slug> [путь_к_общей_папке]')
  console.log('\nПримеры:')
  console.log('  pnpm run build:demo detail-lab')
  console.log('  pnpm run build:demo auto-studio ../shared-dist-pages\n')
  process.exit(1)
}

const slug = rawSlug.toLowerCase().replace(/^\/+|\/+$/g, '').trim()
if (!/^[a-z0-9-_]+$/.test(slug)) {
  console.error(`\n❌ Ошибка: slug "${slug}" содержит недопустимые символы. Используйте только латиницу, цифры, дефис и подчеркивание.\n`)
  process.exit(1)
}

// 2. Resolve output directories (configurable via env PAGES_OUT_DIR or CLI argument)
const defaultPagesDir = path.resolve(rootDir, 'dist-pages')
const outputBaseDir = path.resolve(process.env.PAGES_OUT_DIR || process.argv[3] || defaultPagesDir)
const clientOutDir = path.resolve(outputBaseDir, slug)

console.log(`\n======================================================`)
console.log(`  Сборка клиентского сайта: /${slug}/`)
console.log(`  Общая папка публикации:  ${outputBaseDir}`)
console.log(`  Папка сборки клиента:    ${clientOutDir}`)
console.log(`======================================================\n`)

// Ensure base output directory exists
if (!fs.existsSync(outputBaseDir)) {
  fs.mkdirSync(outputBaseDir, { recursive: true })
}

// 3. Run TypeScript check
console.log('📦 1/4 Проверка типов TypeScript (tsc -b)...')
const tscResult = spawnSync('pnpm exec tsc -b', {
  cwd: rootDir,
  stdio: 'inherit',
  shell: true,
})
if (tscResult.status !== 0) {
  console.error('\n❌ Ошибка компиляции TypeScript.')
  process.exit(tscResult.status || 1)
}

// 4. Run Vite Build directly into client subdirectory
console.log(`\n🚀 2/4 Сборка Vite в ${clientOutDir}...`)
const viteEnv = {
  ...process.env,
  VITE_BASE_PATH: `/${slug}/`,
  VITE_DEMO_MODE: 'true',
  VITE_DEFAULT_COMPANY_SLUG: slug,
}

const viteCommand = `pnpm exec vite build --base /${slug}/ --outDir "${clientOutDir}" --emptyOutDir`
const viteResult = spawnSync(viteCommand, {
  cwd: rootDir,
  env: viteEnv,
  stdio: 'inherit',
  shell: true,
})

if (viteResult.status !== 0) {
  console.error('\n❌ Ошибка сборки Vite.')
  process.exit(viteResult.status || 1)
}

// 5. Update Cloudflare Pages _redirects file
console.log('\n📝 3/4 Обновление правил маршрутизации Cloudflare Pages (_redirects)...')
const redirectsFile = path.join(outputBaseDir, '_redirects')
let redirectsContent = ''
if (fs.existsSync(redirectsFile)) {
  redirectsContent = fs.readFileSync(redirectsFile, 'utf-8')
}

const clientRewriteRule = `/${slug}/*  /${slug}/index.html  200`
if (!redirectsContent.includes(`/${slug}/*`)) {
  const prefix = redirectsContent.trim().length > 0 ? '\n' : ''
  redirectsContent = `${redirectsContent.trim()}${prefix}# SPA rewrite for ${slug}\n${clientRewriteRule}\n`
  fs.writeFileSync(redirectsFile, redirectsContent, 'utf-8')
  console.log(`   + Добавлено правило: ${clientRewriteRule}`)
} else {
  console.log(`   ✓ Правило для /${slug}/* уже существует в _redirects`)
}

// Write .nojekyll in base folder
fs.writeFileSync(path.join(outputBaseDir, '.nojekyll'), '')

// 6. Generate/Update Showcase Portal index.html in outputBaseDir
console.log('\n🌐 4/4 Обновление витрины демонстрационных сайтов (index.html)...')
const entries = fs.readdirSync(outputBaseDir, { withFileTypes: true })
const sites = []

for (const entry of entries) {
  if (entry.isDirectory()) {
    const siteSlug = entry.name
    const siteIndex = path.join(outputBaseDir, siteSlug, 'index.html')
    if (fs.existsSync(siteIndex)) {
      let title = siteSlug
      let description = 'Персонализированный демонстрационный сайт онлайн-записи детейлинга'
      const manifestPath = path.join(outputBaseDir, siteSlug, 'manifest.webmanifest')
      if (fs.existsSync(manifestPath)) {
        try {
          const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'))
          if (manifest.name) title = manifest.name
          if (manifest.description) description = manifest.description
        } catch {
          // ignore
        }
      }
      sites.push({ slug: siteSlug, title, description })
    }
  }
}

const portalHtml = `<!doctype html>
<html lang="ru">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Платформа демонстрационных сайтов детейлинга</title>
    <link rel="icon" type="image/svg+xml" href="/${slug}/favicon.svg" />
    <style>
      :root {
        --bg: #0A0A0C;
        --card-bg: #141418;
        --card-border: #23232A;
        --card-hover: #1C1C22;
        --primary: #F59E0B;
        --text: #F4F4F6;
        --muted: #9CA3AF;
      }
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        background-color: var(--bg);
        color: var(--text);
        min-height: 100vh;
        display: flex;
        flex-direction: column;
        padding: 40px 20px;
      }
      .container {
        max-width: 960px;
        margin: 0 auto;
        width: 100%;
      }
      header {
        margin-bottom: 40px;
        text-align: center;
      }
      h1 {
        font-size: 2rem;
        font-weight: 800;
        letter-spacing: -0.02em;
        margin-bottom: 12px;
        background: linear-gradient(135deg, #FFF 0%, #A1A1AA 100%);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
      }
      p.subtitle {
        color: var(--muted);
        font-size: 0.95rem;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
        gap: 20px;
      }
      .card {
        background: var(--card-bg);
        border: 1px solid var(--card-border);
        border-radius: 16px;
        padding: 24px;
        display: flex;
        flex-direction: column;
        transition: transform 0.2s, border-color 0.2s, background-color 0.2s;
        text-decoration: none;
        color: inherit;
      }
      .card:hover {
        transform: translateY(-2px);
        border-color: var(--primary);
        background-color: var(--card-hover);
      }
      .card-badge {
        display: inline-block;
        align-self: flex-start;
        padding: 4px 10px;
        border-radius: 999px;
        font-size: 0.75rem;
        font-weight: 600;
        background: rgba(245, 158, 11, 0.15);
        color: var(--primary);
        margin-bottom: 14px;
      }
      .card-title {
        font-size: 1.2rem;
        font-weight: 700;
        margin-bottom: 8px;
        color: #FFF;
      }
      .card-desc {
        color: var(--muted);
        font-size: 0.85rem;
        line-height: 1.4;
        margin-bottom: 20px;
        flex-grow: 1;
      }
      .card-actions {
        display: flex;
        gap: 10px;
      }
      .btn {
        flex: 1;
        text-align: center;
        padding: 10px 14px;
        border-radius: 10px;
        font-size: 0.85rem;
        font-weight: 600;
        text-decoration: none;
        transition: opacity 0.2s;
      }
      .btn-primary {
        background: var(--primary);
        color: #000;
      }
      .btn-secondary {
        background: #27272A;
        color: #E4E4E7;
      }
      .btn:hover {
        opacity: 0.9;
      }
      footer {
        margin-top: 60px;
        text-align: center;
        color: #52525B;
        font-size: 0.8rem;
      }
    </style>
  </head>
  <body>
    <div class="container">
      <header>
        <h1>Клиентские демонстрационные сайты</h1>
        <p class="subtitle">Индивидуальные PWA-решения для детейлинг-центров и автосервисов</p>
      </header>

      <div class="grid">
        ${sites
          .map(
            (s) => `
        <div class="card">
          <span class="card-badge">/${s.slug}/</span>
          <h2 class="card-title">${s.title}</h2>
          <p class="card-desc">${s.description}</p>
          <div class="card-actions">
            <a href="/${s.slug}/" class="btn btn-primary">Сайт студии</a>
            <a href="/${s.slug}/admin" class="btn btn-secondary">Панель</a>
          </div>
        </div>`
          )
          .join('\n')}
      </div>

      <footer>
        Собрано для публикации на Cloudflare Pages &bull; Всего сайтов: ${sites.length}
      </footer>
    </div>
  </body>
</html>
`
fs.writeFileSync(path.join(outputBaseDir, 'index.html'), portalHtml, 'utf-8')

console.log(`\n✅ Сборка успешно завершена!`)
console.log(`   Адрес сайта:       /${slug}/`)
console.log(`   Адрес админ-панели: /${slug}/admin`)
console.log(`   Всего сайтов в папке: ${sites.length}`)
console.log(`\nКоманда для публикации всей папки на Cloudflare Pages:`)
console.log(`  npx wrangler pages deploy "${outputBaseDir}" --project-name=detailing-demos\n`)
