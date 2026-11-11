import fs from 'fs';
import path from 'path';

const reviewDir = 'scratch/review_photos';
const slugs = fs.readdirSync(reviewDir);

let html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Photo Review - Detailing Studios</title>
  <style>
    body { background: #0E0F12; color: #fff; font-family: sans-serif; padding: 20px; }
    h1 { color: #F4F4F2; font-size: 24px; border-bottom: 1px solid #333; padding-bottom: 10px; }
    .studio { margin-bottom: 40px; background: #16181D; padding: 20px; border-radius: 12px; }
    .studio h2 { margin: 0 0 15px 0; color: #00B0F0; font-size: 18px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 15px; }
    .item { background: #20232B; border-radius: 8px; overflow: hidden; position: relative; border: 1px solid #2F333E; }
    .item img { width: 100%; height: 180px; object-fit: cover; display: block; }
    .item-meta { padding: 8px 12px; font-size: 12px; color: #8E939E; display: flex; justify-content: space-between; }
    .item-num { font-weight: bold; color: #fff; }
  </style>
</head>
<body>
  <h1>🔍 Отбор фото для 18 детейлинг-центров (только горизонтальные авто-кадры)</h1>
`;

for (const slug of slugs) {
  const dir = path.join(reviewDir, slug);
  if (!fs.statSync(dir).isDirectory()) continue;
  const files = fs.readdirSync(dir).filter(f => /\.(jpg|jpeg|png|webp)$/i.test(f));

  html += `<div class="studio">
    <h2>🏢 ${slug} (${files.length} фото)</h2>
    <div class="grid">`;

  for (const f of files) {
    const relPath = `${slug}/${f}`;
    html += `
      <div class="item">
        <img src="${relPath}" loading="lazy" />
        <div class="item-meta">
          <span class="item-num">${f}</span>
        </div>
      </div>`;
  }

  html += `</div></div>`;
}

html += `</body></html>`;

fs.writeFileSync(path.join(reviewDir, 'index.html'), html, 'utf-8');
console.log('Saved contact sheet to scratch/review_photos/index.html');
