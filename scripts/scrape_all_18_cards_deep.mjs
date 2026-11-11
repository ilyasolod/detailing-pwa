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

const KEY = 'gYu1s9N1wP';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    locale: 'ru-RU'
  });
  const page = await context.newPage();

  const allResults = [];

  for (let i = 0; i < STUDIOS.length; i++) {
    const s = STUDIOS[i];
    console.log(`\n[${i + 1}/${STUDIOS.length}] Deep scrape: ${s.name} (${s.slug})...`);
    const itemResult = { ...s, pricesTabContent: '', infoTabContent: '', photosList: [] };

    try {
      await page.goto(s.gisUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
      const skip = await page.$('text="Перейти на сайт"') || await page.$('text="Пропустить обновление браузера и перейти в 2ГИС"');
      if (skip) await skip.click();

      await page.waitForSelector('h1', { timeout: 12000 }).catch(() => null);
      await page.waitForTimeout(1500);

      // Check for "Цены" tab
      const pricesTab = await page.$('text="Цены"');
      if (pricesTab) {
        await pricesTab.click();
        await page.waitForTimeout(2000);
        itemResult.pricesTabContent = await page.evaluate(() => document.body.innerText.slice(1000, 4000));
        console.log(`   ✓ Цены tab scraped (${itemResult.pricesTabContent.length} chars)`);
      } else {
        console.log(`   - Цены tab not present`);
      }

      // Check for "Инфо" tab
      const infoTab = await page.$('text="Инфо"');
      if (infoTab) {
        await infoTab.click();
        await page.waitForTimeout(2000);
        itemResult.infoTabContent = await page.evaluate(() => document.body.innerText.slice(1000, 4000));
        console.log(`   ✓ Инфо tab scraped (${itemResult.infoTabContent.length} chars)`);
      }

      // Fetch all photos from 2GIS photo API
      const pRes = await fetch(`https://api.photo.2gis.com/3.0/objects/${s.firmId}/albums/all/media?key=${KEY}&page_size=100`, {
        headers: { 'Origin': 'https://2gis.kz', 'User-Agent': 'Mozilla/5.0' }
      });
      const pData = await pRes.json();
      const rawPhotos = (pData.items || []).filter(it => it.media_type === 'photo' && it.photo?.url);
      itemResult.photosList = rawPhotos.map(it => ({
        url: it.photo.url,
        width: it.photo.width,
        height: it.photo.height,
        isOwner: it.copyright?.code === '2gis_owner',
        ownerName: it.owner?.name || '',
        title: it.copyright?.title || '',
        isLandscape: (it.photo.width || 0) > (it.photo.height || 0)
      }));
      console.log(`   ✓ Fetched ${rawPhotos.length} total photos (Owner: ${itemResult.photosList.filter(p => p.isOwner).length}, Landscape: ${itemResult.photosList.filter(p => p.isLandscape).length})`);

    } catch (err) {
      console.error(`   ❌ Error for ${s.name}: ${err.message}`);
    }

    allResults.push(itemResult);
    await new Promise(r => setTimeout(r, 300));
  }

  await browser.close();

  fs.writeFileSync('scratch/scraped_deep_18.json', JSON.stringify(allResults, null, 2));
  console.log(`\n🎉 Успешно собраны полные данные по всем ${allResults.length} студиям в scratch/scraped_deep_18.json`);
}

main().catch(console.error);
