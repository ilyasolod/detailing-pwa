import fs from 'fs';

const data = JSON.parse(fs.readFileSync('scratch/scraped_deep_18.json', 'utf-8'));
const targetSlugs = ['carlion', 'car-flow-detailing', 'car-wash-department', 'ali-pdr-service', 'detail-masters', 'detailing-centre-california'];

for (const slug of targetSlugs) {
  const item = data.find(d => d.slug === slug);
  if (!item) continue;
  console.log(`\n==============================================`);
  console.log(`Photos for ${slug} (Total: ${item.photosList.length}):`);
  item.photosList.forEach((p, idx) => {
    console.log(`[${idx + 1}] w=${p.width} h=${p.height} landscape=${p.isLandscape} isOwner=${p.isOwner} title="${p.title}" url=${p.url}`);
  });
}
