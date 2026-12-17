'use client';

import React, { useState } from 'react';
import { CatalogItem, MatchedItem } from '@/types';
import { X, Search, Check, AlertCircle, PlusCircle } from 'lucide-react';

interface CandidatePickerModalProps {
  item: MatchedItem | null;
  catalog: CatalogItem[];
  currency: string;
  onSelectCandidate: (matchedItemId: string, catalogItem: CatalogItem) => void;
  onSetCustomOverride: (matchedItemId: string, customModel: string, customListPrice: number) => void;
  onClose: () => void;
}

export function CandidatePickerModal({
  item,
  catalog,
  currency,
  onSelectCandidate,
  onSetCustomOverride,
  onClose,
}: CandidatePickerModalProps) {
  if (!item) return null;

  const [searchQuery, setSearchQuery] = useState('');
  const [customModel, setCustomModel] = useState(item.customModel || item.matchedCatalogItem?.model || '');
  const [customPrice, setCustomPrice] = useState(item.listPrice ? String(item.listPrice) : '');

  // Filter catalog based on search
  const filteredCatalog = searchQuery.trim()
    ? catalog.filter((cat) => {
        const q = searchQuery.toLowerCase();
        return (
          cat.model.toLowerCase().includes(q) ||
          cat.orderCode.toLowerCase().includes(q) ||
          cat.description.toLowerCase().includes(q) ||
          cat.rating.toLowerCase().includes(q)
        );
      }).slice(0, 20)
    : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Select Catalog Match or Manual Override</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Item #{item.requirement.itemNo}: <span className="font-semibold text-slate-700">{item.requirement.description}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto custom-scrollbar flex-1">
          {/* Target Requirement Info */}
          <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3.5 text-xs">
            <span className="font-bold text-blue-900">Client Requirement Details:</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2 text-slate-700">
              <div>
                <span className="text-slate-500 block">Rating:</span>
                <span className="font-semibold">{item.requirement.rating || 'N/A'}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Brand:</span>
                <span className="font-semibold">{item.requirement.brand || 'ABB'}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Qty:</span>
                <span className="font-semibold">{item.requirement.qty}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Discount:</span>
                <span className="font-semibold">{item.discount}%</span>
              </div>
            </div>
          </div>

          {/* Top Engine Candidates */}
          <div>
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5 flex items-center space-x-1.5">
              <span>Suggested Matches from Catalog</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-200 text-slate-700 font-semibold">
                {item.candidateMatches.length}
              </span>
            </h4>

            {item.candidateMatches.length === 0 ? (
              <p className="text-xs text-slate-500 italic py-2">
                No high-confidence suggestions found. Use the catalog search below or enter a manual price.
              </p>
            ) : (
              <div className="space-y-2">
                {item.candidateMatches.map(({ item: candidate, score, matchReason }) => {
                  const isSelected = item.matchedCatalogItem?.id === candidate.id;
                  return (
                    <div
                      key={candidate.id}
                      onClick={() => {
                        onSelectCandidate(item.id, candidate);
                        onClose();
                      }}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-all flex items-center justify-between ${
                        isSelected
                          ? 'border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-500/20'
                          : 'border-slate-200 hover:border-blue-400 hover:bg-slate-50'
                      }`}
                    >
                      <div className="space-y-1 pr-3">
                        <div className="flex items-center space-x-2">
                          <span className="text-xs font-bold text-slate-900">{candidate.model}</span>
                          <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                            {candidate.orderCode}
                          </span>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                              score >= 80
                                ? 'bg-emerald-100 text-emerald-800'
                                : score >= 60
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {score}% Match
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 line-clamp-1">{candidate.description}</p>
                        {candidate.rating && (
                          <p className="text-[11px] text-slate-500">
                            Rating: <span className="font-medium text-slate-700">{candidate.rating}</span>
                            {matchReason && <span className="ml-2 text-indigo-600 italic">({matchReason})</span>}
                          </p>
                        )}
                      </div>

                      <div className="text-right flex-shrink-0 pl-2">
                        <div className="text-xs text-slate-500">List Price</div>
                        <div className="text-sm font-bold text-slate-900">
                          {currency} {candidate.listPrice.toFixed(2)}
                        </div>
                        {isSelected ? (
                          <span className="inline-flex items-center text-[11px] text-emerald-600 font-bold mt-1">
                            <Check className="w-3.5 h-3.5 mr-0.5" /> Selected
                          </span>
                        ) : (
                          <span className="inline-block text-[11px] text-blue-600 font-medium hover:underline mt-1">
                            Select this
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Search Full Catalog */}
          <div>
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Search All Catalog Products
            </h4>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search by model, code, or description (e.g., A1N, S201, OT160)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            {searchQuery && (
              <div className="mt-2 max-h-44 overflow-y-auto custom-scrollbar border border-slate-200 rounded-xl divide-y divide-slate-100">
                {filteredCatalog.length === 0 ? (
                  <div className="p-3 text-xs text-slate-400 text-center">No products matching &quot;{searchQuery}&quot;</div>
                ) : (
                  filteredCatalog.map((cat) => (
                    <div
                      key={cat.id}
                      onClick={() => {
                        onSelectCandidate(item.id, cat);
                        onClose();
                      }}
                      className="p-2.5 hover:bg-blue-50 cursor-pointer flex items-center justify-between transition-colors"
                    >
                      <div className="text-xs">
                        <div className="font-semibold text-slate-800">{cat.model}</div>
                        <div className="text-slate-500 text-[11px]">{cat.description}</div>
                      </div>
                      <div className="text-right text-xs font-bold text-slate-900">
                        {currency} {cat.listPrice.toFixed(2)}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Manual Override Option */}
          <div className="pt-2 border-t border-slate-200">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center space-x-1.5">
              <PlusCircle className="w-3.5 h-3.5 text-indigo-600" />
              <span>Or Specify Manual Model & Price</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Custom Model / Code</label>
                <input
                  type="text"
                  placeholder="e.g. A1C-125 80A Custom"
                  value={customModel}
                  onChange={(e) => setCustomModel(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  List Price ({currency})
                </label>
                <input
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={customPrice}
                  onChange={(e) => setCustomPrice(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            <button
              onClick={() => {
                const p = parseFloat(customPrice) || 0;
                onSetCustomOverride(item.id, customModel, p);
                onClose();
              }}
              className="mt-3 w-full py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition-colors shadow-sm"
            >
              Apply Manual Price & Model Override
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
