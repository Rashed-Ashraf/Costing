import ExcelJS from 'exceljs';
import { MatchedItem, QuotationMetadata } from '@/types';

function computeGrandTotal(items: MatchedItem[]): number {
  return Number(
    items
      .filter((i) => i.matchConfidence !== 'HEADING' && !i.requirement.isHeading)
      .reduce((acc, item) => acc + item.rowTotal, 0)
      .toFixed(2)
  );
}

/**
 * Generate a brand new, highly polished corporate quotation workbook (used when no custom template is uploaded)
 */
export async function generateDefaultQuotationWorkbook(
  items: MatchedItem[],
  metadata: QuotationMetadata
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Smart BOM Pricer';
  workbook.created = new Date();
  workbook.calcProperties.fullCalcOnLoad = true;

  const worksheet = workbook.addWorksheet('Quotation', {
    views: [{ showGridLines: true }],
  });

  worksheet.columns = [
    { key: 'itemNo', width: 8 },
    { key: 'description', width: 38 },
    { key: 'model', width: 28 },
    { key: 'rating', width: 18 },
    { key: 'brand', width: 12 },
    { key: 'qty', width: 10 },
    { key: 'listPrice', width: 14 },
    { key: 'discount', width: 12 },
    { key: 'unitCost', width: 14 },
    { key: 'total', width: 16 },
  ];

  // 1. Company Header Title
  worksheet.mergeCells('A1:J1');
  const titleCell = worksheet.getCell('A1');
  titleCell.value = 'ELECTRICAL SOLUTIONS & SWITCHGEAR SUPPLY';
  titleCell.font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0F2B5C' },
  };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  worksheet.getRow(1).height = 36;

  // Subheader
  worksheet.mergeCells('A2:J2');
  const subCell = worksheet.getCell('A2');
  subCell.value = 'COMMERCIAL QUOTATION / BILL OF QUANTITIES';
  subCell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF0F2B5C' } };
  subCell.alignment = { horizontal: 'center', vertical: 'middle' };
  subCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFEBF2FA' },
  };
  worksheet.getRow(2).height = 22;

  // Metadata block (Rows 4-6)
  worksheet.getCell('A4').value = 'Quotation Ref:';
  worksheet.getCell('A4').font = { bold: true, size: 10 };
  worksheet.getCell('B4').value = metadata.quotationNumber || `QT-${new Date().getFullYear()}-001`;

  worksheet.getCell('G4').value = 'Date:';
  worksheet.getCell('G4').font = { bold: true, size: 10 };
  worksheet.getCell('H4').value = metadata.date || new Date().toISOString().split('T')[0];

  worksheet.getCell('A5').value = 'Client Name:';
  worksheet.getCell('A5').font = { bold: true, size: 10 };
  worksheet.getCell('B5').value = metadata.clientName || 'Valued Client';

  worksheet.getCell('G5').value = 'Currency:';
  worksheet.getCell('G5').font = { bold: true, size: 10 };
  worksheet.getCell('H5').value = metadata.currency || 'PKR';

  worksheet.getCell('A6').value = 'Project Title:';
  worksheet.getCell('A6').font = { bold: true, size: 10 };
  worksheet.getCell('B6').value = metadata.projectName || 'Low Voltage Switchgear Supply';

  worksheet.getCell('G6').value = 'Prepared By:';
  worksheet.getCell('G6').font = { bold: true, size: 10 };
  worksheet.getCell('H6').value = metadata.preparedBy || 'Engineering Sales Dept';

  // Table Headers (Row 8)
  const headerRowNumber = 8;
  const headers = [
    'ITEM #',
    'DESCRIPTION',
    'ORDER CODE / MODEL',
    'RATING / SPEC',
    'BRAND',
    'QTY',
    'LIST PRICE',
    'DISC %',
    'UNIT COST',
    'TOTAL AMOUNT',
  ];

  const headerRow = worksheet.getRow(headerRowNumber);
  headerRow.height = 26;

  headers.forEach((hdr, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = hdr;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E3A8A' },
    };
    cell.alignment = {
      horizontal: idx === 1 || idx === 2 ? 'left' : idx >= 5 ? 'right' : 'center',
      vertical: 'middle',
      wrapText: true,
    };
    cell.border = {
      top: { style: 'medium', color: { argb: 'FF0F2B5C' } },
      bottom: { style: 'medium', color: { argb: 'FF0F2B5C' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  });

  // Table Data Rows
  let currentRow = 9;
  let componentIndex = 0;
  items.forEach((item, index) => {
    const row = worksheet.getRow(currentRow);
    row.height = 24;

    if (item.matchConfidence === 'HEADING' || item.requirement.isHeading) {
      row.getCell(2).value = item.requirement.description;
      for (let c = 1; c <= 10; c++) {
        const cell = row.getCell(c);
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF1E3A8A' } };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFE2E8F0' },
        };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        };
        cell.alignment = { horizontal: 'left', vertical: 'middle' };
      }
      currentRow++;
      return;
    }

    componentIndex++;
    const isEven = index % 2 === 1;

    const matchedModel =
      item.customModel ||
      item.matchedCatalogItem?.model ||
      item.matchedCatalogItem?.orderCode ||
      'NOT MATCHED';
    const rating = item.requirement.rating || item.matchedCatalogItem?.rating || '-';
    const brand = item.requirement.brand || item.matchedCatalogItem?.brand || 'ABB';

    row.getCell(1).value = componentIndex;
    row.getCell(2).value = item.requirement.description;
    row.getCell(3).value = matchedModel;
    row.getCell(4).value = rating;
    row.getCell(5).value = brand;
    row.getCell(6).value = item.requirement.qty;
    row.getCell(7).value = item.listPrice;
    row.getCell(8).value = item.discount / 100;
    row.getCell(9).value = {
      formula: `ROUND(G${currentRow}*(1-H${currentRow}), 2)`,
      result: item.unitCost,
    };
    row.getCell(10).value = {
      formula: `ROUND(F${currentRow}*I${currentRow}, 2)`,
      result: item.rowTotal,
    };

    for (let c = 1; c <= 10; c++) {
      const cell = row.getCell(c);
      cell.font = { name: 'Calibri', size: 9.5 };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      };

      if (isEven) {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF8FAFC' },
        };
      }

      if (c === 1 || c === 4 || c === 5) {
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      } else if (c === 2 || c === 3) {
        cell.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
      } else if (c === 6) {
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
        cell.numFmt = '#,##0';
      } else if (c === 7 || c === 9 || c === 10) {
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
        cell.numFmt = '#,##0.00';
      } else if (c === 8) {
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
        cell.numFmt = '0.0%';
      }

      if (c === 3 && item.matchConfidence === 'UNMATCHED') {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFFEE2E2' },
        };
        cell.font = { name: 'Calibri', size: 9.5, color: { argb: 'FF991B1B' }, italic: true };
      }
    }

    currentRow++;
  });

  const startDataRow = 9;
  const endDataRow = Math.max(startDataRow, currentRow - 1);
  const grandTotal = computeGrandTotal(items);

  currentRow++;

  // Subtotal row
  const subtotalRow = worksheet.getRow(currentRow);
  subtotalRow.height = 22;
  worksheet.mergeCells(`A${currentRow}:I${currentRow}`);
  const subLabel = worksheet.getCell(`A${currentRow}`);
  subLabel.value = 'SUBTOTAL (EXCLUDING VAT):';
  subLabel.font = { bold: true, size: 10 };
  subLabel.alignment = { horizontal: 'right', vertical: 'middle' };
  const subTotalCell = subtotalRow.getCell(10);
  subTotalCell.value = {
    formula: `SUM(J${startDataRow}:J${endDataRow})`,
    result: grandTotal,
  };
  subTotalCell.font = { bold: true, size: 10 };
  subTotalCell.alignment = { horizontal: 'right', vertical: 'middle' };
  subTotalCell.numFmt = '#,##0.00';
  currentRow++;

  // Grand Total row
  const grandTotalRow = worksheet.getRow(currentRow);
  grandTotalRow.height = 26;
  worksheet.mergeCells(`A${currentRow}:I${currentRow}`);
  const grandLabel = worksheet.getCell(`A${currentRow}`);
  grandLabel.value = `TOTAL QUOTATION VALUE (${metadata.currency || 'PKR'}):`;
  grandLabel.font = { bold: true, size: 11, color: { argb: 'FFFFFFFF' } };
  grandLabel.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0F2B5C' },
  };
  grandLabel.alignment = { horizontal: 'right', vertical: 'middle' };

  const grandValCell = grandTotalRow.getCell(10);
  grandValCell.value = {
    formula: `SUM(J${startDataRow}:J${endDataRow})`,
    result: grandTotal,
  };
  grandValCell.font = { bold: true, size: 11, color: { argb: 'FFFFFFFF' } };
  grandValCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0F2B5C' },
  };
  grandValCell.alignment = { horizontal: 'right', vertical: 'middle' };
  grandValCell.numFmt = '#,##0.00';
  grandValCell.border = {
    top: { style: 'thin', color: { argb: 'FFFFFFFF' } },
    bottom: { style: 'double', color: { argb: 'FFFFFFFF' } },
  };
  currentRow += 2;

  // Terms and conditions
  worksheet.getCell(`A${currentRow}`).value = 'TERMS & CONDITIONS:';
  worksheet.getCell(`A${currentRow}`).font = { bold: true, size: 9.5 };
  currentRow++;
  const terms = [
    '1. Prices are valid for 30 days from the date of quotation.',
    '2. Delivery: Ex-stock subject to prior sale. Indent items 4-6 weeks.',
    '3. Payment terms: 30 days credit from invoice date or as per agreed contract.',
    '4. Warranty: Standard 12 months manufacturer warranty against manufacturing defects.',
  ];
  terms.forEach((term) => {
    worksheet.getCell(`A${currentRow}`).value = term;
    worksheet.getCell(`A${currentRow}`).font = { size: 8.5, color: { argb: 'FF475569' } };
    currentRow++;
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

interface SavedCellStyle {
  font?: Partial<ExcelJS.Font>;
  alignment?: Partial<ExcelJS.Alignment>;
  border?: Partial<ExcelJS.Borders>;
  fill?: ExcelJS.Fill;
  numFmt?: string;
}

interface SavedRowSnapshot {
  origRowNumber: number;
  height?: number;
  cells: Array<{
    col: number;
    value: ExcelJS.CellValue;
    style: SavedCellStyle;
  }>;
}

interface SavedMerge {
  top: number;
  left: number;
  bottom: number;
  right: number;
}

interface ColMap {
  itemNo?: number;
  description?: number;
  model?: number;
  rating?: number;
  brand?: number;
  qty?: number;
  listPrice?: number;
  discount?: number;
  unitCost?: number;
  total?: number;
}

function cloneCellStyle(cell: ExcelJS.Cell): SavedCellStyle {
  return {
    font: cell.font ? JSON.parse(JSON.stringify(cell.font)) : undefined,
    alignment: cell.alignment ? JSON.parse(JSON.stringify(cell.alignment)) : undefined,
    border: cell.border ? JSON.parse(JSON.stringify(cell.border)) : undefined,
    fill: cell.fill ? JSON.parse(JSON.stringify(cell.fill)) : undefined,
    numFmt: cell.numFmt,
  };
}

function applyCellStyle(cell: ExcelJS.Cell, style: SavedCellStyle): void {
  if (style.font) cell.font = JSON.parse(JSON.stringify(style.font));
  if (style.alignment) cell.alignment = JSON.parse(JSON.stringify(style.alignment));
  if (style.border) cell.border = JSON.parse(JSON.stringify(style.border));
  if (style.fill) cell.fill = JSON.parse(JSON.stringify(style.fill));
  if (style.numFmt) cell.numFmt = style.numFmt;
}

function getCellText(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'object') {
    if ('richText' in val && Array.isArray(val.richText)) {
      return val.richText.map((r) => r.text).join('');
    }
    if ('formula' in val || 'sharedFormula' in val) {
      const res = 'result' in val ? val.result : '';
      return String(res ?? '');
    }
    if ('text' in val) {
      return String(val.text);
    }
  }
  return String(val);
}

function isFormulaValue(val: ExcelJS.CellValue): val is ExcelJS.CellFormulaValue {
  return typeof val === 'object' && val !== null && 'formula' in val;
}

function parseRangeCoords(rangeStr: string): SavedMerge | null {
  const m = rangeStr.match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/i);
  if (!m) return null;
  const colToNum = (letters: string): number => {
    let num = 0;
    for (let i = 0; i < letters.length; i++) {
      num = num * 26 + (letters.toUpperCase().charCodeAt(i) - 64);
    }
    return num;
  };
  return {
    left: colToNum(m[1]),
    top: parseInt(m[2], 10),
    right: colToNum(m[3]),
    bottom: parseInt(m[4], 10),
  };
}

function shiftFormulaRowRefs(formula: string, rowOffset: number, minRowToShift: number): string {
  if (rowOffset === 0) return formula;
  return formula.replace(/(\$?[A-Z]{1,3})(\$?)(\d+)/g, (full, col, dollarRow, rowStr) => {
    const rNum = parseInt(rowStr, 10);
    if (rNum >= minRowToShift && !dollarRow) {
      return `${col}${rNum + rowOffset}`;
    }
    return full;
  });
}

function flattenSharedFormulas(workbook: ExcelJS.Workbook): void {
  for (const ws of workbook.worksheets) {
    const updates: Array<{ cell: ExcelJS.Cell; value: ExcelJS.CellValue }> = [];
    ws.eachRow((row) => {
      row.eachCell((cell) => {
        const val = cell.value;
        if (val && typeof val === 'object' && ('sharedFormula' in val || 'shareType' in val)) {
          let resolvedFormula = '';
          try {
            resolvedFormula = cell.formula || '';
          } catch {
            resolvedFormula = 'formula' in val && typeof val.formula === 'string' ? val.formula : '';
          }
          const result = 'result' in val ? val.result : undefined;
          if (resolvedFormula) {
            updates.push({
              cell,
              value: result !== undefined ? { formula: resolvedFormula, result } : { formula: resolvedFormula },
            });
          } else {
            updates.push({ cell, value: result ?? null });
          }
        }
      });
    });
    for (const u of updates) {
      u.cell.value = u.value;
    }
  }
}

function detectTableHeaderInRow(row: ExcelJS.Row): { score: number; colMap: ColMap; minCol: number; maxCol: number } {
  const colMap: ColMap = {};
  let score = 0;
  let minCol = 999;
  let maxCol = 0;
  let hasRateCol = false;
  let rateColNum = -1;

  row.eachCell((cell, colNumber) => {
    const text = getCellText(cell.value).toLowerCase().replace(/\s+/g, ' ').trim();
    if (!text) return;

    minCol = Math.min(minCol, colNumber);
    maxCol = Math.max(maxCol, colNumber);

    if (text.includes('description') || text.includes('particulars') || text === 'item name' || text === 'item description') {
      colMap.description = colNumber;
      score += 3;
    } else if (
      text === '#' ||
      text === 'no' ||
      text === 'no.' ||
      text.includes('s.no') ||
      text.includes('sr.no') ||
      text.includes('sl.no') ||
      text.includes('item #') ||
      text.includes('item no') ||
      text === 'sr'
    ) {
      colMap.itemNo = colMap.itemNo || colNumber;
      score += 1;
    } else if (text.includes('list price') || text === 'lp' || text.includes('mrp')) {
      colMap.listPrice = colNumber;
      score += 2;
    } else if (text.includes('discount') || text === 'dis' || text === 'dis%' || text === 'dis %' || text.includes('disc')) {
      colMap.discount = colNumber;
      score += 2;
    } else if (text.includes('net rate') || text.includes('unit cost') || text.includes('unit price') || text.includes('net price')) {
      colMap.unitCost = colNumber;
      score += 3;
    } else if (text.includes('total') || text.includes('amount')) {
      colMap.total = colNumber;
      score += 2;
    } else if (text === 'rate' || text === 'price') {
      hasRateCol = true;
      rateColNum = colNumber;
      score += 2;
    } else if (text.includes('model') || text.includes('order code') || text.includes('part') || text.includes('cat no') || text === 'code') {
      colMap.model = colNumber;
      score += 2;
    } else if (text.includes('rating') || text.includes('spec')) {
      colMap.rating = colNumber;
      score += 1;
    } else if (text.includes('brand') || text.includes('make') || text.includes('manufacturer')) {
      colMap.brand = colNumber;
      score += 1;
    } else if (text.includes('qty') || text.includes('quantity') || text === 'nos') {
      colMap.qty = colNumber;
      score += 2;
    }
  });

  // Crucial: If header has "RATE" alongside "Net Rate" or "DIS", "RATE" is List Price; otherwise "RATE" is Unit Cost
  if (hasRateCol && rateColNum !== -1) {
    if (colMap.unitCost || colMap.discount) {
      if (!colMap.listPrice) colMap.listPrice = rateColNum;
    } else {
      colMap.unitCost = rateColNum;
    }
  }

  return { score, colMap, minCol: minCol === 999 ? 1 : minCol, maxCol: Math.max(maxCol, 1) };
}

function updateLetterheadCellMetadata(val: string, metadata: QuotationMetadata): string | null {
  let out = val;
  let changed = false;

  if (/\{\{QUOTATION_NO\}\}|QT-SAMPLE/i.test(out)) {
    out = out.replace(/\{\{QUOTATION_NO\}\}|QT-SAMPLE/gi, metadata.quotationNumber);
    changed = true;
  }
  if (/\{\{CLIENT_NAME\}\}/i.test(out)) {
    out = out.replace(/\{\{CLIENT_NAME\}\}/gi, metadata.clientName);
    changed = true;
  }
  if (/\{\{DATE\}\}/i.test(out)) {
    out = out.replace(/\{\{DATE\}\}/gi, metadata.date);
    changed = true;
  }
  if (/\{\{PROJECT\}\}/i.test(out)) {
    out = out.replace(/\{\{PROJECT\}\}/gi, metadata.projectName);
    changed = true;
  }
  if (/\{\{CURRENCY\}\}/i.test(out)) {
    out = out.replace(/\{\{CURRENCY\}\}/gi, metadata.currency);
    changed = true;
  }

  // Handle inline prefixes like "Offer # EMS-26243", "Date: 26 -- 10 --2026", "Attn: Mr. Majid Ali"
  if (!changed) {
    if (/^(offer|quote|quotation)\s*(?:#|no\.?|ref\.?)?\s*[:#-]?\s*\S+/i.test(out.trim())) {
      const prefixMatch = out.match(/^((?:offer|quote|quotation)\s*(?:#|no\.?|ref\.?)?\s*[:#-]?\s*)/i);
      const prefix = prefixMatch ? prefixMatch[1] : 'Offer # ';
      return `${prefix}${metadata.quotationNumber}`;
    }
    if (/^date\s*[:#-]\s*.+/i.test(out.trim())) {
      return `Date: ${metadata.date}`;
    }
    if (/^(?:attn|attention|client|to|customer)\s*[:#-]\s*.+/i.test(out.trim())) {
      const prefixMatch = out.match(/^((?:attn|attention|client|to|customer)\s*[:#-]\s*)/i);
      const prefix = prefixMatch ? prefixMatch[1] : 'Attn: ';
      return `${prefix}${metadata.clientName}`;
    }
    if (/^project\s*[:#-]\s*.+/i.test(out.trim())) {
      return `Project: ${metadata.projectName}`;
    }
  }

  return changed ? out : null;
}

/**
 * Analyze the uploaded Excel template's visual DNA (letterhead, logos, fonts, colors, borders, columns, section/data/summary row styles)
 * and construct a brand-new, clean Excel workbook matching that exact design for the user's BOQ.
 */
export async function injectDataIntoTemplate(
  templateBuffer: Buffer,
  items: MatchedItem[],
  metadata: QuotationMetadata
): Promise<Buffer> {
  const tplWorkbook = new ExcelJS.Workbook();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await tplWorkbook.xlsx.load(templateBuffer as any);
  flattenSharedFormulas(tplWorkbook);

  const tplSheet = tplWorkbook.worksheets[0];
  if (!tplSheet) {
    throw new Error('The uploaded template workbook contains no worksheets.');
  }

  // 1. Find ALL table header rows in the template (supports single-DB & multi-DB templates)
  const totalRows = tplSheet.rowCount || 30;
  const detectedTables: Array<{
    headerRow: number;
    colMap: ColMap;
    minCol: number;
    maxCol: number;
  }> = [];

  for (let r = 1; r <= totalRows; r++) {
    const res = detectTableHeaderInRow(tplSheet.getRow(r));
    if (res.score >= 5 && (res.colMap.description || res.colMap.model) && (res.colMap.total || res.colMap.qty)) {
      detectedTables.push({
        headerRow: r,
        colMap: res.colMap,
        minCol: res.minCol,
        maxCol: res.maxCol,
      });
    }
  }

  // Fallback if no header detected
  const firstTable = detectedTables[0] || {
    headerRow: 8,
    colMap: { itemNo: 1, description: 2, model: 3, qty: 4, unitCost: 5, total: 6 },
    minCol: 1,
    maxCol: 6,
  };

  const firstHeaderRowIdx = firstTable.headerRow;
  const colMap: ColMap = { ...firstTable.colMap };
  const tableStartCol = firstTable.minCol;
  const tableEndCol = firstTable.maxCol;
  const isMultiDbTemplate = detectedTables.length > 1;

  // Check if Col A (left of tableStartCol) holds Item #s (e.g. 1, 2, 3...) when itemNo wasn't in the header
  if (!colMap.itemNo && tableStartCol > 1) {
    for (let r = firstHeaderRowIdx + 1; r <= Math.min(totalRows, firstHeaderRowIdx + 6); r++) {
      const valA = getCellText(tplSheet.getRow(r).getCell(1).value).trim();
      if (/^1$/.test(valA)) {
        colMap.itemNo = 1;
        break;
      }
    }
  }
  const maxColCount = Math.max(tableEndCol, tplSheet.columnCount || 10);

  // 2. Check for DB Title Row immediately above firstHeaderRowIdx (e.g., Row 14: "1 | DBLP-SS | ... | 01 No.")
  let dbTitleRowIdx = -1;
  let dbTitleQtyCol = -1;
  if (firstHeaderRowIdx >= 3) {
    const candidateRow = tplSheet.getRow(firstHeaderRowIdx - 1);
    let col1Text = getCellText(candidateRow.getCell(1).value).trim();
    let hasNoText = false;
    let nonEmptyCount = 0;
    candidateRow.eachCell((cell, cn) => {
      const txt = getCellText(cell.value).trim();
      if (txt) {
        nonEmptyCount++;
        if (/\b\d*\s*no\.?$/i.test(txt)) {
          hasNoText = true;
          dbTitleQtyCol = cn;
        }
      }
    });
    if ((col1Text === '1' || hasNoText) && nonEmptyCount >= 2 && nonEmptyCount <= 4) {
      dbTitleRowIdx = firstHeaderRowIdx - 1;
    }
  }

  const letterheadEndRow = dbTitleRowIdx !== -1 ? dbTitleRowIdx - 1 : firstHeaderRowIdx - 1;

  // 3. Analyze the First DB Table Block (from firstHeaderRowIdx + 1 up to second DB or end of sheet)
  const secondDbBoundary = isMultiDbTemplate
    ? Math.max(firstHeaderRowIdx + 2, detectedTables[1].headerRow - 2)
    : totalRows;

  // Record Table Header Row Design
  const headerRowObj = tplSheet.getRow(firstHeaderRowIdx);
  const headerSnapshot: SavedRowSnapshot = {
    origRowNumber: firstHeaderRowIdx,
    height: headerRowObj.height,
    cells: [],
  };
  for (let c = 1; c <= maxColCount; c++) {
    const cell = headerRowObj.getCell(c);
    headerSnapshot.cells.push({
      col: c,
      value: cell.value,
      style: cloneCellStyle(cell),
    });
  }

  // Record DB Title Row Design (if present)
  let dbTitleSnapshot: SavedRowSnapshot | null = null;
  if (dbTitleRowIdx !== -1) {
    const rObj = tplSheet.getRow(dbTitleRowIdx);
    dbTitleSnapshot = {
      origRowNumber: dbTitleRowIdx,
      height: rObj.height,
      cells: [],
    };
    for (let c = 1; c <= maxColCount; c++) {
      const cell = rObj.getCell(c);
      dbTitleSnapshot.cells.push({
        col: c,
        value: cell.value,
        style: cloneCellStyle(cell),
      });
    }
  }

  // Scan rows inside the first DB block to record:
  // - Section Heading Row style (e.g. INCOMING / OUTGOING)
  // - Data Row styles (preferring clean non-highlighted fill if data rows vary, while keeping exact font/borders/numFmt)
  // - Summary / Total Row style (e.g. Basic Cost, Subtotal, Grand Total)
  // - Single-DB outer footer rows (if !isMultiDbTemplate)
  let sectionStyles: Record<number, SavedCellStyle> | null = null;
  let sectionRowHeight = 20;

  const candidateDataRows: Array<{ rowNum: number; height?: number; styles: Record<number, SavedCellStyle> }> = [];
  let summaryRowSnapshot: SavedRowSnapshot | null = null;
  let footerStartRow = -1;

  for (let r = firstHeaderRowIdx + 1; r <= secondDbBoundary; r++) {
    const row = tplSheet.getRow(r);
    const descTxt = colMap.description ? getCellText(row.getCell(colMap.description).value).trim() : '';
    const qtyTxt = colMap.qty ? getCellText(row.getCell(colMap.qty).value).trim() : '';
    const totalTxt = colMap.total ? getCellText(row.getCell(colMap.total).value).trim() : '';
    const brandTxt = colMap.brand ? getCellText(row.getCell(colMap.brand).value).trim() : '';
    const itemNoTxt = colMap.itemNo ? getCellText(row.getCell(colMap.itemNo).value).trim() : '';

    let fullRowText = '';
    let hasSumFormula = false;
    row.eachCell((cell) => {
      fullRowText += ' ' + getCellText(cell.value).toLowerCase();
      if (isFormulaValue(cell.value) && /\bSUM\s*\(/i.test(cell.value.formula)) {
        hasSumFormula = true;
      }
    });

    const isSummaryKeyword = /\b(basic\s*cost|sub\s*total|subtotal|grand\s*total|net\s*total|total\s*amount|total\s*value|total\s*cost|vat|gst|sales\s*tax|terms\s*&|terms\s+and)\b/i.test(
      fullRowText
    ) || /^total\b/i.test(descTxt.toLowerCase());

    if (isSummaryKeyword || hasSumFormula) {
      if (!summaryRowSnapshot && /\b(basic\s*cost|sub\s*total|subtotal|grand\s*total|total)\b/i.test(fullRowText)) {
        const cells: SavedRowSnapshot['cells'] = [];
        for (let c = 1; c <= maxColCount; c++) {
          cells.push({ col: c, value: row.getCell(c).value, style: cloneCellStyle(row.getCell(c)) });
        }
        summaryRowSnapshot = { origRowNumber: r, height: row.height, cells };
      }
      if (!isMultiDbTemplate && footerStartRow === -1) {
        footerStartRow = r;
      }
      continue;
    }

    // Section heading row inside first DB (e.g. INCOMING / OUTGOING: description set, no qty, no brand, no itemNo)
    if (descTxt && !qtyTxt && !totalTxt && !brandTxt && !itemNoTxt) {
      if (!sectionStyles) {
        sectionStyles = {};
        sectionRowHeight = row.height || 20;
        for (let c = 1; c <= maxColCount; c++) {
          sectionStyles[c] = cloneCellStyle(row.getCell(c));
        }
      }
      continue;
    }

    // Component data row
    if (descTxt && (qtyTxt || brandTxt || itemNoTxt)) {
      const styles: Record<number, SavedCellStyle> = {};
      for (let c = 1; c <= maxColCount; c++) {
        styles[c] = cloneCellStyle(row.getCell(c));
      }
      candidateDataRows.push({ rowNum: r, height: row.height, styles });
    }
  }

  // Pick clean data row styles: if row 2 has no colored highlight on Description while row 1 does, prefer row 2's fill (or clean fill) while keeping row 1's font/borders/numFmt
  const primaryDataRow = candidateDataRows[0];
  const secondaryDataRow = candidateDataRows[1];
  const dataRowHeight = primaryDataRow?.height || 20;
  const dataStyles: Record<number, SavedCellStyle> = {};

  for (let c = 1; c <= maxColCount; c++) {
    const base = primaryDataRow?.styles[c] ? JSON.parse(JSON.stringify(primaryDataRow.styles[c])) : {};
    if (c === colMap.description && secondaryDataRow?.styles[c]) {
      const secFill = secondaryDataRow.styles[c].fill;
      const priFill = base.fill;
      if (priFill && !secFill) {
        delete base.fill;
      }
    }
    dataStyles[c] = base;
  }

  // Derive fallback font from template header or data row (e.g. Times New Roman)
  const templateFontName =
    dataStyles[colMap.description || tableStartCol]?.font?.name ||
    headerSnapshot.cells.find((c) => c.style.font?.name)?.style.font?.name ||
    'Times New Roman';
  const templateFontSize =
    dataStyles[colMap.description || tableStartCol]?.font?.size || 10;

  // Capture single-DB outer footer rows if applicable
  const savedFooterRows: SavedRowSnapshot[] = [];
  const savedFooterMerges: SavedMerge[] = [];
  if (!isMultiDbTemplate && footerStartRow !== -1) {
    const prevRow = tplSheet.getRow(footerStartRow - 1);
    let prevHasContent = false;
    prevRow.eachCell((cell) => {
      if (getCellText(cell.value).trim() !== '' || isFormulaValue(cell.value)) prevHasContent = true;
    });
    if (!prevHasContent && footerStartRow - 1 > firstHeaderRowIdx + 1) {
      footerStartRow = footerStartRow - 1;
    }

    const mergeStrings: string[] = tplSheet.model?.merges ? [...tplSheet.model.merges] : [];
    for (const mStr of mergeStrings) {
      const parsed = parseRangeCoords(mStr);
      if (parsed && parsed.top >= footerStartRow) {
        savedFooterMerges.push(parsed);
      }
    }

    for (let r = footerStartRow; r <= totalRows; r++) {
      const row = tplSheet.getRow(r);
      const cells: SavedRowSnapshot['cells'] = [];
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        cells.push({
          col: colNumber,
          value: cell.value ? JSON.parse(JSON.stringify(cell.value)) : null,
          style: cloneCellStyle(cell),
        });
      });
      savedFooterRows.push({ origRowNumber: r, height: row.height, cells });
    }
  }

  // =========================================================================
  // 4. CREATE BRAND-NEW CLEAN EXCEL WORKBOOK USING THE RECORDED DESIGN DNA
  // =========================================================================
  const outWorkbook = new ExcelJS.Workbook();
  outWorkbook.creator = 'Smart BOM Pricer';
  outWorkbook.created = new Date();
  outWorkbook.calcProperties.fullCalcOnLoad = true;

  const outSheet = outWorkbook.addWorksheet(tplSheet.name || 'Quotation', {
    views: tplSheet.views?.length ? JSON.parse(JSON.stringify(tplSheet.views)) : [{ showGridLines: true }],
    pageSetup: tplSheet.pageSetup ? JSON.parse(JSON.stringify(tplSheet.pageSetup)) : undefined,
  });

  // Copy exact column widths from template
  for (let c = 1; c <= maxColCount; c++) {
    const srcCol = tplSheet.getColumn(c);
    const dstCol = outSheet.getColumn(c);
    if (srcCol.width) dstCol.width = srcCol.width;
  }

  // Copy embedded images (company logos) positioned in the letterhead
  try {
    const tplImages = tplSheet.getImages();
    for (const img of tplImages) {
      const r = img.range as unknown as {
        tl?: { nativeCol?: number; nativeColOff?: number; col?: number; nativeRow?: number; nativeRowOff?: number; row?: number };
        br?: { nativeCol?: number; nativeColOff?: number; col?: number; nativeRow?: number; nativeRowOff?: number; row?: number };
        ext?: { width: number; height: number };
      };
      const topRow = r?.tl?.nativeRow ?? r?.tl?.row ?? 0;
      if (topRow < firstHeaderRowIdx) {
        const media = tplWorkbook.getImage(Number(img.imageId));
        if (media && media.buffer) {
          const newImgId = outWorkbook.addImage({
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            buffer: Buffer.from(media.buffer as any) as any,
            extension: (media.extension as 'png' | 'jpeg' | 'gif') || 'png',
          });
          const tl = {
            col: r.tl?.nativeCol ?? r.tl?.col ?? 0,
            row: r.tl?.nativeRow ?? r.tl?.row ?? 0,
          };
          if (r.br && (r.br.nativeCol !== undefined || r.br.col !== undefined)) {
            outSheet.addImage(newImgId, {
              tl,
              br: {
                col: r.br.nativeCol ?? r.br.col ?? tl.col + 1,
                row: r.br.nativeRow ?? r.br.row ?? tl.row + 1,
              },
            } as ExcelJS.ImageRange);
          } else {
            outSheet.addImage(newImgId, {
              tl,
              ext: r.ext || { width: 160, height: 70 },
            });
          }
        }
      }
    }
  } catch {
    // Continue safely if image extraction is unsupported for a specific drawing type
  }

  // Copy Letterhead Rows (1 .. letterheadEndRow) + update Offer/Date/Attn/Project metadata
  for (let r = 1; r <= letterheadEndRow; r++) {
    const srcRow = tplSheet.getRow(r);
    const dstRow = outSheet.getRow(r);
    if (srcRow.height) dstRow.height = srcRow.height;

    srcRow.eachCell({ includeEmpty: true }, (srcCell, colNumber) => {
      const dstCell = dstRow.getCell(colNumber);
      applyCellStyle(dstCell, cloneCellStyle(srcCell));
      dstCell.value = srcCell.value;
    });

    // Update metadata in letterhead
    dstRow.eachCell((cell, colNumber) => {
      const txt = getCellText(cell.value);
      if (!txt) return;

      const updated = updateLetterheadCellMetadata(txt, metadata);
      if (updated !== null) {
        cell.value = updated;
      } else {
        const lower = txt.toLowerCase().trim();
        const nextCell = dstRow.getCell(colNumber + 1);
        const nextTxt = getCellText(nextCell.value).trim();
        if (!nextTxt || nextTxt.startsWith('{{')) {
          if (/^(?:client|client name|customer|to|attn)\s*:?$/i.test(lower)) {
            nextCell.value = metadata.clientName;
          } else if (/^(?:quote no|quotation no|quotation ref|ref no|offer #?)\s*:?$/i.test(lower)) {
            nextCell.value = metadata.quotationNumber;
          } else if (/^(?:date|quote date)\s*:?$/i.test(lower)) {
            nextCell.value = metadata.date;
          } else if (/^(?:project|project name|project title)\s*:?$/i.test(lower)) {
            nextCell.value = metadata.projectName;
          } else if (/^(?:currency)\s*:?$/i.test(lower)) {
            nextCell.value = metadata.currency;
          }
        }
      }
    });
  }

  // Re-apply Letterhead Merged Cells (top <= letterheadEndRow)
  const tplMerges: string[] = tplSheet.model?.merges ? [...tplSheet.model.merges] : [];
  for (const mStr of tplMerges) {
    const parsed = parseRangeCoords(mStr);
    if (parsed && parsed.bottom <= letterheadEndRow) {
      outSheet.mergeCells(parsed.top, parsed.left, parsed.bottom, parsed.right);
    }
  }

  // 5. Write DB Title Row (if present in template)
  let currentRowNum = letterheadEndRow + 1;
  if (dbTitleSnapshot) {
    const dstDbRow = outSheet.getRow(currentRowNum);
    if (dbTitleSnapshot.height) dstDbRow.height = dbTitleSnapshot.height;

    for (const cData of dbTitleSnapshot.cells) {
      const dstCell = dstDbRow.getCell(cData.col);
      applyCellStyle(dstCell, cData.style);
      if (cData.col === 1) {
        dstCell.value = 1;
      } else if (cData.col === (colMap.description || tableStartCol)) {
        dstCell.value = metadata.projectName || getCellText(cData.value) || 'DB-1';
      } else if (cData.col === dbTitleQtyCol) {
        dstCell.value = '01 No.';
      } else {
        dstCell.value = cData.value;
      }
    }
    currentRowNum++;
  }

  // 6. Write Table Header Row (exact cloned template header styling)
  const dstHeaderRow = outSheet.getRow(currentRowNum);
  if (headerSnapshot.height) dstHeaderRow.height = headerSnapshot.height;
  for (const hCell of headerSnapshot.cells) {
    const dstCell = dstHeaderRow.getCell(hCell.col);
    applyCellStyle(dstCell, hCell.style);
    dstCell.value = hCell.value;
  }
  const actualHeaderRowIdx = currentRowNum;
  currentRowNum++;

  // 7. Write Section Headings & Component Data Rows using recorded template styles
  const firstDataRowIdx = currentRowNum;
  let componentIndex = 0;

  for (const item of items) {
    const dstRow = outSheet.getRow(currentRowNum);

    if (item.matchConfidence === 'HEADING' || item.requirement.isHeading) {
      dstRow.height = sectionRowHeight;
      for (let c = tableStartCol; c <= tableEndCol; c++) {
        const cell = dstRow.getCell(c);
        if (sectionStyles && sectionStyles[c]) {
          applyCellStyle(cell, sectionStyles[c]);
        } else {
          cell.font = { name: templateFontName, size: templateFontSize, bold: true };
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCE6F1' } };
          cell.border = {
            top: { style: 'thin' },
            bottom: { style: 'thin' },
            left: { style: 'thin' },
            right: { style: 'thin' },
          };
        }
      }
      if (colMap.description) {
        dstRow.getCell(colMap.description).value = item.requirement.description;
      }
      currentRowNum++;
      continue;
    }

    componentIndex++;
    dstRow.height = dataRowHeight;

    // Apply exact cloned styles per column
    for (let c = 1; c <= maxColCount; c++) {
      if (dataStyles[c]) {
        applyCellStyle(dstRow.getCell(c), dataStyles[c]);
      }
    }

    const matchedModel =
      item.customModel ||
      item.matchedCatalogItem?.model ||
      item.matchedCatalogItem?.orderCode ||
      'NOT MATCHED';

    if (colMap.itemNo) dstRow.getCell(colMap.itemNo).value = componentIndex;
    if (colMap.description) dstRow.getCell(colMap.description).value = item.requirement.description;
    if (colMap.model) dstRow.getCell(colMap.model).value = matchedModel;
    if (colMap.rating) dstRow.getCell(colMap.rating).value = item.requirement.rating || item.matchedCatalogItem?.rating || '';
    if (colMap.brand) dstRow.getCell(colMap.brand).value = item.requirement.brand || item.matchedCatalogItem?.brand || 'ABB';
    if (colMap.qty) dstRow.getCell(colMap.qty).value = item.requirement.qty;
    if (colMap.listPrice) dstRow.getCell(colMap.listPrice).value = item.listPrice;

    if (colMap.discount) {
      const discFmt = dataStyles[colMap.discount]?.numFmt || '';
      if (discFmt.includes('%') || !discFmt) {
        dstRow.getCell(colMap.discount).value = item.discount / 100;
        if (!discFmt) dstRow.getCell(colMap.discount).numFmt = '0.0%';
      } else {
        dstRow.getCell(colMap.discount).value = item.discount;
      }
    }

    if (colMap.unitCost) {
      if (colMap.listPrice && colMap.discount) {
        const lpLetter = outSheet.getColumn(colMap.listPrice).letter;
        const discLetter = outSheet.getColumn(colMap.discount).letter;
        const discFmt = dstRow.getCell(colMap.discount).numFmt || '0.0%';
        const discExpr = discFmt.includes('%')
          ? `${discLetter}${currentRowNum}`
          : `(${discLetter}${currentRowNum}/100)`;
        dstRow.getCell(colMap.unitCost).value = {
          formula: `ROUND(${lpLetter}${currentRowNum}*(1-${discExpr}), 2)`,
          result: item.unitCost,
        };
      } else {
        dstRow.getCell(colMap.unitCost).value = item.unitCost;
      }
    }

    if (colMap.total) {
      if (colMap.qty && colMap.unitCost) {
        const qtyLetter = outSheet.getColumn(colMap.qty).letter;
        const costLetter = outSheet.getColumn(colMap.unitCost).letter;
        dstRow.getCell(colMap.total).value = {
          formula: `ROUND(${qtyLetter}${currentRowNum}*${costLetter}${currentRowNum}, 2)`,
          result: item.rowTotal,
        };
      } else {
        dstRow.getCell(colMap.total).value = item.rowTotal;
      }
    }

    currentRowNum++;
  }

  const endDataRowIdx = Math.max(firstDataRowIdx, currentRowNum - 1);
  const grandTotal = computeGrandTotal(items);
  const totalColIdx = colMap.total || tableEndCol;
  const totalColLetter = outSheet.getColumn(totalColIdx).letter;

  // 8. Write Clean Summary / Footer Rows using template's exact fonts, borders, and updated SUM/Tax formulas
  if (!isMultiDbTemplate && savedFooterRows.length > 0) {
    const newFooterStart = endDataRowIdx + 1;
    const rowShift = newFooterStart - savedFooterRows[0].origRowNumber;

    let lastSubtotalRowNum = -1;
    let lastTaxRowNum = -1;
    let lastTaxRate = 0;

    for (const savedRow of savedFooterRows) {
      const destRowNum = savedRow.origRowNumber + rowShift;
      const destRow = outSheet.getRow(destRowNum);
      if (savedRow.height) destRow.height = savedRow.height;

      let rowLabelText = '';
      for (const cellData of savedRow.cells) {
        const targetCell = destRow.getCell(cellData.col);
        applyCellStyle(targetCell, cellData.style);

        const rawText = getCellText(cellData.value).trim();
        if (rawText && cellData.col < totalColIdx) {
          rowLabelText += ' ' + rawText.toLowerCase();
        }

        if (isFormulaValue(cellData.value)) {
          const shiftedFormula = shiftFormulaRowRefs(
            cellData.value.formula,
            rowShift,
            savedFooterRows[0].origRowNumber
          );
          targetCell.value = { formula: shiftedFormula, result: cellData.value.result };
        } else {
          targetCell.value = cellData.value;
        }
      }

      const isTaxRow = /\b(vat|gst|tax)\b/i.test(rowLabelText);
      const isGrandTotalRow = /\b(grand\s*total|net\s*total|net\s*payable|total\s*incl)/i.test(rowLabelText);
      const isSubtotalOrTotal = /\b(basic\s*cost|sub\s*total|subtotal|total)\b/i.test(rowLabelText) && !isTaxRow;

      if (isTaxRow) {
        const pctMatch = rowLabelText.match(/(\d+(?:\.\d+)?)\s*%/);
        lastTaxRate = pctMatch ? parseFloat(pctMatch[1]) / 100 : 0;
        const taxCell = destRow.getCell(totalColIdx);
        if (lastSubtotalRowNum !== -1 && lastTaxRate > 0) {
          const taxAmount = Number((grandTotal * lastTaxRate).toFixed(2));
          taxCell.value = {
            formula: `ROUND(${totalColLetter}${lastSubtotalRowNum}*${lastTaxRate}, 2)`,
            result: taxAmount,
          };
          lastTaxRowNum = destRowNum;
        }
      } else if (isGrandTotalRow) {
        const gtCell = destRow.getCell(totalColIdx);
        if (lastSubtotalRowNum !== -1 && lastTaxRowNum !== -1) {
          const taxAmount = Number((grandTotal * lastTaxRate).toFixed(2));
          gtCell.value = {
            formula: `${totalColLetter}${lastSubtotalRowNum}+${totalColLetter}${lastTaxRowNum}`,
            result: Number((grandTotal + taxAmount).toFixed(2)),
          };
        } else {
          gtCell.value = {
            formula: `SUM(${totalColLetter}${firstDataRowIdx}:${totalColLetter}${endDataRowIdx})`,
            result: grandTotal,
          };
        }
      } else if (isSubtotalOrTotal) {
        const sumCell = destRow.getCell(totalColIdx);
        sumCell.value = {
          formula: `SUM(${totalColLetter}${firstDataRowIdx}:${totalColLetter}${endDataRowIdx})`,
          result: grandTotal,
        };
        lastSubtotalRowNum = destRowNum;
      }
    }

    // Re-apply footer merged ranges AFTER setting cell values
    for (const m of savedFooterMerges) {
      outSheet.mergeCells(m.top + rowShift, m.left, m.bottom + rowShift, m.right);
    }
  } else {
    // Multi-DB template (e.g. Costing # 26243.xlsx) or template without footer:
    // Emit ONE clean summary row right after the BOQ table using the template's exact summary style & font!
    const sumRowNum = endDataRowIdx + 1;
    const sumRow = outSheet.getRow(sumRowNum);
    sumRow.height = summaryRowSnapshot?.height || dataRowHeight || 22;

    for (let c = tableStartCol; c <= tableEndCol; c++) {
      const cell = sumRow.getCell(c);
      const snapCell = summaryRowSnapshot?.cells.find((sc) => sc.col === c);
      if (snapCell) {
        applyCellStyle(cell, snapCell.style);
      } else {
        cell.font = { name: templateFontName, size: templateFontSize, bold: true };
        cell.border = {
          top: { style: 'thin' },
          bottom: { style: 'double' },
          left: { style: 'thin' },
          right: { style: 'thin' },
        };
      }
    }

    const labelCol = colMap.description || tableStartCol;
    const snapLabelText = summaryRowSnapshot
      ? getCellText(summaryRowSnapshot.cells.find((sc) => sc.col === labelCol)?.value ?? null).trim()
      : '';
    const summaryLabel = snapLabelText && !/copper|wiring/i.test(snapLabelText)
      ? snapLabelText
      : `Total Cost (${metadata.currency || 'PKR'})`;

    sumRow.getCell(labelCol).value = summaryLabel;
    sumRow.getCell(labelCol).font = {
      ...(sumRow.getCell(labelCol).font || { name: templateFontName, size: templateFontSize }),
      bold: true,
    };

    const sumTotalCell = sumRow.getCell(totalColIdx);
    sumTotalCell.value = {
      formula: `SUM(${totalColLetter}${firstDataRowIdx}:${totalColLetter}${endDataRowIdx})`,
      result: grandTotal,
    };
    sumTotalCell.font = {
      ...(sumTotalCell.font || { name: templateFontName, size: templateFontSize }),
      bold: true,
    };
    sumTotalCell.numFmt = dataStyles[totalColIdx]?.numFmt || '#,##0.00';
    sumTotalCell.alignment = { horizontal: 'right', vertical: 'middle' };
  }

  // Ensure actualHeaderRowIdx doesn't leave unused variable warning
  void actualHeaderRowIdx;

  const outBuffer = await outWorkbook.xlsx.writeBuffer();
  return Buffer.from(outBuffer);
}
