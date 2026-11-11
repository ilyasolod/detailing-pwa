import fs from 'fs';

const sheet = fs.readFileSync('C:/Users/ilyas/.gemini/antigravity/brain/72ad3a7a-9d37-4e52-a2d7-6e634370b407/scratch/excel_dump/xl/worksheets/sheet1.xml', 'utf-8');
[2, 3, 4, 5, 6, 19, 21].forEach(r => {
  const match = sheet.match(new RegExp(`<c r="A${r}"[^>]*>`));
  console.log(`Row ${r} cell A tag: ${match?.[0]}`);
});
