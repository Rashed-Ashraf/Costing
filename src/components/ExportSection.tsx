'use client';

import React, { useState } from 'react';
import { MatchedItem, QuotationMetadata } from '@/types';
import { Download, FileSpreadsheet, Check, CheckCircle2, AlertCircle } from 'lucide-react';

interface ExportSectionProps {
  matchedItems: MatchedItem[];
  customTemplateFile: File | null;
  metadata: QuotationMetadata;
  onUpdateMetadata: (meta: QuotationMetadata) => void;
}

export function ExportSection({
  matchedItems,
  customTemplateFile,
  metadata,
  onUpdateMetadata,
}: ExportSectionProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const grandTotal = matchedItems.reduce((acc, curr) => acc + curr.rowTotal, 0);

  const handleExport = async () => {
    if (matchedItems.length === 0) return;

    setIsExporting(true);
    setExportError(null);
    setDownloadSuccess(false);

    try {
      const formData = new FormData();
      formData.append('items', JSON.stringify(matchedItems));
      formData.append('metadata', JSON.stringify(metadata));

      if (customTemplateFile) {
        formData.append('template', customTemplateFile);
      }

      const res = await fetch('/api/export-quotation', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to export quotation');
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Quotation_${metadata.quotationNumber || 'Doc'}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 5000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Export failed';
      setExportError(msg);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center">
              5
            </span>
            <h2 className="text-base font-bold text-slate-900">Generate &amp; Download Quotation</h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5 ml-8">
            Inject calculated prices into the styled Excel workbook and export the client-ready quotation file.
          </p>
        </div>
      </div>

      {/* Quotation Metadata Inputs */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
        <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
          Quotation Header &amp; Client Details
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">Quotation Number</label>
            <input
              type="text"
              value={metadata.quotationNumber}
              onChange={(e) => onUpdateMetadata({ ...metadata, quotationNumber: e.target.value })}
              className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">Quotation Date</label>
            <input
              type="date"
              value={metadata.date}
              onChange={(e) => onUpdateMetadata({ ...metadata, date: e.target.value })}
              className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">Currency</label>
            <select
              value={metadata.currency}
              onChange={(e) => onUpdateMetadata({ ...metadata, currency: e.target.value })}
              className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="PKR">PKR (Rs.)</option>
              <option value="USD">USD ($)</option>
              <option value="AED">AED (د.إ)</option>
              <option value="SAR">SAR (﷼)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">Client Name / Company</label>
            <input
              type="text"
              value={metadata.clientName}
              onChange={(e) => onUpdateMetadata({ ...metadata, clientName: e.target.value })}
              className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">Project Name</label>
            <input
              type="text"
              value={metadata.projectName}
              onChange={(e) => onUpdateMetadata({ ...metadata, projectName: e.target.value })}
              className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">Prepared By (Estimator)</label>
            <input
              type="text"
              value={metadata.preparedBy}
              onChange={(e) => onUpdateMetadata({ ...metadata, preparedBy: e.target.value })}
              className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            />
          </div>
        </div>
      </div>

      {/* Export Button Area */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
        <div className="text-xs text-slate-500">
          <div>
            Format Target:{' '}
            <strong className="text-slate-800">
              {customTemplateFile ? `Custom Template (${customTemplateFile.name})` : 'Built-in Corporate Pro Excel Template'}
            </strong>
          </div>
          <div>
            Total Line Items: <strong className="text-slate-800">{matchedItems.length} rows</strong>
          </div>
        </div>

        <div className="flex items-center space-x-3 w-full sm:w-auto">
          <button
            onClick={handleExport}
            disabled={matchedItems.length === 0 || isExporting}
            className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-6 py-3 text-sm font-bold rounded-xl text-white bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-600/30 transition-all transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isExporting ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : downloadSuccess ? (
              <Check className="w-5 h-5" />
            ) : (
              <Download className="w-5 h-5" />
            )}
            <span>
              {isExporting
                ? 'Building Excel File...'
                : downloadSuccess
                ? 'Quotation Downloaded!'
                : 'Download Excel Quotation'}
            </span>
          </button>
        </div>
      </div>

      {downloadSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center space-x-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>
            Successfully generated and downloaded <strong>Quotation_{metadata.quotationNumber}.xlsx</strong> with all
            styles, borders, and Excel formulas intact!
          </span>
        </div>
      )}

      {exportError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
          <span>{exportError}</span>
        </div>
      )}
    </section>
  );
}
