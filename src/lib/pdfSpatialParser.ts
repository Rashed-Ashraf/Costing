import pdfParse from 'pdf-parse';
import { CatalogItem, CatalogParseResult } from '@/types';
import { extractCatalogItemsFromPageItems, PdfTextItem } from './pdfSpatialCore';

export async function parseSpatialPdfCatalog(
  buffer: Buffer,
  fileName: string
): Promise<CatalogParseResult> {
  const extractedItems: CatalogItem[] = [];
  let pageNum = 0;

  const pagerender = (pageData: {
    getTextContent: () => Promise<{
      items: Array<{ str?: string; transform: number[]; width?: number; height?: number }>;
    }>;
  }): Promise<string> => {
    pageNum++;
    const thisPage = pageNum;

    return pageData.getTextContent().then((textContent) => {
      const rawItems: PdfTextItem[] = textContent.items
        .map((it) => ({
          str: String(it.str || '').trim(),
          x: Math.round(it.transform[4] * 10) / 10,
          y: Math.round(it.transform[5] * 10) / 10,
          w: Math.round((it.width || 0) * 10) / 10,
          h: Math.round((it.height || 0) * 10) / 10,
        }))
        .filter((it) => it.str.length > 0);

      const pageItems = extractCatalogItemsFromPageItems(rawItems, thisPage, extractedItems.length);
      extractedItems.push(...pageItems);
      return '';
    });
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await pdfParse(buffer, { pagerender: pagerender as any });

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
