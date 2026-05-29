/**
 * CIVFIX — Enhanced NLP Duplicate Detection
 * ==========================================
 * Augments the existing GPS proximity-based duplicate detector with:
 *   - Text similarity via Jaccard index / token overlap
 *   - Fuzzy matching on issue title + description
 *   - Category-aware weighted scoring
 */

const Complaint = require('../models/Complaint');

// ─── Text Processing Helpers ──────────────────────────────────────────────────

function tokenize(text) {
  if (!text) return [];
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .filter((t) => t.length > 2);
}

function jaccardSimilarity(setA, setB) {
  if (setA.size === 0 || setB.size === 0) return 0;
  const intersection = new Set([...setA].filter((x) => setB.has(x)));
  const union = new Set([...setA, ...setB]);
  return intersection.size / union.size;
}

function diceSimilarity(setA, setB) {
  if (setA.size === 0 || setB.size === 0) return 0;
  const intersection = new Set([...setA].filter((x) => setB.has(x)));
  return (2 * intersection.size) / (setA.size + setB.size);
}

/**
 * Computes fuzzy text similarity between two strings.
 * Combines Jaccard + Dice for robustness.
 * Returns 0.0 - 1.0
 */
function textSimilarity(txt1, txt2) {
  if (!txt1 || !txt2) return 0;
  const tokens1 = new Set(tokenize(txt1));
  const tokens2 = new Set(tokenize(txt2));

  if (tokens1.size < 3 && tokens2.size < 3) return 0;

  const jaccard = jaccardSimilarity(tokens1, tokens2);
  const dice = diceSimilarity(tokens1, tokens2);
  return (jaccard + dice) / 2;
}

// ─── Categorical Weighting ────────────────────────────────────────────────────

/**
 * Some issue types are more likely to have legitimate duplicates
 * (e.g., potholes on the same road in different spots).
 * This weights the similarity based on category specificity.
 */
const CATEGORY_SPECIFICITY = {
  pothole: 0.6,
  garbage: 0.5,
  water_leak: 0.7,
  broken_light: 0.8,
  damaged_road: 0.5,
  open_drain: 0.7,
  encroachment: 0.9,
  sewage: 0.7,
  tree_fallen: 0.9,
  illegal_dumping: 0.6,
  footpath_damage: 0.8,
  other: 0.4,
};

// ─── Main Detection ───────────────────────────────────────────────────────────

/**
 * Finds potential duplicates within a radius using NLP similarity scoring.
 *
 * @param {Object} newComplaint - The complaint being filed
 * @param {Number} radiusMeters - Search radius (default: 300)
 * @returns {Object|null} - Best matching duplicate or null
 */
async function findNlpDuplicate(newComplaint, radiusMeters = 300) {
  try {
    const coords = newComplaint.location?.coordinates?.coordinates;
    if (!coords || coords[0] === 0 || !coords[0]) return null;

    const [lng, lat] = coords;

    const fourteenDaysAgo = new Date();
    fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);

    const candidates = await Complaint.find({
      'location.coordinates': {
        $near: {
          $geometry: { type: 'Point', coordinates: [lng, lat] },
          $maxDistance: radiusMeters,
        },
      },
      status: { $nin: ['verified_resolved', 'rejected'] },
      createdAt: { $gte: fourteenDaysAgo },
      _id: { $ne: newComplaint._id },
    })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    if (candidates.length === 0) return null;

    let bestMatch = null;
    let bestScore = 0;

    for (const candidate of candidates) {
      // 1. Title similarity
      const titleSim = textSimilarity(
        newComplaint.title,
        candidate.title
      );

      // 2. Description similarity
      const descSim = textSimilarity(
        newComplaint.description,
        candidate.description
      );

      // 3. Issue type bonus (same type = strong indicator)
      const typeBonus = newComplaint.issueType === candidate.issueType ? 0.3 : 0;

      // 4. Category specificity weighting
      const specificityWeight =
        CATEGORY_SPECIFICITY[newComplaint.issueType] || 0.5;

      // Composite NLP score
      const nlpScore =
        (titleSim * 0.3 + descSim * 0.7 + typeBonus) * specificityWeight;

      // 5. Proximity bonus (closer = more likely duplicate)
      const distLng = Math.abs((candidate.location?.coordinates?.coordinates?.[0] || 0) - lng);
      const distLat = Math.abs((candidate.location?.coordinates?.coordinates?.[1] || 0) - lat);
      const approxDistance = Math.sqrt(distLng * distLng + distLat * distLat) * 111000; // approx meters
      const proximityBonus = Math.max(0, 0.2 * (1 - approxDistance / radiusMeters));

      const compositeScore = nlpScore + proximityBonus;

      if (compositeScore > bestScore && compositeScore > 0.35) {
        bestScore = compositeScore;
        bestMatch = {
          complaint: candidate,
          score: compositeScore,
          breakdown: {
            titleSimilarity: titleSim,
            descriptionSimilarity: descSim,
            typeBonus,
            proximityBonus,
            specificityWeight,
          },
        };
      }
    }

    return bestMatch ? bestMatch.complaint : null;
  } catch (error) {
    console.error('[NLP Duplicate] Detection error:', error.message);
    return null;
  }
}

module.exports = { findNlpDuplicate, textSimilarity, tokenize };