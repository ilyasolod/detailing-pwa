import fs from 'fs';
import path from 'path';
import { chromium } from '@playwright/test';

const targetSlugs = [
  'car-flow-detailing',
  'ali-pdr-service',
  'car-wash-department',
  'carlion',
  'comfort-lab',
  'detail-masters',
  'detailing-centre-california'
];

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });

  for (const slug of targetSlugs) {
    const dir = path.join('scratch/more_photos', slug);
    if (!fs.existsSync(dir)) continue;

    const files = fs.readdirSync(dir)
      .filter(f => f.endsWith('.jpg') || f.endsWith('.png'))
      .sort((a, b) => {
        const na = parseInt(a.replace(/\D/g, '')) || 0;
        const nb = parseInt(b.replace(/\D/g, '')) || 0;
        return na - nb;
      });

    const cardsHtml = files.map(f => {
      const fullPath = path.resolve(dir, f).replace(/\\/g, '/');
      return `
        <div style="background:#1e293b; border-radius:8px; overflow:hidden; border:1px solid #334155;">
          <div style="padding:6px 10px; font-size:12px; font-weight:600; color:#38bdf8;">${f}</div>
          <div style="width:100%; height:160px; background:#0f172a; display:flex; align-items:center; justify-content:center;">
            <img src="file:///${fullPath}" style="width:100%; height:100%; object-fit:cover;" />
          </div>
        </div>
      `;
    }).join('\n');

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          * { box-sizing: border-box; margin:0; padding:0; }
          body { background: #0b0f17; color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 24px; }
          h1 { font-size: 20px; margin-bottom: 16px; color: #38bdf8; }
          .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
        </style>
      </head>
      <body>
        <h1>${slug} (${files.length} фото)</h1>
        <div class="grid">${cardsHtml}</div>
      </body>
      </html>
    `;

    const htmlPath = path.resolve(`scratch/sheet_${slug}.html`);
    fs.writeFileSync(htmlPath, html);

    await page.goto('file:///' + htmlPath.replace(/\\/g, '/'), { waitUntil: 'networkidle' });
    const shotPath = path.resolve(`scratch/sheet_${slug}.png`);
    await page.screenshot({ path: shotPath, fullPage: true });
    console.log(`Rendered sheet for ${slug}: ${shotPath}`);
  }

  await browser.close();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
