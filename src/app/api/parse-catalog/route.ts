import { NextRequest, NextResponse } from 'next/server';
import pdfParse from 'pdf-parse';
import { parseCatalogFromPdfText, parseCatalogFromSheetBuffer } from '@/lib/catalogParser';
import { parseSpatialPdfCatalog } from '@/lib/pdfSpatialParser';
import { SAMPLE_ABB_CATALOG } from '@/lib/sampleData';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const isSample = formData.get('isSample') === 'true';

    if (isSample) {
      return NextResponse.json({
        success: true,
        items: SAMPLE_ABB_CATALOG,
        totalParsed: SAMPLE_ABB_CATALOG.length,
        sourceType: 'sample',
        fileName: 'ABB-Price-List-2024-Official-Sample.json',
        warnings: [],
      });
    }

    if (!file) {
      return NextResponse.json({ success: false, error: 'No file uploaded' }, { status: 400 });
    }

    const fileName = file.name || 'catalog';
    const buffer = Buffer.from(await file.arrayBuffer());

    if (fileName.toLowerCase().endsWith('.pdf')) {
      try {
        // Use spatial coordinate-based table parser first for accurate multi-column PDF catalogs
        const spatialResult = await parseSpatialPdfCatalog(buffer, fileName);
        if (spatialResult.totalParsed > 0) {
          return NextResponse.json({
            success: true,
            ...spatialResult,
          });
        }

        // Fallback to line-based parser for non-tabular PDFs
        const pdfData = await pdfParse(buffer);
        const result = parseCatalogFromPdfText(pdfData.text, fileName);
        return NextResponse.json({
          success: true,
          ...result,
        });
      } catch (pdfErr) {
        console.error('PDF parsing error:', pdfErr);
        return NextResponse.json(
          {
            success: false,
            error: 'Failed to extract text from this PDF. Please try a CSV or Excel export of the price list.',
          },
          { status: 422 }
        );
      }
    } else if (
      fileName.toLowerCase().endsWith('.csv') ||
      fileName.toLowerCase().endsWith('.xlsx') ||
      fileName.toLowerCase().endsWith('.xls')
    ) {
      const result = parseCatalogFromSheetBuffer(buffer, fileName);
      return NextResponse.json({
        success: true,
        ...result,
      });
    } else if (fileName.toLowerCase().endsWith('.json')) {
      const text = buffer.toString('utf-8');
      const parsed = JSON.parse(text);
      const items = Array.isArray(parsed) ? parsed : parsed.items || [];
      return NextResponse.json({
        success: true,
        items,
        totalParsed: items.length,
        sourceType: 'json',
        fileName,
        warnings: [],
      });
    } else {
      return NextResponse.json(
        {
          success: false,
          error: 'Unsupported file type. Please upload a PDF, CSV, Excel (.xlsx), or JSON catalog file.',
        },
        { status: 400 }
      );
    }
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json({ success: false, error: errorMsg }, { status: 500 });
  }
}
