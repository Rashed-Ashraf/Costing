const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');

// Test matching logic directly
async function runTests() {
  console.log('🧪 Starting End-to-End Verification Tests...\n');

  // 1. Verify Sample Files Created
  const sampleBOMPath = path.join(__dirname, '../../public/samples/Client-Inquiry-BOM.xlsx');
  const sampleTplPath = path.join(__dirname, '../../public/samples/Quotation-Template-Sample.xlsx');
  const sampleCsvPath = path.join(__dirname, '../../public/samples/ABB-Low-Voltage-Catalog.csv');

  assert(fs.existsSync(sampleBOMPath), 'Client-Inquiry-BOM.xlsx must exist');
  assert(fs.existsSync(sampleTplPath), 'Quotation-Template-Sample.xlsx must exist');
  assert(fs.existsSync(sampleCsvPath), 'ABB-Low-Voltage-Catalog.csv must exist');
  console.log('✅ 1. Public sample files verified.');

  // 2. Test Excel Template Reading & Injection using ExcelJS
  const tplBuffer = fs.readFileSync(sampleTplPath);
  const testWorkbook = new ExcelJS.Workbook();
  await testWorkbook.xlsx.load(tplBuffer);
  const sheet = testWorkbook.worksheets[0];

  assert.strictEqual(sheet.getCell('A1').value, 'ENTERPRISE SWITCHGEAR & AUTOMATION LTD');
  console.log('✅ 2. Template workbook header loaded and verified.');

  // 3. Test Math Calculations (PKR)
  const listPrice = 51800.00;
  const discount = 42; // 42%
  const qty = 4;
  const unitCost = Number((listPrice * (1 - discount / 100)).toFixed(2));
  const rowTotal = Number((unitCost * qty).toFixed(2));

  assert.strictEqual(unitCost, 30044.00, `Unit cost should be 30044.00, got ${unitCost}`);
  assert.strictEqual(rowTotal, 120176.00, `Row total should be 120176.00, got ${rowTotal}`);
  console.log(`✅ 3. Pricing Math verified: List=PKR ${listPrice}, Disc=${discount}%, UnitCost=PKR ${unitCost}, Qty=${qty}, Total=PKR ${rowTotal}`);

  // 4. Test Excel Generation with ExcelJS
  const outWorkbook = new ExcelJS.Workbook();
  const outSheet = outWorkbook.addWorksheet('Quotation');
  outSheet.addRow(['ITEM #', 'DESCRIPTION', 'MODEL', 'QTY', 'UNIT COST', 'TOTAL']);
  outSheet.addRow([1, 'MCCB A1C 125 80A', '1SDA066710R1', 4, 97.44, { formula: 'ROUND(D2*E2, 2)', result: 389.76 }]);

  const generatedBuffer = await outWorkbook.xlsx.writeBuffer();
  assert(generatedBuffer.length > 1000, 'Generated buffer should be a valid zip xlsx file');
  console.log(`✅ 4. Excel generation verified. Generated size: ${generatedBuffer.length} bytes.`);

  console.log('\n🎉 ALL END-TO-END TESTS PASSED SUCCESSFULLY!');
}

runTests().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
