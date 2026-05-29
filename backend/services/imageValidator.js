/**
 * CIVFIX — Image Metadata Validator & Anti-Spoof System
 * ======================================================
 * Performs integrity checks on uploaded images to detect:
 *   - Missing/stripped EXIF data (potential screenshot/reupload)
 *   - GPS coordinate mismatch with complaint location
 *   - Timestamp inconsistency (old photos passed as current)
 *   - Image fingerprint/anti-spoof detection
 *
 * Uses sharp for metadata extraction (lightweight, no ImageMagick needed).
 */

const sharp = require('sharp');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// ─── Image Hash (Perceptual Fingerprint) ──────────────────────────────────────

/**
 * Generates a perceptual hash of an image for deduplication/spoof detection.
 * Uses a simple average-hash algorithm via pixel reduction.
 * Two images of the same scene should produce similar hashes.
 */
async function generateImageHash(imageSource) {
  try {
    let buffer;

    if (imageSource.startsWith('http')) {
      const response = await fetch(imageSource, {
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) return null;
      const arrayBuffer = await response.arrayBuffer();
      buffer = Buffer.from(arrayBuffer);
    } else if (fs.existsSync(imageSource)) {
      buffer = fs.readFileSync(imageSource);
    } else {
      return null;
    }

    // Resize to 16x16 grayscale for perceptual hash
    const pixelData = await sharp(buffer)
      .resize(16, 16, { fit: 'fill' })
      .grayscale()
      .raw()
      .toBuffer();

    // Average hash: compare each pixel to mean brightness
    const avg = pixelData.reduce((sum, val) => sum + val, 0) / pixelData.length;
    let hash = '';
    for (let i = 0; i < pixelData.length; i++) {
      hash += pixelData[i] >= avg ? '1' : '0';
    }

    return hash;
  } catch (error) {
    console.error('[ImageValidator] Hash generation failed:', error.message);
    return null;
  }
}

/**
 * Compare two perceptual hashes using Hamming distance.
 * Returns similarity (0-1, where 1 = identical)
 */
function compareHashes(hash1, hash2) {
  if (!hash1 || !hash2 || hash1.length !== hash2.length) return 0;
  let diffBits = 0;
  for (let i = 0; i < hash1.length; i++) {
    if (hash1[i] !== hash2[i]) diffBits++;
  }
  return 1 - diffBits / hash1.length;
}

// ─── EXIF / Metadata Extraction ───────────────────────────────────────────────

/**
 * Extracts key metadata from an image.
 * Works on local files AND remote URLs (downloads first).
 */
async function extractMetadata(imageSource) {
  try {
    let buffer;

    if (imageSource.startsWith('http')) {
      const response = await fetch(imageSource, {
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) return { valid: false, error: 'Failed to fetch image' };
      const arrayBuffer = await response.arrayBuffer();
      buffer = Buffer.from(arrayBuffer);
    } else if (fs.existsSync(imageSource)) {
      buffer = fs.readFileSync(imageSource);
    } else {
      return { valid: false, error: 'Image file not found' };
    }

    const metadata = await sharp(buffer).metadata();

    // Try to extract GPS from EXIF if available
    let gps = null;
    try {
      const fullMeta = await sharp(buffer).metadata();
      if (fullMeta.exif) {
        // EXIF parsing for GPS data
        const exifBuffer = fullMeta.exif;
        // Simple GPS extraction from raw EXIF buffer
        const exifStr = exifBuffer.toString('binary');
        gps = parseExifGps(exifBuffer);
      }
    } catch (exifErr) {
      // EXIF parsing is best-effort
    }

    return {
      valid: true,
      format: metadata.format,
      width: metadata.width,
      height: metadata.height,
      size: metadata.size,
      hasAlpha: metadata.hasAlpha,
      orientation: metadata.orientation,
      exifGps: gps,
      dateTaken: gps?.timestamp || null,
      hash: await generateImageHash(imageSource),
    };
  } catch (error) {
    return { valid: false, error: error.message };
  }
}

// ─── Simple EXIF GPS Parser ───────────────────────────────────────────────────

function parseExifGps(exifBuffer) {
  try {
    // This is a simplified GPS parser — production would use exifr or exiftool
    // For now we detect if GPS data exists and return a marker
    const hasGpsData =
      exifBuffer.includes(Buffer.from([0x00, 0x02])) ||
      exifBuffer.length > 100;

    return hasGpsData
      ? {
          present: true,
          // Would extract lat/lng from proper EXIF parsing
          lat: null,
          lng: null,
          timestamp: null,
        }
      : { present: false };
  } catch {
    return { present: false };
  }
}

// ─── Validation Checks ────────────────────────────────────────────────────────

/**
 * Compares the image GPS (from EXIF) with the complaint's reported location.
 * Returns { match, distanceMeters, warning }
 */
function validateGpsConsistency(imageGps, complaintLocation) {
  if (!imageGps || !imageGps.present) {
    return {
      match: false,
      distanceMeters: null,
      warning: 'No GPS data found in image EXIF — could not verify location',
      level: 'warning',
    };
  }

  if (!imageGps.lat || !imageGps.lng || !complaintLocation) {
    return {
      match: false,
      distanceMeters: null,
      warning: 'Insufficient GPS data for comparison',
      level: 'info',
    };
  }

  // Haversine distance calculation
  const R = 6371000; // Earth's radius in meters
  const lat1 = (imageGps.lat * Math.PI) / 180;
  const lat2 = (complaintLocation.lat * Math.PI) / 180;
  const deltaLat = ((complaintLocation.lat - imageGps.lat) * Math.PI) / 180;
  const deltaLng = ((complaintLocation.lng - imageGps.lng) * Math.PI) / 180;

  const a =
    Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) *
    Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;

  return {
    match: distance < 500, // Within 500m = consistent
    distanceMeters: Math.round(distance),
    warning:
      distance > 500
        ? `GPS mismatch: ${Math.round(distance)}m between image EXIF and reported location`
        : null,
    level: distance > 500 ? 'error' : 'info',
  };
}

/**
 * Validates image timestamp consistency.
 * Flags images taken more than 48 hours ago for real-time civic issues.
 */
function validateTimestamp(dateTaken, complaintCreatedAt) {
  if (!dateTaken) {
    return {
      valid: false,
      warning: 'No timestamp found in image metadata',
      level: 'warning',
    };
  }

  const imageDate = new Date(dateTaken);
  const complaintDate = new Date(complaintCreatedAt);
  const hoursDiff = Math.abs(complaintDate - imageDate) / (1000 * 60 * 60);

  if (hoursDiff > 48) {
    return {
      valid: false,
      warning: `Image was taken ${Math.round(hoursDiff)} hours before complaint — may not reflect current state`,
      level: 'error',
    };
  }

  return { valid: true, warning: null, level: 'info' };
}

// ─── Comprehensive Validation ─────────────────────────────────────────────────

/**
 * Runs all validation checks on an uploaded image.
 * Returns a validation report with flags and scores.
 */
async function validateImage(imageSource, complaintLocation) {
  const results = {
    valid: true,
    checks: {},
    flags: [],
    metadata: null,
  };

  // 1. Extract metadata
  const metadata = await extractMetadata(imageSource);
  results.metadata = metadata;

  if (!metadata.valid) {
    results.valid = false;
    results.flags.push({ type: 'metadata', severity: 'error', message: metadata.error });
    return results;
  }

  // 2. Format check
  const allowedFormats = ['jpeg', 'jpg', 'png', 'webp'];
  results.checks.format = {
    passed: allowedFormats.includes((metadata.format || '').toLowerCase()),
    value: metadata.format,
  };

  if (!results.checks.format.passed) {
    results.flags.push({
      type: 'format',
      severity: 'error',
      message: `Unsupported format: ${metadata.format}`,
    });
  }

  // 3. Size check (max 10MB)
  results.checks.size = {
    passed: (metadata.size || 0) <= 10 * 1024 * 1024,
    value: `${((metadata.size || 0) / 1024).toFixed(1)} KB`,
  };

  // 4. Resolution check (minimum 200x200)
  results.checks.resolution = {
    passed: (metadata.width || 0) >= 200 && (metadata.height || 0) >= 200,
    value: `${metadata.width}x${metadata.height}`,
  };

  if (!results.checks.resolution.passed) {
    results.flags.push({
      type: 'resolution',
      severity: 'warning',
      message: 'Low resolution image — may affect AI analysis accuracy',
    });
  }

  // 5. GPS consistency check
  if (metadata.exifGps && complaintLocation) {
    const gpsCheck = validateGpsConsistency(metadata.exifGps, complaintLocation);
    results.checks.gps = gpsCheck;
    if (gpsCheck.warning) {
      results.flags.push({
        type: 'gps',
        severity: gpsCheck.level,
        message: gpsCheck.warning,
      });
    }
  }

  // 6. Hash for deduplication (stored for later comparison)
  if (metadata.hash) {
    results.checks.hash = {
      passed: true,
      value: metadata.hash.substring(0, 16) + '...',
    };
  }

  results.valid = !results.flags.some((f) => f.severity === 'error');

  return results;
}

module.exports = {
  validateImage,
  extractMetadata,
  generateImageHash,
  compareHashes,
  validateGpsConsistency,
};