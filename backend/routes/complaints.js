const express = require('express');
const router = express.Router();
const {
  createComplaint, getComplaints, getNearbyComplaints,
  getMyComplaints, getComplaintById, upvoteComplaint,
  verifyComplaint, getHeatmapData,
} = require('../controllers/complaintController');
const { protect } = require('../middleware/auth');
const upload = require('../middleware/upload');

router.post('/', protect, upload.array('images', 5), createComplaint);
router.get('/', getComplaints);
router.get('/nearby', getNearbyComplaints);
router.get('/my', protect, getMyComplaints);
router.get('/heatmap', getHeatmapData);
router.get('/:id', getComplaintById);
router.put('/:id/upvote', protect, upvoteComplaint);
router.post('/:id/verify', protect, upload.array('images', 3), verifyComplaint);

module.exports = router;
