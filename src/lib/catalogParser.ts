import * as XLSX from 'xlsx';
import { CatalogItem, ClientRequirement, CatalogParseResult } from '@/types';
import { extractElectricalSpecs } from './matcher';

/**
 * Clean currency string to number
 */
export function cleanPrice(val: unknown): number {
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  if (!val) return 0;
  const str = String(val)
    .replace(/(?:pkr|rs\.?|\/-|[$,€£₹AED\s])/gi, '')
    .replace(/,/g, '')
    .trim();
  const num = parseFloat(str);
  return isNaN(num) ? 0 : Math.round(num * 100) / 100;
}

/**
 * Flexible column key finder: prioritizes exact matches before partial matches
 */
function findColKey(
  row: Record<string, unknown>,
  possibleNames: string[],
  excludePatterns: string[] = []
): string | undefined {
  const keys = Object.keys(row);
  const normalizedKeys = keys.map((k) => k.toLowerCase().replace(/[^a-z0-9]/g, ''));

  // 1. Exact match pass
  for (const name of possibleNames) {
    const normName = name.toLowerCase().replace(/[^a-z0-9]/g, '');
    const idx = normalizedKeys.findIndex((k) => k === normName);
    if (idx !== -1) return keys[idx];
  }

  // 2. Partial match pass (ignoring excluded keys like "itemno" when looking for "item")
  for (const name of possibleNames) {
    const normName = name.toLowerCase().replace(/[^a-z0-9]/g, '');
    const idx = normalizedKeys.findIndex(
      (k) =>
        k.includes(normName) &&
        !excludePatterns.some((ex) => k === ex || k.includes(ex))
    );
    if (idx !== -1) return keys[idx];
  }
  return undefined;
}

/**
 * Find the actual table header row in a worksheet (handles title/logo rows above the table)
 */
function sheetToRowsSmartHeader(
  worksheet: XLSX.WorkSheet,
  headerKeywords: string[]
): Record<string, unknown>[] {
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, { header: 1, defval: '' });
  if (!matrix || matrix.length === 0) return [];

  let bestRowIdx = 0;
  let bestScore = -1;

  const limit = Math.min(matrix.length, 35);
  for (let r = 0; r < limit; r++) {
    const rowCells = matrix[r];
    if (!Array.isArray(rowCells)) continue;

    let score = 0;
    const nonEmpty = rowCells.filter((c) => String(c ?? '').trim().length > 0);
    if (nonEmpty.length < 2) continue;

    for (const cell of nonEmpty) {
      const norm = String(cell).toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!norm) continue;
      if (headerKeywords.some((kw) => norm === kw || norm.includes(kw))) {
        score += 2;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestRowIdx = r;
    }
  }

  return XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
    range: bestRowIdx,
    defval: '',
  });
}

/**
 * Parse CSV or Excel sheet as Catalog
 */
export function parseCatalogFromSheetBuffer(buffer: Buffer, fileName: string): CatalogParseResult {
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const items: CatalogItem[] = [];

  for (const sheetName of workbook.SheetNames) {
    const worksheet = workbook.Sheets[sheetName];
    const rawRows = sheetToRowsSmartHeader(worksheet, [
      'description',
      'desc',
      'model',
      'ordercode',
      'orderno',
      'listprice',
      'price',
      'rating',
      'brand',
    ]);

    for (let i = 0; i < rawRows.length; i++) {
      const row = rawRows[i];

      const descKey = findColKey(
        row,
        ['description', 'productdescription', 'itemdescription', 'particulars', 'desc', 'details', 'title', 'itemname'],
        ['itemno', 'sno', 'slno', 'srno']
      );
      const modelKey = findColKey(row, ['model', 'type', 'productcode', 'partnumber', 'partno', 'catno', 'designation']);
      const orderKey = findColKey(row, ['ordercode', 'orderno', 'orderingcode', 'code', 'articleno', 'sku']);
      const priceKey = findColKey(row, ['listprice', 'lp', 'price', 'unitprice', 'mrp', 'rate']);
      const ratingKey = findColKey(row, ['rating', 'specification', 'spec', 'current', 'amps', 'poles']);
      const brandKey = findColKey(row, ['brand', 'manufacturer', 'make']);

      const description = descKey ? String(row[descKey]).trim() : '';
      const model = modelKey ? String(row[modelKey]).trim() : '';
      const orderCode = orderKey ? String(row[orderKey]).trim() : '';
      const rawPrice = priceKey ? row[priceKey] : 0;
      const rating = ratingKey ? String(row[ratingKey]).trim() : '';
      const brand = brandKey ? String(row[brandKey]).trim() : 'ABB';

      const listPrice = cleanPrice(rawPrice);

      // Skip empty rows
      if (!description && !model && !orderCode) continue;

      const specs = extractElectricalSpecs(`${model} ${description} ${rating}`);

      items.push({
        id: `cat-${items.length + 1}-${Date.now().toString(36)}`,
        orderCode: orderCode || model || `ITEM-${items.length + 1}`,
        model: model || orderCode || description.slice(0, 30),
        description: description || model || orderCode,
        rating: rating || [specs.amperes, specs.poles, specs.breakingCapacity].filter(Boolean).join(', ') || '-',
        brand: brand || specs.brand || 'ABB',
        listPrice,
        category: specs.modelCode || 'Switchgear',
        poles: specs.poles,
        currentRating: specs.amperes,
        breakingCapacity: specs.breakingCapacity,
        rawText: JSON.stringify(row),
      });
    }

    if (items.length > 0) break;
  }

  return {
    items,
    totalParsed: items.length,
    sourceType: fileName.endsWith('.csv') ? 'csv' : 'json',
    fileName,
    warnings: items.length === 0 ? ['No product rows could be recognized in the sheet. Please verify column headers.'] : [],
  };
}

/**
 * Heuristic Parser for raw PDF text from Manufacturer Price Lists (e.g. ABB, Schneider)
 */
export function parseCatalogFromPdfText(pdfText: string, fileName: string): CatalogParseResult {
  const lines = pdfText.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);
  const items: CatalogItem[] = [];
  const warnings: string[] = [];

  let currentCategory = 'Switchgear';

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Detect section header
    if (/(?:moulded case|mccb|miniature circuit|mcb|switch disconnector|contactor|surge)/i.test(line) && line.length < 60) {
      currentCategory = line;
      continue;
    }

    // Pattern for ABB typical order codes: 1SDA..., 2CDS..., 1SCA..., 1SBL..., 2CTB...
    const abbCodeMatch = line.match(/\b([12][A-Z]{3}\d{6}R\d{1,4})\b/i);
    // Pattern for typical price at end or within line: e.g. 51,800, 3,850.00, PKR 51800, Rs. 51,800/-
    const priceMatch = line.match(/(?:(?:PKR|RS\.?|USD|AED|SAR|\$|€)?\s*)([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{2})?|\d{3,8})(?:\s*\/-)?\b/i);

    if (abbCodeMatch || (priceMatch && line.length > 20)) {
      const orderCode = abbCodeMatch ? abbCodeMatch[1].toUpperCase() : '';
      const listPrice = priceMatch ? cleanPrice(priceMatch[1]) : 0;

      // Clean out price and order code to extract model/description
      let cleanLine = line;
      if (abbCodeMatch) cleanLine = cleanLine.replace(abbCodeMatch[0], ' ');
      if (priceMatch) cleanLine = cleanLine.replace(priceMatch[0], ' ');
      cleanLine = cleanLine.replace(/\s+/g, ' ').trim();

      // Extract model code if available (e.g., A1N 125, S201-C16)
      const modelMatch = cleanLine.match(/\b([A-Z]{1,3}\d{1,2}[A-Z]?(?:[- ][A-Z0-9]{2,10})*)\b/i);
      const model = modelMatch ? modelMatch[0] : cleanLine.slice(0, 30);

      const specs = extractElectricalSpecs(line);

      items.push({
        id: `pdf-${items.length + 1}-${Date.now().toString(36)}`,
        orderCode: orderCode || model || `ABB-${items.length + 1}`,
        model: model,
        description: cleanLine || `ABB Product ${orderCode}`,
        rating: [specs.amperes, specs.poles, specs.breakingCapacity].filter(Boolean).join(', ') || '-',
        brand: 'ABB',
        listPrice,
        category: currentCategory,
        poles: specs.poles,
        currentRating: specs.amperes,
        breakingCapacity: specs.breakingCapacity,
        rawText: line,
      });
    }
  }

  if (items.length === 0) {
    warnings.push(
      'Could not extract structured table rows from this PDF layout. You can upload the pre-converted CSV/Excel fallback or use our pre-loaded catalog.'
    );
  }

  return {
    items,
    totalParsed: items.length,
    sourceType: 'pdf',
    fileName,
    warnings,
  };
}

/**
 * Parse Client Requirements from Excel or CSV (supports multi-sheet & offset header rows)
 */
export function parseRequirementsFromSheetBuffer(buffer: Buffer): ClientRequirement[] {
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const requirements: ClientRequirement[] = [];

  for (const sheetName of workbook.SheetNames) {
    const worksheet = workbook.Sheets[sheetName];
    const rawRows = sheetToRowsSmartHeader(worksheet, [
      'description',
      'particulars',
      'itemdescription',
      'materialdescription',
      'product',
      'equipment',
      'rating',
      'spec',
      'amps',
      'capacity',
      'brand',
      'make',
      'dis',
      'discount',
      'qty',
      'quantity',
      'nos',
    ]);

    for (let i = 0; i < rawRows.length; i++) {
      const row = rawRows[i];

      const descKey = findColKey(
        row,
        [
          'description',
          'itemdescription',
          'materialdescription',
          'productdescription',
          'particulars',
          'equipment',
          'product',
          'details',
          'desc',
          'itemname',
          'item',
        ],
        ['itemno', 'sno', 'slno', 'srno', 'serial', 'itemid']
      );
      const modelKey = findColKey(row, ['model', 'partno', 'partnumber', 'ordercode', 'code', 'catno']);
      const ratingKey = findColKey(row, ['rating', 'specification', 'specs', 'spec', 'current', 'amps', 'capacity', 'amp', 'size']);
      const brandKey = findColKey(row, ['brand', 'make', 'manufacturer', 'oem', 'mfr']);
      const disKey = findColKey(row, ['dis', 'disc', 'discount', 'discount%', 'dis%', 'disc%']);
      const qtyKey = findColKey(row, ['qty', 'quantity', 'nos', 'units', 'pcs', 'count']);

      const rawDesc = descKey ? String(row[descKey]).trim() : '';
      const rawModel = modelKey ? String(row[modelKey]).trim() : '';
      const description =
        rawDesc && rawModel && !rawDesc.toLowerCase().includes(rawModel.toLowerCase())
          ? `${rawDesc} (${rawModel})`
          : rawDesc || rawModel;

      const rating = ratingKey ? String(row[ratingKey]).trim() : '';
      const rawBrand = brandKey ? String(row[brandKey]).trim() : '';
      const rawQtyStr = qtyKey ? String(row[qtyKey]).trim() : '';

      let discount = 0;
      if (disKey) {
        const rawDisVal = row[disKey];
        const parsedDis = cleanPrice(String(rawDisVal).replace('%', ''));
        // If Excel stored 40% as decimal 0.4, convert to 40
        discount =
          typeof rawDisVal === 'number' && parsedDis > 0 && parsedDis < 1
            ? Math.round(parsedDis * 10000) / 100
            : parsedDis;
      }

      if (!description && !rating) continue;
      // Skip subtotal/total footer rows
      if (/^(?:total|sub\s*total|grand\s*total)$/i.test(description)) continue;

      // Detect Section Heading rows (e.g., "INCOMING", "OUTGOING", "BUSBAR", "METERING")
      // Usually have a label in Description, no Rating, no Qty (or empty Brand + Qty)
      const isSectionKeyword =
        /^(?:incoming|outgoing|incomer|incomings?|outgoings?|incoming\s*section|outgoing\s*section|incoming\s*feeders?|outgoing\s*feeders?|main\s*incoming|sub\s*outgoing|bus\s*bar|busbar|metering|metering\s*&\s*indication|control\s*section|capacitor\s*bank|pfi\s*section|changeover\s*section|panel\s*accessories)$/i.test(
          description
        );
      const isHeading =
        (!rating && !rawQtyStr && !rawBrand) ||
        (isSectionKeyword && !rating && (!rawQtyStr || rawQtyStr === '0'));

      const parsedQty = qtyKey ? cleanPrice(row[qtyKey]) : 0;
      const itemIndex = isHeading
        ? 0
        : requirements.filter((r) => !r.isHeading).length + 1;

      requirements.push({
        id: `req-${requirements.length + 1}-${Date.now().toString(36)}`,
        itemNo: itemIndex,
        description,
        rating,
        brand: isHeading ? '' : rawBrand || 'ABB',
        discount: isHeading ? 0 : discount,
        qty: isHeading ? 0 : parsedQty || 1,
        isHeading,
      });
    }

    if (requirements.length > 0) break;
  }

  return requirements;
}
