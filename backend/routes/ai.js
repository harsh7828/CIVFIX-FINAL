const express = require('express');
const router = express.Router();
const { analyzeImage, verifyFix, analyzeText } = require('../controllers/aiController');
const { protect } = require('../middleware/auth');
const upload = require('../middleware/upload');

router.post('/analyze-image', protect, upload.array('images', 1), analyzeImage);
router.post('/verify-fix', protect, verifyFix);
router.post('/analyze-text', protect, analyzeText);

module.exports = router;
