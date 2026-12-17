'use client';

import { CatalogItem, CatalogParseResult } from '@/types';
import { extractCatalogItemsFromPageItems, PdfTextItem } from './pdfSpatialCore';

/**
 * Parse manufacturer PDF catalogs directly in the user's browser using pdfjs-dist.
 * Completely bypasses Vercel's 4.5 MB serverless request payload limit so 6MB-50MB PDFs work reliably.
 */
export async function parsePdfCatalogInBrowser(
  file: File,
  onProgress?: (currentPage: number, totalPages: number) => void
): Promise<CatalogParseResult> {
  const mod = (await import('pdfjs-dist')) as unknown as {
    default?: typeof import('pdfjs-dist');
    getDocument?: typeof import('pdfjs-dist')['getDocument'];
  } & typeof import('pdfjs-dist');
  const pdfjsLib = typeof mod.getDocument === 'function' ? mod : mod.default || mod;
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.js';

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdfDoc = await loadingTask.promise;

  const totalPages = pdfDoc.numPages;
  const extractedItems: CatalogItem[] = [];

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    if (onProgress) onProgress(pageNum, totalPages);

    const page = await pdfDoc.getPage(pageNum);
    const textContent = await page.getTextContent();

    const rawItems: PdfTextItem[] = (textContent.items as Array<{
      str?: string;
      transform?: number[];
      width?: number;
      height?: number;
    }>)
      .filter((it) => it && typeof it.str === 'string' && Array.isArray(it.transform))
      .map((it) => ({
        str: String(it.str || '').trim(),
        x: Math.round(it.transform![4] * 10) / 10,
        y: Math.round(it.transform![5] * 10) / 10,
        w: Math.round((it.width || 0) * 10) / 10,
        h: Math.round((it.height || 0) * 10) / 10,
      }))
      .filter((it) => it.str.length > 0);

    const pageItems = extractCatalogItemsFromPageItems(rawItems, pageNum, extractedItems.length);
    extractedItems.push(...pageItems);
  }

  // Fallback for non-ABB / simple text-line PDFs if spatial table extraction returned 0 items
  if (extractedItems.length === 0) {
    const warnings = [
      'No structured ABB-style price list tables were detected in this PDF. Try uploading a CSV/Excel export of the price list, or check that the PDF contains selectable text (not scanned images).',
    ];
    return {
      items: [],
      totalParsed: 0,
      sourceType: 'pdf',
      fileName: file.name,
      warnings,
    };
  }

  return {
    items: extractedItems,
    totalParsed: extractedItems.length,
    sourceType: 'pdf',
    fileName: file.name,
    warnings: [],
  };
}
