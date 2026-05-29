const express = require('express');
const router = express.Router();
const {
  getWardAnalytics, getCityAnalytics, getHeatmapAnalytics,
  getTrends, getDepartmentPerformance, getHealthScoreAnalytics,
} = require('../controllers/analyticsController');

router.get('/ward/:ward', getWardAnalytics);
router.get('/city', getCityAnalytics);
router.get('/heatmap', getHeatmapAnalytics);
router.get('/trends', getTrends);
router.get('/departments', getDepartmentPerformance);
router.get('/health-score', getHealthScoreAnalytics);

module.exports = router;
