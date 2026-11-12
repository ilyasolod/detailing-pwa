import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const distDir = path.resolve('dist-demos');
const PORT = 4173;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

const server = http.createServer((req, res) => {
  let reqPath = decodeURIComponent(req.url.split('?')[0]);
  let filePath = path.join(distDir, reqPath);

  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }

  if (!fs.existsSync(filePath)) {
    filePath = path.join(distDir, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '127.0.0.1', async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

  const testUrls = [
    '/c/Car Lion',
    '/c/Car%20Lion',
    '/c/car-lion',
    '/c/carlion',
    '/c/California Detailing',
    '/c/california-detailing',
    '/c/detailing-centre-california',
    '/c/303 detailing',
    '/c/303-detailing'
  ];

  console.log('\n--- TESTING URL RESOLUTION ---');
  for (const u of testUrls) {
    const encoded = encodeURI(u);
    await page.goto(`http://127.0.0.1:${PORT}${encoded}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);

    const titleEl = await page.locator('h1').first();
    const titleText = await titleEl.innerText().catch(() => 'NOT FOUND');
    console.log(`URL: ${u.padEnd(32)} -> H1: "${titleText}"`);
  }

  await browser.close();
  server.close();
  process.exit(0);
});
