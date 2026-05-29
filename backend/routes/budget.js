const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { adminAuth } = require('../middleware/adminAuth');
const {
  estimateRepairCost,
  generateBoQ,
  generateCsvReport,
  calculateDeteriorationImpact,
} = require('../services/budgetEstimator');
const Complaint = require('../models/Complaint');

/**
 * GET /api/budget/estimate/:complaintId
 * Generate cost estimate for a single complaint.
 */
router.get('/estimate/:complaintId', protect, adminAuth, async (req, res, next) => {
  try {
    const complaint = await Complaint.findById(req.params.complaintId);
    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found' });
    }

    const estimate = estimateRepairCost(complaint);
    const boq = generateBoQ(estimate);

    res.json({ success: true, estimate, boq });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/budget/estimate/:complaintId/csv
 * Download cost estimate as CSV.
 */
router.get('/estimate/:complaintId/csv', protect, adminAuth, async (req, res, next) => {
  try {
    const complaint = await Complaint.findById(req.params.complaintId);
    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found' });
    }

    const estimate = estimateRepairCost(complaint);
    const csv = generateCsvReport(estimate);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=boq-${complaint.complaintId}-${Date.now()}.csv`
    );
    res.send(csv);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/budget/deterioration-impact
 * Calculate total financial impact of delayed resolutions.
 */
router.get('/deterioration-impact', protect, adminAuth, async (req, res, next) => {
  try {
    const pendingComplaints = await Complaint.find({
      status: { $in: ['pending', 'assigned', 'in_progress', 'escalated'] },
    }).lean();

    const impact = calculateDeteriorationImpact(pendingComplaints);

    res.json({ success: true, impact });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/budget/rates
 * Returns all SOR rates for reference.
 */
router.get('/rates', protect, adminAuth, async (req, res, next) => {
  try {
    const { SOR_RATES } = require('../services/budgetEstimator');
    res.json({ success: true, rates: SOR_RATES });
  } catch (error) {
    next(error);
  }
});

module.exports = router;