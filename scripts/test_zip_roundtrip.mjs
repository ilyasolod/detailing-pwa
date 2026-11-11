import fs from 'fs';
import { execSync } from 'child_process';
import ExcelJS from 'exceljs';

const workDir = 'C:/Users/ilyas/.gemini/antigravity/brain/72ad3a7a-9d37-4e52-a2d7-6e634370b407/scratch/excel_work';
const testOut = 'C:/Users/ilyas/.gemini/antigravity/brain/72ad3a7a-9d37-4e52-a2d7-6e634370b407/scratch/test_tar.xlsx';

if (fs.existsSync(testOut)) fs.unlinkSync(testOut);

execSync(`tar -a -c -f "${testOut}" -C "${workDir}" [Content_Types].xml _rels docProps xl`);
console.log('Tar packed successfully, size:', fs.statSync(testOut).size);

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(testOut);
console.log('Workbook sheets:', wb.worksheets.map(w => w.name));
console.log('Sheet 1 row count:', wb.worksheets[0]?.rowCount);
