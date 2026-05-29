const Complaint = require('../models/Complaint');
const Department = require('../models/Department');
const User = require('../models/User');
const { notifyStatusChange } = require('../services/notificationService');

exports.getDashboard = async (req, res, next) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const [
      totalToday,
      totalPending,
      resolvedThisWeek,
      totalComplaints,
      byType,
      bySeverity,
      recentComplaints,
    ] = await Promise.all([
      Complaint.countDocuments({ createdAt: { $gte: today } }),
      Complaint.countDocuments({ status: { $in: ['pending', 'assigned', 'in_progress'] } }),
      Complaint.countDocuments({
        status: { $in: ['resolved_pending_verification', 'verified_resolved'] },
        resolvedAt: { $gte: sevenDaysAgo },
      }),
      Complaint.countDocuments(),
      Complaint.aggregate([
        { $group: { _id: '$issueType', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Complaint.aggregate([
        {
          $bucket: {
            groupBy: '$severity',
            boundaries: [1, 4, 7, 9, 11],
            default: 'Other',
            output: { count: { $sum: 1 } },
          },
        },
      ]),
      Complaint.find()
        .populate('reportedBy', 'name avatar')
        .populate('duplicateOf', 'complaintId title')
        .select('title issueType severity priorityScore reportCount upvotes impactLevel status createdAt complaintId duplicateOf')
        .sort({ createdAt: -1 })
        .limit(10),
    ]);

    const resolvedComplaints = await Complaint.find({
      resolvedAt: { $exists: true },
    }).select('createdAt resolvedAt');

    let avgResolutionHours = 0;
    if (resolvedComplaints.length > 0) {
      const totalHours = resolvedComplaints.reduce((sum, c) => {
        return sum + (new Date(c.resolvedAt) - new Date(c.createdAt)) / (1000 * 60 * 60);
      }, 0);
      avgResolutionHours = Math.round(totalHours / resolvedComplaints.length);
    }

    res.json({
      success: true,
      dashboard: {
        totalToday,
        totalPending,
        resolvedThisWeek,
        totalComplaints,
        avgResolutionHours,
        byType: byType.map((t) => ({ type: t._id, count: t.count })),
        bySeverity,
        recentComplaints,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.getAllComplaints = async (req, res, next) => {
  try {
    const {
      status, issueType, ward, severity, sort,
      page = 1, limit = 20, search, dateFrom, dateTo,
    } = req.query;

    const filter = {};
    if (status) filter.status = status;
    if (issueType) filter.issueType = issueType;
    if (ward) filter['location.ward'] = ward;
    if (severity) filter.severity = { $gte: parseInt(severity) };
    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { complaintId: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }
    if (dateFrom || dateTo) {
      filter.createdAt = {};
      if (dateFrom) filter.createdAt.$gte = new Date(dateFrom);
      if (dateTo) filter.createdAt.$lte = new Date(dateTo);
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
      .populate('assignedOfficer', 'name avatar')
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

exports.assignComplaint = async (req, res, next) => {
  try {
    const { departmentId, officerId, note } = req.body;
    const complaint = await Complaint.findById(req.params.id);

    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found' });
    }

    if (departmentId) {
      complaint.assignedTo = departmentId;
      const dept = await Department.findById(departmentId);
      if (dept) {
        dept.totalAssigned += 1;
        await dept.save();
      }
    }

    if (officerId) {
      complaint.assignedOfficer = officerId;
    }

    complaint.status = 'assigned';
    complaint.timeline.push({
      action: 'assigned',
      performedBy: req.user._id,
      timestamp: new Date(),
      note: note || 'Assigned to department',
    });

    await complaint.save();

    const reporter = await User.findById(complaint.reportedBy);
    if (reporter) {
      await notifyStatusChange(complaint, reporter, 'assigned');
    }

    if (req.app.get('io')) {
      req.app.get('io').emit('complaint:updated', { complaint, action: 'assigned' });
      if (officerId) {
        req.app.get('io').emit('complaint:assigned', { complaint, officerId });
      }
    }

    res.json({ success: true, complaint });
  } catch (error) {
    next(error);
  }
};

exports.updateComplaintStatus = async (req, res, next) => {
  try {
    const { status, note, resolutionNote } = req.body;
    const complaint = await Complaint.findById(req.params.id);

    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found' });
    }

    const validTransitions = {
      pending: ['assigned', 'rejected'],
      assigned: ['in_progress', 'rejected'],
      in_progress: ['resolved_pending_verification', 'escalated'],
      resolved_pending_verification: ['verified_resolved', 'in_progress'],
      escalated: ['in_progress', 'assigned'],
    };

    const allowed = validTransitions[complaint.status] || [];
    if (!allowed.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot transition from ${complaint.status} to ${status}`,
      });
    }

    complaint.status = status;
    if (resolutionNote) complaint.resolutionNote = resolutionNote;

    if (status === 'resolved_pending_verification' || status === 'verified_resolved') {
      complaint.resolvedAt = new Date();
      if (complaint.assignedTo) {
        const dept = await Department.findById(complaint.assignedTo);
        if (dept) {
          dept.totalResolved += 1;
          const resolutionDays =
            (new Date() - new Date(complaint.createdAt)) / (1000 * 60 * 60 * 24);
          dept.avgResolutionDays =
            (dept.avgResolutionDays * (dept.totalResolved - 1) + resolutionDays) /
            dept.totalResolved;
          await dept.save();
        }
      }
    }

    if (status === 'escalated') {
      complaint.escalationLevel += 1;
      complaint.escalatedAt = new Date();
    }

    complaint.timeline.push({
      action: status,
      performedBy: req.user._id,
      timestamp: new Date(),
      note: note || `Status changed to ${status}`,
    });

    await complaint.save();

    const reporter = await User.findById(complaint.reportedBy);
    if (reporter) {
      await notifyStatusChange(complaint, reporter, status);
    }

    if (req.app.get('io')) {
      req.app.get('io').emit('complaint:updated', { complaint, action: status });

      if (reporter) {
        req.app.get('io').to(`user:${reporter._id}`).emit('notification:personal', {
          type: 'status_change',
          complaintId: complaint.complaintId,
          status,
          message: `Your complaint ${complaint.complaintId} status: ${status}`,
        });
      }
    }

    res.json({ success: true, complaint });
  } catch (error) {
    next(error);
  }
};

exports.escalateComplaint = async (req, res, next) => {
  try {
    const { note } = req.body;
    const complaint = await Complaint.findById(req.params.id);

    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found' });
    }

    complaint.status = 'escalated';
    complaint.escalationLevel += 1;
    complaint.escalatedAt = new Date();
    complaint.severity = Math.min(10, complaint.severity + 1);

    complaint.timeline.push({
      action: 'escalated',
      performedBy: req.user._id,
      timestamp: new Date(),
      note: note || `Escalated to level ${complaint.escalationLevel}`,
    });

    await complaint.save();

    if (req.app.get('io')) {
      req.app.get('io').emit('complaint:updated', { complaint, action: 'escalated' });
    }

    res.json({ success: true, complaint });
  } catch (error) {
    next(error);
  }
};

exports.getDepartments = async (req, res, next) => {
  try {
    const departments = await Department.find()
      .populate('officers', 'name email avatar')
      .populate('head', 'name email avatar');

    res.json({ success: true, departments });
  } catch (error) {
    next(error);
  }
};

exports.createDepartment = async (req, res, next) => {
  try {
    const { name, code, handlesIssueTypes, contactEmail, contactPhone } = req.body;

    const department = await Department.create({
      name,
      code,
      handlesIssueTypes,
      contact: { email: contactEmail || '', phone: contactPhone || '' },
    });

    res.status(201).json({ success: true, department });
  } catch (error) {
    next(error);
  }
};

exports.updateDepartment = async (req, res, next) => {
  try {
    const department = await Department.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });

    if (!department) {
      return res.status(404).json({ success: false, message: 'Department not found' });
    }

    res.json({ success: true, department });
  } catch (error) {
    next(error);
  }
};

exports.getOfficers = async (req, res, next) => {
  try {
    const officers = await User.find({
      role: { $in: ['admin', 'department_officer'] },
    })
      .populate('department', 'name code')
      .select('-password');

    res.json({ success: true, officers });
  } catch (error) {
    next(error);
  }
};

exports.getHealthScore = async (req, res, next) => {
  try {
    const { getCityHealthScore, computeWardHealthScore } = require('../services/healthScoreService');
    const cityScore = await getCityHealthScore();

    const wards = await Complaint.distinct('location.ward', { 'location.city': 'Bhopal' });
    const wardScores = [];

    for (const ward of wards) {
      if (!ward) continue;
      const score = await computeWardHealthScore(ward);
      const openIssues = await Complaint.countDocuments({
        'location.ward': ward,
        status: { $in: ['pending', 'assigned', 'in_progress'] },
      });
      wardScores.push({ ward, score, openIssues });
    }

    wardScores.sort((a, b) => b.score - a.score);

    res.json({
      success: true,
      cityScore,
      wardScores,
      lastUpdated: new Date(),
    });
  } catch (error) {
    next(error);
  }
};

exports.exportComplaints = async (req, res, next) => {
  try {
    const complaints = await Complaint.find()
      .populate('reportedBy', 'name email')
      .populate('assignedTo', 'name code')
      .sort({ createdAt: -1 })
      .lean();

    const csvRows = [
      'Complaint ID,Title,Type,Severity,Status,Ward,City,Reported By,Department,Created At,Resolved At,Report Count,Upvotes,Priority Score,Impact Level',
    ];

    for (const c of complaints) {
      const upvoteCount = Array.isArray(c.upvotes) ? c.upvotes.length : 0;
      csvRows.push(
        [
          c.complaintId,
          `"${(c.title || '').replace(/"/g, '""')}"`,
          c.issueType,
          c.severity,
          c.status,
          c.location?.ward || '',
          c.location?.city || '',
          c.reportedBy?.name || '',
          c.assignedTo?.name || '',
          c.createdAt ? new Date(c.createdAt).toISOString() : '',
          c.resolvedAt ? new Date(c.resolvedAt).toISOString() : '',
          c.reportCount || 1,
          upvoteCount,
          c.priorityScore || 0,
          c.impactLevel || 'individual',
        ].join(',')
      );
    }

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=civiq-complaints-export.csv');
    res.send(csvRows.join('\n'));
  } catch (error) {
    next(error);
  }
};
