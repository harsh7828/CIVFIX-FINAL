/**
 * CIVFIX WhatsApp Bot Integration — v2.0
 * ======================================
 * Full-featured WhatsApp chatbot for civic complaint reporting.
 *
 * Commands:
 *   STATUS CQ-XXXX     — Check complaint status
 *   UPVOTE CQ-XXXX     — Support/upvote a complaint
 *   SUPPORT CQ-XXXX    — Alias for UPVOTE
 *   HELP               — Show available commands
 *
 * Smart Features:
 *   - Multi-language auto-detection (10 Indian languages + English)
 *   - Reply in the detected language
 *   - Smart location: WhatsApp shared location → AI text extraction → user profile → ask
 *   - Duplicate detection → addSupportingReport (community reporting)
 *   - Twilio webhook signature verification
 *   - Media URL validation
 *   - Comprehensive WhatsApp interaction logging
 *
 * Setup:
 *   1. npm install twilio
 *   2. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, WHATSAPP_FROM in .env
 *   3. Configure Twilio webhook to: https://your-domain.com/api/whatsapp/incoming
 */

const express = require('express');
const router = express.Router();
const Complaint = require('../models/Complaint');
const User = require('../models/User');
const Department = require('../models/Department');
const { classifyText } = require('../services/classifierService');
const { calculatePriorityScore, getImpactLevel } = require('../utils/severityCalculator');
const { findDuplicate, addSupportingReport } = require('../services/duplicateDetector');
const {
  detectLanguage,
  getReplyTemplate,
  getStatusLabel,
  getIssueTypeLabel,
  getEstimateText,
  extractLocationFromText,
} = require('../services/whatsappLanguageService');
const { whatsappWebhookAuth, validateMediaUrl } = require('../middleware/whatsappAuth');

// ─── Constants ───────────────────────────────────────────────────────────────

const COMMAND_PATTERNS = {
  status: /^(?:STATUS|STTS|STAT|CHECK)\s+(CQ-\w+)/i,
  upvote: /^(?:UPVOTE|SUPPORT|LIKE|VOTE|UP)\s+(CQ-\w+)/i,
  help: /^(?:HELP|HI|HELLO|START|INFO|MENU|COMMANDS?)\s*$/i,
};

const DEFAULT_COORDINATES = { lat: 23.2599, lng: 77.4126 }; // Bhopal center — fallback only

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Find or create a user by their WhatsApp phone number.
 * No longer hardcodes city — uses user profile or leaves empty.
 */
async function findOrCreateWhatsAppUser(phoneNumber, name = 'WhatsApp User', language = 'en') {
  let normalized = phoneNumber.replace(/[\+\s\-]/g, '');
  if (normalized.startsWith('91') && normalized.length > 10) {
    normalized = normalized.substring(2);
  }

  let user = await User.findOne({ phone: { $regex: normalized } });

  if (!user) {
    user = await User.create({
      name: name || `Citizen ${normalized.slice(-4)}`,
      email: `wa-${normalized}@civiq.in`,
      phone: normalized,
      password: Math.random().toString(36).slice(-16),
      role: 'citizen',
      isVerified: true,
      language: language,
    });
  } else if (language && user.language !== language) {
    // Update language preference if detected language differs
    user.language = language;
    await user.save({ validateBeforeSave: false });
  }

  return user;
}

/**
 * Parse WhatsApp shared location from Twilio payload.
 * Twilio sends location as: Latitude, Longitude, Address, Name
 */
function parseWhatsAppLocation(body) {
  // Twilio shared location arrives in Body as "lat, lng"
  // or via separate Latitude/Longitude fields in some API versions
  const lat = parseFloat(body.Latitude);
  const lng = parseFloat(body.Longitude);
  const address = body.Address || '';

  if (!isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0) {
    return {
      address,
      coordinates: { type: 'Point', coordinates: [lng, lat] },
    };
  }

  // Try extracting from Body text if sent as "lat, lng" format
  const bodyMatch = (body.Body || '').match(/(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)/);
  if (bodyMatch) {
    const parsedLat = parseFloat(bodyMatch[1]);
    const parsedLng = parseFloat(bodyMatch[2]);
    if (!isNaN(parsedLat) && !isNaN(parsedLng)) {
      return {
        address: address || `${parsedLat}, ${parsedLng}`,
        coordinates: { type: 'Point', coordinates: [parsedLng, parsedLat] },
      };
    }
  }

  return null;
}

/**
 * Build a WhatsApp-formatted reply for a complaint creation.
 */
function buildComplaintReply(complaint, aiResult, lang) {
  const template = getReplyTemplate(lang, 'complaintCreated');
  return template(
    complaint.complaintId,
    getIssueTypeLabel(complaint.issueType, lang),
    aiResult.severity,
    aiResult.suggestedDepartment || 'Auto-assigned',
    getEstimateText(aiResult.severity, lang),
  );
}

/**
 * Build a duplicate/community-report reply.
 */
function buildDuplicateReply(originalComplaint, lang) {
  const template = getReplyTemplate(lang, 'duplicateMerged');
  return template(originalComplaint.complaintId);
}

/**
 * Build a status lookup reply.
 */
function buildStatusReply(complaint, lang) {
  const template = getReplyTemplate(lang, 'statusReply');
  return template(
    complaint.complaintId,
    getIssueTypeLabel(complaint.issueType, lang),
    getStatusLabel(complaint.status, lang),
    complaint.severity,
    complaint.upvotes ? complaint.upvotes.length : 0,
  );
}

/**
 * Log WhatsApp interaction for audit trail.
 */
function logWhatsAppInteraction(type, data) {
  const logEntry = {
    timestamp: new Date().toISOString(),
    type,
    ...data,
  };
  console.log(`[WhatsApp] ${type.toUpperCase()} | ${JSON.stringify(logEntry)}`);
}

// ─── Route Middleware ────────────────────────────────────────────────────────

// Apply Twilio signature verification + url-encoded parsing
router.use('/incoming', whatsappWebhookAuth);

// ─── POST /api/whatsapp/incoming ─────────────────────────────────────────────

router.post('/incoming', async (req, res) => {
  try {
    // ── Parse request ────────────────────────────────────────────────────
    let phoneNumber, messageText, imageUrl, userName;

    if (req.body.From && req.body.From.includes('whatsapp:')) {
      phoneNumber = req.body.From.replace('whatsapp:', '');
      messageText = (req.body.Body || '').trim();
      userName = req.body.ProfileName || 'WhatsApp User';

      const numMedia = parseInt(req.body.NumMedia) || 0;
      if (numMedia > 0 && req.body.MediaUrl0) {
        const mediaCheck = validateMediaUrl(req.body.MediaUrl0);
        imageUrl = mediaCheck.url;
        if (!mediaCheck.valid) {
          logWhatsAppInteraction('media_blocked', { phone: phoneNumber, url: req.body.MediaUrl0 });
        }
      }
    } else if (req.body.phone && req.body.text) {
      phoneNumber = req.body.phone;
      messageText = (req.body.text || '').trim();
      imageUrl = req.body.imageUrl || '';
      userName = req.body.name || 'WhatsApp User';
    } else {
      phoneNumber = req.body.From || req.body.phone || '';
      messageText = (req.body.Body || req.body.text || '').trim();
      imageUrl = req.body.MediaUrl0 || req.body.imageUrl || '';
      userName = req.body.ProfileName || req.body.name || 'WhatsApp User';
    }

    if (!phoneNumber) {
      logWhatsAppInteraction('error', { reason: 'missing_phone' });
      return res.json({ reply: 'Unable to identify sender. Please try again.' });
    }

    logWhatsAppInteraction('message_received', {
      phone: phoneNumber,
      name: userName,
      textLength: messageText.length,
      hasMedia: !!imageUrl,
    });

    // ── Detect language ──────────────────────────────────────────────────
    const detectedLang = detectLanguage(messageText);

    // ── Find or create user ──────────────────────────────────────────────
    const user = await findOrCreateWhatsAppUser(phoneNumber, userName, detectedLang);

    // ── Check for WhatsApp shared location ───────────────────────────────
    const sharedLocation = parseWhatsAppLocation(req.body);

    // ── Command: HELP ────────────────────────────────────────────────────
    if (COMMAND_PATTERNS.help.test(messageText)) {
      const template = getReplyTemplate(detectedLang, 'help');
      logWhatsAppInteraction('command_help', { phone: phoneNumber, lang: detectedLang });
      return res.json({ reply: template() });
    }

    // ── Command: STATUS CQ-XXXX ───────────────────────────────────────────
    const statusMatch = messageText.match(COMMAND_PATTERNS.status);
    if (statusMatch) {
      const complaintId = statusMatch[1].toUpperCase();
      logWhatsAppInteraction('command_status', {
        phone: phoneNumber,
        complaintId,
        lang: detectedLang,
      });

      const complaint = await Complaint.findOne({ complaintId }).populate('reportedBy', 'name');
      if (!complaint) {
        const template = getReplyTemplate(detectedLang, 'notFound');
        return res.json({
          reply: template(complaintId),
          command: 'STATUS',
          found: false,
        });
      }

      return res.json({
        reply: buildStatusReply(complaint, detectedLang),
        command: 'STATUS',
        found: true,
        complaintId: complaint.complaintId,
        status: complaint.status,
      });
    }

    // ── Command: UPVOTE / SUPPORT CQ-XXXX ─────────────────────────────────
    const upvoteMatch = messageText.match(COMMAND_PATTERNS.upvote);
    if (upvoteMatch) {
      const complaintId = upvoteMatch[1].toUpperCase();
      logWhatsAppInteraction('command_upvote', {
        phone: phoneNumber,
        complaintId,
        lang: detectedLang,
      });

      const complaint = await Complaint.findOne({ complaintId });
      if (!complaint) {
        const template = getReplyTemplate(detectedLang, 'notFound');
        return res.json({
          reply: template(complaintId),
          command: 'UPVOTE',
          found: false,
        });
      }

      // Check if already upvoted
      const alreadyUpvoted = complaint.upvotes.some(
        (id) => id.toString() === user._id.toString(),
      );

      if (alreadyUpvoted) {
        const template = getReplyTemplate(detectedLang, 'alreadySupported');
        return res.json({
          reply: template(complaintId),
          command: 'UPVOTE',
          alreadySupported: true,
          upvotesCount: complaint.upvotes.length,
        });
      }

      // Add upvote
      complaint.upvotes.push(user._id);
      complaint.priorityScore = calculatePriorityScore(complaint);
      complaint.impactLevel = getImpactLevel(complaint.reportCount);
      complaint.timeline.push({
        action: 'upvoted',
        performedBy: user._id,
        timestamp: new Date(),
        note: `Upvoted via WhatsApp by ${userName}`,
      });
      await complaint.save();

      // Broadcast real-time event
      if (req.app.get('io')) {
        req.app.get('io').emit('complaint:upvote', {
          complaintId: complaint._id,
          complaintIdStr: complaint.complaintId,
          upvotesCount: complaint.upvotes.length,
          priorityScore: complaint.priorityScore,
          impactLevel: complaint.impactLevel,
        });
      }

      const template = getReplyTemplate(detectedLang, 'upvoteSuccess');
      return res.json({
        reply: template(complaintId, complaint.upvotes.length),
        command: 'UPVOTE',
        success: true,
        upvotesCount: complaint.upvotes.length,
      });
    }

    // ── Handle media-only message (photo without text) ───────────────────
    if (imageUrl && !messageText) {
      const template = getReplyTemplate(detectedLang, 'mediaReceived');
      // Store the image URL temporarily? For now, just prompt for text
      return res.json({
        reply: template(),
        awaitingText: true,
        imageUrl,
      });
    }

    // ── Require text for complaint creation ──────────────────────────────
    if (!messageText) {
      const template = getReplyTemplate(detectedLang, 'help');
      return res.json({ reply: template() });
    }

    // ── Classify text ────────────────────────────────────────────────────
    const aiResult = classifyText(messageText, null);

    // ── Match department ─────────────────────────────────────────────────
    let matchedDept = null;
    if (aiResult.suggestedDepartment) {
      matchedDept = await Department.findOne({
        handlesIssueTypes: aiResult.category,
      });
    }

    // ── Smart location detection ─────────────────────────────────────────
    // Priority: WhatsApp shared location > AI text extraction > user profile > ask
    let locationData = {
      address: '',
      ward: '',
      city: '',
      coordinates: { type: 'Point', coordinates: [DEFAULT_COORDINATES.lng, DEFAULT_COORDINATES.lat] },
    };

    let locationSource = 'default_fallback';

    if (sharedLocation) {
      // 1. WhatsApp shared location (GPS from phone)
      locationData.address = sharedLocation.address;
      locationData.coordinates = sharedLocation.coordinates;
      locationSource = 'whatsapp_gps';
      logWhatsAppInteraction('location', { source: 'gps', phone: phoneNumber });
    } else {
      // 2. Extract location from text using AI patterns
      const textLocation = extractLocationFromText(messageText);
      if (textLocation && (textLocation.address || textLocation.ward)) {
        locationData.address = textLocation.address;
        locationData.ward = textLocation.ward;
        locationData.pincode = textLocation.pincode || '';
        locationSource = 'text_extraction';
        logWhatsAppInteraction('location', { source: 'text', phone: phoneNumber, extracted: textLocation });
      } else if (user.location && user.location.coordinates && user.location.coordinates.coordinates) {
        // 3. Fall back to user's saved location
        const [ulng, ulat] = user.location.coordinates.coordinates;
        if (ulat !== 0 && ulng !== 0) {
          locationData.address = user.location.address || '';
          locationData.ward = user.location.ward || '';
          locationData.city = user.location.city || '';
          locationData.coordinates = { type: 'Point', coordinates: [ulng, ulat] };
          locationSource = 'user_profile';
          logWhatsAppInteraction('location', { source: 'user_profile', phone: phoneNumber });
        }
      }

      // 4. If still no meaningful location, ask the user
      if (locationSource === 'default_fallback') {
        const template = getReplyTemplate(detectedLang, 'missingLocation');
        logWhatsAppInteraction('location', { source: 'missing', phone: phoneNumber });
        return res.json({
          reply: template(),
          awaitingLocation: true,
        });
      }
    }

    // ── Set city from user profile if available ──────────────────────────
    locationData.city = user.location?.city || '';

    // ── Create complaint ─────────────────────────────────────────────────
    const complaint = new Complaint({
      title: aiResult.aiTitle || messageText.substring(0, 80),
      description: messageText,
      issueType: aiResult.category,
      category: aiResult.category,
      severity: aiResult.severity,
      status: 'pending',
      media: {
        beforeImages: imageUrl
          ? [{ url: imageUrl, publicId: `wa-${Date.now()}`, uploadedAt: new Date() }]
          : [],
        afterImages: [],
        videos: [],
      },
      location: locationData,
      aiAnalysis: {
        detectedCategory: aiResult.category,
        confidenceScore: aiResult.confidence,
        severityReason: aiResult.severityReason,
        estimatedAge: aiResult.estimatedAge,
        analyzedAt: new Date(),
      },
      reportedBy: user._id,
      assignedTo: matchedDept ? matchedDept._id : undefined,
      citizenTrustScoreAtReport: user.trustScore,
      timeline: [
        {
          action: 'reported',
          performedBy: user._id,
          timestamp: new Date(),
          note: `Complaint submitted via WhatsApp by ${userName}. Language: ${detectedLang}. Location source: ${locationSource}.`,
        },
        {
          action: 'ai_analyzed',
          timestamp: new Date(),
          note: `AI (keyword) classified as ${aiResult.category} with severity ${aiResult.severity}/10, confidence ${aiResult.confidence}%`,
        },
      ],
    });

    complaint.priorityScore = calculatePriorityScore(complaint);
    await complaint.save();

    // ── Check for duplicates ─────────────────────────────────────────────
    const duplicate = await findDuplicate(complaint);
    let linkedComplaint = null;
    if (duplicate) {
      linkedComplaint = await addSupportingReport(duplicate, complaint);
      logWhatsAppInteraction('duplicate_linked', {
        newId: complaint.complaintId,
        originalId: duplicate.complaintId,
        reportCount: duplicate.reportCount + 1,
      });
    }

    // ── Update user stats ────────────────────────────────────────────────
    user.totalReports += 1;
    await user.save({ validateBeforeSave: false });

    // ── Emit real-time event ─────────────────────────────────────────────
    if (req.app.get('io')) {
      req.app.get('io').emit('complaint:new', {
        complaint: linkedComplaint || complaint,
        isDuplicate: !!duplicate,
        source: 'whatsapp',
        reportCount: linkedComplaint ? linkedComplaint.reportCount : 1,
      });
    }

    // ── Success log ──────────────────────────────────────────────────────
    logWhatsAppInteraction('complaint_created', {
      complaintId: complaint.complaintId,
      phone: phoneNumber,
      userName,
      issueType: aiResult.category,
      severity: aiResult.severity,
      lang: detectedLang,
      locationSource,
      isDuplicate: !!duplicate,
    });

    // ── Return reply ─────────────────────────────────────────────────────
    const replyText = duplicate
      ? buildDuplicateReply(linkedComplaint || duplicate, detectedLang)
      : buildComplaintReply(complaint, aiResult, detectedLang);

    res.json({
      reply: replyText,
      complaintId: complaint.complaintId,
      isDuplicate: !!duplicate,
      originalId: duplicate ? duplicate.complaintId : null,
      detectedLanguage: detectedLang,
      locationSource,
    });
  } catch (error) {
    console.error('[WhatsApp] Error:', error.message);
    logWhatsAppInteraction('error', { error: error.message, phone: req.body.From || req.body.phone });
    res.json({
      reply: '⚠️ Sorry, we couldn\'t process your request. Please try again.\n\nSend "HELP" for available commands.\n_Powered by CIVFIX_ 🛡️',
      error: error.message,
    });
  }
});

// ─── GET /api/whatsapp/status ────────────────────────────────────────────────

router.get('/status', (req, res) => {
  const twilioConfigured = !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN);
  res.json({
    success: true,
    active: true,
    service: 'CIVFIX WhatsApp Bot',
    version: '2.0.0',
    supportedFormats: ['Twilio', 'Generic JSON'],
    webhookUrl: '/api/whatsapp/incoming',
    features: {
      complaintCreation: true,
      statusLookup: true,
      upvoteSupport: true,
      multiLanguage: true,
      smartLocation: true,
      duplicateLinking: true,
      signatureVerification: twilioConfigured,
    },
    supportedCommands: ['STATUS CQ-XXXX', 'UPVOTE CQ-XXXX', 'SUPPORT CQ-XXXX', 'HELP'],
    supportedLanguages: ['en', 'hi', 'mr', 'te', 'kn', 'ml', 'pa', 'bn', 'gu', 'ta'],
  });
});

// ─── GET /api/whatsapp/webhook/verify ─────────────────────────────────────────
// Twilio webhook verification endpoint (optional — for setup validation)

router.get('/webhook/verify', (req, res) => {
  res.json({
    success: true,
    message: 'Webhook endpoint is ready',
    instructions: 'Configure this URL as your Twilio WhatsApp webhook: POST /api/whatsapp/incoming',
  });
});

module.exports = router;