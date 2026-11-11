import ExcelJS from 'exceljs';

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile('C:/Users/ilyas/Desktop/поиск клиентов/парс лиды/ДетейлингЛиды.xlsx');
const ws = wb.worksheets[0];
const targetRows = [2, 3, 4, 6, 8, 10, 19, 21, 22, 23, 24, 25, 26, 27, 28, 29, 31, 32, 33, 37, 42];

targetRows.forEach((r, idx) => {
  const row = ws.getRow(r);
  const color = row.getCell(1).fill?.fgColor?.rgb || row.getCell(1).fill?.fgColor?.argb;
  console.log(`${idx + 1}. [Строка ${r}] ${row.getCell(1).value} | Цвет: Голубой (${color})`);
});
