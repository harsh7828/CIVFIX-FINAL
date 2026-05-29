/**
 * CIVFIX Verification Logger
 * Records all AI verification requests and responses for debugging/audit.
 */

const fs = require('fs');
const path = require('path');

const LOG_DIR = path.join(__dirname, '..', 'logs');

// Ensure logs directory exists
if (!fs.existsSync(LOG_DIR)) {
  fs.mkdirSync(LOG_DIR, { recursive: true });
}

/**
 * Log a verification request and its AI response.
 * @param {Object} entry
 * @param {string} entry.complaintId
 * @param {string} entry.userId
 * @param {string} entry.beforeImageUrl
 * @param {string} entry.afterImageUrl
 * @param {Object} entry.complaintContext - { description, issueType, severity, category }
 * @param {string} entry.aiProvider - 'gemini' | 'ollama'
 * @param {Object} entry.aiResult - Full AI response
 * @param {boolean} entry.success
 * @param {number} entry.durationMs
 */
function logVerification(entry) {
  try {
    const timestamp = new Date().toISOString();
    const logEntry = {
      timestamp,
      complaintId: entry.complaintId,
      userId: entry.userId?.toString(),
      beforeImageUrl: entry.beforeImageUrl,
      afterImageUrl: entry.afterImageUrl,
      complaintContext: entry.complaintContext || {},
      aiProvider: entry.aiProvider || 'unknown',
      aiResult: {
        isResolved: entry.aiResult?.isResolved,
        confidence: entry.aiResult?.confidence,
        verdict: entry.aiResult?.verdict,
        improvementPercentage: entry.aiResult?.improvementPercentage,
        remainingSeverity: entry.aiResult?.remainingSeverity,
        explanation: entry.aiResult?.explanation,
        remainingIssues: entry.aiResult?.remainingIssues,
      },
      success: !!entry.success,
      durationMs: entry.durationMs || 0,
    };

    // Daily log file
    const date = timestamp.slice(0, 10); // YYYY-MM-DD
    const logFile = path.join(LOG_DIR, `verification-${date}.log`);

    fs.appendFileSync(logFile, JSON.stringify(logEntry) + '\n');
  } catch (err) {
    console.error('[VerificationLogger] Failed to write log:', err.message);
  }
}

/**
 * Read verification logs for a specific complaint.
 */
function getLogsForComplaint(complaintId) {
  try {
    if (!fs.existsSync(LOG_DIR)) return [];

    const files = fs.readdirSync(LOG_DIR)
      .filter(f => f.startsWith('verification-') && f.endsWith('.log'))
      .sort();

    const results = [];
    for (const file of files) {
      const content = fs.readFileSync(path.join(LOG_DIR, file), 'utf-8');
      const lines = content.split('\n').filter(Boolean);
      for (const line of lines) {
        try {
          const entry = JSON.parse(line);
          if (entry.complaintId === complaintId) {
            results.push(entry);
          }
        } catch { /* skip malformed lines */ }
      }
    }
    return results;
  } catch (err) {
    console.error('[VerificationLogger] Failed to read logs:', err.message);
    return [];
  }
}

module.exports = { logVerification, getLogsForComplaint };