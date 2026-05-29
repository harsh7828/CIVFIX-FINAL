const mongoose = require('mongoose');

const complaintSchema = new mongoose.Schema(
  {
    complaintId: {
      type: String,
      unique: true,
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: 2000,
    },
    issueType: {
      type: String,
      enum: [
        'pothole',
        'garbage',
        'water_leak',
        'broken_light',
        'damaged_road',
        'open_drain',
        'encroachment',
        'sewage',
        'tree_fallen',
        'illegal_dumping',
        'footpath_damage',
        'other',
      ],
      required: [true, 'Issue type is required'],
    },
    category: {
      type: String,
      default: '',
    },
    severity: {
      type: Number,
      min: 1,
      max: 10,
      default: 5,
    },
    priorityScore: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: [
        'pending',
        'assigned',
        'in_progress',
        'resolved_pending_verification',
        'verified_resolved',
        'rejected',
        'escalated',
      ],
      default: 'pending',
    },

    media: {
      beforeImages: [
        {
          url: String,
          publicId: String,
          uploadedAt: { type: Date, default: Date.now },
        },
      ],
      afterImages: [
        {
          url: String,
          publicId: String,
          uploadedAt: { type: Date, default: Date.now },
        },
      ],
      videos: [String],
    },

    location: {
      address: { type: String, default: '' },
      ward: { type: String, default: '' },
      city: { type: String, default: 'Bhopal' },
      pincode: { type: String, default: '' },
      coordinates: {
        type: {
          type: String,
          default: 'Point',
          enum: ['Point'],
        },
        coordinates: {
          type: [Number],
          default: [0, 0],
        },
      },
    },

    aiAnalysis: {
      detectedCategory: String,
      confidenceScore: Number,
      severityReason: String,
      estimatedAge: String,
      urgencyLevel: { type: String, default: 'medium' },
      issueDetails: String,
      safetyRisk: { type: String, default: 'low' },
      affectedArea: String,
      verificationResult: String,
      verificationConfidence: Number,
      verificationExplanation: String,
      improvementPercentage: { type: Number, min: 0, max: 100 },
      remainingSeverity: { type: Number, min: 1, max: 10 },
      verificationRemainingIssues: String,
      verifiedAt: Date,
      analyzedAt: Date,
    },

    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
    },
    assignedOfficer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },

    duplicateOf: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Complaint',
    },
    duplicateReports: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Complaint',
      },
    ],
    supportingReports: [
      {
        reportedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        complaintRef: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Complaint',
        },
        timestamp: { type: Date, default: Date.now },
        note: String,
      },
    ],
    reportCount: {
      type: Number,
      default: 1,
    },
    impactLevel: {
      type: String,
      enum: ['individual', 'community', 'high_impact', 'critical_community'],
      default: 'individual',
    },
    upvotes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],

    citizenTrustScoreAtReport: {
      type: Number,
    },

    timeline: [
      {
        action: String,
        performedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        timestamp: { type: Date, default: Date.now },
        note: String,
      },
    ],

    resolutionNote: String,
    resolutionDeadline: Date,
    resolvedAt: Date,
    verifiedAt: Date,

    escalationLevel: {
      type: Number,
      default: 0,
    },
    escalatedAt: Date,

    isPublic: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

complaintSchema.index({ 'location.coordinates': '2dsphere' });
complaintSchema.index({ status: 1, issueType: 1 });
complaintSchema.index({ reportedBy: 1, createdAt: -1 });
complaintSchema.index({ 'location.ward': 1, createdAt: -1 });
// Note: complaintId index is created automatically by unique: true on the field

complaintSchema.pre('save', async function (next) {
  if (!this.complaintId) {
    const now = new Date();
    const dateStr =
      now.getFullYear().toString() +
      String(now.getMonth() + 1).padStart(2, '0') +
      String(now.getDate()).padStart(2, '0');
    const random = Math.random().toString(36).substr(2, 5).toUpperCase();
    const timestamp = Date.now().toString(36).substr(-3).toUpperCase();
    this.complaintId = `CQ-${dateStr}-${random}${timestamp}`;
  }
  next();
});

complaintSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.__v;
  return obj;
};

module.exports = mongoose.model('Complaint', complaintSchema);
