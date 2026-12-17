export interface CatalogItem {
  id: string;
  orderCode: string;
  model: string;
  description: string;
  rating: string;
  brand: string;
  listPrice: number;
  category?: string;
  poles?: string;
  currentRating?: string;
  breakingCapacity?: string;
  rawText?: string;
}

export interface ClientRequirement {
  id: string;
  itemNo: number;
  description: string;
  rating: string;
  brand: string;
  discount: number; // percentage, e.g. 40
  qty: number;
  isHeading?: boolean;
}

export interface MatchedItem {
  id: string;
  requirement: ClientRequirement;
  matchedCatalogItem?: CatalogItem;
  matchScore: number; // 0 - 100
  matchConfidence: 'EXACT' | 'HIGH' | 'MEDIUM' | 'LOW' | 'UNMATCHED' | 'HEADING';
  candidateMatches: Array<{
    item: CatalogItem;
    score: number;
    matchReason?: string;
  }>;
  customModel?: string;
  listPrice: number;
  discount: number;
  unitCost: number;
  rowTotal: number;
  isManualOverride: boolean;
  notes?: string;
}

export interface CatalogParseResult {
  items: CatalogItem[];
  totalParsed: number;
  sourceType: 'pdf' | 'csv' | 'json' | 'sample';
  fileName: string;
  warnings?: string[];
}

export interface QuotationMetadata {
  quotationNumber: string;
  date: string;
  clientName: string;
  projectName: string;
  preparedBy: string;
  currency: string;
  notes: string;
}
