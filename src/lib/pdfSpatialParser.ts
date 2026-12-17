import pdfParse from 'pdf-parse';
import { CatalogItem, CatalogParseResult } from '@/types';

interface PdfTextItem {
  str: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface PdfRow {
  y: number;
  items: PdfTextItem[];
}

// Known ABB and standard industrial order code patterns
const ABB_CODE_REGEX = /\b([123][A-Z0-9]{3}\d{6}[A-Z0-9]{1,5}(?:-[A-Z0-9]+)?)\b/i;

function parsePriceNumber(str: string): number | null {
  const s = str.trim();
  if (!s) return null;
  if (/on\s*request/i.test(s)) return 0;
  // Match formatted PKR numbers like 3,000 or 1,020,000 or 475 or 665.00
  const m = s.match(/^(?:PKR|Rs\.?)?\s*([0-9]{1,3}(?:,[0-9]{3})+|[0-9]{3,7})(?:\.[0-9]{1,2})?(?:\s*\/-)?$/i);
  if (!m) return null;
  const num = parseFloat(m[1].replace(/,/g, ''));
  return isNaN(num) ? null : num;
}

function clusterItemsIntoRows(items: PdfTextItem[], yTolerance = 3.5): PdfRow[] {
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const rows: PdfRow[] = [];
  let currentRow: PdfTextItem[] = [];
  let currentY: number | null = null;

  for (const it of sorted) {
    if (currentY === null || Math.abs(it.y - currentY) <= yTolerance) {
      currentRow.push(it);
      if (currentY === null) currentY = it.y;
    } else {
      currentRow.sort((a, b) => a.x - b.x);
      rows.push({ y: currentY, items: currentRow });
      currentRow = [it];
      currentY = it.y;
    }
  }
  if (currentRow.length > 0 && currentY !== null) {
    currentRow.sort((a, b) => a.x - b.x);
    rows.push({ y: currentY, items: currentRow });
  }
  return rows;
}

function joinCellTokens(tokens: PdfTextItem[]): string {
  if (tokens.length === 0) return '';
  const sorted = [...tokens].sort((a, b) => a.x - b.x);
  let out = sorted[0].str;
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    const gap = curr.x - (prev.x + prev.w);
    if (gap < 1.2 && /^\d+$/.test(prev.str) && /^\d+$/.test(curr.str)) {
      out += curr.str;
    } else {
      out += ' ' + curr.str;
    }
  }
  return out.replace(/\s+/g, ' ').trim();
}

function detectCategoryFromHeader(headerText: string): string {
  const h = headerText.toUpperCase();
  if (/MINIATURE\s*CIRCUIT\s*BREAKER|\bMCB\b/.test(h)) return 'MCB';
  if (/RESIDUAL\s*CURRENT|\bRCCB\b/.test(h)) return 'RCCB';
  if (/MOULDED\s*CASE|\bMCCB\b/.test(h)) return 'MCCB';
  if (/AIR\s*CIRCUIT|\bACB\b/.test(h)) return 'ACB';
  if (/FORMULA\s*ACCESSORIES|XT\s*ACCESSORIES|EMAX\s*2\s*ACCESSORIES/.test(h)) return 'Breaker Accessories';
  if (/THERMAL\s*OVERLOAD|TOL\b/.test(h)) return 'Thermal Overload Relay';
  if (/AUXILIARY\s*CONTACTS/.test(h)) return 'Contactor Accessories';
  if (/CONTACTOR\s*RELAYS|\bNF\b/.test(h)) return 'Contactor Relay';
  if (/CONTACTOR/.test(h)) return 'Contactor';
  if (/MANUAL\s*MOTOR\s*STARTER/.test(h)) return 'Manual Motor Starter';
  if (/PILOT\s*DEVICES/.test(h)) return 'Pilot Devices';
  if (/POWER\s*METER/.test(h)) return 'Power Meter';
  if (/ENERGY\s*ANALYZER/.test(h)) return 'Energy Analyzer';
  if (/PFI\s*RELAY/.test(h)) return 'PFI Relay';
  if (/PLUGGABLE\s*RELAYS/.test(h)) return 'Pluggable Relays';
  if (/SWITCHES\s*&\s*SOCKETS|INORA/.test(h)) return 'Switches & Sockets';
  if (/SOFT\s*STARTERS/.test(h)) return 'Soft Starter';
  if (/VFD|VARIABLE\s*FREQUENCY|VERIABLE\s*FREQUENCY|DRIVES|ACS\s*\d{3}/.test(h)) return 'VFD / Drive';
  if (/SWITCH\s*DISCONNECTOR|LOAD\s*BREAK/.test(h)) return 'Switch Disconnector';
  if (/CHANGEOVER/.test(h)) return 'Changeover Switch';
  return 'Switchgear';
}

function cleanSectionTitle(raw: string): string {
  return raw
    .replace(/\bTRADE\s*LINKS\b|\bABB\b|PRICE\s*LIST\s*\d{4}|wef\s*[\d.]+/gi, '')
    .replace(/M\s*A\s*D\s*E\s+I\s*N\s+[A-Z\s/]+/gi, '')
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function parseSpatialPdfCatalog(
  buffer: Buffer,
  fileName: string
): Promise<CatalogParseResult> {
  const extractedItems: CatalogItem[] = [];
  let pageNum = 0;

  const pagerender = (pageData: any): Promise<string> => {
    pageNum++;
    const thisPage = pageNum;

    return pageData.getTextContent().then((textContent: any) => {
      const rawItems: PdfTextItem[] = textContent.items
        .map((it: any) => ({
          str: String(it.str || '').trim(),
          x: Math.round(it.transform[4] * 10) / 10,
          y: Math.round(it.transform[5] * 10) / 10,
          w: Math.round((it.width || 0) * 10) / 10,
          h: Math.round((it.height || 0) * 10) / 10,
        }))
        .filter((it: PdfTextItem) => it.str.length > 0);

      // Filter out repeating header/footer noise
      const items = rawItems.filter((it) => it.y > 18 && it.y < 755);
      const rows = clusterItemsIntoRows(items, 3.5);

      // Skip TOC / Intro / Overview pages (no "Order Code" header anywhere on page)
      const hasOrderCodeHeader = rows.some((r) =>
        /order\s*code/i.test(joinCellTokens(r.items))
      );
      if (!hasOrderCodeHeader) {
        return '';
      }

      // Extract page title / section header (top items Y between 640 and 740)
      const topRows = rows.filter((r) => r.y >= 640 && r.y <= 735);
      const rawSectionTitle = cleanSectionTitle(topRows.map((r) => joinCellTokens(r.items)).join(' '));
      const category = detectCategoryFromHeader(rawSectionTitle);

      // Header context from page title
      let pageDefaultPoles = '';
      if (/3\s*-\s*POLE|3\s*POLE|\b3P\b|\b3-P\b/i.test(rawSectionTitle)) pageDefaultPoles = '3P';
      else if (/4\s*-\s*POLE|4\s*POLE|\b4P\b|\b4-P\b/i.test(rawSectionTitle)) pageDefaultPoles = '4P';
      else if (/2\s*-\s*POLE|2\s*POLE|\b2P\b|\b2-P\b/i.test(rawSectionTitle)) pageDefaultPoles = '2P';
      else if (/1\s*-\s*POLE|1\s*POLE|\b1P\b|\b1-P\b/i.test(rawSectionTitle)) pageDefaultPoles = '1P';

      let pageDefaultBreaking = '';
      const headerKAMatches = rawSectionTitle.match(/\b(\d+)\s*kA\b/gi);
      if (headerKAMatches && headerKAMatches.length === 1) {
        pageDefaultBreaking = headerKAMatches[0].replace(/\s+/g, '');
      }

      // Locate table header anchors (lines containing "Order Code")
      const headerRowIndices: number[] = [];
      for (let idx = 0; idx < rows.length; idx++) {
        const lineStr = joinCellTokens(rows[idx].items);
        if (/order\s*code/i.test(lineStr)) {
          headerRowIndices.push(idx);
        }
      }

      for (let hIdx = 0; hIdx < headerRowIndices.length; hIdx++) {
        const anchorIdx = headerRowIndices[hIdx];
        const anchorY = rows[anchorIdx].y;

        // Collect multi-line column headers within +/- 15pt vertically
        const headerItems: PdfTextItem[] = [];
        for (let i = Math.max(0, anchorIdx - 3); i <= Math.min(rows.length - 1, anchorIdx + 3); i++) {
          if (Math.abs(rows[i].y - anchorY) <= 15) {
            const txt = joinCellTokens(rows[i].items);
            if (ABB_CODE_REGEX.test(txt)) continue;
            headerItems.push(...rows[i].items);
          }
        }

        const headerFullText = joinCellTokens(headerItems);
        const orderCodeHeader = headerItems.find((it) => /order\s*code/i.test(it.str));
        const priceHeader = headerItems.find((it) => /list\s*price|\(pkr\)/i.test(it.str));
        const modelHeader = headerItems.find((it) => /^model$/i.test(it.str.trim()));
        const handleHeader = headerItems.find((it) => /direct|handle\s*options/i.test(it.str));

        const orderCodeX = orderCodeHeader ? orderCodeHeader.x : 307;
        const priceX = priceHeader ? priceHeader.x : handleHeader ? handleHeader.x : 491;
        const modelX = modelHeader ? modelHeader.x : orderCodeX > 350 ? -1 : 415;
        const hasModelBeforeCode = modelHeader !== undefined && modelHeader.x < orderCodeX;

        // Table-specific default poles (important on Page 21 where 3P & 4P tables are stacked)
        let tableDefaultPoles = pageDefaultPoles;
        const headerPoleInline = headerFullText.match(/\b([1234])\s*P\b/i);
        if (headerPoleInline) {
          tableDefaultPoles = `${headerPoleInline[1]}P`;
        }

        const dataStartY = anchorY - 12;
        const nextHeaderAnchorY =
          hIdx + 1 < headerRowIndices.length ? rows[headerRowIndices[hIdx + 1]].y + 20 : 18;

        const tableRows = rows.filter((r) => r.y <= dataStartY && r.y >= nextHeaderAnchorY);

        interface ProductAnchor {
          y: number;
          orderCode: string;
          codeX: number;
          inlineModelSuffix: string;
          inlineDetailPrefix: string;
          price: number;
          isOnRequest: boolean;
          items: PdfTextItem[];
        }

        const anchors: ProductAnchor[] = [];
        let hasTableOnRequest = !priceHeader;
        let stopY = nextHeaderAnchorY;

        for (let rIdx = 0; rIdx < tableRows.length; rIdx++) {
          const r = tableRows[rIdx];
          const fullRowText = joinCellTokens(r.items);

          if (/on\s*request/i.test(fullRowText) && r.items.some((it) => it.x >= priceX - 30 && /on\s*request/i.test(it.str))) {
            hasTableOnRequest = true;
          }

          // Stop parsing if we hit footnotes or spec blocks (e.g., M1M 20 / M4M 20 / RVC bottom spec table)
          if (
            /^(?:NOTE:|Accessories are also|Price and availability|Recommended accessories|Available Voltages|Available Types|Parameters\b|Mounting\b|Dimensions\b|IP Rating\b|Accuracy Class\b)/i.test(
              fullRowText
            )
          ) {
            stopY = r.y + 2;
            break;
          }

          let codeToken: PdfTextItem | undefined;
          let matchedCode = '';
          let inlineModelSuffix = '';
          let inlineDetailPrefix = '';

          for (const it of r.items) {
            const abbMatch = it.str.match(ABB_CODE_REGEX);
            if (abbMatch) {
              codeToken = it;
              matchedCode = abbMatch[1].toUpperCase();
              const idxInStr = it.str.indexOf(abbMatch[0]);
              const before = it.str.slice(0, idxInStr).trim();
              const after = it.str.slice(idxInStr + abbMatch[0].length).trim();
              if (before) inlineDetailPrefix = before;
              if (after) inlineModelSuffix = after;
              break;
            }
          }

          // Page 41 RVC uses '0' under Order Code column
          if (!codeToken) {
            const zeroToken = r.items.find(
              (it) => it.str === '0' && Math.abs(it.x - orderCodeX) <= 45
            );
            if (zeroToken && r.items.some((it) => it.x >= priceX - 30 && parsePriceNumber(it.str) !== null)) {
              codeToken = zeroToken;
              matchedCode = 'N/A';
            }
          }

          if (!codeToken) continue;

          let price = 0;
          let isOnRequest = false;
          if (priceHeader) {
            for (const it of r.items) {
              if (it.x >= priceX - 30) {
                if (/on\s*request/i.test(it.str)) {
                  isOnRequest = true;
                  price = 0;
                } else {
                  const parsed = parsePriceNumber(it.str);
                  if (parsed !== null) {
                    price = parsed;
                  }
                }
              }
            }
          }

          anchors.push({
            y: r.y,
            orderCode: matchedCode,
            codeX: codeToken.x,
            inlineModelSuffix,
            inlineDetailPrefix,
            price,
            isOnRequest,
            items: r.items,
          });
        }

        if (anchors.length === 0) continue;

        const minAnchorY = Math.max(stopY, anchors[anchors.length - 1].y - 16);
        const maxAnchorY = Math.min(dataStartY, anchors[0].y + 16);
        const validTableRows = tableRows.filter((r) => r.y <= maxAnchorY && r.y >= minAnchorY);

        for (let aIdx = 0; aIdx < anchors.length; aIdx++) {
          const anchor = anchors[aIdx];
          const prevAnchorY = aIdx > 0 ? anchors[aIdx - 1].y : anchor.y + 24;
          const nextAnchorY = aIdx + 1 < anchors.length ? anchors[aIdx + 1].y : anchor.y - 24;

          const sameRowTokens = anchor.items;
          const upperBound = (anchor.y + prevAnchorY) / 2;
          const lowerBound = (anchor.y + nextAnchorY) / 2;

          // 1. Model extraction
          let model = anchor.inlineModelSuffix;

          if (!model && hasModelBeforeCode) {
            // ACB layout: Model column is to the LEFT of Order Code (often vertically centered between 2 rows)
            const sameRowModel = sameRowTokens.filter(
              (it) => it.x >= modelX - 35 && it.x < orderCodeX - 15 && !ABB_CODE_REGEX.test(it.str)
            );
            if (sameRowModel.length > 0) {
              model = joinCellTokens(sameRowModel);
            } else {
              let bestDist = 20;
              let bestModel = '';
              for (const r of validTableRows) {
                const dist = Math.abs(r.y - anchor.y);
                if (dist < bestDist) {
                  const cand = r.items.filter(
                    (it) => it.x >= modelX - 35 && it.x < orderCodeX - 15 && !ABB_CODE_REGEX.test(it.str)
                  );
                  if (cand.length > 0) {
                    bestDist = dist;
                    bestModel = joinCellTokens(cand);
                  }
                }
              }
              model = bestModel;
            }
          } else if (!model && modelX !== -1) {
            // Standard layout: Model column is to the RIGHT of Order Code, strictly before Price/Handle column
            const modelMinX = Math.max(orderCodeX + 45, modelX - 65);
            const modelMaxX = priceHeader ? priceX - 15 : handleHeader ? handleHeader.x - 10 : 490;
            const sameRowModelTokens = sameRowTokens.filter(
              (it) =>
                it.x >= modelMinX &&
                it.x < modelMaxX &&
                !ABB_CODE_REGEX.test(it.str) &&
                !/on\s*request/i.test(it.str)
            );
            if (sameRowModelTokens.length > 0) {
              model = joinCellTokens(sameRowModelTokens);
            }
          }

          // Trip Unit (to the right of Order Code on ACB / XT pages)
          let tripUnit = '';
          const tripHeader = headerItems.find((it) => /trip/i.test(it.str));
          if (tripHeader) {
            if (hasModelBeforeCode) {
              // ACB: Trip unit is to the right of Order Code (e.g. Dip Switch / Touch Screen)
              const tTokens = sameRowTokens.filter(
                (it) => it.x >= tripHeader.x - 30 && it.x < priceX - 15
              );
              if (tTokens.length > 0) tripUnit = joinCellTokens(tTokens);
            } else {
              // XT: Trip unit is to the left of Order Code (e.g. Thermal / Electronic)
              let bestTDist = 120;
              for (const r of validTableRows) {
                const tTokens = r.items.filter((it) => Math.abs(it.x - tripHeader.x) <= 30);
                if (tTokens.length > 0) {
                  const dist = Math.abs(r.y - anchor.y);
                  if (dist < bestTDist) {
                    bestTDist = dist;
                    tripUnit = joinCellTokens(tTokens);
                  }
                }
              }
            }
          }

          // 2. Left-side specs/details
          const leftMaxX = hasModelBeforeCode ? modelX - 35 : Math.min(orderCodeX - 15, anchor.codeX - 4);
          const leftSameRow = sameRowTokens.filter(
            (it) => it.x < leftMaxX && !ABB_CODE_REGEX.test(it.str) && it.str !== anchor.orderCode
          );
          const leftText = [joinCellTokens(leftSameRow), anchor.inlineDetailPrefix]
            .filter(Boolean)
            .join(' ')
            .trim();

          // Merged context rows (multi-line descriptions on Accessories / Switches & Sockets pages)
          const mergedContextRows = validTableRows.filter(
            (r) =>
              r.y !== anchor.y &&
              r.y <= upperBound + 2 &&
              r.y >= lowerBound - 2 &&
              !r.items.some((it) => ABB_CODE_REGEX.test(it.str)) &&
              !r.items.some((it) => /^(?:Mounting|Dimensions|IP Rating|Accuracy|Standard|Parameters)/i.test(it.str))
          );

          const extraDescParts: string[] = [];
          for (const mr of mergedContextRows) {
            const mrLeft = mr.items.filter((it) => it.x < leftMaxX);
            if (mrLeft.length > 0) {
              const txt = joinCellTokens(mrLeft);
              // Ignore standalone merged pole/kA/model numbers already resolved via nearest-Y
              if (txt && !/^abb$/i.test(txt) && !/^$/.test(txt) && !/^\d{1,4}$/.test(txt)) {
                extraDescParts.push(txt);
              }
            }
          }

          // 3. Nearest merged Poles & Breaking Capacity
          let itemPoles = tableDefaultPoles;
          let itemBreaking = pageDefaultBreaking;

          const polesHeader = headerItems.find((it) => /pole/i.test(it.str));
          if (polesHeader) {
            let bestPoleDist = 120;
            for (const r of validTableRows) {
              const poleTokens = r.items.filter((it) => Math.abs(it.x - polesHeader.x) <= 22);
              if (poleTokens.length > 0) {
                const pStr = joinCellTokens(poleTokens);
                const pm = pStr.match(/^([1234])(?:\s*P)?$/i);
                if (pm) {
                  const dist = Math.abs(r.y - anchor.y);
                  if (dist < bestPoleDist) {
                    bestPoleDist = dist;
                    itemPoles = `${pm[1]}P`;
                  }
                }
              }
            }
          }

          const breakHeader = headerItems.find((it) => /breaking|capacity|icu/i.test(it.str));
          if (breakHeader) {
            let bestBreakDist = 120;
            for (const r of validTableRows) {
              const bTokens = r.items.filter((it) => Math.abs(it.x - breakHeader.x) <= 30);
              if (bTokens.length > 0) {
                const bStr = joinCellTokens(bTokens);
                const bm = bStr.match(/^(\d+)\s*(?:kA)?$/i);
                if (bm) {
                  const dist = Math.abs(r.y - anchor.y);
                  if (dist < bestBreakDist) {
                    bestBreakDist = dist;
                    itemBreaking = `${bm[1]}kA`;
                  }
                }
              }
            }
          }

          // 4. Current / Ampere / Rating Extraction
          let currentRating = '';
          const ratingHeader = headerItems.find((it) => /^(?:rating|\(a\))$/i.test(it.str.trim()));
          if (ratingHeader) {
            const rTokens = sameRowTokens.filter((it) => Math.abs(it.x - ratingHeader.x) <= 28);
            if (rTokens.length > 0) {
              const rStr = joinCellTokens(rTokens);
              const rm = rStr.match(/^(\d+(?:\.\d+)?)\s*A?$/i);
              if (rm) currentRating = `${rm[1]}A`;
            }
          }

          // For ACB where Rating is centered alongside Model
          if (!currentRating && hasModelBeforeCode) {
            const acbAmp = model.match(/\b(\d{3,4})\b/);
            if (acbAmp) currentRating = `${acbAmp[1]}A`;
          }

          // For Contactors (first column AC-3 Amps)
          if (!currentRating && category === 'Contactor') {
            const ac3Tokens = sameRowTokens.filter((it) => it.x >= 50 && it.x <= 75);
            if (ac3Tokens.length > 0) {
              const ac3 = joinCellTokens(ac3Tokens).match(/^(\d+(?:\.\d+)?)$/);
              if (ac3) currentRating = `${ac3[1]}A AC-3`;
            }
          }

          // For Manual Motor Starters / Thermal Overload Relays ("Setting Range (A)" or "Range in Amps")
          if (!currentRating && (category === 'Manual Motor Starter' || category === 'Thermal Overload Relay')) {
            const rangeHeader = headerItems.find((it) => /setting\s*range|range\s*in\s*amps/i.test(it.str));
            if (rangeHeader) {
              const rngTokens = sameRowTokens.filter((it) => Math.abs(it.x - rangeHeader.x) <= 45);
              if (rngTokens.length > 0) currentRating = `${joinCellTokens(rngTokens)} A`;
            }
          }

          // For Soft Starters & VFDs (kW & ie A)
          if (!currentRating && (category === 'Soft Starter' || category === 'VFD / Drive')) {
            const kwMatch = leftText.match(/^(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)/);
            if (kwMatch) currentRating = `${kwMatch[1]} kW / ${kwMatch[2]}A`;
          }

          // Fallback ampere regex from leftText / model
          if (!currentRating) {
            const ampMatch =
              leftText.match(/\b(\d+(?:\.\d+)?)\s*(?:A|Amps)\b/i) ||
              model.match(/\b(\d+(?:\.\d+)?)\s*(?:A|Amps)\b/i) ||
              model.match(/-C\s*(\d+)\b/i);
            if (ampMatch) currentRating = `${ampMatch[1]}A`;
          }

          // Assemble final Model
          let finalModel = model.replace(/\s+/g, ' ').trim();
          if (tripUnit && hasModelBeforeCode && finalModel && !finalModel.toLowerCase().includes(tripUnit.toLowerCase())) {
            finalModel = `${finalModel} (${tripUnit})`;
          }

          const isAccessoryTableWithoutModel = modelX === -1 || Math.abs(orderCodeX - 403) < 20;
          if (!finalModel && isAccessoryTableWithoutModel) {
            const combined = [extraDescParts.join(' '), leftText].filter(Boolean).join(' - ').trim();
            finalModel = combined ? combined.slice(0, 80) : anchor.orderCode;
          }

          if (!finalModel) {
            finalModel = anchor.orderCode;
          }

          // Assemble clean, accurate Description
          const cleanLeftDesc =
            /^\d+$/.test(leftText) || leftText === anchor.orderCode ? '' : leftText;

          const descParts = [
            rawSectionTitle,
            extraDescParts.length > 0 ? extraDescParts.join(' ') : '',
            cleanLeftDesc,
            tripUnit && !hasModelBeforeCode ? `Trip: ${tripUnit}` : '',
          ].filter(Boolean);

          let finalDescription = descParts.join(' | ').replace(/\s+/g, ' ').trim();
          if (hasTableOnRequest || anchor.isOnRequest) {
            finalDescription = `${finalDescription} [Price On Request]`;
          }

          const ratingStr =
            [currentRating, itemPoles, itemBreaking].filter(Boolean).join(', ') ||
            (cleanLeftDesc && cleanLeftDesc.length <= 35 ? cleanLeftDesc : '-');

          extractedItems.push({
            id: `pdf-p${thisPage}-${extractedItems.length + 1}`,
            orderCode: anchor.orderCode === 'N/A' ? finalModel : anchor.orderCode,
            model: finalModel,
            description: finalDescription || `${category} ${finalModel}`,
            rating: ratingStr,
            brand: 'ABB',
            listPrice: anchor.price,
            category,
            poles: itemPoles || undefined,
            currentRating: currentRating || undefined,
            breakingCapacity: itemBreaking || undefined,
          });
        }
      }

      return '';
    });
  };

  await pdfParse(buffer, { pagerender });

  const warnings: string[] = [];
  if (extractedItems.length === 0) {
    warnings.push(
      'No structured price list tables were detected in this PDF. Try uploading a CSV/Excel catalog instead.'
    );
  }

  return {
    items: extractedItems,
    totalParsed: extractedItems.length,
    sourceType: 'pdf',
    fileName,
    warnings,
  };
}
