const express = require('express');
const router = express.Router();
const {
  getMyBadges,
  getMyImpact,
  getCitizenLeaderboard,
  getDepartmentLeaderboard,
  getUserProfile,
} = require('../controllers/gamificationController');
const { protect } = require('../middleware/auth');

// Protected routes (require login)
router.get('/my-badges', protect, getMyBadges);
router.get('/my-impact', protect, getMyImpact);

// Public routes (no login needed for leaderboards)
router.get('/leaderboard/citizens', getCitizenLeaderboard);
router.get('/leaderboard/departments', getDepartmentLeaderboard);
router.get('/user/:userId', getUserProfile);

module.exports = router;