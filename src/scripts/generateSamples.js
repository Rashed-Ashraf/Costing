const ExcelJS = require('exceljs');
const fs = require('fs');
const path = require('path');

async function createSamples() {
  const publicDir = path.join(__dirname, '../../public/samples');
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }

  // 1. Create Sample Client Inquiry BOM (Excel)
  const bomWorkbook = new ExcelJS.Workbook();
  const bomSheet = bomWorkbook.addWorksheet('Client Inquiries');

  bomSheet.columns = [
    { header: 'ITEM #', key: 'itemNo', width: 10 },
    { header: 'DESCRIPTION', key: 'description', width: 45 },
    { header: 'RATING', key: 'rating', width: 22 },
    { header: 'BRAND', key: 'brand', width: 12 },
    { header: 'DIS (Discount %)', key: 'discount', width: 18 },
    { header: 'QTY', key: 'qty', width: 12 },
  ];

  // Header style
  bomSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  bomSheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1E3A8A' },
  };

  const sampleBOM = [
    { itemNo: 1, description: 'MCCB Triple Pole 25 KA (A1C-125) 80 Amps', rating: '80A, 3 Pole, 25kA', brand: 'ABB', discount: 42, qty: 4 },
    { itemNo: 2, description: 'Molded Case Circuit Breaker Formula A1N 125 100A 3P 25kA', rating: '100A, 3P', brand: 'ABB', discount: 42, qty: 6 },
    { itemNo: 3, description: 'MCCB 3 Pole 36kA Tmax XT1N 160 TMD', rating: '160 Amps', brand: 'ABB', discount: 38, qty: 2 },
    { itemNo: 4, description: 'MCB 1 Pole 16 Amps Curve C 6kA (S201-C16)', rating: '16A, 1P, 6kA', brand: 'ABB', discount: 45, qty: 48 },
    { itemNo: 5, description: 'MCB Single Pole 20A C-Curve 6kA', rating: '20 Amps', brand: 'ABB', discount: 45, qty: 36 },
    { itemNo: 6, description: 'Miniature Circuit Breaker 3 Pole 32A C Curve S200', rating: '32A, 3P', brand: 'ABB', discount: 45, qty: 12 },
    { itemNo: 7, description: 'Switch Disconnector 3 Pole 160A with door handle (OT160E03P)', rating: '160A, 3P', brand: 'ABB', discount: 35, qty: 3 },
    { itemNo: 8, description: 'Switch Disconnector 3P 63A DIN Rail mounting', rating: '63A, 3 Pole', brand: 'ABB', discount: 35, qty: 8 },
    { itemNo: 9, description: '3 Pole AC Contactor AF16 100-250V coil', rating: '16A', brand: 'ABB', discount: 40, qty: 10 },
    { itemNo: 10, description: 'Surge Protection Device Type 2 3P+N 40kA OVR', rating: '40kA 3P+N', brand: 'ABB', discount: 30, qty: 2 },
  ];

  sampleBOM.forEach((row, idx) => {
    const r = bomSheet.addRow(row);
    r.font = { name: 'Calibri', size: 10 };
    r.border = {
      bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    };
  });

  const bomPath = path.join(publicDir, 'Client-Inquiry-BOM.xlsx');
  await bomWorkbook.xlsx.writeFile(bomPath);
  console.log('Created:', bomPath);

  // 2. Create Sample Quotation Template (Excel with formatting, borders, header banner)
  const templateWorkbook = new ExcelJS.Workbook();
  const tplSheet = templateWorkbook.addWorksheet('Quotation Format');

  tplSheet.columns = [
    { key: 'colA', width: 8 },
    { key: 'colB', width: 42 },
    { key: 'colC', width: 30 },
    { key: 'colD', width: 18 },
    { key: 'colE', width: 12 },
    { key: 'colF', width: 10 },
    { key: 'colG', width: 14 },
    { key: 'colH', width: 12 },
    { key: 'colI', width: 14 },
    { key: 'colJ', width: 16 },
  ];

  tplSheet.mergeCells('A1:J2');
  const tplTitle = tplSheet.getCell('A1');
  tplTitle.value = 'ENTERPRISE SWITCHGEAR & AUTOMATION LTD';
  tplTitle.font = { name: 'Arial', size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
  tplTitle.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0D47A1' },
  };
  tplTitle.alignment = { horizontal: 'center', vertical: 'middle' };

  tplSheet.mergeCells('A3:J3');
  const tplSub = tplSheet.getCell('A3');
  tplSub.value = 'OFFICIAL PRICE QUOTATION';
  tplSub.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FF0D47A1' } };
  tplSub.alignment = { horizontal: 'center', vertical: 'middle' };

  tplSheet.getCell('A5').value = 'Client:';
  tplSheet.getCell('A5').font = { bold: true };
  tplSheet.getCell('B5').value = '{{CLIENT_NAME}}';

  tplSheet.getCell('G5').value = 'Quote No:';
  tplSheet.getCell('G5').font = { bold: true };
  tplSheet.getCell('H5').value = '{{QUOTATION_NO}}';

  tplSheet.getCell('A6').value = 'Project:';
  tplSheet.getCell('A6').font = { bold: true };
  tplSheet.getCell('B6').value = '{{PROJECT}}';

  tplSheet.getCell('G6').value = 'Date:';
  tplSheet.getCell('G6').font = { bold: true };
  tplSheet.getCell('H6').value = '{{DATE}}';

  const tplHeaderRow = tplSheet.getRow(8);
  const tplHeaders = [
    'Item #',
    'Description',
    'Model / Order Code',
    'Rating',
    'Brand',
    'Qty',
    'List Price',
    'Discount',
    'Unit Cost',
    'Total Amount',
  ];

  tplHeaders.forEach((th, idx) => {
    const c = tplHeaderRow.getCell(idx + 1);
    c.value = th;
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1565C0' },
    };
    c.alignment = { horizontal: 'center', vertical: 'middle' };
    c.border = {
      top: { style: 'thin' },
      bottom: { style: 'medium' },
    };
  });

  // Example placeholder row showing the styling to be cloned
  const exampleRow = tplSheet.getRow(9);
  exampleRow.getCell(1).value = 1;
  exampleRow.getCell(2).value = 'Sample Circuit Breaker Description';
  exampleRow.getCell(3).value = 'ABB-SAMPLE-MODEL';
  exampleRow.getCell(4).value = '100A 3P';
  exampleRow.getCell(5).value = 'ABB';
  exampleRow.getCell(6).value = 1;
  exampleRow.getCell(7).value = 55000.0;
  exampleRow.getCell(8).value = 0.42;
  exampleRow.getCell(9).value = 31900.0;
  exampleRow.getCell(10).value = 31900.0;

  for (let c = 1; c <= 10; c++) {
    const cell = exampleRow.getCell(c);
    cell.font = { name: 'Arial', size: 10 };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
    if (c >= 6) cell.alignment = { horizontal: 'right' };
    if (c === 7 || c === 9 || c === 10) cell.numFmt = '#,##0.00';
    if (c === 8) cell.numFmt = '0.0%';
  }

  // Footer Summary Rows in Sample Template (Subtotal + Grand Total)
  tplSheet.mergeCells('A11:I11');
  const tplSubLabel = tplSheet.getCell('A11');
  tplSubLabel.value = 'Subtotal:';
  tplSubLabel.font = { name: 'Arial', size: 10, bold: true };
  tplSubLabel.alignment = { horizontal: 'right', vertical: 'middle' };
  const tplSubVal = tplSheet.getCell('J11');
  tplSubVal.value = { formula: 'SUM(J9:J9)', result: 31900.0 };
  tplSubVal.font = { name: 'Arial', size: 10, bold: true };
  tplSubVal.numFmt = '#,##0.00';
  tplSubVal.alignment = { horizontal: 'right', vertical: 'middle' };

  tplSheet.mergeCells('A12:I12');
  const tplGrandLabel = tplSheet.getCell('A12');
  tplGrandLabel.value = 'Grand Total (PKR):';
  tplGrandLabel.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
  tplGrandLabel.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0D47A1' } };
  tplGrandLabel.alignment = { horizontal: 'right', vertical: 'middle' };
  const tplGrandVal = tplSheet.getCell('J12');
  tplGrandVal.value = { formula: 'SUM(J9:J9)', result: 31900.0 };
  tplGrandVal.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
  tplGrandVal.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0D47A1' } };
  tplGrandVal.numFmt = '#,##0.00';
  tplGrandVal.alignment = { horizontal: 'right', vertical: 'middle' };

  const tplPath = path.join(publicDir, 'Quotation-Template-Sample.xlsx');
  await templateWorkbook.xlsx.writeFile(tplPath);
  console.log('Created:', tplPath);

  // 3. Create Sample ABB Catalog CSV
  const csvHeaders = 'Order Code,Model,Description,Rating,Brand,List Price,Category\n';
  const csvRows = [
    '1SDA066710R1,A1C 125 TMF 80-800 3p F F,MCCB Formula A1C 125 3 Pole 25kA Fixed Front Terminals,"80A, 3P, 25kA",ABB,51800.00,MCCB',
    '1SDA066707R1,A1N 125 TMF 80-800 3p F F,MCCB Formula A1N 125 3 Pole 25kA Fixed Front Terminals,"80A, 3P, 25kA",ABB,49800.00,MCCB',
    '1SDA066708R1,A1N 125 TMF 100-1000 3p F F,MCCB Formula A1N 125 3 Pole 25kA Fixed Front Terminals,"100A, 3P, 25kA",ABB,55400.00,MCCB',
    '1SDA066709R1,A1N 125 TMF 125-1250 3p F F,MCCB Formula A1N 125 3 Pole 25kA Fixed Front Terminals,"125A, 3P, 25kA",ABB,61000.00,MCCB',
    '1SDA066780R1,A2N 250 TMF 160-1600 3p F F,MCCB Formula A2N 250 3 Pole 36kA Fixed Front Terminals,"160A, 3P, 36kA",ABB,87500.00,MCCB',
    '1SDA067417R1,XT1N 160 TMD 160-1600 3p F F,MCCB Tmax XT1N 160 3 Pole 36kA Thermal Magnetic Release,"160A, 3P, 36kA",ABB,119500.00,MCCB',
    '2CDS251001R0164,S201-C16,Miniature Circuit Breaker S200 1 Pole C-Characteristic 6kA,"16A, 1P, 6kA",ABB,3850.00,MCB',
    '2CDS251001R0204,S201-C20,Miniature Circuit Breaker S200 1 Pole C-Characteristic 6kA,"20A, 1P, 6kA",ABB,3850.00,MCB',
    '2CDS253001R0324,S203-C32,Miniature Circuit Breaker S200 3 Pole C-Characteristic 6kA,"32A, 3P, 6kA",ABB,15900.00,MCB',
    '1SCA022532R7570,OT160E03P,Switch Disconnector 3 Pole Base Mounted with Black Handle & Shaft,"160A, 3P",ABB,53500.00,Switch Disconnector',
    '1SCA105332R1001,OT63F3,Switch Disconnector 3 Pole DIN-rail/Door Mount Front Operated,"63A, 3P",ABB,16800.00,Switch Disconnector',
    '1SBL177001R1310,AF16-30-10-13,3 Pole Contactor 100-250V AC/DC coil 1NO auxiliary,"16A AC-3, 3P",ABB,15900.00,Contactor',
    '2CTB803873R1100,OVR T2 3N 40-275 P QS,Surge Protective Device Type 2 Pluggable Cartridge 40kA 3P+N,"40kA, 3P+N",ABB,67000.00,Surge Arrester',
  ].join('\n');

  const csvPath = path.join(publicDir, 'ABB-Low-Voltage-Catalog.csv');
  fs.writeFileSync(csvPath, csvHeaders + csvRows, 'utf8');
  console.log('Created:', csvPath);
}

createSamples().catch(console.error);
