const Complaint = require('../models/Complaint');
const { calculatePriorityScore, getImpactLevel } = require('../utils/severityCalculator');

async function findDuplicate(newComplaint) {
  try {
    const { coordinates } = newComplaint.location.coordinates || {};
    const lng = newComplaint.location.coordinates.coordinates[0];
    const lat = newComplaint.location.coordinates.coordinates[1];

    if (!lng || !lat) return null;

    const fourteenDaysAgo = new Date();
    fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);

    const nearbyComplaints = await Complaint.find({
      'location.coordinates': {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [lng, lat],
          },
          $maxDistance: 150,
        },
      },
      issueType: newComplaint.issueType,
      status: { $nin: ['verified_resolved', 'rejected'] },
      createdAt: { $gte: fourteenDaysAgo },
      _id: { $ne: newComplaint._id },
    })
      .sort({ reportCount: -1, createdAt: 1 })
      .limit(1);

    if (nearbyComplaints.length > 0) {
      return nearbyComplaints[0];
    }

    return null;
  } catch (error) {
    console.error('Duplicate detection error:', error.message);
    return null;
  }
}

/**
 * Community Reporting: Instead of rejecting duplicates, link the new complaint
 * as a supporting report to the original. Increment reportCount, recalculate
 * priorityScore and impactLevel, and let the reporter track the original.
 */
async function addSupportingReport(originalComplaint, newComplaint) {
  try {
    // Add to duplicateReports (keep for backwards compatibility)
    originalComplaint.duplicateReports.push(newComplaint._id);

    // Add structured supporting report
    originalComplaint.supportingReports.push({
      reportedBy: newComplaint.reportedBy,
      complaintRef: newComplaint._id,
      timestamp: new Date(),
      note: `Community report via ${newComplaint.complaintId}: ${newComplaint.title}`,
    });

    // Increment and recalculate
    originalComplaint.reportCount += 1;
    originalComplaint.impactLevel = getImpactLevel(originalComplaint.reportCount);
    originalComplaint.priorityScore = calculatePriorityScore(originalComplaint);

    // Timeline entry on the original
    originalComplaint.timeline.push({
      action: 'community_report',
      performedBy: newComplaint.reportedBy,
      timestamp: new Date(),
      note: `Supporting report #${originalComplaint.reportCount} added by community member. New impact: ${originalComplaint.impactLevel}. Complaint ID: ${newComplaint.complaintId}`,
    });

    await originalComplaint.save();

    // Link the new complaint to the original but do NOT reject it
    newComplaint.duplicateOf = originalComplaint._id;
    newComplaint.status = 'pending'; // Keep as pending so reporter can track it
    newComplaint.timeline.push({
      action: 'community_report_linked',
      performedBy: newComplaint.reportedBy,
      timestamp: new Date(),
      note: `Your report is linked to an existing issue: ${originalComplaint.complaintId}. You will receive updates on this issue.`,
    });
    await newComplaint.save();

    return originalComplaint;
  } catch (error) {
    console.error('Add supporting report error:', error.message);
    return null;
  }
}

module.exports = { findDuplicate, addSupportingReport };
