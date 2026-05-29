/**
 * Priority Score = (Severity × 10) + (Report Count × 5) + (Upvotes × 2) + (Age in Days × 2)
 * No caps — raw community-driven signal. Higher = more urgent.
 */
function calculatePriorityScore(complaint) {
  const severity = complaint.severity || 5;
  const reportCount = complaint.reportCount || 1;
  const upvoteCount = Array.isArray(complaint.upvotes) ? complaint.upvotes.length : 0;
  const ageInDays =
    (Date.now() - new Date(complaint.createdAt || Date.now()).getTime()) /
    (1000 * 60 * 60 * 24);

  const severityWeight = severity * 10;
  const reportWeight = reportCount * 5;
  const upvoteWeight = upvoteCount * 2;
  const ageWeight = ageInDays * 2;

  return Math.round(severityWeight + reportWeight + upvoteWeight + ageWeight);
}

/**
 * Community Impact Levels based on report count:
 *   1 Report       → individual
 *   2–4 Reports    → community
 *   5–9 Reports    → high_impact
 *   10+ Reports    → critical_community
 */
function getImpactLevel(reportCount) {
  const count = reportCount || 1;
  if (count >= 10) return 'critical_community';
  if (count >= 5) return 'high_impact';
  if (count >= 2) return 'community';
  return 'individual';
}

function getSeverityLabel(severity) {
  if (severity <= 3) return 'low';
  if (severity <= 5) return 'medium';
  if (severity <= 7) return 'high';
  return 'critical';
}

function getSeverityColor(severity) {
  if (severity <= 3) return '#718096';
  if (severity <= 5) return '#C47F00';
  if (severity <= 7) return '#E07818';
  if (severity <= 9) return '#D12B2B';
  return '#7A1515';
}

module.exports = { calculatePriorityScore, getSeverityLabel, getSeverityColor, getImpactLevel };
