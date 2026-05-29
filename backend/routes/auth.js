const express = require('express');
const router = express.Router();
const {
  register, login, adminRegister, adminLogin, getMe, updateProfile,
  forgotPassword, resetPassword, googleAuth,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');

router.post('/register', register);
router.post('/login', login);
router.post('/admin/register', adminRegister);
router.post('/admin/login', adminLogin);
router.get('/me', protect, getMe);
router.put('/me', protect, updateProfile);
router.post('/google', googleAuth);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);

module.exports = router;
