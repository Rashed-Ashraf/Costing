import { NextRequest, NextResponse } from 'next/server';
import { parseRequirementsFromSheetBuffer } from '@/lib/catalogParser';
import { SAMPLE_CLIENT_REQUIREMENTS } from '@/lib/sampleData';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const isSample = formData.get('isSample') === 'true';

    if (isSample) {
      return NextResponse.json({
        success: true,
        requirements: SAMPLE_CLIENT_REQUIREMENTS,
        totalRows: SAMPLE_CLIENT_REQUIREMENTS.length,
        fileName: 'Sample-Client-BOM.xlsx',
      });
    }

    if (!file) {
      return NextResponse.json({ success: false, error: 'No file provided' }, { status: 400 });
    }

    const fileName = file.name || 'bom.xlsx';
    const lower = fileName.toLowerCase();
    if (!lower.endsWith('.xlsx') && !lower.endsWith('.xls') && !lower.endsWith('.csv')) {
      return NextResponse.json(
        {
          success: false,
          error: `Unsupported file "${fileName}". Please upload an Excel (.xlsx, .xls) or CSV (.csv) Client BOM file.`,
        },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const requirements = parseRequirementsFromSheetBuffer(buffer);

    if (requirements.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: `No BOM rows were detected in "${fileName}". Ensure the sheet has a column header like "Description", "Particulars", or "Model" along with "Qty" or "Rating".`,
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      success: true,
      requirements,
      totalRows: requirements.length,
      fileName,
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Failed to parse BOM file';
    return NextResponse.json({ success: false, error: errorMsg }, { status: 500 });
  }
}
