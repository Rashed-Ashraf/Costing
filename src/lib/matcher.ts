import Fuse from 'fuse.js';
import { CatalogItem, ClientRequirement, MatchedItem } from '@/types';

// Electrical specification extractor
export interface ElectricalSpecs {
  amperes?: string;
  poles?: string;
  breakingCapacity?: string;
  modelCode?: string;
  brand?: string;
  category?: string;
}

export function isSectionHeadingRequirement(req: ClientRequirement): boolean {
  if (req.isHeading) return true;
  const desc = (req.description || '').trim();
  if (!desc) return false;
  const hasRating = Boolean(req.rating && req.rating.trim() && req.rating.trim() !== '-');
  if (!hasRating) {
    if (
      /^(?:incoming|outgoing|incomer|incomings?|outgoings?|incoming\s*section|outgoing\s*section|incoming\s*feeders?|outgoing\s*feeders?|main\s*incoming|sub\s*outgoing|bus\s*bar|busbar|metering|metering\s*&\s*indication|control\s*section|capacitor\s*bank|pfi\s*section|changeover\s*section)$/i.test(
        desc
      )
    ) {
      return true;
    }
  }
  return false;
}

export function detectProductCategory(text: string): string | undefined {
  const t = text.toLowerCase();
  if (/\b(?:volt\s*meter|voltmeter|ammeter|ampere\s*meter|frequency\s*meter|watt\s*meter)\b/i.test(t)) return 'Panel Meter';
  if (/\b(?:current\s*transformer|potential\s*transformer|c\.?t\.?s?)\b/i.test(t)) return 'Instrument Transformer';
  if (/\b(?:phase\s*indication|indication\s*light|pilot\s*light|indicator\s*lamp)\b/i.test(t)) return 'Pilot Devices';
  if (/\b(?:contactor\s*relay|nf\d{2})\b/i.test(t)) return 'Contactor Relay';
  if (/\b(?:overload\s*relay|thermal\s*overload|tol|ta\d+du|tf\d+)\b/i.test(t)) return 'Thermal Overload Relay';
  if (/\bcontactor\b|\b(?:ax|af|afc)\d{2}\b/i.test(t)) return 'Contactor';
  if (/\b(?:switch\s*disconnector|load\s*break|isolator)\b|\bot\d{2,4}f\d\b/i.test(t)) return 'Switch Disconnector';
  if (/\bchangeover\b|\botm?\d+.*c/i.test(t)) return 'Changeover Switch';
  if (/\bmccb\b|moulded\s*case|molded\s*case|\b(?:a1|a2|a3|xt\d)[a-z]?\b/i.test(t)) return 'MCCB';
  if (/\bmcb\b|miniature\s*circuit|\b(?:sj|sh|s)20\d\b/i.test(t)) return 'MCB';
  if (/\brccb\b|elcb|residual\s*current|\bfh?20\d\b/i.test(t)) return 'RCCB';
  if (/\bacb\b|air\s*circuit|emax|\be[1246]\.2\b/i.test(t)) return 'ACB';
  if (/\bmotor\s*starter|ms1\d{2}\b/i.test(t)) return 'Manual Motor Starter';
  if (/\bsoft\s*starter|pstx\b/i.test(t)) return 'Soft Starter';
  if (/\bvfd\b|variable\s*frequency|acs\d{3}\b/i.test(t)) return 'VFD / Drive';
  return undefined;
}

export function extractElectricalSpecs(text: string): ElectricalSpecs {
  const clean = text.trim();
  const specs: ElectricalSpecs = {};

  specs.category = detectProductCategory(clean);

  // Extract Ampere rating (e.g., "80 Amps", "80A", "80 A", "In=160A")
  // Note: ignore CT secondary ratios like "150 / 05 Amps" so 05A isn't treated as a breaker rating
  const ctRatioMatch = clean.match(/\b(\d+)\s*\/\s*0?[15]\s*(?:a|amp|amps|amperes)?\b/i);
  const cleanForAmp = ctRatioMatch ? clean.replace(ctRatioMatch[0], ` ${ctRatioMatch[1]}A `) : clean;

  const ampMatch = cleanForAmp.match(/(?:(?:in\s*=\s*)|(?:tmf\s+)|(?:\b))(\d+(?:\.\d+)?)\s*(?:a|amp|amps|amperes)\b/i) ||
                   cleanForAmp.match(/\b([1-9]\d{0,3})\s*(?:a|amp|amps|amperes)\b/i) ||
                   cleanForAmp.match(/(?:-C|C)\s*(\d+)\b/i); // e.g. S201-C16 or S201-C 16 -> 16
  if (ampMatch) {
    specs.amperes = `${parseFloat(ampMatch[1])}A`;
  }

  // Extract Poles (e.g. "Triple Pole", "3 Pole", "3P", "Single Pole", "1P", "4P", "Double Pole")
  if (/\b(?:triple\s*pole|3\s*pole|3p|3-pole|tp)\b/i.test(clean)) {
    specs.poles = '3P';
  } else if (/\b(?:four\s*pole|4\s*pole|4p|4-pole|fp|3p\+n)\b/i.test(clean)) {
    specs.poles = '4P';
  } else if (/\b(?:single\s*pole|1\s*pole|1p|1-pole|sp|1p\+n)\b/i.test(clean)) {
    specs.poles = '1P';
  } else if (/\b(?:double\s*pole|2\s*pole|2p|2-pole|dp)\b/i.test(clean)) {
    specs.poles = '2P';
  }

  // Extract Breaking Capacity (e.g., "25 KA", "25kA", "36kA", "6kA", "10kA")
  const kAMatch = clean.match(/\b(\d+)\s*(?:ka|k\.a\.)\b/i);
  if (kAMatch) {
    specs.breakingCapacity = `${kAMatch[1]}kA`;
  }

  // Extract common electrical product series models
  // Ignore generic kA/Amp tokens like 25kA or 16A; look for ABB series prefixes like A1C-125, XT1N, S201-C16, S200, AF16, OT160, MS116, E2.2N
  const cleanNoUnits = clean.replace(/\b\d+\s*(?:ka|amp|amps|a|v|vac|vdc|hz|kw|hp|pole|p)\b/gi, ' ');
  const modelMatch = cleanNoUnits.match(/\b([A-Z]{1,4}\d{1,3}(?:\.\d)?[A-Z]?(?:[- ][A-Z0-9]{1,8})*)\b/i);
  if (modelMatch) {
    specs.modelCode = modelMatch[1].replace('-', ' ').trim();
  }

  // Extract brand
  if (/\babb\b/i.test(clean)) specs.brand = 'ABB';
  else if (/\bschneider\b/i.test(clean)) specs.brand = 'Schneider';
  else if (/\bsiemens\b/i.test(clean)) specs.brand = 'Siemens';

  return specs;
}

function normalize(str: string): string {
  return (str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Smart matching engine combining electrical domain heuristics + Fuse.js fuzzy search
 */
export function matchRequirementsToCatalog(
  requirements: ClientRequirement[],
  catalog: CatalogItem[]
): MatchedItem[] {
  if (!catalog || catalog.length === 0) {
    return requirements.map((req) => createEmptyMatch(req));
  }

  // Configure Fuse.js with weighted fields
  const fuseOptions = {
    includeScore: true,
    threshold: 0.6,
    keys: [
      { name: 'model', weight: 0.4 },
      { name: 'orderCode', weight: 0.25 },
      { name: 'description', weight: 0.25 },
      { name: 'rating', weight: 0.1 },
    ],
  };

  const fuse = new Fuse(catalog, fuseOptions);

  return requirements.map((req) => {
    // Skip catalog matching completely for section headings (e.g., INCOMING, OUTGOING)
    if (isSectionHeadingRequirement(req)) {
      return {
        id: `match-${req.id}`,
        requirement: { ...req, isHeading: true },
        matchScore: 100,
        matchConfidence: 'HEADING',
        candidateMatches: [],
        listPrice: 0,
        discount: 0,
        unitCost: 0,
        rowTotal: 0,
        isManualOverride: false,
        notes: 'Section Heading',
      };
    }

    const combinedReqText = `${req.description} ${req.rating} ${req.brand}`.trim();
    const reqSpecs = extractElectricalSpecs(combinedReqText);

    // Candidates scored by domain rules
    const candidateScores: Array<{
      item: CatalogItem;
      rawScore: number;
      score: number;
      reason: string;
    }> = [];

    // 1. Direct search with Fuse
    const fuseResults = fuse.search(combinedReqText);
    const topFuse = fuseResults.slice(0, 15);

    // 2. Evaluate all catalog items against electrical specs
    for (const item of catalog) {
      let score = 0;
      const reasons: string[] = [];

      const itemCombined = `${item.model} ${item.description} ${item.rating} ${item.orderCode}`;
      const itemSpecs = extractElectricalSpecs(itemCombined);
      if (item.currentRating && !itemSpecs.amperes) {
        itemSpecs.amperes = item.currentRating;
      }
      if (item.poles) {
        itemSpecs.poles = item.poles;
      }
      if (item.breakingCapacity) {
        itemSpecs.breakingCapacity = item.breakingCapacity;
      }

      // Check order code exact match
      const normReq = normalize(combinedReqText);
      const normOrder = normalize(item.orderCode);
      if (normOrder && normReq.includes(normOrder)) {
        score += 80;
        reasons.push('Order Code match');
      }

      // Check Product Category match (prevents MCB matching a Contactor or Switch Disconnector request)
      const itemCategory = item.category || itemSpecs.category;
      if (reqSpecs.category && itemCategory) {
        if (itemCategory.toLowerCase() === reqSpecs.category.toLowerCase()) {
          score += 25;
          reasons.push(`Category (${reqSpecs.category}) match`);
        } else {
          score -= 40;
        }
      }

      // Check model match (e.g. A1C 125, A1N, XT1N, S201-C16, S200, AF16)
      const normModel = normalize(item.model);
      const normDesc = normalize(item.description);
      let exactModelMatched = false;
      if (reqSpecs.modelCode) {
        const normReqModel = normalize(reqSpecs.modelCode);
        const baseModel = normReqModel.split(' ')[0];
        if (normModel.includes(normReqModel) || normReq.includes(normModel)) {
          score += 50;
          exactModelMatched = true;
          reasons.push(`Model pattern '${reqSpecs.modelCode}' match`);
        } else if (baseModel && (normModel.includes(baseModel) || normDesc.includes(baseModel))) {
          score += 30;
          if (normModel.startsWith(baseModel)) exactModelMatched = true;
          reasons.push(`Model series '${baseModel}' match`);
        }
      }

      // Check Ampere rating match (CRUCIAL for electrical pricing)
      if (reqSpecs.amperes) {
        const reqAmpNum = parseInt(reqSpecs.amperes, 10);
        const itemAmpNum = itemSpecs.amperes ? parseInt(itemSpecs.amperes, 10) : null;
        const isContactorModelMatch = exactModelMatched && itemCategory === 'Contactor';

        const ampBoundaryRegex = new RegExp(`\\b${reqAmpNum}\\s*A\\b`, 'i');
        if (itemAmpNum === reqAmpNum) {
          score += 45;
          reasons.push(`Ampere rating (${reqSpecs.amperes}) exact match`);
        } else if (normModel.includes(` ${reqAmpNum} `) || normModel.includes(` ${reqAmpNum}-`) || normModel.includes(`-${reqAmpNum}`) || ampBoundaryRegex.test(itemCombined)) {
          score += 35;
          reasons.push(`Ampere rating (${reqAmpNum}A) matched in model`);
        } else if (itemSpecs.amperes && itemSpecs.amperes !== reqSpecs.amperes && !isContactorModelMatch) {
          // Penalize different ampere rating heavily (e.g. 15A for 80A req)
          score -= 55;
        }
      }

      // Check Poles match (3P, 1P, 4P)
      if (reqSpecs.poles) {
        if (itemSpecs.poles === reqSpecs.poles || (item.poles && item.poles.toLowerCase() === reqSpecs.poles.toLowerCase())) {
          score += 20;
          reasons.push(`Pole configuration (${reqSpecs.poles}) match`);
        } else if (itemSpecs.poles && itemSpecs.poles !== reqSpecs.poles) {
          score -= 30;
        }
      }

      // Check Breaking Capacity match (25kA, 36kA)
      if (reqSpecs.breakingCapacity && (itemSpecs.breakingCapacity === reqSpecs.breakingCapacity || itemCombined.toLowerCase().includes(reqSpecs.breakingCapacity.toLowerCase()))) {
        score += 15;
        reasons.push(`Breaking capacity (${reqSpecs.breakingCapacity}) match`);
      }

      // Check Brand match (penalize non-matching brands like Tence, ITL, Mouua when catalog is ABB)
      if (req.brand && req.brand.trim() && item.brand && item.brand.trim()) {
        if (req.brand.trim().toLowerCase() === item.brand.trim().toLowerCase()) {
          score += 10;
        } else {
          score -= 55;
        }
      }

      // Incorporate Fuse text score if found
      const fuseHit = topFuse.find((f) => f.item.id === item.id);
      if (fuseHit && fuseHit.score !== undefined) {
        // Fuse score: 0 is perfect, 1 is mismatch
        const fusePoints = Math.max(0, (1 - fuseHit.score) * 40);
        score += fusePoints;
      }

      if (score > 15) {
        candidateScores.push({
          item,
          rawScore: score,
          score: Math.min(100, Math.max(0, Math.round(score))),
          reason: reasons.join(', ') || 'Text similarity match',
        });
      }
    }

    // Sort descending by unclamped rawScore so true multi-spec matches always beat partial ties
    candidateScores.sort((a, b) => b.rawScore - a.rawScore);

    const topCandidate = candidateScores[0];
    const topCandidates = candidateScores.slice(0, 5);

    let matchConfidence: MatchedItem['matchConfidence'] = 'UNMATCHED';
    let matchedItem: CatalogItem | undefined = undefined;
    let listPrice = 0;

    if (topCandidate && topCandidate.score >= 45) {
      matchedItem = topCandidate.item;
      listPrice = topCandidate.item.listPrice;

      if (topCandidate.score >= 90) matchConfidence = 'EXACT';
      else if (topCandidate.score >= 75) matchConfidence = 'HIGH';
      else if (topCandidate.score >= 55) matchConfidence = 'MEDIUM';
      else matchConfidence = 'LOW';
    }

    const discount = typeof req.discount === 'number' ? req.discount : 0;
    const unitCost = Number((listPrice * (1 - discount / 100)).toFixed(2));
    const rowTotal = Number((unitCost * (req.qty || 1)).toFixed(2));

    return {
      id: `match-${req.id}`,
      requirement: req,
      matchedCatalogItem: matchedItem,
      matchScore: topCandidate ? topCandidate.score : 0,
      matchConfidence,
      candidateMatches: topCandidates,
      listPrice,
      discount,
      unitCost,
      rowTotal,
      isManualOverride: false,
      notes: topCandidate ? topCandidate.reason : 'No confident match found. Please select or enter price manually.',
    };
  });
}

function createEmptyMatch(req: ClientRequirement): MatchedItem {
  return {
    id: `match-${req.id}`,
    requirement: req,
    matchScore: 0,
    matchConfidence: 'UNMATCHED',
    candidateMatches: [],
    listPrice: 0,
    discount: req.discount || 0,
    unitCost: 0,
    rowTotal: 0,
    isManualOverride: false,
    notes: 'No catalog uploaded yet.',
  };
}

/**
 * Re-calculate costs after manual price or discount changes
 */
export function recalculateItemCost(
  item: MatchedItem,
  overrideListPrice?: number,
  overrideDiscount?: number,
  overrideQty?: number
): MatchedItem {
  const listPrice = overrideListPrice !== undefined ? overrideListPrice : item.listPrice;
  const discount = overrideDiscount !== undefined ? overrideDiscount : item.discount;
  const qty = overrideQty !== undefined ? overrideQty : item.requirement.qty;

  const unitCost = Number((listPrice * (1 - discount / 100)).toFixed(2));
  const rowTotal = Number((unitCost * qty).toFixed(2));

  return {
    ...item,
    listPrice,
    discount,
    unitCost,
    rowTotal,
    requirement: {
      ...item.requirement,
      discount,
      qty,
    },
    isManualOverride: overrideListPrice !== undefined || item.isManualOverride,
  };
}
