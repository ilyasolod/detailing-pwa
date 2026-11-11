import { chromium } from '@playwright/test';
import path from 'path';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1400, height: 2000 } });

  const filePath = path.resolve('scratch/review_photos/index.html');
  await page.goto(`file://${filePath}`);
  await page.waitForTimeout(2000);

  // Take screenshot of first few studios
  await page.screenshot({ path: 'scratch/review_sheet_page1.png', fullPage: false });
  console.log('Saved scratch/review_sheet_page1.png');

  await browser.close();
}

main().catch(console.error);
