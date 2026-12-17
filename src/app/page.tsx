'use client';

import React, { useState, useEffect } from 'react';
import { CatalogItem, ClientRequirement, MatchedItem, QuotationMetadata } from '@/types';
import { SAMPLE_ABB_CATALOG, SAMPLE_CLIENT_REQUIREMENTS } from '@/lib/sampleData';
import { matchRequirementsToCatalog, recalculateItemCost } from '@/lib/matcher';
import { Navbar } from '@/components/Navbar';
import { StepCatalog } from '@/components/StepCatalog';
import { StepRequirements } from '@/components/StepRequirements';
import { StepTemplate } from '@/components/StepTemplate';
import { StepMatchingReview } from '@/components/StepMatchingReview';
import { ExportSection } from '@/components/ExportSection';
import { CandidatePickerModal } from '@/components/CandidatePickerModal';
import { Layers, ArrowRight, ShieldCheck, Zap } from 'lucide-react';

export default function HomePage() {
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [catalogFileName, setCatalogFileName] = useState('');
  const [requirements, setRequirements] = useState<ClientRequirement[]>([]);
  const [matchedItems, setMatchedItems] = useState<MatchedItem[]>([]);
  const [customTemplateFile, setCustomTemplateFile] = useState<File | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [activePickerItem, setActivePickerItem] = useState<MatchedItem | null>(null);

  const [metadata, setMetadata] = useState<QuotationMetadata>({
    quotationNumber: `QT-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
    date: new Date().toISOString().split('T')[0],
    clientName: 'Al-Mansoor Electromechanical Contracting LLC',
    projectName: 'Commercial Tower - Main Substation Switchgear Package',
    preparedBy: 'Senior Electrical Estimator',
    currency: 'PKR',
    notes: 'Standard 1-year warranty included. Payment within 30 days of site delivery.',
  });

  // Calculate grand total
  const grandTotal = matchedItems.reduce((acc, curr) => acc + curr.rowTotal, 0);

  // Load sample catalog
  const handleLoadSampleCatalog = () => {
    setCatalog(SAMPLE_ABB_CATALOG);
    setCatalogFileName('ABB-Low-Voltage-Catalog-Official-2024.pdf');
  };

  // Load sample client requirements
  const handleLoadSampleRequirements = () => {
    setRequirements(SAMPLE_CLIENT_REQUIREMENTS);
  };

  // Load complete 1-click end-to-end demo
  const handleLoadAllSamples = () => {
    setCatalog(SAMPLE_ABB_CATALOG);
    setCatalogFileName('ABB-Low-Voltage-Catalog-Official-2024.pdf');
    setRequirements(SAMPLE_CLIENT_REQUIREMENTS);
    const matches = matchRequirementsToCatalog(SAMPLE_CLIENT_REQUIREMENTS, SAMPLE_ABB_CATALOG);
    setMatchedItems(matches);
  };

  // Reset all
  const handleReset = () => {
    if (confirm('Are you sure you want to clear all data?')) {
      setCatalog([]);
      setCatalogFileName('');
      setRequirements([]);
      setMatchedItems([]);
      setCustomTemplateFile(null);
    }
  };

  // Run matching engine
  const handleRunMatch = () => {
    if (requirements.length === 0) {
      alert('Please add or upload client requirements in Step 2 before calculating.');
      return;
    }
    if (catalog.length === 0) {
      alert('Please upload a manufacturer catalog or load the sample ABB catalog in Step 1 first.');
      return;
    }

    setIsCalculating(true);
    setTimeout(() => {
      const results = matchRequirementsToCatalog(requirements, catalog);
      setMatchedItems(results);
      setIsCalculating(false);
    }, 400);
  };

  // Handle selecting a candidate from the picker
  const handleSelectCandidate = (matchedItemId: string, catalogItem: CatalogItem) => {
    setMatchedItems((prev) =>
      prev.map((item) => {
        if (item.id !== matchedItemId) return item;
        const discount = item.discount;
        const listPrice = catalogItem.listPrice;
        const unitCost = Number((listPrice * (1 - discount / 100)).toFixed(2));
        const rowTotal = Number((unitCost * item.requirement.qty).toFixed(2));

        return {
          ...item,
          matchedCatalogItem: catalogItem,
          customModel: catalogItem.model,
          listPrice,
          unitCost,
          rowTotal,
          matchConfidence: 'EXACT',
          matchScore: 98,
          isManualOverride: true,
          notes: `Manually assigned: ${catalogItem.model}`,
        };
      })
    );
  };

  // Handle manual model & price override
  const handleSetCustomOverride = (
    matchedItemId: string,
    customModel: string,
    customListPrice: number
  ) => {
    setMatchedItems((prev) =>
      prev.map((item) => {
        if (item.id !== matchedItemId) return item;
        const discount = item.discount;
        const unitCost = Number((customListPrice * (1 - discount / 100)).toFixed(2));
        const rowTotal = Number((unitCost * item.requirement.qty).toFixed(2));

        return {
          ...item,
          customModel,
          listPrice: customListPrice,
          unitCost,
          rowTotal,
          matchConfidence: 'EXACT',
          matchScore: 100,
          isManualOverride: true,
          notes: `Manual price & model override`,
        };
      })
    );
  };

  // Handle inline price/discount/qty changes
  const handleUpdateItemCost = (
    item: MatchedItem,
    listPrice?: number,
    discount?: number,
    qty?: number
  ) => {
    const updated = recalculateItemCost(item, listPrice, discount, qty);
    setMatchedItems((prev) => prev.map((m) => (m.id === item.id ? updated : m)));
  };

  // Delete a single item from Step 4 (and sync Step 2 requirements)
  const handleDeleteMatchedItem = (matchedItemId: string) => {
    const target = matchedItems.find((m) => m.id === matchedItemId);
    let nextNo = 0;
    setMatchedItems((prev) =>
      prev
        .filter((m) => m.id !== matchedItemId)
        .map((m) => {
          if (m.matchConfidence === 'HEADING' || m.requirement.isHeading) return m;
          nextNo++;
          return { ...m, requirement: { ...m.requirement, itemNo: nextNo } };
        })
    );
    if (target) {
      let reqNo = 0;
      setRequirements((prev) =>
        prev
          .filter((r) => r.id !== target.requirement.id)
          .map((r) => {
            if (r.isHeading) return r;
            reqNo++;
            return { ...r, itemNo: reqNo };
          })
      );
    }
  };

  // Remove all unmatched items in one click
  const handleRemoveUnmatched = () => {
    const unmatchedReqIds = new Set(
      matchedItems
        .filter((m) => m.matchConfidence === 'UNMATCHED')
        .map((m) => m.requirement.id)
    );
    let nextNo = 0;
    setMatchedItems((prev) =>
      prev
        .filter((m) => m.matchConfidence !== 'UNMATCHED')
        .map((m) => {
          if (m.matchConfidence === 'HEADING' || m.requirement.isHeading) return m;
          nextNo++;
          return { ...m, requirement: { ...m.requirement, itemNo: nextNo } };
        })
    );
    let reqNo = 0;
    setRequirements((prev) =>
      prev
        .filter((r) => !unmatchedReqIds.has(r.id))
        .map((r) => {
          if (r.isHeading) return r;
          reqNo++;
          return { ...r, itemNo: reqNo };
        })
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar
        catalogCount={catalog.length}
        reqCount={requirements.filter((r) => !r.isHeading).length}
        matchedCount={matchedItems.filter((m) => m.matchConfidence !== 'UNMATCHED' && m.matchConfidence !== 'HEADING').length}
        grandTotal={grandTotal}
        currency={metadata.currency}
        onReset={handleReset}
        onLoadAllSamples={handleLoadAllSamples}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Hero Banner */}
        <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden">
          <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 max-w-3xl space-y-3">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 text-xs font-semibold backdrop-blur-sm border border-blue-400/20">
              <Zap className="w-3.5 h-3.5" />
              <span>Smart Electrical Quotation &amp; BOM Engine</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Smart BOM Pricer &amp; Quotation Generator
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Upload manufacturer price lists (ABB, Schneider, Siemens), input client bill of quantities, run electrical
              fuzzy matching, apply multi-tier discounts, and inject results directly into styled client Excel templates.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                onClick={handleLoadAllSamples}
                className="inline-flex items-center space-x-2 px-4 py-2 text-xs font-bold rounded-xl bg-blue-500 hover:bg-blue-600 text-white transition-all shadow-md active:scale-95"
              >
                <span>Load Complete Demo Workflow</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <div className="flex items-center space-x-4 text-xs text-slate-400 pl-2">
                <span className="flex items-center">
                  <ShieldCheck className="w-4 h-4 mr-1 text-emerald-400" /> Style Preserving
                </span>
                <span>•</span>
                <span>Fuzzy Spec Matcher</span>
                <span>•</span>
                <span>Formula Driven</span>
              </div>
            </div>
          </div>
        </div>

        {/* 5-Step Core App Workflow */}
        <div className="space-y-8">
          {/* Step 1: Catalog */}
          <StepCatalog
            catalog={catalog}
            catalogFileName={catalogFileName}
            currency={metadata.currency}
            onUpdateCatalog={(items, fileName) => {
              setCatalog(items);
              setCatalogFileName(fileName);
            }}
            onLoadSampleCatalog={handleLoadSampleCatalog}
          />

          {/* Step 2: Requirements */}
          <StepRequirements
            requirements={requirements}
            onUpdateRequirements={setRequirements}
            onLoadSampleRequirements={handleLoadSampleRequirements}
          />

          {/* Step 3: Template */}
          <StepTemplate
            customTemplateFile={customTemplateFile}
            onSetCustomTemplateFile={setCustomTemplateFile}
          />

          {/* Step 4: Matching & Pricing */}
          <StepMatchingReview
            matchedItems={matchedItems}
            currency={metadata.currency}
            isCalculating={isCalculating}
            onRunMatch={handleRunMatch}
            onOpenCandidatePicker={setActivePickerItem}
            onUpdateItemCost={handleUpdateItemCost}
            onDeleteItem={handleDeleteMatchedItem}
            onRemoveUnmatched={handleRemoveUnmatched}
          />

          {/* Step 5: Export */}
          <ExportSection
            matchedItems={matchedItems}
            customTemplateFile={customTemplateFile}
            metadata={metadata}
            onUpdateMetadata={setMetadata}
          />
        </div>
      </main>

      {/* Candidate Picker & Manual Override Modal */}
      <CandidatePickerModal
        item={activePickerItem}
        catalog={catalog}
        currency={metadata.currency}
        onSelectCandidate={handleSelectCandidate}
        onSetCustomOverride={handleSetCustomOverride}
        onClose={() => setActivePickerItem(null)}
      />

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 mt-12">
        <div className="max-w-7xl mx-auto px-4 text-center text-xs text-slate-500 space-y-1">
          <p className="font-medium text-slate-700">Smart BOM Pricer &amp; Quotation Generator</p>
          <p>Built with Next.js, Tailwind CSS, ExcelJS, Fuse.js, and PDF parsing engine.</p>
        </div>
      </footer>
    </div>
  );
}
