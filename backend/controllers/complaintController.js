const Complaint = require('../models/Complaint');
const User = require('../models/User');
const Department = require('../models/Department');
const { classifyImage, analyzeSentiment, checkOllamaHealth } = require('../services/ollamaService');
const { classifyText } = require('../services/classifierService');
const { findDuplicate, addSupportingReport } = require('../services/duplicateDetector');
const { calculatePriorityScore, getImpactLevel } = require('../utils/severityCalculator');
const { processVerification } = require('../services/verificationService');
const { notifyComplaintCreated } = require('../services/notificationService');
const { detectSpam, getTrustRouting, calculateComprehensiveTrustScore } = require('../services/trustScoreService');

exports.createComplaint = async (req, res, next) => {
  try {
    const { title, description, issueType, address, ward, city, pincode, lat, lng } = req.body;

    if (!description) {
      return res.status(400).json({
        success: false,
        message: 'Description is required',
      });
    }

    let imageUrl = '';
    if (req.files && req.files.length > 0) {
      imageUrl = req.files[0].path || req.files[0].location || '';
      if (!imageUrl && req.files[0].filename) {
        imageUrl = `${req.protocol}://${req.get('host')}/uploads/${req.files[0].filename}`;
      }
    }

    // STEP 1: Try Gemini AI if configured
    let aiResult = null;
    let aiSource = 'none';

    const ollamaReady = await checkOllamaHealth();
    if (ollamaReady) {
      try {
        aiResult = await classifyImage(imageUrl, description);
        aiSource = 'ollama-qwen2.5vl';

        const sentimentResult = await analyzeSentiment(description);
        if (sentimentResult.urgency === 'high' && aiResult.severity < 7) {
          aiResult.severity = Math.min(10, aiResult.severity + 2);
        }
      } catch (ollamaErr) {
        console.warn('[AI] Ollama failed, falling back to keyword classifier:', ollamaErr.message);
      }
    }

    // STEP 2: Fallback to keyword classifier if Gemini unavailable/failed
    if (!aiResult) {
      aiResult = classifyText(description, issueType || null);
      aiSource = 'keyword-classifier';
    }

    // STEP 3: ALWAYS respect user's explicit category selection (if AI returned 'other' or no match)
    // This is the critical fix — user's choice must override AI fallback
    if (issueType && issueType !== 'other' && aiResult.category === 'other') {
      aiResult.category = issueType;
    }

    console.log(`[AI] Analysis complete [source: ${aiSource}] — category: ${aiResult.category}, severity: ${aiResult.severity}, confidence: ${(aiResult.confidence * 100).toFixed(0)}%`);

    const beforeImages = [];
    if (req.files) {
      for (const file of req.files) {
        const fileUrl = file.path || file.location || `${req.protocol}://${req.get('host')}/uploads/${file.filename}`;
        beforeImages.push({
          url: fileUrl,
          publicId: file.filename || file.public_id || '',
          uploadedAt: new Date(),
        });
      }
    }

    let matchedDept = null;
    if (aiResult.suggestedDepartment) {
      matchedDept = await Department.findOne({
        handlesIssueTypes: aiResult.category || issueType,
      });
    }

    const complaint = new Complaint({
      title: title || aiResult.aiTitle,
      description,
      issueType: aiResult.category || issueType || 'other',
      category: aiResult.category || issueType || 'other',
      severity: aiResult.severity,
      status: 'pending',
      media: { beforeImages, afterImages: [], videos: [] },
      location: {
        address: address || '',
        ward: ward || '',
        city: 'Bhopal', // Always Bhopal — ignore GPS-detected city
        pincode: pincode || '',
        coordinates: {
          type: 'Point',
          coordinates: [parseFloat(lng) || 77.4126, parseFloat(lat) || 23.2599],
        },
      },
      aiAnalysis: {
        detectedCategory: aiResult.category,
        confidenceScore: aiResult.confidence,
        severityReason: aiResult.severityReason,
        estimatedAge: aiResult.estimatedAge,
        analyzedAt: new Date(),
      },
      reportedBy: req.user._id,
      assignedTo: matchedDept ? matchedDept._id : undefined,
      citizenTrustScoreAtReport: req.user.trustScore,
      timeline: [
        {
          action: 'reported',
          performedBy: req.user._id,
          timestamp: new Date(),
          note: 'Complaint submitted by citizen',
        },
        {
          action: 'ai_analyzed',
          timestamp: new Date(),
          note: `AI classified as ${aiResult.category} with severity ${aiResult.severity}/10 (confidence: ${(aiResult.confidence * 100).toFixed(0)}%)`,
        },
      ],
    });

    complaint.priorityScore = calculatePriorityScore(complaint);

    // ── Trust-Based Routing ────────────────────────────────────────────────
    const currentUser = await User.findById(req.user._id);
    const trustRouting = getTrustRouting(currentUser);
    if (trustRouting.priorityBoost) {
      complaint.priorityScore = Math.round(
        Math.max(0, complaint.priorityScore * (1 + trustRouting.priorityBoost))
      );
    }

    if (trustRouting.level === 'flagged' || trustRouting.level === 'elevated_review') {
      complaint.status = 'pending'; // Ensure manual review
      complaint.timeline.push({
        action: 'flagged_for_review',
        timestamp: new Date(),
        note: `Trust routing: ${trustRouting.label} (score: ${currentUser.trustScore})`,
      });
    }

    // Detect spam and attach flag if suspicious
    const spamResult = await detectSpam(currentUser._id);
    if (spamResult.isSuspicious) {
      complaint.timeline.push({
        action: 'spam_warning',
        timestamp: new Date(),
        note: `Spam indicators: ${spamResult.reasons.join('; ')}`,
      });
    }

    // Recalculate user trust score periodically
    const newTrustScore = await calculateComprehensiveTrustScore(currentUser);
    if (newTrustScore !== currentUser.trustScore) {
      currentUser.trustScore = newTrustScore;
      await currentUser.save({ validateBeforeSave: false });
    }

    await complaint.save();

    const duplicate = await findDuplicate(complaint);
    let isDuplicate = false;
    let originalComplaint = null;

    if (duplicate) {
      originalComplaint = await addSupportingReport(duplicate, complaint);
      isDuplicate = true;
    }

    currentUser.totalReports += 1;
    await currentUser.save({ validateBeforeSave: false });

    await notifyComplaintCreated(complaint, currentUser);

    if (req.app.get('io')) {
      req.app.get('io').emit('complaint:new', {
        complaint: isDuplicate ? originalComplaint : complaint,
        isDuplicate,
      });
    }

    res.status(201).json({
      success: true,
      complaint: isDuplicate ? originalComplaint : complaint,
      isDuplicate,
      aiAnalysis: aiResult,
    });
  } catch (error) {
    next(error);
  }
};

exports.getComplaints = async (req, res, next) => {
  try {
    const { status, issueType, ward, severity, sort, page = 1, limit = 20, search } = req.query;

    const filter = { isPublic: true };
    if (status) filter.status = status;
    if (issueType) filter.issueType = issueType;
    if (ward) filter['location.ward'] = ward;
    if (severity) filter.severity = { $gte: parseInt(severity) };
    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { complaintId: { $regex: search, $options: 'i' } },
      ];
    }

    const sortOptions = {};
    if (sort === 'newest') sortOptions.createdAt = -1;
    else if (sort === 'oldest') sortOptions.createdAt = 1;
    else if (sort === 'severity') sortOptions.severity = -1;
    else if (sort === 'priority') sortOptions.priorityScore = -1;
    else sortOptions.createdAt = -1;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const total = await Complaint.countDocuments(filter);

    const complaints = await Complaint.find(filter)
      .populate('reportedBy', 'name avatar trustScore')
      .populate('assignedTo', 'name code')
      .sort(sortOptions)
      .skip(skip)
      .limit(parseInt(limit));

    res.json({
      success: true,
      complaints,
      pagination: {
        total,
        page: parseInt(page),
        pages: Math.ceil(total / parseInt(limit)),
        limit: parseInt(limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.getNearbyComplaints = async (req, res, next) => {
  try {
    const { lat, lng, radius = 1000 } = req.query;

    if (!lat || !lng) {
      return res.status(400).json({
        success: false,
        message: 'Latitude and longitude are required',
      });
    }

    const complaints = await Complaint.find({
      'location.coordinates': {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [parseFloat(lng), parseFloat(lat)],
          },
          $maxDistance: parseInt(radius),
        },
      },
      status: { $nin: ['verified_resolved', 'rejected'] },
      isPublic: true,
    })
      .populate('reportedBy', 'name avatar')
      .limit(50);

    res.json({
      success: true,
      complaints,
      count: complaints.length,
    });
  } catch (error) {
    next(error);
  }
};

exports.getMyComplaints = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const filter = { reportedBy: req.user._id };
    if (status) filter.status = status;

    const total = await Complaint.countDocuments(filter);
    const complaints = await Complaint.find(filter)
      .populate('assignedTo', 'name code')
      .sort({ createdAt: -1 })
      .skip((parseInt(page) - 1) * parseInt(limit))
      .limit(parseInt(limit));

    res.json({
      success: true,
      complaints,
      pagination: {
        total,
        page: parseInt(page),
        pages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.getComplaintById = async (req, res, next) => {
  try {
    const complaint = await Complaint.findById(req.params.id)
      .populate('reportedBy', 'name avatar trustScore email')
      .populate('assignedTo', 'name code contact')
      .populate('assignedOfficer', 'name avatar')
      .populate('timeline.performedBy', 'name avatar role')
      .populate('duplicateOf', 'complaintId title')
      .populate('supportingReports.reportedBy', 'name avatar')
      .populate('supportingReports.complaintRef', 'complaintId title');

    if (!complaint) {
      return res.status(404).json({
        success: false,
        message: 'Complaint not found',
      });
    }

    res.json({
      success: true,
      complaint,
    });
  } catch (error) {
    next(error);
  }
};

exports.upvoteComplaint = async (req, res, next) => {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) {
      return res.status(404).json({
        success: false,
        message: 'Complaint not found',
      });
    }

    const userId = req.user._id;
    const alreadyUpvoted = complaint.upvotes.includes(userId);

    if (alreadyUpvoted) {
      complaint.upvotes = complaint.upvotes.filter(
        (id) => id.toString() !== userId.toString()
      );
    } else {
      complaint.upvotes.push(userId);
    }

    complaint.priorityScore = calculatePriorityScore(complaint);
    complaint.impactLevel = getImpactLevel(complaint.reportCount);
    await complaint.save();

    // Broadcast real-time upvote to all connected clients
    if (req.app.get('io')) {
      req.app.get('io').emit('complaint:upvote', {
        complaintId: complaint._id,
        upvotesCount: complaint.upvotes.length,
        priorityScore: complaint.priorityScore,
        impactLevel: complaint.impactLevel,
      });
    }

    res.json({
      success: true,
      upvoted: !alreadyUpvoted,
      upvotesCount: complaint.upvotes.length,
      upvotes: complaint.upvotes,
      priorityScore: complaint.priorityScore,
      impactLevel: complaint.impactLevel,
    });
  } catch (error) {
    next(error);
  }
};

exports.verifyComplaint = async (req, res, next) => {
  try {
    let afterImageUrl = '';
    if (req.files && req.files.length > 0) {
      afterImageUrl = req.files[0].path || req.files[0].location || '';
      if (!afterImageUrl && req.files[0].filename) {
        afterImageUrl = `${req.protocol}://${req.get('host')}/uploads/${req.files[0].filename}`;
      }
    }

    if (!afterImageUrl) {
      return res.status(400).json({
        success: false,
        message: 'After-photo is required for verification',
      });
    }

    const result = await processVerification(req.params.id, afterImageUrl, req.user._id);

    // Surface the real error reason so the frontend can show it
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message || 'Verification failed',
      });
    }

    if (req.app.get('io')) {
      req.app.get('io').emit('complaint:updated', {
        complaint: result.complaint,
        action: 'verification',
      });
    }

    res.json({
      success: true,
      verification: {
        isResolved: result.isResolved,
        verdict: result.verdict,
        explanation: result.explanation,
        confidence: result.confidence,
        improvementPercentage: result.improvementPercentage,
        remainingSeverity: result.remainingSeverity,
        remainingIssues: result.remainingIssues,
      },
      complaint: result.complaint,
    });
  } catch (error) {
    next(error);
  }
};

exports.getHeatmapData = async (req, res, next) => {
  try {
    const complaints = await Complaint.find({
      status: { $nin: ['verified_resolved', 'rejected'] },
      'location.coordinates.coordinates': { $ne: [0, 0] },
    }).select('location.coordinates severity issueType reportCount impactLevel priorityScore');

    const heatmapPoints = complaints.map((c) => ({
      lat: c.location.coordinates.coordinates[1],
      lng: c.location.coordinates.coordinates[0],
      intensity: Math.min(1, (c.priorityScore || c.severity * 10) / 200),
      severity: c.severity,
      reportCount: c.reportCount,
      impactLevel: c.impactLevel || 'individual',
      issueType: c.issueType,
    }));

    res.json({
      success: true,
      points: heatmapPoints,
      count: heatmapPoints.length,
    });
  } catch (error) {
    next(error);
  }
};
