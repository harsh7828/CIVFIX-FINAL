/**
 * CIVFIX — Enhanced Citizen Trust Score Engine
 * =============================================
 * Extends the basic trust score with:
 *   - Spam detection (repeated similar descriptions, rapid-fire reports)
 *   - Complaint accuracy weighting (verified vs rejected ratio)
 *   - Moderation routing flags for low-trust accounts
 *   - Fast-track routing for high-trust users
 */

const Complaint = require('../models/Complaint');

// ─── Spam Detection ───────────────────────────────────────────────────────────

/**
 * Detects potential spam patterns for a user.
 * Returns { isSuspicious, score, reasons[] }
 */
async function detectSpam(userId) {
  const reasons = [];
  let spamScore = 0;

  // Get user's last 20 complaints
  const recentComplaints = await Complaint.find({ reportedBy: userId })
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();

  if (recentComplaints.length < 3) {
    return { isSuspicious: false, score: 0, reasons: [] };
  }

  // 1. Check for rapid-fire reports (more than 5 in 1 hour)
  if (recentComplaints.length >= 5) {
    const newest = new Date(recentComplaints[0].createdAt);
    const fifth = new Date(recentComplaints[4].createdAt);
    const hourDiff = (newest - fifth) / (1000 * 60 * 60);
    if (hourDiff < 1) {
      spamScore += 30;
      reasons.push(`rapid_fire: 5+ reports in ${Math.round(hourDiff * 60)} minutes`);
    }
  }

  // 2. Check for very similar descriptions (even if different issue types)
  const descriptions = recentComplaints.map((c) =>
    (c.description || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .trim()
  );
  const uniqueTokens = new Set();
  descriptions.forEach((d) => {
    d.split(/\s+/).filter((t) => t.length > 3).forEach((t) => uniqueTokens.add(t));
  });

  if (uniqueTokens.size < 8 && descriptions.length >= 3) {
    spamScore += 20;
    reasons.push('low_vocabulary: repeated near-identical descriptions');
  }

  // 3. Check rejection rate
  const rejected = recentComplaints.filter((c) =>
    ['rejected', 'duplicateOf'].some((s) => c.status === s || c.duplicateOf)
  ).length;
  if (rejected >= 3 && recentComplaints.length >= 5) {
    spamScore += 25;
    reasons.push(`high_rejection: ${rejected}/${recentComplaints.length} rejected or duplicate`);
  }

  // 4. No images uploaded frequently
  const withoutImages = recentComplaints.filter(
    (c) => !c.media?.beforeImages || c.media.beforeImages.length === 0
  ).length;
  if (withoutImages === recentComplaints.length && recentComplaints.length >= 5) {
    spamScore += 15;
    reasons.push('no_images: all recent reports lack photo evidence');
  }

  return {
    isSuspicious: spamScore >= 40,
    score: spamScore,
    reasons,
  };
}

// ─── Accuracy Weighting ───────────────────────────────────────────────────────

/**
 * Calculates complaint accuracy ratio for a user.
 * Accuracy = verified_resolved / (verified_resolved + rejected)
 */
async function calculateAccuracy(user) {
  if (!user || user.totalReports === 0) return 0.5;

  const verified = await Complaint.countDocuments({
    reportedBy: user._id,
    status: 'verified_resolved',
  });

  const rejected = await Complaint.countDocuments({
    reportedBy: user._id,
    status: 'rejected',
  });

  const total = verified + rejected;
  if (total === 0) return 0.5;
  return verified / total;
}

// ─── Comprehensive Trust Score ────────────────────────────────────────────────

/**
 * Calculates a comprehensive trust score for a user.
 * Base formula (from trustScoreCalculator):
 *   accuracy = verifiedReports / totalReports
 *   score = accuracy * 80 + min(20, totalReports * 2)
 *
 * Enhanced with:
 *   - Spam penalty (up to -20)
 *   - Verified bonus (up to +15 for high-accuracy users)
 *   - Streak bonus (days active reporting)
 */
async function calculateComprehensiveTrustScore(user) {
  if (!user || user.totalReports === 0) return 50;

  const baseAccuracy = user.totalReports > 0 ? user.verifiedReports / user.totalReports : 0;

  // Find active days (streak bonus)
  const complaintDates = await Complaint.find({ reportedBy: user._id })
    .select('createdAt')
    .sort({ createdAt: 1 })
    .lean();

  const uniqueActiveDays = new Set(
    complaintDates.map((c) => {
      const d = new Date(c.createdAt);
      return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    })
  );
  const activeDays = uniqueActiveDays.size;

  // Calculate spam penalty
  const spamResult = await detectSpam(user._id);
  const spamPenalty = spamResult.isSuspicious ? Math.min(30, spamResult.score * 0.5) : 0;

  // Calculate accuracy bonus
  const accuracyBonus = baseAccuracy > 0.8 ? 10 : baseAccuracy > 0.6 ? 5 : 0;

  // Streak bonus: active on 7+ different days = +5, 30+ = +10
  const streakBonus = activeDays >= 30 ? 10 : activeDays >= 7 ? 5 : 0;

  // Experience bonus
  const experienceBonus = Math.min(20, user.totalReports * 2);

  // Final score
  let score = Math.round(baseAccuracy * 70 + experienceBonus + accuracyBonus + streakBonus - spamPenalty);

  // Clamp between 0-100
  score = Math.max(0, Math.min(100, score));

  return score;
}

// ─── Moderation Routing ───────────────────────────────────────────────────────

/**
 * Determines moderation routing based on trust score.
 * Returns the routing action and flags for the complaint pipeline.
 */
function getTrustRouting(user) {
  const score = user.trustScore || 50;

  if (score >= 80) {
    return {
      level: 'fast_track',
      autoAssign: true,
      requiresModeration: false,
      priorityBoost: 0.3,
      label: 'High Trust — Fast Track',
    };
  }

  if (score >= 60) {
    return {
      level: 'standard',
      autoAssign: true,
      requiresModeration: false,
      priorityBoost: 0,
      label: 'Standard Trust',
    };
  }

  if (score >= 30) {
    return {
      level: 'elevated_review',
      autoAssign: false,
      requiresModeration: true,
      priorityBoost: -0.1,
      label: 'Low Trust — Review Required',
    };
  }

  return {
    level: 'flagged',
    autoAssign: false,
    requiresModeration: true,
    priorityBoost: -0.3,
    label: 'Very Low Trust — Flagged',
    quarantine: true,
  };
}

module.exports = {
  detectSpam,
  calculateAccuracy,
  calculateComprehensiveTrustScore,
  getTrustRouting,
};