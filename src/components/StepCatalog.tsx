'use client';

import React, { useState, useRef } from 'react';
import { CatalogItem } from '@/types';
import { parsePdfCatalogInBrowser } from '@/lib/pdfClientParser';
import {
  Upload,
  FileText,
  FileSpreadsheet,
  Download,
  Search,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';

interface StepCatalogProps {
  catalog: CatalogItem[];
  catalogFileName: string;
  currency: string;
  onUpdateCatalog: (items: CatalogItem[], fileName: string) => void;
  onLoadSampleCatalog: () => void;
}

export function StepCatalog({
  catalog,
  catalogFileName,
  currency,
  onUpdateCatalog,
  onLoadSampleCatalog,
}: StepCatalogProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStatusText, setUploadStatusText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [searchFilter, setSearchFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [showAllRows, setShowAllRows] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const PAGE_SIZE = 50;

  // New item modal state
  const [newModel, setNewModel] = useState('');
  const [newOrderCode, setNewOrderCode] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newRating, setNewRating] = useState('');
  const [newBrand, setNewBrand] = useState('ABB');
  const [newPrice, setNewPrice] = useState('');

  const processCatalogFile = async (file: File) => {
    setIsUploading(true);
    setUploadStatusText('Preparing file...');
    setErrorMessage(null);

    try {
      // Parse PDF files directly in the browser to bypass Vercel's 4.5 MB request body limit
      if (file.name.toLowerCase().endsWith('.pdf')) {
        const result = await parsePdfCatalogInBrowser(file, (curr, total) => {
          setUploadStatusText(`Extracting PDF page ${curr} of ${total}...`);
        });

        if (result.items.length > 0) {
          onUpdateCatalog(result.items, file.name);
          return;
        }

        // Fallback to server parser only if small enough (< 4 MB)
        if (file.size > 4 * 1024 * 1024) {
          onUpdateCatalog([], file.name);
          setErrorMessage(
            result.warnings?.join(' ') ||
              'No structured product tables were found in this PDF. Try exporting it to CSV/Excel first.'
          );
          return;
        }
      }

      setUploadStatusText('Uploading & parsing catalog...');
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/parse-catalog', {
        method: 'POST',
        body: formData,
      });

      const rawText = await res.text();
      let data: { success?: boolean; items?: CatalogItem[]; warnings?: string[]; error?: string } = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        if (res.status === 413 || /request entity too large/i.test(rawText)) {
          throw new Error('File exceeds the 4.5 MB upload limit. Please upload a PDF directly or a smaller CSV/Excel file.');
        }
        throw new Error(`Server returned an unexpected response (${res.status}): ${rawText.slice(0, 120)}`);
      }

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to parse catalog');
      }

      onUpdateCatalog(data.items || [], file.name);
      if (data.warnings && data.warnings.length > 0) {
        setErrorMessage(data.warnings.join(' '));
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Upload failed';
      setErrorMessage(msg);
    } finally {
      setIsUploading(false);
      setUploadStatusText('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processCatalogFile(file);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processCatalogFile(file);
    }
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newModel.trim() && !newDesc.trim()) return;

    const newItem: CatalogItem = {
      id: `manual-${Date.now()}`,
      orderCode: newOrderCode.trim() || `CODE-${Date.now().toString().slice(-4)}`,
      model: newModel.trim() || newDesc.trim().slice(0, 20),
      description: newDesc.trim() || newModel.trim(),
      rating: newRating.trim() || '-',
      brand: newBrand.trim() || 'ABB',
      listPrice: parseFloat(newPrice) || 0,
      category: 'General',
    };

    onUpdateCatalog([newItem, ...catalog], catalogFileName || 'Custom Catalog');
    setShowAddModal(false);
    setNewModel('');
    setNewOrderCode('');
    setNewDesc('');
    setNewRating('');
    setNewPrice('');
  };

  const handleDeleteItem = (id: string) => {
    onUpdateCatalog(
      catalog.filter((i) => i.id !== id),
      catalogFileName
    );
  };

  const categories = Array.from(new Set(catalog.map((i) => i.category || 'Switchgear'))).sort();

  const filteredCatalog = catalog.filter((item) => {
    if (categoryFilter !== 'ALL' && (item.category || 'Switchgear') !== categoryFilter) {
      return false;
    }
    if (!searchFilter.trim()) return true;
    const q = searchFilter.toLowerCase();
    return (
      item.model.toLowerCase().includes(q) ||
      item.orderCode.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.rating.toLowerCase().includes(q) ||
      (item.category || '').toLowerCase().includes(q)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filteredCatalog.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const displayedCatalog = showAllRows
    ? filteredCatalog
    : filteredCatalog.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleExportCatalogCsv = () => {
    if (catalog.length === 0) return;
    const escapeCsv = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    const header = ['Order Code', 'Model', 'Category', 'Description', 'Rating', 'Brand', `List Price (${currency})`].join(',');
    const rows = filteredCatalog.map((item) =>
      [
        escapeCsv(item.orderCode),
        escapeCsv(item.model),
        escapeCsv(item.category || 'Switchgear'),
        escapeCsv(item.description),
        escapeCsv(item.rating),
        escapeCsv(item.brand),
        item.listPrice,
      ].join(',')
    );
    const csvContent = [header, ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(catalogFileName || 'Catalog').replace(/\.[^.]+$/, '')}_Extracted.csv`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  };

  return (
    <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-6">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center">
              1
            </span>
            <h2 className="text-base font-bold text-slate-900">Upload Manufacturer Catalog</h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5 ml-8">
            Upload manufacturer PDF price lists (e.g., ABB, Schneider) or fallback CSV/Excel sheets.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={onLoadSampleCatalog}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors border border-blue-200"
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            <span>Load Sample ABB Price List</span>
          </button>
          <a
            href="/samples/ABB-Low-Voltage-Catalog.csv"
            download
            className="inline-flex items-center space-x-1 px-3 py-1.5 text-xs font-medium rounded-xl text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Sample CSV</span>
          </a>
        </div>
      </div>

      {/* Upload Drop Zone */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`col-span-2 border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${
            isUploading || isDragging
              ? 'border-blue-400 bg-blue-50/50'
              : 'border-slate-300 hover:border-blue-500 hover:bg-slate-50/70'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.csv,.xlsx,.xls,.json"
            onChange={handleFileUpload}
            className="hidden"
          />
          <div className="flex flex-col items-center justify-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center">
              {isUploading ? (
                <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
              ) : (
                <Upload className="w-6 h-6" />
              )}
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-800">
                {isUploading ? uploadStatusText || 'Parsing Catalog File...' : 'Click or Drag & Drop Catalog File'}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">Supports PDF Price Lists, CSV, Excel (.xlsx), or JSON</p>
            </div>
            <div className="flex items-center space-x-2 text-[11px] text-slate-400 pt-1">
              <span className="flex items-center"><FileText className="w-3 h-3 mr-1 text-red-500" /> PDF Tables</span>
              <span>•</span>
              <span className="flex items-center"><FileSpreadsheet className="w-3 h-3 mr-1 text-emerald-600" /> CSV / Excel</span>
            </div>
          </div>
        </div>

        {/* Current Catalog Info Card */}
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Catalog Status</span>
            {catalog.length > 0 ? (
              <div className="mt-2 space-y-1">
                <div className="flex items-center space-x-1.5 text-emerald-600 font-bold text-sm">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{catalog.length} Items Loaded</span>
                </div>
                <p className="text-xs text-slate-600 truncate font-medium">Source: {catalogFileName || 'Catalog Data'}</p>
              </div>
            ) : (
              <p className="text-xs text-slate-400 mt-2 italic">
                No catalog loaded yet. Upload your PDF or load the sample ABB catalog.
              </p>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
            <button
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center space-x-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Product Manually</span>
            </button>
            {catalog.length > 0 && (
              <button
                onClick={() => onUpdateCatalog([], '')}
                className="text-xs text-red-500 hover:text-red-700 font-medium"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Error or Warning Notice */}
      {errorMessage && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-start space-x-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Catalog Preview Table */}
      {catalog.length > 0 && (
        <div className="space-y-3 pt-2">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
            <div className="flex items-center space-x-2">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Catalog Items ({filteredCatalog.length} of {catalog.length})
              </span>
              <button
                onClick={handleExportCatalogCsv}
                className="inline-flex items-center space-x-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition-colors"
                title="Download extracted catalog as CSV"
              >
                <Download className="w-3 h-3" />
                <span>Export CSV</span>
              </button>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="ALL">All Categories ({catalog.length})</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat} ({catalog.filter((i) => (i.category || 'Switchgear') === cat).length})
                  </option>
                ))}
              </select>
              <div className="relative w-full sm:w-72">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search model, order code, amps..."
                  value={searchFilter}
                  onChange={(e) => {
                    setSearchFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>

          <div className="table-wrapper max-h-96 border border-slate-200 rounded-xl overflow-hidden custom-scrollbar">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-100 sticky top-0 z-10 font-bold text-slate-700">
                <tr>
                  <th className="px-3 py-2.5">Order Code</th>
                  <th className="px-3 py-2.5">Model / Designation</th>
                  <th className="px-3 py-2.5">Category</th>
                  <th className="px-3 py-2.5">Description</th>
                  <th className="px-3 py-2.5">Rating / Specs</th>
                  <th className="px-3 py-2.5 text-right">List Price ({currency})</th>
                  <th className="px-3 py-2.5 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {displayedCatalog.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-500 whitespace-nowrap">{item.orderCode}</td>
                    <td className="px-3 py-2 font-semibold text-slate-800 whitespace-nowrap">{item.model}</td>
                    <td className="px-3 py-2">
                      <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-slate-100 text-slate-700 whitespace-nowrap">
                        {item.category || 'Switchgear'}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-slate-600 max-w-xs truncate" title={item.description}>
                      {item.description}
                    </td>
                    <td className="px-3 py-2 text-slate-600 whitespace-nowrap">{item.rating}</td>
                    <td className="px-3 py-2 text-right font-bold text-slate-900 whitespace-nowrap">
                      {item.listPrice === 0 && item.description.includes('On Request') ? (
                        <span className="text-[11px] font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                          On Request
                        </span>
                      ) : (
                        item.listPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                      )}
                    </td>
                    <td className="px-3 py-2 text-center">
                      <button
                        onClick={() => handleDeleteItem(item.id)}
                        className="text-slate-400 hover:text-red-500 p-1 rounded"
                        title="Delete product"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filteredCatalog.length > PAGE_SIZE && (
            <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
              <span>
                Showing {showAllRows ? `1-${filteredCatalog.length}` : `${(safePage - 1) * PAGE_SIZE + 1}-${Math.min(safePage * PAGE_SIZE, filteredCatalog.length)}`} of {filteredCatalog.length} products
              </span>
              <div className="flex items-center space-x-2">
                {!showAllRows && (
                  <>
                    <button
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={safePage === 1}
                      className="px-2.5 py-1 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <span className="font-medium">
                      Page {safePage} / {totalPages}
                    </span>
                    <button
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      disabled={safePage === totalPages}
                      className="px-2.5 py-1 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40"
                    >
                      Next
                    </button>
                  </>
                )}
                <button
                  onClick={() => setShowAllRows((v) => !v)}
                  className="px-2.5 py-1 text-blue-600 hover:bg-blue-50 rounded-lg font-semibold"
                >
                  {showAllRows ? 'Paginate (50/page)' : 'Show All'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Manual Item Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="text-sm font-bold text-slate-900 mb-3">Add Catalog Product Manually</h3>
            <form onSubmit={handleAddItem} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Model / Type *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. A1N 125 TMF 80"
                  value={newModel}
                  onChange={(e) => setNewModel(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Order Code</label>
                  <input
                    type="text"
                    placeholder="1SDA066707R1"
                    value={newOrderCode}
                    onChange={(e) => setNewOrderCode(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Rating</label>
                  <input
                    type="text"
                    placeholder="80A, 3P, 25kA"
                    value={newRating}
                    onChange={(e) => setNewRating(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Description</label>
                <input
                  type="text"
                  placeholder="MCCB Formula A1N 125 3 Pole 25kA"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Brand</label>
                  <input
                    type="text"
                    value={newBrand}
                    onChange={(e) => setNewBrand(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">List Price ({currency}) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="162.00"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm"
                >
                  Save Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
