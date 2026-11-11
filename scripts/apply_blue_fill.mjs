import fs from 'fs';
import JSZip from 'jszip';
import ExcelJS from 'exceljs';

const excelPath = 'C:/Users/ilyas/Desktop/поиск клиентов/парс лиды/ДетейлингЛиды.xlsx';
const backupPath = 'C:/Users/ilyas/Desktop/поиск клиентов/парс лиды/ДетейлингЛиды.backup.xlsx';

// Target 21 companies
const TARGET_ROWS = [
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

async function run() {
  console.log('Loading Excel file with JSZip...');
  const fileBuffer = fs.readFileSync(backupPath);
  const zip = await JSZip.loadAsync(fileBuffer);

  // 1. Modify xl/styles.xml
  let stylesXml = await zip.file('xl/styles.xml').async('text');

  // Find fills count
  const fillsMatch = stylesXml.match(/<fills count="(\d+)">(.*?)<\/fills>/s);
  if (!fillsMatch) throw new Error('Cannot find fills in styles.xml');
  const fillsCount = parseInt(fillsMatch[1], 10);
  const newFillId = fillsCount; // new fill gets this index
  const newFillXml = '<fill><patternFill patternType="solid"><fgColor rgb="FF00B0F0"/><bgColor indexed="64"/></patternFill></fill>';
  stylesXml = stylesXml.replace(
    fillsMatch[0],
    `<fills count="${fillsCount + 1}">${fillsMatch[2]}${newFillXml}</fills>`
  );

  // Find cellXfs count
  const cellXfsMatch = stylesXml.match(/<cellXfs count="(\d+)">(.*?)<\/cellXfs>/s);
  if (!cellXfsMatch) throw new Error('Cannot find cellXfs in styles.xml');
  const xfsCount = parseInt(cellXfsMatch[1], 10);
  const newXfIndex = xfsCount; // new style index
  // Font 2 is Calibri 10pt with vertical alignment center and standard border 1
  const newXfXml = `<xf numFmtId="0" fontId="2" fillId="${newFillId}" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>`;
  stylesXml = stylesXml.replace(
    cellXfsMatch[0],
    `<cellXfs count="${xfsCount + 1}">${cellXfsMatch[2]}${newXfXml}</cellXfs>`
  );

  zip.file('xl/styles.xml', stylesXml);
  console.log(`Added blue fill (id ${newFillId}) and new style xf (index ${newXfIndex}) in styles.xml`);

  // 2. Modify xl/worksheets/sheet1.xml
  let sheet1Xml = await zip.file('xl/worksheets/sheet1.xml').async('text');

  for (const r of TARGET_ROWS) {
    // Match cell A in this row: <c r="A{r}" (s="\d+")? ... >
    const cellRegex = new RegExp(`(<c r="A${r}")(?:\\s+s="\\d+")?([^>]*>)`);
    if (cellRegex.test(sheet1Xml)) {
      sheet1Xml = sheet1Xml.replace(cellRegex, `$1 s="${newXfIndex}"$2`);
      console.log(`Row ${r}: set style s="${newXfIndex}"`);
    } else {
      console.warn(`Row ${r}: cell A not found!`);
    }
  }

  zip.file('xl/worksheets/sheet1.xml', sheet1Xml);

  // 3. Generate updated xlsx buffer
  const updatedBuffer = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 }
  });

  fs.writeFileSync(excelPath, updatedBuffer);
  console.log(`Successfully written updated file to ${excelPath} (${updatedBuffer.length} bytes)!`);

  // 4. Verify with ExcelJS
  console.log('\n--- Verifying with ExcelJS ---');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(excelPath);
  const ws = wb.worksheets[0];

  let verifiedCount = 0;
  for (const r of TARGET_ROWS) {
    const row = ws.getRow(r);
    const cellA = row.getCell(1);
    const color = cellA.fill?.fgColor?.rgb || cellA.fill?.fgColor?.argb;
    if (color === 'FF00B0F0') {
      verifiedCount++;
    } else {
      console.error(`Mismatch on Row ${r}: expected FF00B0F0, got ${color}`);
    }
  }
  console.log(`Target rows verified with blue fill: ${verifiedCount} / ${TARGET_ROWS.length}`);

  // Check red rows to ensure they were NOT affected
  const redRows = [5, 7, 9, 11, 12];
  let redOk = true;
  for (const r of redRows) {
    const row = ws.getRow(r);
    const cellA = row.getCell(1);
    const color = cellA.fill?.fgColor?.rgb || cellA.fill?.fgColor?.argb;
    if (color !== 'FFC00000') {
      console.error(`Red row ${r} changed! Color: ${color}`);
      redOk = false;
    }
  }
  console.log('Untouched red rows remain red (FFC00000):', redOk);
}

run().catch(console.error);
