#!/usr/bin/env node
import { spawnSync, execSync } from 'child_process'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import crypto from 'crypto'
import sharp from 'sharp'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const clientsDir = path.resolve(rootDir, 'clients')
const archiveDir = path.resolve(rootDir, 'archive')
const distClientsDir = path.resolve(rootDir, 'dist-clients')
const distDemosDir = path.resolve(rootDir, 'dist-demos')

// Helper: Ensure directory exists
function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
}

// Helper: Format bytes to human readable string (KB / MB)
function formatBytes(bytes) {
  if (bytes === 0) return '0 B'
  if (bytes < 1024 * 1024) {
    return (bytes / 1024).toFixed(1) + ' KB'
  }
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB'
}

// Helper: Calculate folder size and file count recursively
function getFolderStats(dirPath) {
  if (!fs.existsSync(dirPath)) return { size: 0, filesCount: 0 }
  let totalSize = 0
  let filesCount = 0

  function scan(current) {
    const entries = fs.readdirSync(current, { withFileTypes: true })
    for (const entry of entries) {
      const full = path.join(current, entry.name)
      if (entry.isDirectory()) {
        scan(full)
      } else {
        filesCount++
        try {
          totalSize += fs.statSync(full).size
        } catch {}
      }
    }
  }

  scan(dirPath)
  return { size: totalSize, filesCount }
}

// Helper: Copy folder recursively
function copyDirSync(src, dest) {
  ensureDir(dest)
  const entries = fs.readdirSync(src, { withFileTypes: true })
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name)
    const destPath = path.join(dest, entry.name)
    if (entry.isDirectory()) {
      copyDirSync(srcPath, destPath)
    } else {
      fs.copyFileSync(srcPath, destPath)
    }
  }
}

// Helper: Generate random 4-character suffix (letters & digits)
function generateRandomSuffix() {
  const chars = '23456789abcdefghjkmnpqrstuvwxyz'
  let result = ''
  const bytes = crypto.randomBytes(4)
  for (let i = 0; i < 4; i++) {
    result += chars[bytes[i] % chars.length]
  }
  return result
}

// ============================================================================
// 1. COMMAND: client:new <slug>
// ============================================================================
function commandNew(rawSlug) {
  if (!rawSlug) {
    console.error('\n❌ Ошибка: укажите название или slug клиента.')
    console.log('Пример:')
    console.log('  pnpm run client:new autolab')
    console.log('  pnpm run client:new "Prime Detailing"\n')
    process.exit(1)
  }

  // Транслитерация / нормализация slug
  let baseSlug = rawSlug
    .toLowerCase()
    .trim()
    .replace(/[а-яё]/g, (char) => {
      const map = {
        а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'zh',
        з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o',
        п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts',
        ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya'
      }
      return map[char] || char
    })
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

  if (!baseSlug) baseSlug = 'studio'

  // Добавляем случайный 4-значный суффикс для приватности демо-ссылки,
  // если его еще нет (например, autolab -> autolab-7k3p)
  let finalSlug = baseSlug
  if (!/-\w{4}$/.test(baseSlug)) {
    finalSlug = `${baseSlug}-${generateRandomSuffix()}`
  }

  const clientDir = path.join(clientsDir, finalSlug)
  if (fs.existsSync(clientDir)) {
    console.error(`\n❌ Папка клиента "${finalSlug}" уже существует: ${clientDir}\n`)
    process.exit(1)
  }

  const photosDir = path.join(clientDir, 'photos')
  ensureDir(photosDir)

  // Красивое читаемое название для студии
  const prettyName = rawSlug
    .replace(/[-_]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')

  const templateConfig = {
    slug: finalSlug,
    studioName: prettyName || 'Детейлинг Студия',
    tagline: 'Профессиональный детейлинг автомобилей: полировка, керамика, химчистка',
    currency: '₸',
    whatsapp: '77754757243',
    ownerEmail: '',
    address: 'г. Алматы, ул. Абая, 150',
    colors: {
      primary: '#F4F4F2',
      accent: '#FFFFFF',
      themePreset: 'dark_studio'
    },
    logoUrl: '',
    logoStyle: 'plain',
    heroPhoto: '',
    mapUrl: '',
    gisUrl: '',
    facts: [],
    schedule: {
      openTime: '09:00',
      closeTime: '20:00',
      slotStepMin: 30,
      boxesCount: 1,
      maxDaysAhead: 60
    },
    scriptUrl: '',
    isDemo: true,
    services: [
      {
        id: 'srv-1',
        name: 'Комплексная мойка Premium',
        price: 12500,
        durationMin: 90,
        description: '3-фазная деликатная мойка кузова, уборка салона пылесосом, влажная уборка, чернение резины.',
        active: true
      },
      {
        id: 'srv-2',
        name: 'Глубокая химчистка салона',
        price: 45000,
        durationMin: 240,
        description: 'Полный разбор сидений, экстракционная чистка торпедо, потолка, пола, консервация кожи.',
        active: true
      },
      {
        id: 'srv-3',
        name: 'Восстановительная полировка кузова',
        price: 80000,
        durationMin: 360,
        description: 'Удаление до 95% царапин и голограмм, зеркальный блеск лака.',
        active: true
      }
    ],
    photos: []
  }

  const configPath = path.join(clientDir, 'client.json')
  fs.writeFileSync(configPath, JSON.stringify(templateConfig, null, 2), 'utf-8')

  console.log(`\n========================================================`)
  console.log(`  🎉 Создан новый клиент: ${finalSlug}`)
  console.log(`========================================================`)
  console.log(`📁 Папка клиента: clients/${finalSlug}`)
  console.log(`📄 Конфиг:       clients/${finalSlug}/client.json`)
  console.log(`🖼️  Папка фото:   clients/${finalSlug}/photos/ (положи сюда до 20 фото)\n`)
  console.log(`СЛЕДУЮЩИЕ ШАГИ:`)
  console.log(`  1. Положи фото работ в папку: clients/${finalSlug}/photos/`)
  console.log(`  2. Запусти оптимизацию фото:  pnpm run client:photos ${finalSlug}`)
  console.log(`  3. Запусти сайт локально:     pnpm run client:dev ${finalSlug}`)
  console.log(`  4. Собери демо для клиента:   pnpm run client:build ${finalSlug} --demo`)
  console.log(`  5. Упакуй ZIP для передачи:   pnpm run client:pack ${finalSlug}\n`)
}

// ============================================================================
// 2. COMMAND: client:dev <slug>
// ============================================================================
function commandDev(rawSlug) {
  if (!rawSlug) {
    console.error('\n❌ Укажите slug клиента для запуска. Пример: pnpm run client:dev autolab-7k3p\n')
    process.exit(1)
  }

  let slug = rawSlug
  let clientDir = path.join(clientsDir, slug)
  if (!fs.existsSync(clientDir)) {
    const normalized = rawSlug.toLowerCase().replace(/[^a-z0-9_-]+/g, '-')
    if (fs.existsSync(path.join(clientsDir, normalized))) {
      slug = normalized
      clientDir = path.join(clientsDir, slug)
    }
  }

  const clientConfigPath = path.join(clientDir, 'client.json')
  if (!fs.existsSync(clientConfigPath)) {
    console.error(`\n❌ Клиент "${slug}" не найден в папке clients/\n`)
    process.exit(1)
  }

  const clientConfig = JSON.parse(fs.readFileSync(clientConfigPath, 'utf-8'))
  const isDemo = clientConfig.isDemo !== false && !clientConfig.scriptUrl
  const mode = isDemo ? 'demo' : 'sheets'
  const scriptUrl = isDemo ? '' : (clientConfig.scriptUrl || '')

  console.log(`\n======================================================`)
  console.log(`  🚀 Запуск сайта: ${clientConfig.studioName} (${slug})`)
  console.log(`  Режим:           ${mode === 'sheets' ? 'БОЕВОЙ (Таблица)' : 'ДЕМО-ВЕРСИЯ'}`)
  console.log(`  🌐 Браузер откроется: http://localhost:5173/c/${slug}`)
  console.log(`======================================================\n`)

  const env = {
    ...process.env,
    VITE_DEFAULT_COMPANY_SLUG: slug,
    CLIENT_SLUG: slug,
    VITE_DATA_SOURCE: mode,
    VITE_SCRIPT_URL: scriptUrl,
  }

  spawnSync(`pnpm exec vite --open /c/${slug}`, {
    cwd: rootDir,
    env,
    stdio: 'inherit',
    shell: true,
  })
}

// ============================================================================
// 3. COMMAND: client:photos <slug>
// ============================================================================
async function commandPhotos(slug) {
  if (!slug) {
    console.error('\n❌ Укажите slug клиента. Пример: pnpm run client:photos autolab-7k3p\n')
    process.exit(1)
  }

  const clientDir = path.join(clientsDir, slug)
  const photosDir = path.join(clientDir, 'photos')
  const clientJsonPath = path.join(clientDir, 'client.json')

  if (!fs.existsSync(clientDir)) {
    console.error(`\n❌ Клиент "${slug}" не найден в папке clients/\n`)
    process.exit(1)
  }

  ensureDir(photosDir)

  const entries = fs.readdirSync(photosDir).filter((file) => {
    return /\.(jpe?g|png|webp|avif)$/i.test(file)
  })

  if (entries.length === 0) {
    console.log(`\n⚠️ В папке clients/${slug}/photos нет изображений.`)
    console.log(`Положите туда фотографии студии (.jpg, .png) и запустите команду снова.\n`)
    return
  }

  console.log(`\n🖼️  Оптимизация фотографий для клиента "${slug}"...`)
  let originalTotalSize = 0
  let optimizedTotalSize = 0
  const webpUrls = []

  for (const file of entries) {
    const inputPath = path.join(photosDir, file)
    const baseName = path.parse(file).name
    const outputPath = path.join(photosDir, `${baseName}.webp`)

    const stat = fs.statSync(inputPath)
    originalTotalSize += stat.size

    // Сжимаем в WebP, ширина максимум 1600px, качество ~80%
    // Исходный файл НЕ удаляем
    await sharp(inputPath)
      .resize({ width: 1600, withoutEnlargement: true })
      .webp({ quality: 80, effort: 4 })
      .toFile(outputPath)

    const outStat = fs.statSync(outputPath)
    optimizedTotalSize += outStat.size

    const relativeUrl = `/clients/${slug}/photos/${baseName}.webp`
    if (!webpUrls.includes(relativeUrl)) {
      webpUrls.push(relativeUrl)
    }

    console.log(`   ✓ ${file} → ${baseName}.webp (${formatBytes(stat.size)} → ${formatBytes(outStat.size)})`)
  }

  // Обновляем client.json
  if (fs.existsSync(clientJsonPath)) {
    const config = JSON.parse(fs.readFileSync(clientJsonPath, 'utf-8'))
    config.photos = webpUrls.slice(0, 20) // До 20 фото
    fs.writeFileSync(clientJsonPath, JSON.stringify(config, null, 2), 'utf-8')
    console.log(`\n✨ client.json успешно обновлен! Подключено фото: ${webpUrls.length} шт.`)
  }

  console.log(`📦 Исходный вес:     ${formatBytes(originalTotalSize)}`)
  console.log(`🚀 Оптимизировано:   ${formatBytes(optimizedTotalSize)}`)
  const saved = originalTotalSize - optimizedTotalSize
  if (saved > 0) {
    console.log(`🎉 Сэкономлено:      ${formatBytes(saved)} (-${Math.round((saved / originalTotalSize) * 100)}%)\n`)
  }
}

// ============================================================================
// 4. COMMAND: client:build <slug> [--demo]
// ============================================================================
function commandBuild(slug, isDemoFlag) {
  if (!slug) {
    console.error('\n❌ Укажите slug клиента. Пример: pnpm run client:build autolab-7k3p [--demo]\n')
    process.exit(1)
  }

  const clientDir = path.join(clientsDir, slug)
  const clientConfigPath = path.join(clientDir, 'client.json')

  if (!fs.existsSync(clientConfigPath)) {
    console.error(`\n❌ Клиент "${slug}" не найден в папке clients/\n`)
    process.exit(1)
  }

  const clientConfig = JSON.parse(fs.readFileSync(clientConfigPath, 'utf-8'))
  const outputDir = path.join(distClientsDir, slug)
  ensureDir(outputDir)

  // Определяем режим: sheets (боевой) или demo
  const isDemo = isDemoFlag || clientConfig.isDemo || !clientConfig.scriptUrl
  const mode = isDemo ? 'demo' : 'sheets'
  const scriptUrl = isDemo ? '' : (clientConfig.scriptUrl || '')

  console.log(`\n======================================================`)
  console.log(`  Сборка сайта клиента: ${clientConfig.studioName} (${slug})`)
  console.log(`  Режим:                ${mode === 'sheets' ? 'БОЕВОЙ (Google Таблица)' : 'ДЕМО-ВЕРСИЯ'}`)
  if (scriptUrl) {
    console.log(`  Скрипт таблицы:       ${scriptUrl}`)
  }
  console.log(`  Папка сборки:         dist-clients/${slug}`)
  console.log(`======================================================\n`)

  // 1. Проверка типов
  console.log('📦 1/3 Проверка TypeScript...')
  const tscRes = spawnSync('pnpm exec tsc -b', { cwd: rootDir, stdio: 'inherit', shell: true })
  if (tscRes.status !== 0) {
    console.error('\n❌ Ошибка компиляции TypeScript.')
    process.exit(1)
  }

  // 2. Сборка Vite в целевую папку клиента
  console.log(`\n🚀 2/3 Сборка Vite в dist-clients/${slug}...`)
  const env = {
    ...process.env,
    VITE_BASE_PATH: '/',
    VITE_DEFAULT_COMPANY_SLUG: slug,
    VITE_DATA_SOURCE: mode,
    VITE_SCRIPT_URL: scriptUrl,
  }

  const viteCmd = `pnpm exec vite build --outDir "${outputDir}" --emptyOutDir`
  const viteRes = spawnSync(viteCmd, { cwd: rootDir, env, stdio: 'inherit', shell: true })
  if (viteRes.status !== 0) {
    console.error('\n❌ Ошибка сборки Vite.')
    process.exit(1)
  }

  // 3. Копируем client.json и фото внутрь сборки
  console.log('\n📁 3/3 Встраивание персональных данных и фото клиента...')
  const targetClientDir = path.join(outputDir, 'clients', slug)
  ensureDir(targetClientDir)

  fs.copyFileSync(clientConfigPath, path.join(outputDir, 'client.json'))
  fs.copyFileSync(clientConfigPath, path.join(targetClientDir, 'client.json'))

  const clientPhotosDir = path.join(clientDir, 'photos')
  if (fs.existsSync(clientPhotosDir)) {
    const targetPhotosDir1 = path.join(outputDir, 'photos')
    const targetPhotosDir2 = path.join(targetClientDir, 'photos')
    copyDirSync(clientPhotosDir, targetPhotosDir1)
    copyDirSync(clientPhotosDir, targetPhotosDir2)
  }

  // Копируем логотип клиента
  for (const logoName of ['logo.webp', 'logo.jpg', 'logo.png', 'logo.svg']) {
    const srcLogo = path.join(clientDir, logoName)
    if (fs.existsSync(srcLogo)) {
      fs.copyFileSync(srcLogo, path.join(outputDir, logoName))
      fs.copyFileSync(srcLogo, path.join(targetClientDir, logoName))
    }
  }

  // Безопасность и SEO: для демо-сайтов запрещаем индексацию
  fs.writeFileSync(path.join(outputDir, 'robots.txt'), 'User-agent: *\nDisallow: /\n', 'utf-8')
  fs.writeFileSync(path.join(outputDir, '_headers'), '/*\n  X-Robots-Tag: noindex, nofollow\n', 'utf-8')
  fs.writeFileSync(path.join(outputDir, '_redirects'), '/*  /index.html  200\n', 'utf-8')

  const stats = getFolderStats(outputDir)
  console.log(`\n✅ Сборка готова: dist-clients/${slug}`)
  console.log(`📊 Всего файлов: ${stats.filesCount} шт., общий вес: ${formatBytes(stats.size)}\n`)
}

// ============================================================================
// 5. COMMAND: client:pack <slug>
// ============================================================================
function commandPack(slug) {
  if (!slug) {
    console.error('\n❌ Укажите slug клиента. Пример: pnpm run client:pack autolab-7k3p\n')
    process.exit(1)
  }

  const clientDir = path.join(clientsDir, slug)
  const clientConfigPath = path.join(clientDir, 'client.json')

  if (!fs.existsSync(clientConfigPath)) {
    console.error(`\n❌ Клиент "${slug}" не найден в папке clients/\n`)
    process.exit(1)
  }

  const clientDistDir = path.join(distClientsDir, slug)
  if (!fs.existsSync(clientDistDir)) {
    console.log(`\n⚠️ Сборка dist-clients/${slug} не найдена. Собираем...`)
    commandBuild(slug, false)
  }

  const clientConfig = JSON.parse(fs.readFileSync(clientConfigPath, 'utf-8'))
  console.log(`\n📦 Упаковка проекта для передачи клиенту: ${clientConfig.studioName} (${slug})...`)

  // Создаем чистую временную папку экспорта
  const tempPackDir = path.join(rootDir, 'scratch', `pack-${slug}`)
  if (fs.existsSync(tempPackDir)) {
    fs.rmSync(tempPackDir, { recursive: true, force: true })
  }
  ensureDir(tempPackDir)

  // 1. Готовый скомпилированный сайт (папка site/)
  const siteDest = path.join(tempPackDir, 'site')
  copyDirSync(clientDistDir, siteDest)

  // 2. Скрипт Google Таблицы и пошаговая инструкция (папка google-script/)
  const gsSource = path.join(rootDir, 'google-script')
  const gsDest = path.join(tempPackDir, 'google-script')
  if (fs.existsSync(gsSource)) {
    copyDirSync(gsSource, gsDest)
  }

  // 3. Данные клиента (client.json и фото)
  const clientDataDest = path.join(tempPackDir, 'client')
  copyDirSync(clientDir, clientDataDest)

  // 4. Памятка для владельца студии
  const readmeContent = `# ${clientConfig.studioName} — Ваш автономный сайт детейлинг-центра

Поздравляем с приобретением системы онлайн-записи!

## Что входит в этот архив:
1. Папка \`site/\` — полностью готовый сайт. Можно сразу загрузить на любой бесплатный хостинг (Cloudflare Pages, Vercel, Netlify).
2. Папка \`google-script/\` — код вашей личной Google Таблицы и простая инструкция:
   - \`google-script/README_ДЛЯ_ВЛАДЕЛЬЦА.md\` — подробнейшая инструкция на русском языке: как смотреть записи, менять цены и ставить выходные.
   - \`google-script/SETUP.md\` — техническая шпаргалка по настройке таблицы за 3 клика.
3. Папка \`client/\` — исходные настройки и фото вашей студии.

## Как запустить:
- Откройте инструкцию: \`google-script/README_ДЛЯ_ВЛАДЕЛЬЦА.md\`
- Создайте свою Google Таблицу и подключите сайт.
- Все заявки клиентов сразу начнут падать в вашу личную таблицу и переводить клиентов в WhatsApp!

С уважением, разработчик.
`
  fs.writeFileSync(path.join(tempPackDir, 'ИНСТРУКЦИЯ.md'), readmeContent, 'utf-8')

  // Создаем ZIP-архив
  ensureDir(path.join(distClientsDir))
  const zipPath = path.join(distClientsDir, `${slug}-handover.zip`)
  if (fs.existsSync(zipPath)) {
    fs.unlinkSync(zipPath)
  }

  // Создаем zip через tar (встроен в Windows 10/11 и Linux/Mac)
  try {
    execSync(`tar -a -c -f "${zipPath}" -C "${tempPackDir}" .`, { stdio: 'ignore' })
  } catch (err) {
    // Резервный способ через powershell
    execSync(`powershell -Command "Compress-Archive -Path '${tempPackDir}\\*' -DestinationPath '${zipPath}' -Force"`, { stdio: 'ignore' })
  }

  // Удаляем временную папку
  try {
    fs.rmSync(tempPackDir, { recursive: true, force: true })
  } catch {}

  const zipStats = fs.statSync(zipPath)
  console.log(`\n======================================================`)
  console.log(`  🎉 Архив для передачи клиенту готов!`)
  console.log(`======================================================`)
  console.log(`📦 Файл:   dist-clients/${slug}-handover.zip`)
  console.log(`⚖️  Размер: ${formatBytes(zipStats.size)}  (вместо ~500 МБ исходников!)`)
  console.log(`🔒 В архиве НЕТ node_modules, .git, .env и чужих клиентов.`)
  console.log(`✨ Можно сразу отправлять клиенту в Telegram / WhatsApp!\n`)
}

// ============================================================================
// 6. COMMAND: client:archive <slug>
// ============================================================================
function commandArchive(slug) {
  if (!slug) {
    console.error('\n❌ Укажите slug клиента. Пример: pnpm run client:archive autolab-7k3p\n')
    process.exit(1)
  }

  const clientDir = path.join(clientsDir, slug)
  if (!fs.existsSync(clientDir)) {
    console.error(`\n❌ Клиент "${slug}" не найден в папке clients/\n`)
    process.exit(1)
  }

  ensureDir(archiveDir)
  const zipPath = path.join(archiveDir, `${slug}.zip`)
  if (fs.existsSync(zipPath)) {
    fs.unlinkSync(zipPath)
  }

  try {
    execSync(`tar -a -c -f "${zipPath}" -C "${clientDir}" .`, { stdio: 'ignore' })
  } catch {
    execSync(`powershell -Command "Compress-Archive -Path '${clientDir}\\*' -DestinationPath '${zipPath}' -Force"`, { stdio: 'ignore' })
  }

  // Удаляем рабочую папку клиента
  fs.rmSync(clientDir, { recursive: true, force: true })

  // Если была сборка в dist-clients, удаляем и её
  const clientDist = path.join(distClientsDir, slug)
  if (fs.existsSync(clientDist)) {
    fs.rmSync(clientDist, { recursive: true, force: true })
  }

  const zipSize = fs.statSync(zipPath).size
  console.log(`\n🗄️  Клиент "${slug}" архивирован: archive/${slug}.zip (${formatBytes(zipSize)})`)
  console.log(`🗑️  Папка clients/${slug} успешно удалена для экономии места.\n`)
}

// ============================================================================
// 7. COMMAND: clients:list
// ============================================================================
function commandList() {
  ensureDir(clientsDir)
  const entries = fs.readdirSync(clientsDir, { withFileTypes: true })
  const clientFolders = entries.filter(
    (e) => e.isDirectory() && !e.name.startsWith('1111') && fs.existsSync(path.join(clientsDir, e.name, 'client.json'))
  )

  if (clientFolders.length === 0) {
    console.log('\n📭 В папке clients/ пока нет клиентов.')
    console.log('Создайте первого клиента командой: pnpm run client:new autolab\n')
    return
  }

  console.log(`\n📋 СПИСОК КЛИЕНТОВ В ФАБРИКЕ (всего: ${clientFolders.length}):\n`)

  const rows = []
  for (const folder of clientFolders) {
    const slug = folder.name
    const cDir = path.join(clientsDir, slug)
    const cJsonPath = path.join(cDir, 'client.json')

    let studioName = slug
    let mode = 'Демо'
    let photosCount = 0

    if (fs.existsSync(cJsonPath)) {
      try {
        const cJson = JSON.parse(fs.readFileSync(cJsonPath, 'utf-8'))
        if (cJson.studioName) studioName = cJson.studioName
        if (cJson.scriptUrl && cJson.isDemo === false) mode = 'Таблица (боевой)'
        if (Array.isArray(cJson.photos)) photosCount = cJson.photos.length
      } catch {}
    }

    const photosDir = path.join(cDir, 'photos')
    if (fs.existsSync(photosDir)) {
      try {
        const pFiles = fs.readdirSync(photosDir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
        photosCount = Math.max(photosCount, pFiles.length)
      } catch {}
    }

    const stats = getFolderStats(cDir)
    const statObj = fs.statSync(cDir)
    const modDate = statObj.mtime.toLocaleDateString('ru-RU') + ' ' + statObj.mtime.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })

    rows.push({
      Slug: slug,
      'Студия': studioName.slice(0, 24),
      'Режим': mode,
      'Фото': `${photosCount} шт`,
      'Размер': formatBytes(stats.size),
      'Изменён': modDate,
    })
  }

  console.table(rows)
  console.log('')
}

// ============================================================================
// 8. COMMAND: demos:build
// ============================================================================
function commandDemosBuild() {
  ensureDir(clientsDir)
  const clientEntries = fs
    .readdirSync(clientsDir, { withFileTypes: true })
    .filter(
      (e) =>
        e.isDirectory() &&
        !e.name.startsWith('1111') &&
        fs.existsSync(path.join(clientsDir, e.name, 'client.json'))
    )

  console.log(`\n======================================================`)
  console.log(`  Сборка Единого Демо-Портала (Cloudflare Pages)`)
  console.log(`  Клиентов в сборке: ${clientEntries.length}`)
  console.log(`  Папка вывода:      dist-demos/`)
  console.log(`======================================================\n`)

  // 1. Проверка типов TypeScript
  console.log('📦 1/3 Проверка типов TypeScript...')
  const tscRes = spawnSync('pnpm exec tsc -b', { cwd: rootDir, stdio: 'inherit', shell: true })
  if (tscRes.status !== 0) {
    console.error('\n❌ Ошибка компиляции TypeScript.')
    process.exit(1)
  }

  // 2. Сборка React SPA ОДИН РАЗ
  console.log('\n🚀 2/3 Сборка единого приложения Vite в dist-demos...')
  const defaultSlug = clientEntries[0]?.name || '303-detailing'
  const env = {
    ...process.env,
    VITE_BASE_PATH: '/',
    VITE_DATA_SOURCE: 'demo',
    VITE_DEFAULT_COMPANY_SLUG: defaultSlug,
  }

  const viteRes = spawnSync(`pnpm exec vite build --outDir "${distDemosDir}" --emptyOutDir`, {
    cwd: rootDir,
    env,
    stdio: 'inherit',
    shell: true,
  })

  if (viteRes.status !== 0) {
    console.error('\n❌ Ошибка сборки Vite.')
    process.exit(1)
  }

  // 3. Копируем данные всех клиентов в dist-demos/clients/
  console.log('\n📁 3/3 Копирование папок клиентов (client.json и оптимизированных фото)...')
  const targetClientsRoot = path.join(distDemosDir, 'clients')
  ensureDir(targetClientsRoot)

  for (const clientEntry of clientEntries) {
    const slug = clientEntry.name
    const srcClientDir = path.join(clientsDir, slug)
    const destClientDir = path.join(targetClientsRoot, slug)
    copyDirSync(srcClientDir, destClientDir)
  }

  // 4. Правила для Cloudflare Pages (SPA-маршрутизация, noindex, robots.txt)
  // SPA Rewrite: все запросы отдают index.html (Cloudflare Pages fallback)
  fs.writeFileSync(path.join(distDemosDir, '_redirects'), '/*  /index.html  200\n', 'utf-8')

  // Копируем index.html в 404.html, чтобы Cloudflare Pages не показывал пустую страницу или ошибку
  const indexHtmlPath = path.join(distDemosDir, 'index.html')
  if (fs.existsSync(indexHtmlPath)) {
    fs.copyFileSync(indexHtmlPath, path.join(distDemosDir, '404.html'))
  }

  // Создаем прямые статические папки для каждого клиента c/<slug>/index.html
  // и всех его алиасов, чтобы Cloudflare Pages мгновенно отдавал 200 OK без редиректов
  for (const clientEntry of clientEntries) {
    const slug = clientEntry.name
    const aliases = new Set([slug, slug.toLowerCase()])

    const cJsonPath = path.join(clientsDir, slug, 'client.json')
    if (fs.existsSync(cJsonPath)) {
      try {
        const cJson = JSON.parse(fs.readFileSync(cJsonPath, 'utf-8'))
        if (cJson.slug) {
          aliases.add(cJson.slug)
          aliases.add(cJson.slug.toLowerCase())
        }
        if (cJson.studioName) {
          aliases.add(cJson.studioName)
          aliases.add(cJson.studioName.toLowerCase())
          aliases.add(cJson.studioName.toLowerCase().replace(/\s+/g, '-'))
          aliases.add(cJson.studioName.toLowerCase().replace(/[^a-z0-9_-]+/g, '-'))
        }
      } catch {}
    }

    // Известные варианты названий
    if (slug.includes('carlion') || slug.includes('car-lion')) {
      aliases.add('carlion')
      aliases.add('car-lion')
      aliases.add('Car Lion')
      aliases.add('Car-Lion')
      aliases.add('carlion-detailing')
    }
    if (slug.includes('california')) {
      aliases.add('california')
      aliases.add('california-detailing')
      aliases.add('California Detailing')
      aliases.add('detailing-centre-california')
    }
    if (slug.includes('department') || slug.includes('car-wash')) {
      aliases.add('car-wash-department')
      aliases.add('Car Wash Department')
      aliases.add('department')
      aliases.add('carwash')
    }
    if (slug.includes('303')) {
      aliases.add('303')
      aliases.add('303-detailing')
      aliases.add('303 Detailing')
    }

    for (const alias of aliases) {
      if (!alias) continue
      const clientRouteDir = path.join(distDemosDir, 'c', alias)
      ensureDir(clientRouteDir)
      fs.copyFileSync(indexHtmlPath, path.join(clientRouteDir, 'index.html'))
    }
  }

  // Заголовок запрета индексации поисковиками
  fs.writeFileSync(path.join(distDemosDir, '_headers'), '/*\n  X-Robots-Tag: noindex, nofollow\n', 'utf-8')

  // Файл robots.txt
  fs.writeFileSync(path.join(distDemosDir, 'robots.txt'), 'User-agent: *\nDisallow: /\n', 'utf-8')
  fs.writeFileSync(path.join(distDemosDir, '.nojekyll'), '', 'utf-8')

  // 5. Подсчет файлов и размеров для проверки лимитов Cloudflare Pages
  const stats = getFolderStats(distDemosDir)
  const CLOUDFLARE_MAX_FILES = 20000
  const WARNING_FILES = 15000

  console.log(`\n======================================================`)
  console.log(`  🎉 Демо-портал успешно собран!`)
  console.log(`======================================================`)
  console.log(`👥 Клиентов включено: ${clientEntries.length} шт.`)
  console.log(`📑 Всего файлов:      ${stats.filesCount} шт. (лимит Cloudflare: ${CLOUDFLARE_MAX_FILES})`)
  console.log(`⚖️  Общий размер:     ${formatBytes(stats.size)}`)
  console.log(`🔒 Приватность:       noindex, robots.txt Disallow, публичный каталог отключен`)
  console.log(`🚀 Команда деплоя:    pnpm run demos:deploy\n`)

  if (stats.filesCount > WARNING_FILES) {
    console.warn(`⚠️ ВНИМАНИЕ: Число файлов (${stats.filesCount}) приближается к бесплатному лимиту Cloudflare (${CLOUDFLARE_MAX_FILES}). Рекомендуется удалить неактивных клиентов командой pnpm run client:archive <slug>.\n`)
  }
}

// ============================================================================
// CLI ROUTER
// ============================================================================
const action = process.argv[2]
const targetSlug = process.argv[3]

switch (action) {
  case 'new':
    commandNew(targetSlug)
    break
  case 'dev':
    commandDev(targetSlug)
    break
  case 'photos':
    commandPhotos(targetSlug)
    break
  case 'build':
    const isDemo = process.argv.includes('--demo')
    commandBuild(targetSlug, isDemo)
    break
  case 'pack':
    commandPack(targetSlug)
    break
  case 'archive':
    commandArchive(targetSlug)
    break
  case 'list':
    commandList()
    break
  case 'demos-build':
    commandDemosBuild()
    break
  default:
    console.log(`
Использование Фабрики Клиентов:
  pnpm run client:new <slug>          — Создать нового клиента
  pnpm run client:dev <slug>          — Запустить сайт клиента локально
  pnpm run client:photos <slug>       — Сжать фото в WebP (1600px, 80%)
  pnpm run client:build <slug> [--demo] — Собрать сайт клиента
  pnpm run client:pack <slug>         — Сделать легкий ZIP для передачи (~2 МБ)
  pnpm run client:archive <slug>      — Архивировать и удалить клиента
  pnpm run clients:list               — Показать список всех клиентов
  pnpm run demos:build                — Собрать демо-портал для Cloudflare
  pnpm run demos:deploy               — Опубликовать демо-портал на Cloudflare Pages
`)
    process.exit(1)
}
