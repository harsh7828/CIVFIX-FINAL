/**
 * CIVFIX — Ollama Local AI Service
 * ==================================
 * Drop-in replacement for geminiService.js.
 * Uses a locally running Ollama instance with Qwen2.5 VL (vision-language model)
 * to classify images, verify resolutions, and analyze sentiment.
 *
 * Ollama must be running: `ollama serve`
 * Model must be pulled:   `ollama pull qwen2.5vl:7b`
 *
 * Env vars (optional overrides):
 *   OLLAMA_BASE_URL  — default: http://localhost:11434
 *   OLLAMA_MODEL     — default: qwen2.5vl:7b
 */

const fs = require('fs');

const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
const OLLAMA_MODEL    = process.env.OLLAMA_MODEL    || 'qwen2.5vl:7b';

// Max dimension to send to Ollama — smaller = faster inference.
// 512px is enough for the model to understand the scene clearly.
const MAX_IMAGE_PX = 512;

// ─── Image Loader + Resizer ────────────────────────────────────────────────────
// Returns a SMALL base64 string (≤ MAX_IMAGE_PX on longest side).
// • Cloudinary URLs  → append resize transformation directly in the URL (free, instant)
// • Local files      → use sharp if available, otherwise send as-is
async function loadImageAsBase64(imageSource) {
  if (!imageSource) return null;

  // ── Cloudinary URL — resize via URL transformation ───────────────────────────
  // e.g. https://res.cloudinary.com/.../upload/civiq/abc.jpg
  //  →   https://res.cloudinary.com/.../upload/w_512,h_512,c_limit,q_60/civiq/abc.jpg
  if (imageSource.includes('cloudinary.com')) {
    try {
      const resizedUrl = imageSource.replace(
        '/upload/',
        `/upload/w_${MAX_IMAGE_PX},h_${MAX_IMAGE_PX},c_limit,q_60/`
      );
      const response = await fetch(resizedUrl, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const arrayBuffer = await response.arrayBuffer();
      console.log(`[Ollama] Cloudinary resized image: ${(arrayBuffer.byteLength / 1024).toFixed(1)} KB`);
      return Buffer.from(arrayBuffer).toString('base64');
    } catch (err) {
      console.warn('[Ollama] Cloudinary resize failed, trying original:', err.message);
      // Fall through to generic URL fetch
    }
  }

  // ── Other remote URL ─────────────────────────────────────────────────────────
  if (imageSource.startsWith('http')) {
    try {
      const response = await fetch(imageSource, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const arrayBuffer = await response.arrayBuffer();
      let buf = Buffer.from(arrayBuffer);
      // Try to resize with sharp if available
      buf = await resizeBuffer(buf);
      console.log(`[Ollama] Fetched remote image: ${(buf.length / 1024).toFixed(1)} KB`);
      return buf.toString('base64');
    } catch (err) {
      console.error('[Ollama] Failed to fetch remote image:', err.message);
      return null;
    }
  }

  // ── Local file path ──────────────────────────────────────────────────────────
  try {
    if (fs.existsSync(imageSource)) {
      let buf = fs.readFileSync(imageSource);
      buf = await resizeBuffer(buf);
      console.log(`[Ollama] Loaded local image: ${(buf.length / 1024).toFixed(1)} KB`);
      return buf.toString('base64');
    }
    console.warn(`[Ollama] Local file not found: ${imageSource}`);
  } catch (err) {
    console.error('[Ollama] Failed to read local file:', err.message);
  }
  return null;
}

// ─── Resize buffer using sharp (optional dependency) ──────────────────────────
async function resizeBuffer(buf) {
  try {
    const sharp = require('sharp');
    return await sharp(buf)
      .resize(MAX_IMAGE_PX, MAX_IMAGE_PX, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 60 })
      .toBuffer();
  } catch {
    // sharp not available — return original
    return buf;
  }
}

// ─── Core Ollama Request ───────────────────────────────────────────────────────
async function callOllama(prompt, images = []) {
  const body = {
    model: OLLAMA_MODEL,
    prompt,
    stream: false,
    options: {
      temperature: 0.1,  // Low temperature → deterministic JSON
      num_predict: 400,  // Enough for compact JSON, not too long
    },
  };

  if (images.length > 0) {
    body.images = images;
  }

  const response = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(240000), // 4-minute timeout for local model
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Ollama API error ${response.status}: ${errText}`);
  }

  const data = await response.json();
  return data.response || '';
}

// ─── Parse JSON safely ─────────────────────────────────────────────────────────
function parseJsonResponse(rawText) {
  const cleaned = rawText
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();

  // Grab the first complete {...} block
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('No JSON object found in response');
  return JSON.parse(match[0]);
}

// ─── classifyImage ────────────────────────────────────────────────────────────
async function classifyImage(imageSource, description = '') {
  try {
    const hasImage = Boolean(imageSource);

    // Compact prompt — shorter = faster inference on local model
    const prompt = `You are an AI classifier for civic infrastructure issues in Indian cities.
${hasImage ? 'Examine the image carefully.' : 'No image provided — analyze the description only.'}
${description ? `Complaint: "${description}"` : ''}

Respond with ONLY this JSON (no markdown, no extra text):
{
  "category": "<pothole|garbage|water_leak|broken_light|damaged_road|open_drain|encroachment|sewage|tree_fallen|illegal_dumping|footpath_damage|other>",
  "severity": <1-10>,
  "severityReason": "<reason in max 12 words>",
  "estimatedAge": "<Fresh (<24h)|Recent (1-7d)|Moderate (1-4w)|Old (1-3m)|Chronic (3+m)|Unknown>",
  "confidence": <0.0-1.0>,
  "suggestedDepartment": "<PWD Roads|Sanitation Dept|Water Works|Electricity Board|Municipal Corporation|General>",
  "urgencyLevel": "<critical|high|medium|low>",
  "aiTitle": "<title in max 7 words>",
  "issueDetails": "<1-2 sentences about the issue>",
  "safetyRisk": "<immediate|moderate|low|none>",
  "affectedArea": "<e.g. 3-meter stretch, single light, 50sqm area>"
}`;

    const imageBase64 = hasImage ? await loadImageAsBase64(imageSource) : null;
    const images = imageBase64 ? [imageBase64] : [];

    if (hasImage && !imageBase64) {
      console.warn('[Ollama] classifyImage: Image load failed — text-only analysis.');
    }

    console.log(`[Ollama] Classifying with ${OLLAMA_MODEL}${images.length ? ' + image' : ' (text-only)'}...`);
    const rawText = await callOllama(prompt, images);
    console.log('[Ollama] Classify response:', rawText.substring(0, 300));

    const parsed = parseJsonResponse(rawText);

    if (parsed.error) {
      return {
        category: 'other', severity: 3,
        severityReason: 'No specific civic issue detected',
        estimatedAge: 'Unknown', confidence: 0.2,
        suggestedDepartment: 'General', urgencyLevel: 'low',
        aiTitle: description ? description.substring(0, 50) : 'Reported civic issue',
        issueDetails: description || 'No visible civic issue found.',
        safetyRisk: 'none', affectedArea: 'Unknown',
      };
    }

    return {
      category:            parsed.category            || 'other',
      severity:            Math.min(10, Math.max(1, parseInt(parsed.severity) || 5)),
      severityReason:      parsed.severityReason      || 'AI analysis completed',
      estimatedAge:        parsed.estimatedAge        || 'Unknown',
      confidence:          Math.min(1, Math.max(0, parseFloat(parsed.confidence) || 0.5)),
      suggestedDepartment: parsed.suggestedDepartment || 'General',
      urgencyLevel:        parsed.urgencyLevel        || 'medium',
      aiTitle:             parsed.aiTitle             || 'Civic issue detected',
      issueDetails:        parsed.issueDetails        || '',
      safetyRisk:          parsed.safetyRisk          || 'low',
      affectedArea:        parsed.affectedArea        || 'Unknown',
    };

  } catch (error) {
    console.error('[Ollama] classifyImage error:', error.message);
    return {
      category: 'other', severity: 5,
      severityReason: 'AI unavailable — manual review needed',
      estimatedAge: 'Unknown', confidence: 0,
      suggestedDepartment: 'General', urgencyLevel: 'medium',
      aiTitle: description ? description.substring(0, 50) : 'Reported civic issue',
      issueDetails: description || '',
      safetyRisk: 'low', affectedArea: 'Unknown',
    };
  }
}

// ─── verifyResolution ─────────────────────────────────────────────────────────
async function verifyResolution(beforeImageUrl, afterImageUrl, complaintContext = {}) {
  try {
    const { description = '', issueType = '', severity = '', category = '' } = complaintContext;

    const prompt = `You are CIVFIX's AI-powered civic issue verification system.
Compare BEFORE and AFTER images to determine if a reported civic issue has been resolved.

=== ORIGINAL COMPLAINT ===
Issue Type: ${issueType || 'Not specified'}
Category: ${category || 'Not specified'}
Severity: ${severity || 'Not specified'}
Description: ${description || 'Not provided'}
============================

IMAGE 1 = BEFORE (original issue). IMAGE 2 = AFTER (current state).

ANALYSIS:
1. Visual improvement on 0-100% scale (0=none, 100=fully resolved)
2. Remaining severity on 1-10 scale (1=resolved, 10=still severe)
3. Ignore lighting/angle differences — focus on the physical problem

VERDICT RULES:
- "fixed": improvement >= 80 AND severity <= 2 AND issue no longer visible
- "partially_fixed": improvement >= 40 AND severity <= 6, or improvement >= 60 with traces
- "not_fixed": improvement < 40 OR severity >= 7 OR issue clearly still present

Return ONLY JSON (no markdown):
{
  "isResolved": true,
  "confidence": 0.92,
  "verdict": "fixed",
  "improvementPercentage": 95,
  "remainingSeverity": 1,
  "explanation": "2-3 sentences on what changed",
  "remainingIssues": "lingering problems or empty string"
}`;

    const beforeBase64 = await loadImageAsBase64(beforeImageUrl);
    const afterBase64  = await loadImageAsBase64(afterImageUrl);

    if (!beforeBase64 || !afterBase64) {
      return {
        isResolved: false, confidence: 0, verdict: 'not_fixed',
        improvementPercentage: 0, remainingSeverity: 10,
        explanation: 'Could not load one or both images for comparison',
        remainingIssues: 'Image load failed',
      };
    }

    console.log(`[Ollama] Verifying resolution with ${OLLAMA_MODEL} (2 images)...`);
    const rawText = await callOllama(prompt, [beforeBase64, afterBase64]);
    console.log('[Ollama] Verify response:', rawText.substring(0, 300));

    const parsed = parseJsonResponse(rawText);

    return {
      isResolved:           Boolean(parsed.isResolved),
      confidence:           Math.min(1, Math.max(0, parseFloat(parsed.confidence) || 0)),
      verdict:              parsed.verdict              || 'not_fixed',
      improvementPercentage: Math.min(100, Math.max(0, parseInt(parsed.improvementPercentage, 10) || 0)),
      remainingSeverity:    Math.min(10, Math.max(1, parseInt(parsed.remainingSeverity, 10) || 5)),
      explanation:          parsed.explanation          || 'Verification completed',
      remainingIssues:      parsed.remainingIssues      || '',
    };
  } catch (error) {
    console.error('[Ollama] verifyResolution error:', error.message);
    return {
      isResolved: false, confidence: 0, verdict: 'not_fixed',
      improvementPercentage: 0, remainingSeverity: 10,
      explanation: 'AI verification unavailable — manual review needed',
      remainingIssues: 'Verification system error',
    };
  }
}

// ─── analyzeSentiment ─────────────────────────────────────────────────────────
async function analyzeSentiment(description) {
  try {
    const prompt = `Analyze this civic complaint text.
Text: "${description}"

Respond with ONLY this JSON (no markdown):
{
  "urgency": "<high|medium|low>",
  "sentiment": "<angry|concerned|neutral|appreciative>",
  "keywords": ["<up to 5 keywords>"],
  "estimatedImpactedPeople": <integer>
}`;

    console.log(`[Ollama] Analyzing sentiment with ${OLLAMA_MODEL}...`);
    const rawText = await callOllama(prompt, []);
    const parsed = parseJsonResponse(rawText);

    return {
      urgency:                 parsed.urgency                 || 'medium',
      sentiment:               parsed.sentiment               || 'neutral',
      keywords:                Array.isArray(parsed.keywords) ? parsed.keywords : [],
      estimatedImpactedPeople: parseInt(parsed.estimatedImpactedPeople) || 100,
    };
  } catch (error) {
    console.error('[Ollama] analyzeSentiment error:', error.message);
    return {
      urgency: 'medium', sentiment: 'neutral',
      keywords: [], estimatedImpactedPeople: 100,
    };
  }
}

// ─── Health check ─────────────────────────────────────────────────────────────
async function checkOllamaHealth() {
  try {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return false;
    const data = await response.json();
    const models = data.models || [];
    return models.some((m) => m.name.startsWith(OLLAMA_MODEL.split(':')[0]));
  } catch {
    return false;
  }
}

module.exports = { classifyImage, verifyResolution, analyzeSentiment, checkOllamaHealth };
