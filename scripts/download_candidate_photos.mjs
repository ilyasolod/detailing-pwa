import fs from 'fs';
import path from 'path';

const data = JSON.parse(fs.readFileSync('scratch/scraped_deep_18.json', 'utf-8'));
const reviewDir = 'scratch/review_photos';

fs.mkdirSync(reviewDir, { recursive: true });

async function downloadPhoto(url, dest) {
  const res = await fetch(url, {
    headers: { 'Origin': 'https://2gis.kz', 'User-Agent': 'Mozilla/5.0' }
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(dest, buf);
}

async function main() {
  for (const s of data) {
    const slugDir = path.join(reviewDir, s.slug);
    fs.mkdirSync(slugDir, { recursive: true });

    // Prioritize owner landscape photos, then all landscape photos
    const ownerLandscape = s.photosList.filter(p => p.isOwner && p.isLandscape);
    const otherLandscape = s.photosList.filter(p => !p.isOwner && p.isLandscape);

    const candidates = [...ownerLandscape, ...otherLandscape].slice(0, 8);
    console.log(`[${s.slug}] Downloading ${candidates.length} candidates (Owner: ${ownerLandscape.length})...`);

    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      const ext = path.extname(c.url.split('?')[0]) || '.jpg';
      const dest = path.join(slugDir, `candidate-${i + 1}${ext}`);
      try {
        await downloadPhoto(c.url, dest);
      } catch (e) {
        console.warn(`   Failed ${c.url}: ${e.message}`);
      }
    }
  }
  console.log('\nAll candidates downloaded into scratch/review_photos!');
}

main().catch(console.error);
