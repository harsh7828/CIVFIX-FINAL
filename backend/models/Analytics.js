const mongoose = require('mongoose');

const analyticsSchema = new mongoose.Schema(
  {
    date: {
      type: Date,
      required: true,
    },
    ward: {
      type: String,
      required: true,
    },
    city: {
      type: String,
      default: 'Bhopal',
    },
    totalComplaints: {
      type: Number,
      default: 0,
    },
    resolvedComplaints: {
      type: Number,
      default: 0,
    },
    pendingComplaints: {
      type: Number,
      default: 0,
    },
    avgResolutionTime: {
      type: Number,
      default: 0,
    },
    issueBreakdown: {
      pothole: { type: Number, default: 0 },
      garbage: { type: Number, default: 0 },
      water_leak: { type: Number, default: 0 },
      broken_light: { type: Number, default: 0 },
      damaged_road: { type: Number, default: 0 },
      open_drain: { type: Number, default: 0 },
      encroachment: { type: Number, default: 0 },
      sewage: { type: Number, default: 0 },
      tree_fallen: { type: Number, default: 0 },
      illegal_dumping: { type: Number, default: 0 },
      footpath_damage: { type: Number, default: 0 },
      other: { type: Number, default: 0 },
    },
    healthScore: {
      type: Number,
      default: 75,
      min: 0,
      max: 100,
    },
  },
  {
    timestamps: true,
  }
);

analyticsSchema.index({ ward: 1, date: -1 });
analyticsSchema.index({ city: 1, date: -1 });

module.exports = mongoose.model('Analytics', analyticsSchema);
