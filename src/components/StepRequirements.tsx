'use client';

import React, { useState, useRef } from 'react';
import { ClientRequirement } from '@/types';
import {
  Upload,
  Download,
  Plus,
  Trash2,
  Copy,
  Sparkles,
  Percent,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';

interface StepRequirementsProps {
  requirements: ClientRequirement[];
  onUpdateRequirements: (reqs: ClientRequirement[]) => void;
  onLoadSampleRequirements: () => void;
}

export function StepRequirements({
  requirements,
  onUpdateRequirements,
  onLoadSampleRequirements,
}: StepRequirementsProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [bulkDiscountVal, setBulkDiscountVal] = useState('40');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processBomFile = async (file: File) => {
    setIsUploading(true);
    setUploadError(null);
    setUploadSuccess(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/parse-bom', {
        method: 'POST',
        body: formData,
      });
      const rawText = await res.text();
      let data: { success?: boolean; requirements?: ClientRequirement[]; error?: string } = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error(
          res.status === 413
            ? 'Client BOM file exceeds the 4.5 MB server upload limit.'
            : `Unexpected server response (${res.status}).`
        );
      }

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to parse BOM file');
      }

      if (data.requirements && data.requirements.length > 0) {
        onUpdateRequirements(data.requirements);
        setUploadSuccess(`Loaded ${data.requirements.length} requirement rows from "${file.name}".`);
      } else {
        setUploadError(`No requirement rows were found in "${file.name}".`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to upload Client BOM file.';
      setUploadError(msg);
      console.error('BOM parse error:', err);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processBomFile(file);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processBomFile(file);
    }
  };

  const handleRowChange = (id: string, field: keyof ClientRequirement, val: string | number | boolean) => {
    const updated = requirements.map((r) => {
      if (r.id !== id) return r;
      return {
        ...r,
        [field]: val,
      };
    });
    onUpdateRequirements(updated);
  };

  const handleToggleHeading = (id: string) => {
    const updated = requirements.map((r) => {
      if (r.id !== id) return r;
      const nextIsHeading = !r.isHeading;
      return {
        ...r,
        isHeading: nextIsHeading,
        qty: nextIsHeading ? 0 : r.qty || 1,
        discount: nextIsHeading ? 0 : r.discount,
      };
    });
    onUpdateRequirements(updated);
  };

  const handleAddRow = () => {
    const newReq: ClientRequirement = {
      id: `req-${Date.now()}`,
      itemNo: requirements.length + 1,
      description: '',
      rating: '',
      brand: 'ABB',
      discount: parseFloat(bulkDiscountVal) || 0,
      qty: 1,
    };
    onUpdateRequirements([...requirements, newReq]);
  };

  const handleDeleteRow = (id: string) => {
    const filtered = requirements
      .filter((r) => r.id !== id)
      .map((r, idx) => ({ ...r, itemNo: idx + 1 }));
    onUpdateRequirements(filtered);
  };

  const handleDuplicateRow = (r: ClientRequirement) => {
    const dup: ClientRequirement = {
      ...r,
      id: `req-${Date.now()}`,
      itemNo: requirements.length + 1,
    };
    onUpdateRequirements([...requirements, dup]);
  };

  const handleApplyBulkDiscount = () => {
    const disc = parseFloat(bulkDiscountVal) || 0;
    const updated = requirements.map((r) => (r.isHeading ? r : { ...r, discount: disc }));
    onUpdateRequirements(updated);
  };

  return (
    <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center">
              2
            </span>
            <h2 className="text-base font-bold text-slate-900">Client Requirements (Bill of Quantities)</h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5 ml-8">
            Enter client requirements spreadsheet data manually or upload an Excel / CSV inquiry file.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={onLoadSampleRequirements}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors border border-indigo-200"
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
            <span>Load Sample Client BOM (10 items)</span>
          </button>
          <a
            href="/samples/Client-Inquiry-BOM.xlsx"
            download
            className="inline-flex items-center space-x-1 px-3 py-1.5 text-xs font-medium rounded-xl text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Sample Excel</span>
          </a>
        </div>
      </div>

      {/* Control bar: Upload button, Bulk Discount */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border transition-colors ${
          isDragging ? 'bg-blue-50 border-blue-400 border-dashed' : 'bg-slate-50 border-slate-200'
        }`}
      >
        <div className="flex items-center space-x-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 shadow-sm disabled:opacity-60"
          >
            {isUploading ? (
              <div className="w-3.5 h-3.5 border-2 border-slate-600 border-t-transparent rounded-full animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5 text-slate-500" />
            )}
            <span>{isUploading ? 'Uploading...' : 'Upload Client BOM (.xlsx / .csv)'}</span>
          </button>

          <button
            type="button"
            onClick={handleAddRow}
            className="inline-flex items-center space-x-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Row</span>
          </button>
        </div>

        {/* Bulk discount setter */}
        <div className="flex items-center space-x-2 text-xs">
          <span className="text-slate-500 font-medium flex items-center">
            <Percent className="w-3.5 h-3.5 mr-1 text-slate-400" />
            Bulk Discount:
          </span>
          <div className="flex items-center">
            <input
              type="number"
              min="0"
              max="100"
              value={bulkDiscountVal}
              onChange={(e) => setBulkDiscountVal(e.target.value)}
              className="w-16 px-2 py-1 text-xs border border-slate-300 rounded-l-lg text-right font-medium focus:ring-1 focus:ring-blue-500"
            />
            <span className="bg-slate-200 px-2 py-1 border-y border-slate-300 text-slate-600 font-semibold">%</span>
            <button
              onClick={handleApplyBulkDiscount}
              className="px-2.5 py-1 bg-slate-800 text-white rounded-r-lg font-medium hover:bg-slate-900 border border-slate-800 text-[11px]"
            >
              Apply All
            </button>
          </div>

          {requirements.length > 0 && (
            <button
              onClick={() => onUpdateRequirements([])}
              className="text-xs text-red-500 hover:text-red-700 ml-3 font-medium"
            >
              Clear All
            </button>
          )}
        </div>
      </div>

      {/* Upload Feedback Banners */}
      {uploadError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 flex items-start space-x-2">
          <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
          <span>{uploadError}</span>
        </div>
      )}
      {uploadSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{uploadSuccess}</span>
        </div>
      )}

      {/* Dynamic Spreadsheet Data Grid */}
      <div className="table-wrapper border border-slate-200 rounded-xl overflow-hidden custom-scrollbar">
        <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
          <thead className="bg-slate-100 font-bold text-slate-700">
            <tr>
              <th className="w-12 px-3 py-2.5 text-center">#</th>
              <th className="w-2/5 px-3 py-2.5">
                DESCRIPTION <span className="text-red-500">*</span>
              </th>
              <th className="w-1/5 px-3 py-2.5">RATING / SPEC</th>
              <th className="w-24 px-3 py-2.5">BRAND</th>
              <th className="w-28 px-3 py-2.5 text-center">DIS (Discount %)</th>
              <th className="w-20 px-3 py-2.5 text-center">QTY</th>
              <th className="w-20 px-3 py-2.5 text-center">ACTIONS</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {requirements.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center py-8 text-slate-400 italic">
                  No requirements entered yet. Click &quot;Add Row&quot;, upload an Excel sheet, or click &quot;Load Sample Client BOM&quot; above.
                </td>
              </tr>
            ) : (
              requirements.map((req, idx) => (
                <tr
                  key={req.id}
                  className={
                    req.isHeading
                      ? 'bg-indigo-50/70 hover:bg-indigo-50 transition-colors'
                      : 'hover:bg-slate-50/70 transition-colors'
                  }
                >
                  <td className="px-3 py-2 text-center text-slate-400 font-medium">
                    {req.isHeading ? (
                      <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-indigo-100 text-indigo-700">
                        HDR
                      </span>
                    ) : (
                      idx + 1
                    )}
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      type="text"
                      placeholder="e.g. MCCB Triple Pole 25 KA (A1C-125) 80 Amps"
                      value={req.description}
                      onChange={(e) => handleRowChange(req.id, 'description', e.target.value)}
                      className={`w-full px-2 py-1 text-xs border border-transparent hover:border-slate-300 focus:border-blue-500 rounded bg-transparent focus:bg-white ${
                        req.isHeading ? 'font-bold text-indigo-950 uppercase tracking-wide' : ''
                      }`}
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    {req.isHeading ? (
                      <span className="text-[11px] italic text-indigo-600 px-2">Section Heading (skipped in search)</span>
                    ) : (
                      <input
                        type="text"
                        placeholder="80A, 3P, 25kA"
                        value={req.rating}
                        onChange={(e) => handleRowChange(req.id, 'rating', e.target.value)}
                        className="w-full px-2 py-1 text-xs border border-transparent hover:border-slate-300 focus:border-blue-500 rounded bg-transparent focus:bg-white"
                      />
                    )}
                  </td>
                  <td className="px-2 py-1.5">
                    {!req.isHeading && (
                      <input
                        type="text"
                        value={req.brand}
                        onChange={(e) => handleRowChange(req.id, 'brand', e.target.value)}
                        className="w-full px-2 py-1 text-xs border border-transparent hover:border-slate-300 focus:border-blue-500 rounded bg-transparent focus:bg-white"
                      />
                    )}
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    {!req.isHeading && (
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max="100"
                        value={req.discount}
                        onChange={(e) => handleRowChange(req.id, 'discount', parseFloat(e.target.value) || 0)}
                        className="w-16 px-2 py-1 text-xs border border-slate-200 rounded text-center focus:ring-1 focus:ring-blue-500"
                      />
                    )}
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    {!req.isHeading && (
                      <input
                        type="number"
                        min="1"
                        value={req.qty}
                        onChange={(e) => handleRowChange(req.id, 'qty', parseInt(e.target.value, 10) || 1)}
                        className="w-16 px-2 py-1 text-xs border border-slate-200 rounded text-center font-semibold focus:ring-1 focus:ring-blue-500"
                      />
                    )}
                  </td>
                  <td className="px-2 py-1.5 text-center space-x-1 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleToggleHeading(req.id)}
                      className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border ${
                        req.isHeading
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-indigo-50'
                      }`}
                      title={req.isHeading ? 'Convert to component row' : 'Mark as Section Heading (not a component)'}
                    >
                      {req.isHeading ? 'Heading' : 'Item'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDuplicateRow(req)}
                      className="p-1 text-slate-400 hover:text-blue-600 rounded"
                      title="Duplicate row"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteRow(req.id)}
                      className="p-1 text-slate-400 hover:text-red-500 rounded"
                      title="Delete row"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>Total Requirements: <strong className="text-slate-800">{requirements.length} rows</strong></span>
        <span>Tip: Description and Rating work together in our fuzzy matching engine.</span>
      </div>
    </section>
  );
}
