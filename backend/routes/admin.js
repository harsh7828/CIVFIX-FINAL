const express = require('express');
const router = express.Router();
const {
  getDashboard, getAllComplaints, assignComplaint,
  updateComplaintStatus, escalateComplaint, getDepartments,
  createDepartment, updateDepartment, getOfficers,
  getHealthScore, exportComplaints,
} = require('../controllers/adminController');
const { protect } = require('../middleware/auth');
const { adminAuth, adminOnly } = require('../middleware/adminAuth');

router.use(protect, adminAuth);

router.get('/dashboard', getDashboard);
router.get('/complaints', getAllComplaints);
router.put('/complaints/:id/assign', assignComplaint);
router.put('/complaints/:id/status', updateComplaintStatus);
router.put('/complaints/:id/escalate', escalateComplaint);
router.get('/departments', getDepartments);
router.post('/departments', adminOnly, createDepartment);
router.put('/departments/:id', adminOnly, updateDepartment);
router.get('/officers', getOfficers);
router.get('/health-score', getHealthScore);
router.get('/export', exportComplaints);

module.exports = router;
