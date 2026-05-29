const { verifyResolution, classifyImage } = require('./ollamaService');
const Complaint = require('../models/Complaint');
const User = require('../models/User');
const { recalculateTrustScore } = require('../utils/trustScoreCalculator');
const { logVerification } = require('../utils/verificationLogger');

/**
 * Process an AI verification request for a complaint.
 * Uses BEFORE + AFTER image comparison with complaint context.
 *
 * Resolution thresholds (per requirements):
 * - fixed:          improvement > 80% AND remainingSeverity < 3 AND original issue not visible
 * - partially_fixed: improvement >= 40% AND remainingSeverity <= 6
 * - not_fixed:      everything else
 */
async function processVerification(complaintId, afterImageUrl, userId) {
  const startTime = Date.now();
  let aiResult;

  try {
    const complaint = await Complaint.findById(complaintId);
    if (!complaint) {
      return { success: false, message: 'Complaint not found' };
    }

    const blockedStatuses = ['rejected'];
    if (blockedStatuses.includes(complaint.status)) {
      return { success: false, message: 'Cannot submit verification for a rejected complaint' };
    }

    // ── Save the after-image immediately ─────────────────────────────────────
    complaint.media.afterImages.push({
      url: afterImageUrl,
      uploadedAt: new Date(),
    });

    // ── Get before-image (if any) ─────────────────────────────────────────────
    const beforeImageUrl =
      complaint.media.beforeImages.length > 0
        ? complaint.media.beforeImages[0].url
        : null;

    // ── Build complaint context for better AI analysis ─────────────────────────
    const complaintContext = {
      description: complaint.description || '',
      issueType: complaint.issueType || '',
      severity: complaint.severity || '',
      category: complaint.category || '',
    };

    if (beforeImageUrl) {
      // Full AI comparison: before vs after with complaint context
      console.log('[Verification] Running before/after AI comparison with complaint context...');
      aiResult = await verifyResolution(beforeImageUrl, afterImageUrl, complaintContext);
    } else {
      // No before-image — use the after-image alone to check if the scene looks clean/fixed
      console.log('[Verification] No before-image found — running single-image assessment...');
      const singleCheck = await classifyImage(afterImageUrl, complaint.description);

      const looksFixed = singleCheck.confidence < 0.4 || singleCheck.category === 'other';
      const looksPartial = singleCheck.confidence >= 0.4 && singleCheck.confidence < 0.7;

      aiResult = {
        isResolved: looksFixed,
        confidence: looksFixed ? 0.65 : looksPartial ? 0.45 : 0.3,
        verdict: looksFixed ? 'fixed' : looksPartial ? 'partially_fixed' : 'not_fixed',
        improvementPercentage: looksFixed ? 90 : looksPartial ? 55 : 15,
        remainingSeverity: looksFixed ? 1 : looksPartial ? 4 : 8,
        explanation: looksFixed
          ? 'After-photo shows no visible civic issue — the area appears clean and resolved.'
          : looksPartial
            ? `After-photo still shows some signs of ${singleCheck.category || 'the issue'}. Partial improvement detected.`
            : `After-photo still clearly shows ${singleCheck.category || 'the reported issue'}. Little to no improvement observed.`,
        remainingIssues: looksFixed ? '' : singleCheck.issueDetails || '',
      };
    }

    const durationMs = Date.now() - startTime;

    // ── Apply resolution thresholds from requirements ──────────────────────────
    const improvement = aiResult.improvementPercentage || 0;
    const severity = aiResult.remainingSeverity || 5;

    let finalVerdict = aiResult.verdict;
    let finalIsResolved = aiResult.isResolved;

    if (improvement > 80 && severity < 3 && aiResult.verdict !== 'not_fixed') {
      finalVerdict = 'fixed';
      finalIsResolved = true;
    } else if (improvement >= 40 && severity <= 6) {
      finalVerdict = 'partially_fixed';
      finalIsResolved = false;
    } else {
      finalVerdict = 'not_fixed';
      finalIsResolved = false;
    }

    // ── Log the verification ──────────────────────────────────────────────────
    logVerification({
      complaintId,
      userId,
      beforeImageUrl,
      afterImageUrl,
      complaintContext,
      aiProvider: process.env.AI_PROVIDER || 'ollama',
      aiResult: { ...aiResult, verdict: finalVerdict, isResolved: finalIsResolved },
      success: true,
      durationMs,
    });

    // ── Update complaint ──────────────────────────────────────────────────────
    complaint.aiAnalysis.verificationResult = finalVerdict;
    complaint.aiAnalysis.verificationConfidence = aiResult.confidence;
    complaint.aiAnalysis.verificationExplanation = aiResult.explanation;
    complaint.aiAnalysis.improvementPercentage = improvement;
    complaint.aiAnalysis.remainingSeverity = severity;
    complaint.aiAnalysis.verificationRemainingIssues = aiResult.remainingIssues;
    complaint.aiAnalysis.verifiedAt = new Date();

    if (finalIsResolved && aiResult.confidence > 0.5) {
      complaint.status = 'verified_resolved';
      complaint.verifiedAt = new Date();
      if (!complaint.resolvedAt) complaint.resolvedAt = new Date();

      complaint.timeline.push({
        action: 'verified_resolved',
        performedBy: userId,
        timestamp: new Date(),
        note: `AI verification: ${aiResult.explanation} Confidence: ${(aiResult.confidence * 100).toFixed(0)}% | Improvement: ${improvement}%`,
      });

      // Reward the reporter with a trust score bump
      const reporter = await User.findById(complaint.reportedBy);
      if (reporter) {
        reporter.verifiedReports += 1;
        reporter.trustScore = recalculateTrustScore(reporter);
        await reporter.save();
      }
    } else if (finalVerdict === 'partially_fixed') {
      // Partially fixed — keep in current status but note the progress
      complaint.timeline.push({
        action: 'verification_partial',
        performedBy: userId,
        timestamp: new Date(),
        note: `AI verdict: partially_fixed. ${aiResult.explanation} Improvement: ${improvement}% | Remaining severity: ${severity}/10${aiResult.remainingIssues ? ' | Remaining: ' + aiResult.remainingIssues : ''}`,
      });
    } else {
      // Not resolved
      if (complaint.status === 'resolved_pending_verification') {
        complaint.status = 'in_progress';
      }

      complaint.timeline.push({
        action: 'verification_failed',
        performedBy: userId,
        timestamp: new Date(),
        note: `AI verdict: ${finalVerdict}. ${aiResult.explanation} Improvement: ${improvement}% | Remaining severity: ${severity}/10${aiResult.remainingIssues ? ' | Remaining: ' + aiResult.remainingIssues : ''}`,
      });
    }

    await complaint.save();

    return {
      success: true,
      isResolved: finalIsResolved,
      verdict: finalVerdict,
      confidence: aiResult.confidence,
      improvementPercentage: improvement,
      remainingSeverity: severity,
      explanation: aiResult.explanation,
      remainingIssues: aiResult.remainingIssues,
      complaint,
    };
  } catch (error) {
    console.error('[Verification] Processing error:', error.message);

    logVerification({
      complaintId,
      userId,
      beforeImageUrl: null,
      afterImageUrl,
      complaintContext: {},
      aiProvider: process.env.AI_PROVIDER || 'ollama',
      aiResult: { isResolved: false, verdict: 'not_fixed', explanation: error.message },
      success: false,
      durationMs: Date.now() - startTime,
    });

    return { success: false, message: `Verification processing failed: ${error.message}` };
  }
}

module.exports = { processVerification };
