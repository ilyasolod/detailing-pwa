import { chromium } from '@playwright/test';
import path from 'path';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1400, height: 2000 } });

  const filePath = path.resolve('scratch/review_photos/index.html');
  await page.goto(`file://${filePath}`);
  await page.waitForTimeout(1000);

  await page.evaluate(() => window.scrollTo(0, 7200));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'scratch/review_sheet_page5.png' });

  await page.evaluate(() => window.scrollTo(0, 9000));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'scratch/review_sheet_page6.png' });

  await browser.close();
  console.log('Saved pages 5 and 6!');
}

main().catch(console.error);
