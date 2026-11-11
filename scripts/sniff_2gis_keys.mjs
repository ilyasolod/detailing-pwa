import { chromium } from '@playwright/test';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    locale: 'ru-RU'
  });
  const page = await context.newPage();

  page.on('request', req => {
    const u = req.url();
    if (u.includes('2gis') && (u.includes('catalog') || u.includes('items') || u.includes('firm') || u.includes('goods') || u.includes('price'))) {
      console.log('REQUEST:', u);
    }
  });

  const url = 'https://2gis.kz/almaty/firm/70000001096466053';
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(4000);

  if (page.url().includes('museum')) {
    const skipLink = await page.$('text="Пропустить обновление браузера и перейти в 2ГИС"');
    if (skipLink) {
      await skipLink.click();
      await page.waitForTimeout(4000);
    }
  }

  await browser.close();
}

main().catch(console.error);
