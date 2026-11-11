import ExcelJS from 'exceljs';

const workbook = new ExcelJS.Workbook();
await workbook.xlsx.readFile('C:/Users/ilyas/Desktop/поиск клиентов/парс лиды/ДетейлингЛиды.xlsx');
const ws = workbook.worksheets[0];

[100, 101].forEach(rNum => {
  const row = ws.getRow(rNum);
  const fills = [];
  row.eachCell((cell, col) => {
    if (cell.fill && cell.fill.type !== 'none' && cell.fill.fgColor) {
      fills.push(`Col ${col}: ${cell.fill.fgColor.argb}`);
    }
  });
  console.log(`Row ${rNum}: ${fills.join(', ')}`);
});
