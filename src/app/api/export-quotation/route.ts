import { NextRequest, NextResponse } from 'next/server';
import { generateDefaultQuotationWorkbook, injectDataIntoTemplate } from '@/lib/excelGenerator';
import { MatchedItem, QuotationMetadata } from '@/types';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const itemsJson = formData.get('items') as string | null;
    const metadataJson = formData.get('metadata') as string | null;
    const templateFile = formData.get('template') as File | null;

    if (!itemsJson) {
      return NextResponse.json({ success: false, error: 'No quotation items provided' }, { status: 400 });
    }

    const items: MatchedItem[] = JSON.parse(itemsJson);
    const metadata: QuotationMetadata = metadataJson
      ? JSON.parse(metadataJson)
      : {
          quotationNumber: `QT-${Date.now().toString().slice(-6)}`,
          date: new Date().toISOString().split('T')[0],
          clientName: 'Valued Client',
          projectName: 'Switchgear Quotation',
          preparedBy: 'Engineering Estimator',
          currency: 'PKR',
          notes: '',
        };

    let excelBuffer: Buffer;

    if (templateFile && templateFile.size > 0) {
      const templateBuffer = Buffer.from(await templateFile.arrayBuffer());
      excelBuffer = await injectDataIntoTemplate(templateBuffer, items, metadata);
    } else {
      excelBuffer = await generateDefaultQuotationWorkbook(items, metadata);
    }

    const filename = `Quotation_${metadata.quotationNumber.replace(/[^a-z0-9_-]/gi, '_')}.xlsx`;

    return new NextResponse(new Uint8Array(excelBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': excelBuffer.length.toString(),
      },
    });
  } catch (err: unknown) {
    console.error('Export error:', err);
    const errorMsg = err instanceof Error ? err.message : 'Failed to generate quotation Excel file';
    return NextResponse.json({ success: false, error: errorMsg }, { status: 500 });
  }
}
