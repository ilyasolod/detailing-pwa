import { chromium } from '@playwright/test';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    locale: 'ru-RU'
  });
  const page = await context.newPage();

  const url = 'https://2gis.kz/almaty/firm/70000001096466053';
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });

  const skipBtn = await page.$('text="Перейти на сайт"') || await page.$('text="Пропустить обновление браузера и перейти в 2ГИС"');
  if (skipBtn) {
    await skipBtn.click();
  }

  // Wait for actual firm heading
  await page.waitForSelector('h1', { timeout: 15000 }).catch(() => null);
  await page.waitForTimeout(3000);

  const h1 = await page.$eval('h1', el => el.innerText).catch(() => 'no h1');
  console.log('Firm H1:', h1);

  // Extract all text content
  const text = await page.evaluate(() => document.body.innerText);
  console.log('Real page text snippet:\n', text.slice(0, 1500));

  await browser.close();
}

main().catch(console.error);
