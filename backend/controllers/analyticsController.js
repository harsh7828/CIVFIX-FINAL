const Complaint = require('../models/Complaint');
const Analytics = require('../models/Analytics');
const Department = require('../models/Department');
const { getCityHealthScore, computeWardHealthScore } = require('../services/healthScoreService');

exports.getWardAnalytics = async (req, res, next) => {
  try {
    const { ward } = req.params;
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const analytics = await Analytics.find({
      ward,
      date: { $gte: thirtyDaysAgo },
    }).sort({ date: 1 });

    const totalComplaints = await Complaint.countDocuments({ 'location.ward': ward });
    const pending = await Complaint.countDocuments({
      'location.ward': ward,
      status: { $in: ['pending', 'assigned', 'in_progress'] },
    });
    const resolved = await Complaint.countDocuments({
      'location.ward': ward,
      status: { $in: ['resolved_pending_verification', 'verified_resolved'] },
    });

    const healthScore = await computeWardHealthScore(ward);

    res.json({
      success: true,
      ward,
      summary: { totalComplaints, pending, resolved, healthScore },
      trend: analytics,
    });
  } catch (error) {
    next(error);
  }
};

exports.getCityAnalytics = async (req, res, next) => {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [total, pending, resolved, verified, escalated, communityIssues, inProgress] = await Promise.all([
      Complaint.countDocuments(),
      Complaint.countDocuments({ status: { $in: ['pending', 'assigned'] } }),
      Complaint.countDocuments({ status: 'resolved_pending_verification' }),
      Complaint.countDocuments({ status: 'verified_resolved' }),
      Complaint.countDocuments({ status: 'escalated' }),
      Complaint.countDocuments({ reportCount: { $gt: 1 } }),
      Complaint.countDocuments({ status: 'in_progress' }),
    ]);

    const byType = await Complaint.aggregate([
      { $group: { _id: '$issueType', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    const byWard = await Complaint.aggregate([
      { $group: { _id: '$location.ward', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    const dailyTrend = await Complaint.aggregate([
      { $match: { createdAt: { $gte: thirtyDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const byImpact = await Complaint.aggregate([
      { $group: { _id: '$impactLevel', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    const cityScore = await getCityHealthScore();

    res.json({
      success: true,
      summary: { total, pending, resolved, verified, escalated, communityIssues, inProgress, cityScore },
      byType: byType.map((t) => ({ type: t._id, count: t.count })),
      byWard: byWard.map((w) => ({ ward: w._id || 'Unknown', count: w.count })),
      dailyTrend: dailyTrend.map((d) => ({ date: d._id, count: d.count })),
      byImpact: byImpact.map((i) => ({ level: i._id || 'individual', count: i.count })),
    });
  } catch (error) {
    next(error);
  }
};

exports.getHeatmapAnalytics = async (req, res, next) => {
  try {
    const complaints = await Complaint.find({
      status: { $nin: ['verified_resolved', 'rejected'] },
      'location.coordinates.coordinates': { $ne: [0, 0] },
    }).select('location.coordinates severity issueType status reportCount impactLevel priorityScore');

    const points = complaints.map((c) => ({
      lat: c.location.coordinates.coordinates[1],
      lng: c.location.coordinates.coordinates[0],
      intensity: Math.min(1, (c.priorityScore || c.severity * 10) / 200),
      severity: c.severity,
      reportCount: c.reportCount,
      impactLevel: c.impactLevel || 'individual',
      type: c.issueType,
      status: c.status,
    }));

    res.json({ success: true, points });
  } catch (error) {
    next(error);
  }
};

exports.getTrends = async (req, res, next) => {
  try {
    const { days = 30 } = req.query;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    const created = await Complaint.aggregate([
      { $match: { createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          created: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const resolved = await Complaint.aggregate([
      { $match: { resolvedAt: { $gte: startDate } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$resolvedAt' } },
          resolved: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const resolvedMap = {};
    resolved.forEach((r) => (resolvedMap[r._id] = r.resolved));

    const trends = created.map((c) => ({
      date: c._id,
      created: c.created,
      resolved: resolvedMap[c._id] || 0,
    }));

    res.json({ success: true, trends });
  } catch (error) {
    next(error);
  }
};

exports.getDepartmentPerformance = async (req, res, next) => {
  try {
    const departments = await Department.find().lean();

    const performance = await Promise.all(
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

        return {
          name: dept.name,
          code: dept.code,
          assigned,
          resolved,
          pending,
          resolutionRate: assigned > 0 ? Math.round((resolved / assigned) * 100) : 0,
          avgResolutionDays: dept.avgResolutionDays || 0,
          performanceScore: dept.performanceScore || 70,
        };
      })
    );

    res.json({ success: true, departments: performance });
  } catch (error) {
    next(error);
  }
};

exports.getHealthScoreAnalytics = async (req, res, next) => {
  try {
    const cityScore = await getCityHealthScore();
    const wards = await Complaint.distinct('location.ward', { 'location.city': 'Bhopal' });

    const wardScores = [];
    for (const ward of wards) {
      if (!ward) continue;
      const score = await computeWardHealthScore(ward);
      const openIssues = await Complaint.countDocuments({
        'location.ward': ward,
        status: { $in: ['pending', 'assigned', 'in_progress'] },
      });
      wardScores.push({ ward, score, openIssues });
    }

    wardScores.sort((a, b) => b.score - a.score);

    res.json({
      success: true,
      cityScore,
      wardScores,
      lastUpdated: new Date(),
    });
  } catch (error) {
    next(error);
  }
};
