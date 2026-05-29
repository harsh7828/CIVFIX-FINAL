/**
 * CIVFIX Gamification Service
 * ============================
 * Badge system, impact scoring, and leaderboard calculations.
 * All badges auto-update when a complaint is created, verified, or upvoted.
 */

const Complaint = require('../models/Complaint');

// ─── Badge Definitions ────────────────────────────────────────────────────────
const BADGES = {
  first_report: {
    id: 'first_report',
    name: 'First Report',
    emoji: '📋',
    description: 'Filed your first civic complaint',
    tier: 'bronze',
    color: '#CD7F32',
  },
  five_reports: {
    id: 'five_reports',
    name: 'Civic Reporter',
    emoji: '📢',
    description: 'Reported 5 civic issues',
    tier: 'bronze',
    color: '#CD7F32',
  },
  ten_reports: {
    id: 'ten_reports',
    name: 'Dedicated Citizen',
    emoji: '🏅',
    description: 'Reported 10 civic issues',
    tier: 'silver',
    color: '#A8A8A8',
  },
  twenty_five_reports: {
    id: 'twenty_five_reports',
    name: 'City Guardian',
    emoji: '🛡️',
    description: 'Reported 25 civic issues',
    tier: 'gold',
    color: '#FFD700',
  },
  first_verified: {
    id: 'first_verified',
    name: 'Fix Verified',
    emoji: '✅',
    description: 'First fix verified by AI',
    tier: 'bronze',
    color: '#CD7F32',
  },
  five_verified: {
    id: 'five_verified',
    name: 'Reliable Reporter',
    emoji: '🎯',
    description: '5 verified fixes',
    tier: 'silver',
    color: '#A8A8A8',
  },
  ten_verified: {
    id: 'ten_verified',
    name: 'Truth Teller',
    emoji: '💎',
    description: '10 verified fixes',
    tier: 'gold',
    color: '#FFD700',
  },
  ten_upvotes: {
    id: 'ten_upvotes',
    name: 'Community Voice',
    emoji: '🗳️',
    description: 'Received 10 total upvotes across your complaints',
    tier: 'silver',
    color: '#A8A8A8',
  },
  fifty_upvotes: {
    id: 'fifty_upvotes',
    name: 'People\'s Champion',
    emoji: '👑',
    description: 'Received 50 total upvotes across your complaints',
    tier: 'gold',
    color: '#FFD700',
  },
  photo_journalist: {
    id: 'photo_journalist',
    name: 'Photo Journalist',
    emoji: '📸',
    description: 'Uploaded photos with 10+ complaints',
    tier: 'bronze',
    color: '#CD7F32',
  },
  speed_demon: {
    id: 'speed_demon',
    name: 'Speed Reporter',
    emoji: '⚡',
    description: '3 complaints resolved within 48 hours',
    tier: 'silver',
    color: '#A8A8A8',
  },
  streak_3: {
    id: 'streak_3',
    name: '3-Day Streak',
    emoji: '🔥',
    description: 'Reported issues on 3 consecutive days',
    tier: 'bronze',
    color: '#CD7F32',
  },
  streak_7: {
    id: 'streak_7',
    name: 'Weekly Warrior',
    emoji: '🌟',
    description: 'Reported issues on 7 consecutive days',
    tier: 'gold',
    color: '#FFD700',
  },
  ward_hero: {
    id: 'ward_hero',
    name: 'Ward Hero',
    emoji: '🏆',
    description: 'Top reporter in your ward this month',
    tier: 'gold',
    color: '#FFD700',
  },
  high_accuracy: {
    id: 'high_accuracy',
    name: 'Accurate Eye',
    emoji: '🎯',
    description: 'Trust score above 80%',
    tier: 'gold',
    color: '#FFD700',
  },
};

/**
 * Calculate all badges for a user based on their complaint history.
 * Returns the list of newly earned badges (not previously earned).
 */
async function calculateBadges(userId) {
  const complaints = await Complaint.find({ reportedBy: userId }).lean();
  const verified = complaints.filter((c) => c.status === 'verified_resolved');
  const totalUpvotes = complaints.reduce((sum, c) => sum + (c.upvotes?.length || 0), 0);

  const earned = [];

  // Report count badges
  if (complaints.length >= 1) earned.push('first_report');
  if (complaints.length >= 5) earned.push('five_reports');
  if (complaints.length >= 10) earned.push('ten_reports');
  if (complaints.length >= 25) earned.push('twenty_five_reports');

  // Verified badges
  if (verified.length >= 1) earned.push('first_verified');
  if (verified.length >= 5) earned.push('five_verified');
  if (verified.length >= 10) earned.push('ten_verified');

  // Upvote badges
  if (totalUpvotes >= 10) earned.push('ten_upvotes');
  if (totalUpvotes >= 50) earned.push('fifty_upvotes');

  // Photo journalist
  const complaintsWithPhotos = complaints.filter(
    (c) => c.media?.beforeImages && c.media.beforeImages.length > 0
  );
  if (complaintsWithPhotos.length >= 10) earned.push('photo_journalist');

  // Speed demon — 3+ complaints resolved within 48 hours
  const fastResolved = complaints.filter((c) => {
    if (!c.resolvedAt || !c.createdAt) return false;
    const hours = (new Date(c.resolvedAt) - new Date(c.createdAt)) / (1000 * 60 * 60);
    return c.status === 'verified_resolved' && hours < 48;
  });
  if (fastResolved.length >= 3) earned.push('speed_demon');

  // Streak badges
  const dates = complaints
    .map((c) => {
      const d = new Date(c.createdAt);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    })
    .filter((v, i, a) => a.indexOf(v) === i)
    .sort();

  let maxStreak = 1;
  let currentStreak = 1;
  for (let i = 1; i < dates.length; i++) {
    const prev = new Date(dates[i - 1]);
    const curr = new Date(dates[i]);
    const diff = (curr - prev) / (1000 * 60 * 60 * 24);
    if (diff === 1) {
      currentStreak++;
      maxStreak = Math.max(maxStreak, currentStreak);
    } else if (diff > 1) {
      currentStreak = 1;
    }
  }
  if (maxStreak >= 3) earned.push('streak_3');
  if (maxStreak >= 7) earned.push('streak_7');

  return earned;
}

/**
 * Calculate impact score for a user.
 * Impact = (reports × 10) + (verified × 25) + (upvotes_earned × 2) + (fast_resolves × 15)
 */
async function calculateImpactScore(userId) {
  const complaints = await Complaint.find({ reportedBy: userId }).lean();
  const verified = complaints.filter((c) => c.status === 'verified_resolved');
  const totalUpvotes = complaints.reduce((sum, c) => sum + (c.upvotes?.length || 0), 0);

  const fastResolves = verified.filter((c) => {
    if (!c.resolvedAt || !c.createdAt) return false;
    const hours = (new Date(c.resolvedAt) - new Date(c.createdAt)) / (1000 * 60 * 60);
    return hours < 48;
  }).length;

  const score =
    complaints.length * 10 +    // 10 points per report
    verified.length * 25 +       // 25 bonus per verified fix
    totalUpvotes * 2 +            // 2 points per upvote received
    fastResolves * 15;            // 15 bonus for fast resolves

  // Tier based on score
  let tier = 'beginner';
  let tierLabel = 'Beginner';
  let tierColor = '#718096';

  if (score >= 1000) {
    tier = 'legend';
    tierLabel = 'City Legend';
    tierColor = '#FFD700';
  } else if (score >= 500) {
    tier = 'champion';
    tierLabel = 'Civic Champion';
    tierColor = '#C47F00';
  } else if (score >= 200) {
    tier = 'contributor';
    tierLabel = 'Active Contributor';
    tierColor = '#3D6494';
  } else if (score >= 50) {
    tier = 'starter';
    tierLabel = 'Getting Started';
    tierColor = '#27A85E';
  }

  return {
    score,
    tier,
    tierLabel,
    tierColor,
    breakdown: {
      reports: complaints.length * 10,
      verified: verified.length * 25,
      upvotes: totalUpvotes * 2,
      fastResolves: fastResolves * 15,
    },
  };
}

/**
 * Get ward-level leaderboard for top reporters.
 * Returns top 20 citizens by impact score.
 */
async function getWardLeaderboard(ward = null, limit = 20) {
  const User = require('../models/User');

  const match = ward ? { 'location.ward': ward } : {};

  const pipeline = [
    { $match: match },
    {
      $group: {
        _id: '$reportedBy',
        totalReports: { $sum: 1 },
        verifiedReports: {
          $sum: { $cond: [{ $eq: ['$status', 'verified_resolved'] }, 1, 0] },
        },
        totalUpvotes: { $sum: { $size: { $ifNull: ['$upvotes', []] } } },
        fastResolves: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ['$status', 'verified_resolved'] },
                  { $lt: [{ $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 3600000] }, 48] },
                ],
              },
              1,
              0,
            ],
          },
        },
      },
    },
    {
      $addFields: {
        impactScore: {
          $add: [
            { $multiply: ['$totalReports', 10] },
            { $multiply: ['$verifiedReports', 25] },
            { $multiply: ['$totalUpvotes', 2] },
            { $multiply: ['$fastResolves', 15] },
          ],
        },
      },
    },
    { $sort: { impactScore: -1 } },
    { $limit: limit },
  ];

  const results = await Complaint.aggregate(pipeline);
  const userIds = results.map((r) => r._id);
  const users = await User.find({ _id: { $in: userIds } })
    .select('name avatar trustScore location.ward')
    .lean();
  const userMap = {};
  users.forEach((u) => (userMap[u._id.toString()] = u));

  return results.map((r, index) => {
    const user = userMap[r._id.toString()] || {};
    return {
      rank: index + 1,
      userId: r._id,
      name: user.name || 'Unknown',
      avatar: user.avatar || '',
      ward: user.location?.ward || '',
      trustScore: user.trustScore || 50,
      impactScore: r.impactScore,
      totalReports: r.totalReports,
      verifiedReports: r.verifiedReports,
      totalUpvotes: r.totalUpvotes,
    };
  });
}

/**
 * Get department performance leaderboard (for public shaming / accountability).
 * Sorted by resolution rate (worst first = most accountability).
 */
async function getDepartmentLeaderboard() {
  const Department = require('../models/Department');

  const departments = await Department.find().lean();

  const results = await Promise.all(
    departments.map(async (dept) => {
      const assigned = await Complaint.countDocuments({ assignedTo: dept._id });
      const resolved = await Complaint.countDocuments({
        assignedTo: dept._id,
        status: { $in: ['resolved_pending_verification', 'verified_resolved'] },
      });
      const pending = await Complaint.countDocuments({
        assignedTo: dept._id,
        status: { $in: ['pending', 'assigned', 'in_progress'] },
      });
      const escalated = await Complaint.countDocuments({
        assignedTo: dept._id,
        status: 'escalated',
      });

      // Get average resolution time
      const resolvedComplaints = await Complaint.find({
        assignedTo: dept._id,
        status: { $in: ['resolved_pending_verification', 'verified_resolved'] },
        resolvedAt: { $exists: true },
      }).select('createdAt resolvedAt').lean();

      let avgHours = 0;
      if (resolvedComplaints.length > 0) {
        const totalHours = resolvedComplaints.reduce((sum, c) => {
          return sum + (new Date(c.resolvedAt) - new Date(c.createdAt)) / (1000 * 60 * 60);
        }, 0);
        avgHours = Math.round(totalHours / resolvedComplaints.length);
      }

      const resolutionRate = assigned > 0 ? Math.round((resolved / assigned) * 100) : 0;

      return {
        _id: dept._id,
        name: dept.name,
        code: dept.code,
        assigned,
        resolved,
        pending,
        escalated,
        resolutionRate,
        avgResolutionHours: avgHours,
        performanceScore: dept.performanceScore || 70,
      };
    })
  );

  // Sort by performance (worst first for accountability)
  results.sort((a, b) => a.performanceScore - b.performanceScore);
  return results.map((r, i) => ({ ...r, rank: i + 1 }));
}

module.exports = {
  BADGES,
  calculateBadges,
  calculateImpactScore,
  getWardLeaderboard,
  getDepartmentLeaderboard,
};