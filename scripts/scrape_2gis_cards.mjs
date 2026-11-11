import { chromium } from '@playwright/test';
import fs from 'fs';

const STUDIOS = [
  { slug: 'ali-pdr-service', firmId: '70000001096466053', name: 'Ali PDR Service', gisUrl: 'https://2gis.kz/almaty/firm/70000001096466053' },
  { slug: 'argymaq-detailing', firmId: '70000001118088439', name: 'ARGYMAQ DETAILING', gisUrl: 'https://2gis.kz/almaty/firm/70000001118088439' },
  { slug: 'auto-spa', firmId: '70000001038031192', name: 'Auto Spa', gisUrl: 'https://2gis.kz/almaty/firm/70000001038031192' },
  { slug: 'bay-detailing-studio', firmId: '70000001104415473', name: 'Bay Detailing Studio', gisUrl: 'https://2gis.kz/almaty/firm/70000001104415473' },
  { slug: 'bop-detailing', firmId: '70000001089689376', name: 'Bop Detailing', gisUrl: 'https://2gis.kz/almaty/firm/70000001089689376' },
  { slug: 'boston-detailing', firmId: '70000001103813592', name: 'Boston Detailing', gisUrl: 'https://2gis.kz/almaty/firm/70000001103813592' },
  { slug: 'byd-rus-detailing', firmId: '70000001104886372', name: 'Byd Rus Detailing', gisUrl: 'https://2gis.kz/almaty/firm/70000001104886372' },
  { slug: 'car-flow-detailing', firmId: '70000001116313769', name: 'Car Flow Detailing', gisUrl: 'https://2gis.kz/almaty/firm/70000001116313769' },
  { slug: 'car-wash-department', firmId: '70000001047934282', name: 'Car Wash Department', gisUrl: 'https://2gis.kz/almaty/firm/70000001047934282' },
  { slug: 'carlion', firmId: '70000001097840324', name: 'Carlion Detailing', gisUrl: 'https://2gis.kz/almaty/firm/70000001097840324' },
  { slug: 'ceramic-of-car', firmId: '70000001046043003', name: 'Ceramic of Car', gisUrl: 'https://2gis.kz/almaty/firm/70000001046043003' },
  { slug: 'comfort-lab', firmId: '70000001115361539', name: 'Comfort Lab', gisUrl: 'https://2gis.kz/almaty/firm/70000001115361539' },
  { slug: 'cullinan-detailing-studio', firmId: '70000001083266618', name: 'Cullinan Detailing', gisUrl: 'https://2gis.kz/almaty/firm/70000001083266618' },
  { slug: 'detail-masters', firmId: '70000001086834229', name: 'Detail Masters', gisUrl: 'https://2gis.kz/almaty/firm/70000001086834229' },
  { slug: 'detailing-centre-california', firmId: '70000001102010141', name: 'California Detailing', gisUrl: 'https://2gis.kz/almaty/firm/70000001102010141' },
  { slug: 'dos-auto-detailing', firmId: '70000001100847914', name: 'Dos Auto Detailing', gisUrl: 'https://2gis.kz/almaty/firm/70000001100847914' },
  { slug: 'garage-detailing', firmId: '70000001113419685', name: 'Garage Detailing', gisUrl: 'https://2gis.kz/almaty/firm/70000001113419685' },
  { slug: 'graf-detailing', firmId: '70000001018828465', name: 'Graf Detailing', gisUrl: 'https://2gis.kz/almaty/firm/70000001018828465' }
];

async function scrapeInfo() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    locale: 'ru-RU'
  });
  const page = await context.newPage();

  const results = [];

  for (let i = 0; i < STUDIOS.length; i++) {
    const s = STUDIOS[i];
    console.log(`[${i + 1}/${STUDIOS.length}] Loading ${s.name}: ${s.gisUrl}`);
    try {
      await page.goto(s.gisUrl, { waitUntil: 'domcontentloaded', timeout: 25000 });
      await page.waitForTimeout(2000);

      if (page.url().includes('museum')) {
        const skip = await page.$('text="Пропустить обновление браузера и перейти в 2ГИС"');
        if (skip) {
          await skip.click();
          await page.waitForTimeout(3000);
        }
      }

      // Extract card text
      const data = await page.evaluate(() => {
        // Find rubrics, tags, description
        const body = document.body.innerText;
        return {
          title: document.title,
          text: body.slice(0, 3000)
        };
      });

      console.log(`   Title: ${data.title}`);
      results.push({
        slug: s.slug,
        name: s.name,
        gisTitle: data.title,
        textSnippet: data.text
      });
    } catch (e) {
      console.warn(`   Error: ${e.message}`);
    }
  }

  await browser.close();
  fs.writeFileSync('scratch/gis_cards_scraped.json', JSON.stringify(results, null, 2));
  console.log('Saved 2gis scraped data!');
}

scrapeInfo().catch(console.error);
