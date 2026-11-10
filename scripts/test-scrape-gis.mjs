import { chromium } from '@playwright/test';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    viewport: { width: 1440, height: 900 },
    locale: 'ru-RU'
  });
  const page = await context.newPage();

  const interceptedApis = [];
  const interceptedImages = [];

  page.on('response', async res => {
    const url = res.url();
    if (url.includes('api') || url.includes('catalog') || url.includes('firm')) {
      interceptedApis.push(url);
    }
    if (url.includes('.jpg') || url.includes('.png') || url.includes('.webp') || url.includes('photo')) {
      interceptedImages.push(url);
    }
  });

  const url = 'https://2gis.kz/almaty/firm/70000001118088439';
  console.log(`Navigating to ${url}...`);

  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 35000 });
  await page.waitForTimeout(2000);

  if (page.url().includes('museum')) {
    const skipLink = await page.$('text="Пропустить обновление браузера и перейти в 2ГИС"');
    if (skipLink) {
      await skipLink.click();
      await page.waitForTimeout(6000);
    }
  } else {
    await page.waitForTimeout(6000);
  }

  console.log(`Intercepted APIs: ${interceptedApis.length}`);
  interceptedApis.slice(0, 10).forEach(u => console.log('API:', u.slice(0, 100)));

  console.log(`Intercepted Images: ${interceptedImages.length}`);
  interceptedImages.slice(0, 10).forEach(u => console.log('IMG:', u.slice(0, 100)));

  const text = await page.evaluate(() => document.body.innerText);
  console.log('Page text sample:\n', text.slice(0, 400));

  await browser.close();
}

main().catch(console.error);
