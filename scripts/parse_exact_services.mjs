import fs from 'fs';

const data = JSON.parse(fs.readFileSync('scratch/scraped_deep_18.json', 'utf-8'));

data.forEach((d, i) => {
  console.log(`\n======================================================`);
  console.log(`[${i + 1}] ${d.name} (${d.slug})`);

  // Extract price sections
  const pricesRaw = d.pricesTabContent;
  const infoRaw = d.infoTabContent;

  // Search for lines with "от " or numbers with T or ₸
  const priceLines = pricesRaw.split('\n')
    .map(l => l.trim())
    .filter(l => l.length > 3 && (l.includes('₸') || l.includes(' T') || l.includes('от ') || l.includes('Цена')));

  console.log('--- Найдено в прайсе 2ГИС: ---');
  if (priceLines.length > 0) {
    console.log(priceLines.slice(0, 15).join('\n'));
  } else {
    console.log('(Вкладка Цены пустая или без явных цен)');
  }

  console.log('--- Инфо и рубрики: ---');
  const infoLines = infoRaw.split('\n')
    .map(l => l.trim())
    .filter(l => l.includes('Кузовной') || l.includes('Детейлинг') || l.includes('Мойка') || l.includes('Оклейка') || l.includes('Полировка') || l.includes('Химчистка') || l.includes('ПДР') || l.includes('Ремонт'));
  console.log(infoLines.slice(0, 8).join(' | '));
});
