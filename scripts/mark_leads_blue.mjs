import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';

const excelPath = 'C:/Users/ilyas/Desktop/поиск клиентов/парс лиды/ДетейлингЛиды.xlsx';

const targetRowNumbers = [
  2,  // 303 Detailing
  3,  // 800Carat’s car wash
  4,  // AK Detailing
  6,  // Ali_Pdr_service
  8,  // ARGYMAQ DETAILING
  10, // Auto Spa
  19, // Bay detailing studio
  21, // Bop detailing
  22, // Boston detailing
  23, // Byd_Rus_detailing
  24, // Car Flow Detailing
  25, // Car Wash Department
  26, // Carlion
  27, // Ceramic of car
  28, // Comfort Lab
  29, // Cullinan Detailing Studio
  31, // Detail masters
  32, // DETAILING CENTRE California
  33, // Dos Auto Detailing
  37, // Garage Detailing
  42  // Graf Detailing
];

// Excel Standard Light Blue / Голубой (#00B0F0)
const BLUE_FILL = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF00B0F0' },
  bgColor: { indexed: 64 }
};

async function main() {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(excelPath);

  const worksheet = workbook.worksheets[0];
  console.log(`Открыта страница: "${worksheet.name}" (всего строк: ${worksheet.rowCount})`);

  let modifiedCount = 0;

  for (const rowNum of targetRowNumbers) {
    const row = worksheet.getRow(rowNum);
    const cellA = row.getCell(1);
    const companyName = cellA.value;

    // Set blue fill on Column A (Название компании)
    cellA.fill = BLUE_FILL;

    // Ensure text color is black for perfect contrast
    cellA.font = {
      name: 'Calibri',
      size: 10,
      color: { argb: 'FF000000' }
    };

    console.log(`[${++modifiedCount}/${targetRowNumbers.length}] Строка ${rowNum}: "${companyName}" -> помечен голубым цветом`);
  }

  // Save workbook
  try {
    await workbook.xlsx.writeFile(excelPath);
    console.log(`\n✅ Успешно сохранены изменения в: ${excelPath}`);
  } catch (err) {
    if (err.code === 'EBUSY' || err.code === 'EPERM') {
      console.warn('\n⚠️ Файл открыт в Excel! Сохраняем во временный файл и выводим предупреждение...');
      const tempPath = 'C:/Users/ilyas/Desktop/поиск клиентов/парс лиды/ДетейлингЛиды_обновленный.xlsx';
      await workbook.xlsx.writeFile(tempPath);
      console.log(`Сохранено в: ${tempPath}`);
    } else {
      throw err;
    }
  }
}

main().catch(console.error);
