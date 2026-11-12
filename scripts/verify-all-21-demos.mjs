import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const distDir = path.resolve('dist-demos');
const PORT = 4173;

// MIME types
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff'
};

// 1. Static file server with SPA fallback
function createServer() {
  return http.createServer((req, res) => {
    let cleanUrl = req.url.split('?')[0];
    let filePath = path.join(distDir, cleanUrl);

    // If directory or doesn't exist with ext, check index.html
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, 'index.html');
    }

    if (!fs.existsSync(filePath)) {
      // SPA fallback
      filePath = path.join(distDir, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME[ext] || 'application/octet-stream';

    try {
      const data = fs.readFileSync(filePath);
      res.writeHead(200, {
        'Content-Type': contentType,
        'Access-Control-Allow-Origin': '*'
      });
      res.end(data);
    } catch (err) {
      res.writeHead(500);
      res.end('Server error');
    }
  });
}

const ALL_SLUGS = [
  '303-detailing',
  '303',
  '800carats-car-wash',
  'ak-detailing',
  'ali-pdr-service',
  'argymaq-detailing',
  'auto-spa',
  'bay-detailing-studio',
  'bop-detailing',
  'boston-detailing',
  'byd-rus-detailing',
  'car-flow-detailing',
  'car-wash-department',
  'carlion',
  'car-lion',
  'Car%20Lion',
  'ceramic-of-car',
  'comfort-lab',
  'cullinan-detailing-studio',
  'detail-masters',
  'detailing-centre-california',
  'california-detailing',
  'California%20Detailing',
  'dos-auto-detailing',
  'garage-detailing',
  'graf-detailing'
];

async function main() {
  const server = createServer();
  await new Promise(resolve => server.listen(PORT, resolve));
  console.log(`🌐 Локальный сервер запущен на http://localhost:${PORT}`);

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'ru-RU'
  });
  const page = await context.newPage();

  const report = [];
  const screenshotsDir = path.resolve('scratch/screenshots');
  fs.mkdirSync(screenshotsDir, { recursive: true });

  console.log(`\n🔍 Начинаем сквозную проверку всех ${ALL_SLUGS.length} сайтов в браузере Playwright...\n`);

  for (let i = 0; i < ALL_SLUGS.length; i++) {
    const slug = ALL_SLUGS[i];
    const url = `http://localhost:${PORT}/c/${slug}`;
    const testItem = { slug, url, passed: true, errors: [] };

    try {
      await page.goto(url, { waitUntil: 'networkidle', timeout: 15000 });
      await page.waitForTimeout(1000);

      // 1. Verify client config loaded (NOT Detail Lab!)
      const studioName = await page.evaluate(() => {
        const h1 = document.querySelector('h1');
        return h1 ? h1.innerText.trim() : '';
      });

      // 2. Check for bulky square logo box in hero
      // In old hero, there was a bulky container with className containing "h-20 w-20"
      const hasBulkyHeroLogo = await page.evaluate(() => {
        const hero = document.querySelector('section');
        if (!hero) return false;
        // Old logo container had h-20 w-20
        const bulky = hero.querySelector('.h-20.w-20, [class*="h-20 w-20"]');
        return !!bulky;
      });

      // 3. Check services count and prices
      const servicesInfo = await page.evaluate(() => {
        const cards = document.querySelectorAll('[data-service-card], .cursor-pointer.border');
        const text = document.body.innerText;
        return {
          hasServices: text.includes('₸'),
          hasPricesFrom: text.includes('от '),
        };
      });

      // 4. Check header logo/initials
      const headerText = await page.evaluate(() => {
        const header = document.querySelector('header');
        return header ? header.innerText.trim() : '';
      });

      // 5. Check if booking CTA works and links to test phone
      const waFound = await page.evaluate(() => {
        const links = Array.from(document.querySelectorAll('a')).map(a => a.href);
        return links.some(l => l.includes('77754757243') || l.includes('7754757243'));
      });

      // Validate checks
      if (!studioName || studioName.toLowerCase().includes('detail lab')) {
        testItem.passed = false;
        testItem.errors.push(`Hero shows incorrect name: "${studioName}" instead of client name!`);
      }
      if (hasBulkyHeroLogo) {
        testItem.passed = false;
        testItem.errors.push(`Found bulky square logo container in Hero!`);
      }
      if (!servicesInfo.hasServices) {
        testItem.passed = false;
        testItem.errors.push(`No services or prices found on page!`);
      }

      testItem.studioName = studioName;
      testItem.hasBulkyHeroLogo = hasBulkyHeroLogo;
      testItem.headerText = headerText.split('\n')[0];

      // Save screenshot for the first 5 and last 2
      if (i < 4 || i >= ALL_SLUGS.length - 2) {
        const screenPath = path.join(screenshotsDir, `${slug}.png`);
        await page.screenshot({ path: screenPath, fullPage: false });
        testItem.screenshot = screenPath;
      }

      console.log(`[${i + 1}/${ALL_SLUGS.length}] ${testItem.passed ? '✅' : '❌'} ${slug.padEnd(28)} | Title: "${studioName}"`);
      if (testItem.errors.length > 0) {
        console.log(`    ❌ Ошибки: ${testItem.errors.join(', ')}`);
      }
    } catch (err) {
      testItem.passed = false;
      testItem.errors.push(`Exception: ${err.message}`);
      console.log(`[${i + 1}/${ALL_SLUGS.length}] ❌ ${slug} FAILED: ${err.message}`);
    }

    report.push(testItem);
  }

  await browser.close();
  server.close();

  const failedCount = report.filter(r => !r.passed).length;
  console.log(`\n======================================================`);
  console.log(`ИТОГИ ТЕСТИРОВАНИЯ:`);
  console.log(`Всего проверено: ${report.length} сайтов`);
  console.log(`Успешно:         ${report.length - failedCount} сайтов ✅`);
  console.log(`Ошибок:          ${failedCount} сайтов ❌`);
  console.log(`======================================================\n`);

  fs.writeFileSync('C:/Users/ilyas/Desktop/вайбкод/сайт+таб pwa/scratch/test_report.json', JSON.stringify(report, null, 2));

  if (failedCount > 0) {
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
