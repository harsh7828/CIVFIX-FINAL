const { calculateBadges, BADGES, calculateImpactScore, getWardLeaderboard, getDepartmentLeaderboard } = require('../services/gamificationService');

/**
 * GET /api/gamification/my-badges
 * Returns the authenticated user's earned badges.
 */
exports.getMyBadges = async (req, res, next) => {
  try {
    const earnedBadgeIds = await calculateBadges(req.user._id);
    const badges = earnedBadgeIds.map((id) => BADGES[id]).filter(Boolean);
    const allBadges = Object.values(BADGES);

    res.json({
      success: true,
      earned: badges,
      all: allBadges.map((b) => ({
        ...b,
        earned: earnedBadgeIds.includes(b.id),
      })),
      totalEarned: badges.length,
      totalAvailable: allBadges.length,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/gamification/my-impact
 * Returns the authenticated user's impact score and tier.
 */
exports.getMyImpact = async (req, res, next) => {
  try {
    const impact = await calculateImpactScore(req.user._id);

    res.json({
      success: true,
      impact,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/gamification/leaderboard/citizens?ward=Ward 1
 * Returns top citizens by impact score, optionally filtered by ward.
 */
exports.getCitizenLeaderboard = async (req, res, next) => {
  try {
    const { ward, limit = 20 } = req.query;
    const leaders = await getWardLeaderboard(ward || null, parseInt(limit));

    res.json({
      success: true,
      leaders,
      count: leaders.length,
      filter: ward ? `Ward: ${ward}` : 'All wards',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/gamification/leaderboard/departments
 * Returns departments sorted by performance (worst first = accountability).
 */
exports.getDepartmentLeaderboard = async (req, res, next) => {
  try {
    const departments = await getDepartmentLeaderboard();

    res.json({
      success: true,
      departments,
      count: departments.length,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/gamification/user/:userId
 * Returns public profile with badges, impact, and stats for any user.
 */
exports.getUserProfile = async (req, res, next) => {
  try {
    const User = require('../models/User');
    const user = await User.findById(req.params.userId).select('name avatar trustScore totalReports verifiedReports location');

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const badges = await calculateBadges(user._id);
    const impact = await calculateImpactScore(user._id);

    res.json({
      success: true,
      profile: {
        name: user.name,
        avatar: user.avatar,
        trustScore: user.trustScore,
        ward: user.location?.ward || '',
        totalReports: user.totalReports,
        verifiedReports: user.verifiedReports,
        badges: badges.map((id) => BADGES[id]).filter(Boolean),
        impact,
      },
    });
  } catch (error) {
    next(error);
  }
};