import { chromium } from '@playwright/test';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    locale: 'ru-RU'
  });
  const page = await context.newPage();

  const url = 'https://2gis.kz/almaty/firm/70000001096466053';
  await page.goto(url, { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(2000);

  const skipBtn = await page.$('text="Перейти на сайт"') || await page.$('text="Пропустить обновление браузера и перейти в 2ГИС"');
  if (skipBtn) {
    console.log('Clicking skip...');
    await skipBtn.click();
    await page.waitForTimeout(6000);
  }

  console.log('Page title:', await page.title());
  console.log('Page URL:', page.url());

  const text = await page.evaluate(() => document.body.innerText);
  console.log('Text length:', text.length);
  console.log('Snippet:\n', text.slice(0, 800));

  await browser.close();
}

main().catch(console.error);
