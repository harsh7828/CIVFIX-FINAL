/**
 * CIVFIX — Offline Keyword-Based Civic Issue Classifier
 * =====================================================
 * Works 100% offline with regex/pattern matching — no API keys needed.
 * Serves as primary fallback when cloud AI (Gemini/OpenAI) is unavailable.
 *
 * Also supports an optional OpenAI-compatible API endpoint
 * (OpenAI, Groq, Together.ai, OpenRouter, etc.) for when cloud AI is available.
 */

const ISSUE_PATTERNS = {
  pothole: {
    keywords: [
      'pothole', 'pot hole', 'crater in road', 'hole in road', 'road hole',
      'broken road surface', 'sinkhole', 'sinking road', 'crack in road',
      'road collapse', 'depression in road', 'uneven road', 'bumpy road',
      'road cave', 'road damage', 'road broken', 'pit on road',
    ],
    multiplier: 1.0,
  },
  garbage: {
    keywords: [
      'garbage', 'trash', 'waste', 'rubbish', 'dump', 'litter',
      'dumping ground', 'garbage pile', 'waste collection', 'dustbin',
      'not collected', 'overflowing bin', 'garbage bin', 'trash can',
      'uncollected waste', 'garbage heap', 'debris', 'solid waste',
      'door to door collection', 'street waste', 'waste disposal',
    ],
    multiplier: 1.0,
  },
  water_leak: {
    keywords: [
      'water leak', 'leaking water', 'pipe burst', 'burst pipe',
      'water pipe', 'leaking pipe', 'dripping water', 'water main',
      'water supply', 'water damage', 'flooding', 'water logging',
      'water wastage', 'broken pipeline', 'water flowing', 'water shortage',
      'no water', 'dirty water', 'contaminated water', 'borewell',
    ],
    multiplier: 1.0,
  },
  broken_light: {
    keywords: [
      'street light', 'streetlight', 'broken light', 'light not working',
      'light out', 'dark street', 'no light', 'light pole', 'lamp post',
      'flickering light', 'light broken', 'street lamp', 'tube light',
      'led light', 'light fixing', 'electric pole', 'darkness at night',
      'no streetlight', 'pole broken',
    ],
    multiplier: 1.0,
  },
  damaged_road: {
    keywords: [
      'damaged road', 'road damage', 'broken road', 'road repair',
      'road construction', 'road condition', 'speed breaker', 'divider',
      'footpath broken', 'footpath damage', 'sidewalk damage',
      'road surface', 'tar road', 'concrete road', 'patch work',
      'road widening', 'bridge damage', 'flyover damage', 'culvert',
      'road blocked', 'road closed',
    ],
    multiplier: 0.9,
  },
  open_drain: {
    keywords: [
      'open drain', 'drain', 'drainage', 'sewer', 'manhole',
      'drain cover', 'drain blocked', 'clogged drain', 'drainage problem',
      'water logging from drain', 'drain overflow', 'gutter',
      'sewage drain', 'nala', 'nullah', 'drain cleaning',
      'drainage system', 'choked drain', 'covered drain', 'drainage water',
    ],
    multiplier: 1.0,
  },
  encroachment: {
    keywords: [
      'encroachment', 'illegal structure', 'illegal construction',
      'illegal shop', 'hawker', 'vendor blocking', 'occupying road',
      'illegal parking on footpath', 'construction material on road',
      'illegal hoarding', 'banner blocking', 'tent on road',
      'illegal occupation', 'public land grabbed', 'illegal extension',
    ],
    multiplier: 1.0,
  },
  sewage: {
    keywords: [
      'sewage', 'sewerage', 'toilet', 'fecal', 'human waste',
      'sanitation problem', 'septic tank', 'sewer line', 'sewer pipe',
      'sewage treatment', 'black water', 'waste water from toilet',
      'sewer overflow', 'sewer blockage',
    ],
    multiplier: 1.0,
  },
  tree_fallen: {
    keywords: [
      'tree fallen', 'fallen tree', 'tree blocking', 'tree on road',
      'uprooted tree', 'tree branch', 'tree collapse', 'storm tree',
      'broken tree', 'tree hazard', 'tree leaning', 'dead tree',
      'tree removal', 'overgrown tree', 'tree cutting',
    ],
    multiplier: 1.0,
  },
  illegal_dumping: {
    keywords: [
      'illegal dumping', 'illegal dump', 'construction waste dumped',
      'debris dumped', 'rubble dump', 'unauthorized dump',
      'dumping ground', 'building material dumped', 'brick dump',
      'sand dump', 'stone dump', 'muck dumping',
    ],
    multiplier: 0.9,
  },
  footpath_damage: {
    keywords: [
      'footpath', 'sidewalk', 'pavement', 'walking path',
      'pedestrian way', 'pedestrian path', 'walkway broken',
      'tiles broken on footpath', 'footpath tiles', 'path damage',
      'footpath blocked', 'pedestrian bridge',
    ],
    multiplier: 0.85,
  },
};

const SEVERITY_MODIFIERS = {
  critical: {
    keywords: ['emergency', 'accident', 'injured', 'fatal', 'critical', 'life threatening', 'immediate danger', 'fire', 'electrocution', 'collapsed'],
    bonus: 4,
  },
  high: {
    keywords: ['urgent', 'dangerous', 'hazard', 'unsafe', 'major', 'severe', 'serious', 'worsening', 'getting worse', 'heavy damage'],
    bonus: 2,
  },
  moderate: {
    keywords: ['moderate', 'problem', 'issue', 'trouble', 'complaint', 'multiple', 'several people affected'],
    bonus: 0,
  },
  minor: {
    keywords: ['small', 'minor', 'slight', 'tiny', 'negligible', 'cosmetic'],
    bonus: -2,
  },
};

/**
 * Classify a civic issue based on description text alone (no image needed).
 * Returns classification result in the same format as Gemini.
 */
function classifyText(description, userSelectedType = null) {
  if (!description || typeof description !== 'string') {
    return createFallback(userSelectedType, 'No description provided', 0);
  }

  const text = description.toLowerCase().trim();
  const scores = {};
  let totalScore = 0;

  // Score each issue type based on keyword matches
  for (const [issueType, config] of Object.entries(ISSUE_PATTERNS)) {
    let score = 0;
    let matches = [];

    for (const keyword of config.keywords) {
      if (text.includes(keyword.toLowerCase())) {
        score += config.multiplier;
        matches.push(keyword);
      }
    }

    scores[issueType] = { score: score * config.multiplier, matches };
    totalScore += score * config.multiplier;
  }

  // Find the highest scoring issue type
  let bestType = 'other';
  let bestScore = 0;

  for (const [type, data] of Object.entries(scores)) {
    if (data.score > bestScore) {
      bestScore = data.score;
      bestType = type;
    }
  }

  // If user selected a type and it has at least some matches, boost it
  if (userSelectedType && scores[userSelectedType]) {
    scores[userSelectedType].score += 2.0;
    if (scores[userSelectedType].score > bestScore) {
      bestScore = scores[userSelectedType].score;
      bestType = userSelectedType;
    }
  }

  // If user selected a type but no keyword matches, still respect the user's choice
  if (userSelectedType && bestScore < 0.5) {
    bestType = userSelectedType;
    bestScore = 0.5;
  }

  // Determine severity from text
  let severity = 5;
  let severityReason = 'Moderate issue based on description';

  for (const [level, config] of Object.entries(SEVERITY_MODIFIERS)) {
    for (const keyword of config.keywords) {
      if (text.includes(keyword.toLowerCase())) {
        severity = Math.min(10, Math.max(1, severity + config.bonus));
        severityReason = `Detected ${level} urgency keywords in description`;
        break;
      }
    }
  }

  // Confidence based on how decisive the match was
  const confidence = Math.min(0.95, Math.max(0.25, bestScore / Math.max(totalScore, 0.01)));

  // Determine urgency level
  let urgencyLevel = 'medium';
  if (severity >= 8) urgencyLevel = 'critical';
  else if (severity >= 7) urgencyLevel = 'high';
  else if (severity <= 3) urgencyLevel = 'low';

  // Determine estimated age
  const ageIndicators = {
    'Fresh (< 24 hours)': ['just happened', 'today', 'since morning', 'just now', 'recently', 'since yesterday'],
    'Recent (1-7 days)': ['few days', 'this week', 'couple days', 'recently appeared'],
    'Moderate (1-4 weeks)': ['few weeks', 'since last month', 'couple weeks'],
    'Old (1-3 months)': ['months', 'long time', 'since last season'],
    'Chronic (3+ months)': ['years', 'chronic', 'persistent', 'always been', 'for years'],
  };

  let estimatedAge = 'Moderate (1-4 weeks)';
  for (const [age, indicators] of Object.entries(ageIndicators)) {
    for (const indicator of indicators) {
      if (text.includes(indicator)) {
        estimatedAge = age;
        break;
      }
    }
  }

  // Safety risk
  let safetyRisk = 'low';
  if (severity >= 8) safetyRisk = 'immediate';
  else if (severity >= 6) safetyRisk = 'moderate';

  // Suggest department
  const deptMap = {
    pothole: 'PWD Roads',
    damaged_road: 'PWD Roads',
    garbage: 'Sanitation Department',
    water_leak: 'Water Works',
    broken_light: 'Electricity Board',
    open_drain: 'Sanitation Department',
    encroachment: 'Municipal Corporation',
    sewage: 'Sanitation Department',
    tree_fallen: 'Parks & Gardens',
    illegal_dumping: 'Sanitation Department',
    footpath_damage: 'PWD Roads',
  };

  // Generate title
  const titles = {
    pothole: 'Pothole reported',
    garbage: 'Garbage accumulation issue',
    water_leak: 'Water leakage problem',
    broken_light: 'Street light malfunction',
    damaged_road: 'Damaged road reported',
    open_drain: 'Open drain issue',
    encroachment: 'Encroachment reported',
    sewage: 'Sewage problem reported',
    tree_fallen: 'Fallen tree reported',
    illegal_dumping: 'Illegal dumping reported',
    footpath_damage: 'Footpath damage reported',
    other: 'Civic issue reported',
  };

  return {
    category: bestType,
    severity,
    severityReason,
    estimatedAge,
    confidence,
    suggestedDepartment: deptMap[bestType] || 'Municipal Corporation',
    urgencyLevel,
    aiTitle: titles[bestType] || 'Civic issue reported',
    issueDetails: `Issue type: ${bestType.replace(/_/g, ' ')}. Severity: ${severity}/10. ${severityReason}.`,
    safetyRisk,
    affectedArea: 'Area specified in description',
    source: 'keyword-classifier',
  };
}

function createFallback(userSelectedType, reason, confidence = 0) {
  return {
    category: userSelectedType || 'other',
    severity: 5,
    severityReason: reason,
    estimatedAge: 'Unknown',
    confidence,
    suggestedDepartment: 'General',
    urgencyLevel: 'medium',
    aiTitle: 'Civic issue reported',
    issueDetails: '',
    safetyRisk: 'low',
    affectedArea: 'Unknown',
    source: 'fallback',
  };
}

module.exports = { classifyText, ISSUE_PATTERNS, createFallback };