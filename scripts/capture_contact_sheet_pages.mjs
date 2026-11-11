import { chromium } from '@playwright/test';
import path from 'path';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1400, height: 2000 } });

  const filePath = path.resolve('scratch/review_photos/index.html');
  await page.goto(`file://${filePath}`);
  await page.waitForTimeout(1000);

  // Scroll down to see next studios
  await page.evaluate(() => window.scrollTo(0, 1800));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'scratch/review_sheet_page2.png' });

  await page.evaluate(() => window.scrollTo(0, 3600));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'scratch/review_sheet_page3.png' });

  await page.evaluate(() => window.scrollTo(0, 5400));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'scratch/review_sheet_page4.png' });

  await browser.close();
  console.log('Saved pages 2, 3, 4!');
}

main().catch(console.error);
