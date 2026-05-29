const mongoose = require('mongoose');

const departmentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Department name is required'],
      trim: true,
    },
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    city: {
      type: String,
      default: 'Bhopal',
    },
    handlesIssueTypes: [
      {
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
      },
    ],
    officers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    head: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    contact: {
      email: { type: String, default: '' },
      phone: { type: String, default: '' },
    },
    performanceScore: {
      type: Number,
      default: 70,
      min: 0,
      max: 100,
    },
    avgResolutionDays: {
      type: Number,
      default: 0,
    },
    totalAssigned: {
      type: Number,
      default: 0,
    },
    totalResolved: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

departmentSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.__v;
  return obj;
};

module.exports = mongoose.model('Department', departmentSchema);
