import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const distDir = 'C:/Users/ilyas/Desktop/вайбкод/сайт+таб pwa/dist-demos';
const artDir = 'C:/Users/ilyas/.gemini/antigravity/brain/72ad3a7a-9d37-4e52-a2d7-6e634370b407';
const PORT = 4174;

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
  const urlPath = req.url.split('?')[0];
  let filePath = path.join(distDir, urlPath);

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

server.listen(PORT, async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

  const slugs = [
    'ali-pdr-service',
    'car-wash-department',
    'detail-masters',
    'detailing-centre-california',
    'garage-detailing',
    'cullinan-detailing-studio'
  ];

  for (const slug of slugs) {
    const url = `http://localhost:${PORT}/c/${slug}`;
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);

    const outPath = path.join(artDir, `verify_${slug}.png`);
    await page.screenshot({ path: outPath, fullPage: false });
    console.log(`Saved screenshot for ${slug} to ${outPath}`);
  }

  await browser.close();
  server.close();
  process.exit(0);
});
