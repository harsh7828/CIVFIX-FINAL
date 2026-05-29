const Complaint = require('../models/Complaint');
const Analytics = require('../models/Analytics');

function calculateHealthScore(wardData) {
  const openIssuesPenalty = wardData.pendingComplaints * 2;
  const severePenalty = wardData.highSeverityCount * 5;
  const resolutionBonus = wardData.resolvedLast7Days * 3;
  const speedBonus = Math.max(0, (7 - wardData.avgResolutionDays) * 2);
  const verifiedBonus = wardData.verifiedResolutions * 4;

  let score =
    100 - openIssuesPenalty - severePenalty + resolutionBonus + speedBonus + verifiedBonus;
  return Math.max(0, Math.min(100, Math.round(score)));
}

async function computeWardHealthScore(ward, city = 'Bhopal') {
  try {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const pendingComplaints = await Complaint.countDocuments({
      'location.ward': ward,
      'location.city': city,
      status: { $in: ['pending', 'assigned', 'in_progress', 'escalated'] },
    });

    const highSeverityCount = await Complaint.countDocuments({
      'location.ward': ward,
      'location.city': city,
      severity: { $gte: 7 },
      status: { $nin: ['verified_resolved', 'rejected'] },
    });

    const resolvedLast7Days = await Complaint.countDocuments({
      'location.ward': ward,
      'location.city': city,
      status: { $in: ['resolved_pending_verification', 'verified_resolved'] },
      resolvedAt: { $gte: sevenDaysAgo },
    });

    const verifiedResolutions = await Complaint.countDocuments({
      'location.ward': ward,
      'location.city': city,
      status: 'verified_resolved',
      verifiedAt: { $gte: sevenDaysAgo },
    });

    const resolvedComplaints = await Complaint.find({
      'location.ward': ward,
      'location.city': city,
      status: { $in: ['resolved_pending_verification', 'verified_resolved'] },
      resolvedAt: { $exists: true },
    }).select('createdAt resolvedAt');

    let avgResolutionDays = 5;
    if (resolvedComplaints.length > 0) {
      const totalDays = resolvedComplaints.reduce((sum, c) => {
        const days = (new Date(c.resolvedAt) - new Date(c.createdAt)) / (1000 * 60 * 60 * 24);
        return sum + days;
      }, 0);
      avgResolutionDays = totalDays / resolvedComplaints.length;
    }

    const wardData = {
      pendingComplaints,
      highSeverityCount,
      resolvedLast7Days,
      avgResolutionDays,
      verifiedResolutions,
    };

    return calculateHealthScore(wardData);
  } catch (error) {
    console.error(`Health score computation error for ward ${ward}:`, error.message);
    return 50;
  }
}

async function updateAllWardScores(city = 'Bhopal') {
  try {
    const wards = await Complaint.distinct('location.ward', { 'location.city': city });
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const results = [];

    for (const ward of wards) {
      if (!ward) continue;

      const score = await computeWardHealthScore(ward, city);

      const totalComplaints = await Complaint.countDocuments({
        'location.ward': ward,
        'location.city': city,
      });

      const resolvedComplaints = await Complaint.countDocuments({
        'location.ward': ward,
        'location.city': city,
        status: { $in: ['resolved_pending_verification', 'verified_resolved'] },
      });

      const pendingComplaints = await Complaint.countDocuments({
        'location.ward': ward,
        'location.city': city,
        status: { $in: ['pending', 'assigned', 'in_progress', 'escalated'] },
      });

      const issueBreakdown = {};
      const types = [
        'pothole', 'garbage', 'water_leak', 'broken_light',
        'damaged_road', 'open_drain', 'encroachment',
        'sewage', 'tree_fallen', 'illegal_dumping', 'footpath_damage', 'other',
      ];
      for (const type of types) {
        issueBreakdown[type] = await Complaint.countDocuments({
          'location.ward': ward,
          'location.city': city,
          issueType: type,
          status: { $nin: ['verified_resolved', 'rejected'] },
        });
      }

      await Analytics.findOneAndUpdate(
        { ward, city, date: today },
        {
          $set: {
            totalComplaints,
            resolvedComplaints,
            pendingComplaints,
            issueBreakdown,
            healthScore: score,
          },
        },
        { upsert: true, new: true }
      );

      results.push({ ward, score });
    }

    return results;
  } catch (error) {
    console.error('Update all ward scores error:', error.message);
    return [];
  }
}

async function getCityHealthScore(city = 'Bhopal') {
  try {
    const wards = await Complaint.distinct('location.ward', { 'location.city': city });
    if (wards.length === 0) return 75;

    let totalScore = 0;
    let count = 0;

    for (const ward of wards) {
      if (!ward) continue;
      const score = await computeWardHealthScore(ward, city);
      totalScore += score;
      count++;
    }

    return count > 0 ? Math.round(totalScore / count) : 75;
  } catch (error) {
    console.error('City health score error:', error.message);
    return 50;
  }
}

module.exports = {
  calculateHealthScore,
  computeWardHealthScore,
  updateAllWardScores,
  getCityHealthScore,
};
