import ExcelJS from 'exceljs';
import path from 'path';

const filePath = 'C:/Users/ilyas/Desktop/поиск клиентов/парс лиды/ДетейлингЛиды.xlsx';

async function main() {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  const worksheet = workbook.worksheets[0];
  console.log(`Sheet name: ${worksheet.name}, row count: ${worksheet.rowCount}`);

  const targetRows = [2, 3, 4, 6, 8, 10, 19, 21, 22, 23, 24, 25, 26, 27, 28, 29, 31, 32, 33, 37, 42];

  console.log('\nChecking target rows:');
  for (const rNum of targetRows) {
    const row = worksheet.getRow(rNum);
    const colA = row.getCell(1).value;
    const colC = row.getCell(3).value;
    const fill = row.getCell(1).fill;
    console.log(`Row ${rNum}: Name="${colA}" | Fill=${JSON.stringify(fill?.fgColor || fill?.bgColor || fill?.type)}`);
  }
}

main().catch(console.error);
