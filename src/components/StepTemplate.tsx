'use client';

import React, { useRef } from 'react';
import { FileSpreadsheet, Upload, Download, CheckCircle, Info, Sparkles } from 'lucide-react';

interface StepTemplateProps {
  customTemplateFile: File | null;
  onSetCustomTemplateFile: (file: File | null) => void;
}

export function StepTemplate({
  customTemplateFile,
  onSetCustomTemplateFile,
}: StepTemplateProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onSetCustomTemplateFile(file);
    }
  };

  return (
    <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center">
              3
            </span>
            <h2 className="text-base font-bold text-slate-900">Quotation Excel Template (Sample Format)</h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5 ml-8">
            Upload your client&apos;s custom Excel format to preserve exact fonts, borders, headers, and merged cells.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <a
            href="/samples/Quotation-Template-Sample.xlsx"
            download
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors border border-slate-200"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Sample Styled Template</span>
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Option 1: Upload Custom Template */}
        <div
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all flex flex-col items-center justify-center space-y-2 ${
            customTemplateFile
              ? 'border-emerald-500 bg-emerald-50/40'
              : 'border-slate-300 hover:border-blue-500 hover:bg-slate-50/70'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx"
            onChange={handleFileChange}
            className="hidden"
          />
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
              customTemplateFile ? 'bg-emerald-100 text-emerald-600' : 'bg-blue-100 text-blue-600'
            }`}
          >
            {customTemplateFile ? <CheckCircle className="w-6 h-6" /> : <Upload className="w-6 h-6" />}
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-800">
              {customTemplateFile ? customTemplateFile.name : 'Upload Custom Client Template (.xlsx)'}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {customTemplateFile
                ? `${(customTemplateFile.size / 1024).toFixed(1)} KB - Custom styles & merged cells active`
                : 'Click to select Excel workbook'}
            </p>
          </div>
          {customTemplateFile && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onSetCustomTemplateFile(null);
              }}
              className="mt-2 text-xs text-red-600 hover:underline font-medium"
            >
              Remove & use built-in format
            </button>
          )}
        </div>

        {/* Option 2: Default High-End Quotation Format */}
        <div
          className={`border rounded-2xl p-5 flex flex-col justify-between ${
            !customTemplateFile
              ? 'border-blue-500 bg-blue-50/40 ring-2 ring-blue-500/20'
              : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-blue-900 uppercase tracking-wider flex items-center space-x-1.5">
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                <span>Default Professional Quotation Template</span>
              </span>
              {!customTemplateFile && (
                <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-blue-600 text-white">
                  Active
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              Includes corporate navy headers, alternating zebra stripes, crisp grid lines, Excel formula-driven
              totals (`=ROUND(QTY*RATE,2)` and `=SUM(...)`), and pre-formatted commercial Terms &amp; Conditions.
            </p>
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center text-xs text-slate-500">
            <Info className="w-3.5 h-3.5 mr-1 text-slate-400" />
            <span>Fully compliant with international electrical BOQ quotation guidelines.</span>
          </div>
        </div>
      </div>
    </section>
  );
}
