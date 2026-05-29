/**
 * CIVFIX — Infrastructure Budget Estimator & BoQ Generator
 * =========================================================
 * Estimates repair costs based on:
 *   - Issue type (standardized SOR rates)
 *   - Severity level
 *   - Estimated affected area
 *   - Deterioration forecasting (future cost if delayed)
 *
 * Generates:
 *   - Line-item cost breakdown (BoQ)
 *   - PDF/Excel-ready structured data
 *   - Procurement-ready summary
 *
 * Rate sources: State PWD SOR (Schedule of Rates) — Bhopal Municipal Corporation
 */

// ─── Unit Rate Database (INR, Bhopal MPC SOR 2024-25) ─────────────────────────

const SOR_RATES = {
  pothole: {
    unit: 'sq_meter',
    baseRate: 850, // INR per sq.m. for bituminous patching
    materials: {
      bitumen: { rate: 65, unit: 'kg_per_sqm', label: 'Bitumen (VG-30)' },
      aggregate: { rate: 180, unit: 'kg_per_sqm', label: 'Coarse Aggregate (20mm)' },
      tackCoat: { rate: 35, unit: 'litre_per_sqm', label: 'Tack Coat Emulsion' },
      labour: { rate: 250, unit: 'per_sqm', label: 'Skilled + Unskilled Labour' },
      compaction: { rate: 120, unit: 'per_sqm', label: 'Roller Compaction' },
      transport: { rate: 200, unit: 'lump_sum_per_site', label: 'Material Transport' },
    },
    areaFactor: 3, // Typical pothole area (sq.m.)
    deteriorationRate: 1.25, // 25% more expensive if delayed 30 days
  },
  garbage: {
    unit: 'ton',
    baseRate: 3200, // INR per ton collection + disposal
    materials: {
      collection: { rate: 800, unit: 'per_ton', label: 'Door-to-door Collection' },
      transport: { rate: 600, unit: 'per_ton', label: 'Transport to Landfill' },
      processing: { rate: 1200, unit: 'per_ton', label: 'Segregation & Processing' },
      disposal: { rate: 600, unit: 'per_ton', label: 'Sanitary Landfill Disposal' },
    },
    areaFactor: 0.5, // Typical garbage pile (tons)
    deteriorationRate: 1.15,
  },
  water_leak: {
    unit: 'meter',
    baseRate: 4200, // INR per meter of pipeline repair
    materials: {
      pipe: { rate: 1500, unit: 'per_meter', label: 'DI/HDPE Pipe (110mm)' },
      fittings: { rate: 600, unit: 'per_joint', label: 'Couplers, Elbows, Valves' },
      excavation: { rate: 800, unit: 'per_meter', label: 'Trench Excavation' },
      backfill: { rate: 500, unit: 'per_meter', label: 'Backfill & Compaction' },
      restoration: { rate: 800, unit: 'per_meter', label: 'Surface Restoration' },
    },
    areaFactor: 3, // Typical leak length (meters)
    deteriorationRate: 1.4,
  },
  broken_light: {
    unit: 'unit',
    baseRate: 8500, // INR per street light replacement
    materials: {
      fixture: { rate: 3500, unit: 'per_unit', label: 'LED Fixture (60W)' },
      pole: { rate: 0, unit: 'per_unit', label: 'Pole (if damaged)' },
      wiring: { rate: 1200, unit: 'per_unit', label: 'Wiring & Junction Box' },
      labour: { rate: 1800, unit: 'per_unit', label: 'Installation Labour' },
      connection: { rate: 2000, unit: 'per_unit', label: 'Electrical Connection' },
    },
    areaFactor: 1, // Single light
    deteriorationRate: 1.0, // Lights don't deteriorate further
  },
  damaged_road: {
    unit: 'sq_meter',
    baseRate: 1450, // INR per sq.m. road resurfacing
    materials: {
      milling: { rate: 250, unit: 'per_sqm', label: 'Cold Milling (50mm)' },
      bitumen: { rate: 120, unit: 'kg_per_sqm', label: 'Bitumen (VG-40)' },
      aggregate: { rate: 280, unit: 'kg_per_sqm', label: 'Graded Aggregate' },
      tackCoat: { rate: 40, unit: 'litre_per_sqm', label: 'Tack Coat' },
      laying: { rate: 350, unit: 'per_sqm', label: 'Paving & Rolling' },
      marking: { rate: 80, unit: 'per_sqm', label: 'Road Markings' },
      transport: { rate: 330, unit: 'lump_sum', label: 'Transport & Overheads' },
    },
    areaFactor: 15, // Typical road damage area (sq.m.)
    deteriorationRate: 1.5,
  },
  open_drain: {
    unit: 'meter',
    baseRate: 5800,
    materials: {
      desilting: { rate: 600, unit: 'per_meter', label: 'Desilting & Cleaning' },
      concrete: { rate: 1800, unit: 'per_meter', label: 'RCC Drain Construction' },
      covers: { rate: 1200, unit: 'per_slab', label: 'RCC Cover Slabs' },
      labour: { rate: 1400, unit: 'per_meter', label: 'Labour & Formwork' },
      disposal: { rate: 800, unit: 'per_meter', label: 'Silt Disposal' },
    },
    areaFactor: 5,
    deteriorationRate: 1.3,
  },
  encroachment: {
    unit: 'sq_meter',
    baseRate: 1200,
    materials: {
      demolition: { rate: 400, unit: 'per_sqm', label: 'Structure Demolition' },
      clearance: { rate: 300, unit: 'per_sqm', label: 'Debris Clearance' },
      restoration: { rate: 500, unit: 'per_sqm', label: 'Surface Restoration' },
    },
    areaFactor: 10,
    deteriorationRate: 1.1,
  },
  sewage: {
    unit: 'meter',
    baseRate: 8500,
    materials: {
      excavation: { rate: 1500, unit: 'per_meter', label: 'Deep Excavation' },
      pipe: { rate: 2800, unit: 'per_meter', label: 'Sewer Pipe (300mm)' },
      manhole: { rate: 3000, unit: 'per_unit', label: 'Manhole Construction' },
      backfill: { rate: 1200, unit: 'per_meter', label: 'Backfill & Compact' },
    },
    areaFactor: 4,
    deteriorationRate: 1.6,
  },
  tree_fallen: {
    unit: 'unit',
    baseRate: 3500,
    materials: {
      cutting: { rate: 1200, unit: 'per_tree', label: 'Tree Cutting & Sectioning' },
      removal: { rate: 1500, unit: 'per_tree', label: 'Debris Removal' },
      transport: { rate: 800, unit: 'per_tree', label: 'Transport to Dump Yard' },
    },
    areaFactor: 1,
    deteriorationRate: 1.0,
  },
  illegal_dumping: {
    unit: 'ton',
    baseRate: 1800,
    materials: {
      loading: { rate: 400, unit: 'per_ton', label: 'Mechanical Loading' },
      transport: { rate: 500, unit: 'per_ton', label: 'Transport to Landfill' },
      processing: { rate: 600, unit: 'per_ton', label: 'C&D Waste Processing' },
      disposal: { rate: 300, unit: 'per_ton', label: 'Disposal Fee' },
    },
    areaFactor: 2,
    deteriorationRate: 1.15,
  },
  footpath_damage: {
    unit: 'sq_meter',
    baseRate: 950,
    materials: {
      demolition: { rate: 150, unit: 'per_sqm', label: 'Remove Damaged Tiles' },
      basePrep: { rate: 200, unit: 'per_sqm', label: 'Base Preparation' },
      tiles: { rate: 350, unit: 'per_sqm', label: 'Interlocking Paver Blocks' },
      labour: { rate: 250, unit: 'per_sqm', label: 'Laying & Finishing' },
    },
    areaFactor: 6,
    deteriorationRate: 1.2,
  },
  other: {
    unit: 'lump_sum',
    baseRate: 5000,
    materials: {},
    areaFactor: 1,
    deteriorationRate: 1.2,
  },
};

// ─── Budget Estimation ────────────────────────────────────────────────────────

/**
 * Estimates repair cost for a complaint.
 * Uses issue type, severity, and affected area to compute cost.
 */
function estimateRepairCost(complaint) {
  const issueType = complaint.issueType || 'other';
  const severity = complaint.severity || 5;
  const rates = SOR_RATES[issueType] || SOR_RATES.other;

  // Estimate area based on AI analysis or use default
  let areaSize = rates.areaFactor;

  // Try to parse area from AI analysis
  const affectedArea = complaint.aiAnalysis?.affectedArea || '';
  const areaMatch = affectedArea.match(/(\d+(?:\.\d+)?)/);
  if (areaMatch) {
    areaSize = parseFloat(areaMatch[1]) || rates.areaFactor;
  }

  // Severity multiplier: higher severity = bigger area / more work
  const severityMultiplier = 0.5 + severity * 0.15; // 0.65x for sev=1, 2.0x for sev=10

  const lineItems = [];
  let subtotal = 0;

  // Generate line items from materials
  for (const [key, item] of Object.entries(rates.materials)) {
    const qty = Math.max(1, Math.round(areaSize * severityMultiplier));
    const amount = Math.round(item.rate * qty);
    lineItems.push({
      item: item.label,
      unit: item.unit,
      rate: item.rate,
      quantity: qty,
      amount,
    });
    subtotal += amount;
  }

  // Add GST (18%)
  const gst = Math.round(subtotal * 0.18);
  const contingency = Math.round(subtotal * 0.05); // 5% contingency
  const grandTotal = subtotal + gst + contingency;

  // Deterioration forecast
  const futureCost30Days = Math.round(grandTotal * rates.deteriorationRate);
  const futureCost90Days = Math.round(grandTotal * (1 + (rates.deteriorationRate - 1) * 3));

  return {
    issueType,
    severity,
    estimatedArea: `${Math.round(areaSize)} ${rates.unit}`,
    unitRates: rates,
    lineItems,
    subtotal,
    gst,
    contingency,
    grandTotal,
    deteriorationForecast: {
      currentEstimate: grandTotal,
      in30Days: futureCost30Days,
      in90Days: futureCost90Days,
      dailyCostOfDelay: Math.round((futureCost30Days - grandTotal) / 30),
    },
    generatedAt: new Date(),
    sorVersion: 'Bhopal MPC SOR 2024-25',
  };
}

/**
 * Generates BoQ (Bill of Quantities) in a structured format ready for:
 * - PDF generation
 * - Excel export
 * - Procurement documentation
 */
function generateBoQ(estimate) {
  const srNo = (i) => String(i + 1).padStart(2, '0');

  return {
    header: {
      title: 'BILL OF QUANTITIES',
      description: `Civic Infrastructure Repair — ${estimate.issueType.replace(/_/g, ' ').toUpperCase()}`,
      sorVersion: estimate.sorVersion,
      generatedDate: estimate.generatedAt.toISOString().split('T')[0],
      reference: `CIVFIX-BOQ-${Date.now().toString(36).toUpperCase()}`,
    },
    summary: {
      issueType: estimate.issueType,
      severity: `${estimate.severity}/10`,
      estimatedArea: estimate.estimatedArea,
      subtotal: estimate.subtotal,
      gstPercent: '18%',
      gstAmount: estimate.gst,
      contingencyPercent: '5%',
      contingencyAmount: estimate.contingency,
      grandTotal: estimate.grandTotal,
    },
    items: estimate.lineItems.map((item, i) => ({
      srNo: srNo(i),
      description: item.item,
      unit: item.unit,
      rate: item.rate,
      quantity: item.quantity,
      amount: item.amount,
    })),
    deterioration: {
      currentEstimate: estimate.grandTotal,
      estimatedIn30Days: estimate.deteriorationForecast.in30Days,
      estimatedIn90Days: estimate.deteriorationForecast.in90Days,
      dailyCostOfDelay: estimate.deteriorationForecast.dailyCostOfDelay,
    },
    notes: [
      'Rates as per Bhopal Municipal Corporation SOR 2024-25',
      'GST @ 18% included',
      '5% contingency provision for unforeseen conditions',
      'Estimate valid for 30 days from generation date',
      'Actual costs may vary based on site conditions',
    ],
  };
}

/**
 * Generates CSV string from BoQ for Excel export.
 */
function generateCsvReport(estimate) {
  const boq = generateBoQ(estimate);
  const rows = [
    ['CIVFIX — Bill of Quantities', '', '', '', ''],
    ['Reference:', boq.header.reference, '', '', ''],
    ['Issue Type:', estimate.issueType.replace(/_/g, ' '), 'Severity:', `${estimate.severity}/10`, ''],
    ['Estimated Area:', estimate.estimatedArea, '', '', ''],
    ['', '', '', '', ''],
    ['Sr No', 'Description', 'Unit', 'Rate (INR)', 'Quantity', 'Amount (INR)'],
  ];

  for (const item of boq.items) {
    rows.push([item.srNo, item.description, item.unit, item.rate.toString(), item.quantity.toString(), item.amount.toString()]);
  }

  rows.push(['', '', '', '', '', '']);
  rows.push(['', '', '', 'Subtotal', '', estimate.subtotal.toString()]);
  rows.push(['', '', '', 'GST (18%)', '', estimate.gst.toString()]);
  rows.push(['', '', '', 'Contingency (5%)', '', estimate.contingency.toString()]);
  rows.push(['', '', '', 'GRAND TOTAL', '', estimate.grandTotal.toString()]);
  rows.push(['', '', '', '', '', '']);
  rows.push(['Deterioration Forecast:', '', '', '', '', '']);
  rows.push(['In 30 Days:', estimate.deteriorationForecast.in30Days.toString(), '', '', '', '']);
  rows.push(['In 90 Days:', estimate.deteriorationForecast.in90Days.toString(), '', '', '', '']);
  rows.push(['Daily Cost of Delay:', estimate.deteriorationForecast.dailyCostOfDelay.toString(), '', '', '', '']);

  return rows.map((row) => row.join(',')).join('\n');
}

/**
 * Calculates deterioration forecast for a list of pending complaints.
 * Shows the financial impact of delayed resolution.
 */
function calculateDeteriorationImpact(complaints) {
  const estimates = complaints.map((c) => estimateRepairCost(c));

  const totalCurrent = estimates.reduce((sum, e) => sum + e.grandTotal, 0);
  const total30Days = estimates.reduce((sum, e) => sum + e.deteriorationForecast.in30Days, 0);
  const total90Days = estimates.reduce((sum, e) => sum + e.deteriorationForecast.in90Days, 0);

  return {
    complaintsCount: complaints.length,
    currentTotalCost: totalCurrent,
    costIn30Days: total30Days,
    costIn90Days: total90Days,
    savingsIfResolvedNow: total90Days - totalCurrent,
    topExpensive: estimates
      .sort((a, b) => b.grandTotal - a.grandTotal)
      .slice(0, 5)
      .map((e) => ({
        issueType: e.issueType,
        severity: e.severity,
        grandTotal: e.grandTotal,
      })),
  };
}

module.exports = {
  estimateRepairCost,
  generateBoQ,
  generateCsvReport,
  calculateDeteriorationImpact,
  SOR_RATES,
};