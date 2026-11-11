import fs from 'fs';

const styles = fs.readFileSync('C:/Users/ilyas/.gemini/antigravity/brain/72ad3a7a-9d37-4e52-a2d7-6e634370b407/scratch/excel_dump/xl/styles.xml', 'utf-8');
console.log('fills snippet:\n', styles.match(/<fills count="\d+">.*?<\/fills>/s)?.[0]);
console.log('\ncellXfs snippet:\n', styles.match(/<cellXfs count="\d+">.*?<\/cellXfs>/s)?.[0]);
