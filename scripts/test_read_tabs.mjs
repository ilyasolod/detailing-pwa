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
  if (skipBtn) await skipBtn.click();

  await page.waitForSelector('h1', { timeout: 15000 }).catch(() => null);
  await page.waitForTimeout(2000);

  // Click on "Цены" tab
  const pricesTab = await page.$('text="Цены"');
  if (pricesTab) {
    console.log('Clicking Цены...');
    await pricesTab.click();
    await page.waitForTimeout(3000);
    const pricesText = await page.evaluate(() => document.body.innerText);
    console.log('ЦЕНЫ snippet:\n', pricesText.slice(1000, 3000));
  } else {
    console.log('Цены tab not found');
  }

  // Click on "Инфо" tab
  const infoTab = await page.$('text="Инфо"');
  if (infoTab) {
    console.log('\nClicking Инфо...');
    await infoTab.click();
    await page.waitForTimeout(3000);
    const infoText = await page.evaluate(() => document.body.innerText);
    console.log('ИНФО snippet:\n', infoText.slice(1000, 3000));
  }

  await browser.close();
}

main().catch(console.error);
