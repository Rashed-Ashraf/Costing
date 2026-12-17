'use client';

import React from 'react';
import { Layers, FileSpreadsheet, RefreshCw, Sparkles, CheckCircle2 } from 'lucide-react';

interface NavbarProps {
  catalogCount: number;
  reqCount: number;
  matchedCount: number;
  grandTotal: number;
  currency: string;
  onReset: () => void;
  onLoadAllSamples: () => void;
}

export function Navbar({
  catalogCount,
  reqCount,
  matchedCount,
  grandTotal,
  currency,
  onReset,
  onLoadAllSamples,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Title */}
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-700 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-lg font-bold text-slate-900 tracking-tight">Smart BOM Pricer</h1>
                <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">
                  v1.0 Pro
                </span>
              </div>
              <p className="text-xs text-slate-500">Catalog Ingestion, Electrical Fuzzy Matcher & Excel Quotation</p>
            </div>
          </div>

          {/* Quick Metrics Bar */}
          <div className="hidden md:flex items-center space-x-6 text-xs text-slate-600 bg-slate-50 px-4 py-2 rounded-xl border border-slate-200">
            <div className="flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span className="font-medium text-slate-500">Catalog:</span>
              <span className="font-bold text-slate-800">{catalogCount} items</span>
            </div>
            <div className="h-3 w-px bg-slate-300"></div>
            <div className="flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-blue-500"></span>
              <span className="font-medium text-slate-500">Requirements:</span>
              <span className="font-bold text-slate-800">{reqCount} lines</span>
            </div>
            <div className="h-3 w-px bg-slate-300"></div>
            <div className="flex items-center space-x-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-indigo-500" />
              <span className="font-medium text-slate-500">Matched:</span>
              <span className="font-bold text-slate-800">{matchedCount}</span>
            </div>
            {grandTotal > 0 && (
              <>
                <div className="h-3 w-px bg-slate-300"></div>
                <div className="flex items-center space-x-1.5 bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded-lg border border-emerald-200">
                  <span className="font-medium">Total:</span>
                  <span className="font-extrabold text-sm">
                    {currency} {grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center space-x-2">
            <button
              onClick={onLoadAllSamples}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors border border-indigo-200"
              title="Preload sample ABB catalog and client BOM for instant test"
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              <span>Load 1-Click Demo</span>
            </button>
            <button
              onClick={onReset}
              className="inline-flex items-center space-x-1 px-2.5 py-1.5 text-xs font-medium rounded-lg text-slate-600 hover:text-red-600 hover:bg-red-50 transition-colors"
              title="Reset all tables"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
