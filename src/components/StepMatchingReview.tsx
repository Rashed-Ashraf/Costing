'use client';

import React from 'react';
import { MatchedItem } from '@/types';
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Search,
  Trash2,
} from 'lucide-react';

interface StepMatchingReviewProps {
  matchedItems: MatchedItem[];
  currency: string;
  isCalculating: boolean;
  onRunMatch: () => void;
  onOpenCandidatePicker: (item: MatchedItem) => void;
  onUpdateItemCost: (
    item: MatchedItem,
    listPrice?: number,
    discount?: number,
    qty?: number
  ) => void;
  onDeleteItem: (matchedItemId: string) => void;
  onRemoveUnmatched: () => void;
}

export function StepMatchingReview({
  matchedItems,
  currency,
  isCalculating,
  onRunMatch,
  onOpenCandidatePicker,
  onUpdateItemCost,
  onDeleteItem,
  onRemoveUnmatched,
}: StepMatchingReviewProps) {
  // Compute summary stats (excluding section headings)
  const componentItems = matchedItems.filter((i) => i.matchConfidence !== 'HEADING');
  const exactCount = componentItems.filter((i) => i.matchConfidence === 'EXACT').length;
  const highCount = componentItems.filter((i) => i.matchConfidence === 'HIGH').length;
  const medLowCount = componentItems.filter(
    (i) => i.matchConfidence === 'MEDIUM' || i.matchConfidence === 'LOW'
  ).length;
  const unmatchedCount = componentItems.filter((i) => i.matchConfidence === 'UNMATCHED').length;

  const grandTotal = componentItems.reduce((acc, curr) => acc + curr.rowTotal, 0);

  return (
    <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center">
              4
            </span>
            <h2 className="text-base font-bold text-slate-900">Smart Matching &amp; Pricing Engine</h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5 ml-8">
            Match client descriptions and ratings against catalog items, compute discounted unit costs, and review totals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {unmatchedCount > 0 && (
            <button
              type="button"
              onClick={onRemoveUnmatched}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-xl text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors"
              title="Remove all unmatched items that are not in the catalog"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove Unmatched ({unmatchedCount})</span>
            </button>
          )}
          <button
            type="button"
            onClick={onRunMatch}
            disabled={isCalculating}
            className="inline-flex items-center space-x-2 px-5 py-2.5 text-xs font-bold rounded-xl text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-md shadow-blue-500/25 transition-all transform active:scale-95 disabled:opacity-50"
          >
            {isCalculating ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>{isCalculating ? 'Matching Products...' : 'Calculate & Match Products'}</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      {matchedItems.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <span className="text-[11px] font-medium text-slate-500">Total Items</span>
            <div className="text-lg font-bold text-slate-900 mt-0.5">{componentItems.length}</div>
          </div>
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
            <span className="text-[11px] font-semibold text-emerald-700 flex items-center">
              <CheckCircle2 className="w-3 h-3 mr-1" /> Exact (90%+)
            </span>
            <div className="text-lg font-bold text-emerald-800 mt-0.5">{exactCount}</div>
          </div>
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
            <span className="text-[11px] font-semibold text-blue-700">High (75-89%)</span>
            <div className="text-lg font-bold text-blue-800 mt-0.5">{highCount}</div>
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
            <span className="text-[11px] font-semibold text-amber-700">Medium/Low</span>
            <div className="text-lg font-bold text-amber-800 mt-0.5">{medLowCount}</div>
          </div>
          <div
            className={`border rounded-xl p-3 ${
              unmatchedCount > 0 ? 'bg-red-50 border-red-200 text-red-800' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <span className="text-[11px] font-semibold flex items-center">
              {unmatchedCount > 0 ? (
                <>
                  <AlertTriangle className="w-3 h-3 mr-1 text-red-600" />
                  <span className="text-red-700">Unmatched</span>
                </>
              ) : (
                <span className="text-slate-500">Unmatched</span>
              )}
            </span>
            <div
              className={`text-lg font-bold mt-0.5 ${
                unmatchedCount > 0 ? 'text-red-700 font-extrabold' : 'text-slate-800'
              }`}
            >
              {unmatchedCount}
            </div>
          </div>
        </div>
      )}

      {/* Results Table */}
      {matchedItems.length === 0 ? (
        <div className="text-center py-12 border-2 border-dashed border-slate-200 rounded-2xl">
          <Sparkles className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-600">No calculations performed yet</p>
          <p className="text-xs text-slate-400 mt-0.5">
            Load requirements and catalog, then click &quot;Calculate &amp; Match Products&quot; above.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="table-wrapper border border-slate-200 rounded-xl overflow-hidden custom-scrollbar">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-100 font-bold text-slate-700 sticky top-0 z-10">
                <tr>
                  <th className="w-10 px-3 py-2.5 text-center">#</th>
                  <th className="w-1/4 px-3 py-2.5">Client Requirement</th>
                  <th className="w-1/4 px-3 py-2.5">Matched Catalog Model &amp; Code</th>
                  <th className="w-24 px-3 py-2.5 text-center">Confidence</th>
                  <th className="w-24 px-3 py-2.5 text-right">List Price ({currency})</th>
                  <th className="w-20 px-3 py-2.5 text-center">Disc %</th>
                  <th className="w-24 px-3 py-2.5 text-right">Unit Cost</th>
                  <th className="w-16 px-3 py-2.5 text-center">Qty</th>
                  <th className="w-28 px-3 py-2.5 text-right">Row Total</th>
                  <th className="w-20 px-3 py-2.5 text-center">Match Tool</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {matchedItems.map((item, idx) => {
                  if (item.matchConfidence === 'HEADING') {
                    return (
                      <tr key={item.id} className="bg-slate-100/90 border-y border-slate-200">
                        <td className="px-3 py-2 text-center">
                          <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-indigo-100 text-indigo-700">
                            SEC
                          </span>
                        </td>
                        <td colSpan={8} className="px-3 py-2 font-extrabold text-slate-800 tracking-wide uppercase">
                          {item.requirement.description}
                          <span className="ml-2 text-[10px] font-medium normal-case text-slate-500">
                            (Section Heading — not priced)
                          </span>
                        </td>
                        <td className="px-3 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => onDeleteItem(item.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Delete section heading"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  }

                  const isUnmatched = item.matchConfidence === 'UNMATCHED';
                  const displayModel =
                    item.customModel ||
                    item.matchedCatalogItem?.model ||
                    item.matchedCatalogItem?.orderCode ||
                    'NOT MATCHED';

                  return (
                    <tr
                      key={item.id}
                      className={`transition-colors ${
                        isUnmatched ? 'bg-red-50/60 hover:bg-red-50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="px-3 py-2.5 text-center text-slate-400 font-medium">
                        {item.requirement.itemNo || idx + 1}
                      </td>

                      {/* Client Requirement */}
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-800">{item.requirement.description}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5 flex items-center space-x-2">
                          <span>Rating: <strong className="text-slate-700">{item.requirement.rating || '-'}</strong></span>
                          <span>•</span>
                          <span>Brand: <strong className="text-slate-700">{item.requirement.brand || 'ABB'}</strong></span>
                        </div>
                      </td>

                      {/* Matched Model */}
                      <td className="px-3 py-2.5">
                        {isUnmatched ? (
                          <div className="text-red-600 font-medium italic flex items-center space-x-1">
                            <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                            <span>No confident match in catalog</span>
                          </div>
                        ) : (
                          <div>
                            <div className="font-bold text-slate-900 flex items-center space-x-1.5">
                              <span>{displayModel}</span>
                              {item.isManualOverride && (
                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-purple-100 text-purple-700 font-semibold">
                                  Manual
                                </span>
                              )}
                            </div>
                            {item.matchedCatalogItem && (
                              <div className="text-[11px] text-slate-500 font-mono">
                                Code: {item.matchedCatalogItem.orderCode}
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Confidence Badge */}
                      <td className="px-3 py-2.5 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            item.matchConfidence === 'EXACT'
                              ? 'bg-emerald-100 text-emerald-800'
                              : item.matchConfidence === 'HIGH'
                              ? 'bg-blue-100 text-blue-800'
                              : item.matchConfidence === 'MEDIUM'
                              ? 'bg-amber-100 text-amber-800'
                              : item.matchConfidence === 'LOW'
                              ? 'bg-orange-100 text-orange-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {item.matchConfidence} ({item.matchScore}%)
                        </span>
                      </td>

                      {/* Editable List Price */}
                      <td className="px-3 py-2.5 text-right">
                        <input
                          type="number"
                          step="0.01"
                          value={item.listPrice}
                          onChange={(e) =>
                            onUpdateItemCost(item, parseFloat(e.target.value) || 0, item.discount, item.requirement.qty)
                          }
                          className={`w-20 px-1.5 py-1 text-xs text-right border rounded font-semibold focus:ring-1 focus:ring-blue-500 ${
                            isUnmatched ? 'border-red-300 bg-red-50 text-red-900' : 'border-slate-200'
                          }`}
                        />
                      </td>

                      {/* Editable Discount */}
                      <td className="px-3 py-2.5 text-center">
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="100"
                          value={item.discount}
                          onChange={(e) =>
                            onUpdateItemCost(item, item.listPrice, parseFloat(e.target.value) || 0, item.requirement.qty)
                          }
                          className="w-14 px-1.5 py-1 text-xs text-center border border-slate-200 rounded focus:ring-1 focus:ring-blue-500"
                        />
                      </td>

                      {/* Unit Cost */}
                      <td className="px-3 py-2.5 text-right font-semibold text-slate-800">
                        {item.unitCost.toFixed(2)}
                      </td>

                      {/* Qty */}
                      <td className="px-3 py-2.5 text-center font-semibold text-slate-700">
                        {item.requirement.qty}
                      </td>

                      {/* Row Total */}
                      <td className="px-3 py-2.5 text-right font-bold text-slate-900">
                        {item.rowTotal.toFixed(2)}
                      </td>

                      {/* Match Tool / Alternative Picker & Delete */}
                      <td className="px-3 py-2.5 text-center">
                        <div className="inline-flex items-center space-x-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenCandidatePicker(item)}
                            className={`inline-flex items-center space-x-1 px-2 py-1 text-[11px] font-semibold rounded-lg transition-colors ${
                              isUnmatched
                                ? 'bg-red-600 text-white hover:bg-red-700'
                                : 'bg-slate-100 text-slate-700 hover:bg-blue-100 hover:text-blue-700'
                            }`}
                            title="Review suggestions or search catalog"
                          >
                            <Search className="w-3 h-3" />
                            <span>{isUnmatched ? 'Fix' : 'Alternatives'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteItem(item.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Delete item from quotation"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Grand Total Bar */}
          <div className="bg-slate-900 text-white rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md">
            <div>
              <span className="text-xs text-slate-400 font-medium">BOM Quotation Grand Total</span>
              <div className="text-xs text-slate-300">
                Formula: &Sigma; (List Price &times; (1 - Discount%) &times; Qty)
              </div>
            </div>

            <div className="text-right">
              <span className="text-xs text-slate-400 mr-2">Grand Total ({currency}):</span>
              <span className="text-2xl font-black tracking-tight text-emerald-400">
                {currency} {grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
