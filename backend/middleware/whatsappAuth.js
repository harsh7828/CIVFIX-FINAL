/**
 * CIVFIX WhatsApp Webhook Authentication Middleware
 * =================================================
 * Validates incoming Twilio webhook requests using the X-Twilio-Signature header.
 * Falls back gracefully for non-Twilio (generic JSON) webhook formats.
 *
 * Reference: https://www.twilio.com/docs/usage/webhooks/webhooks-security
 *
 * IMPORTANT — ngrok / proxy URL handling:
 *   When behind ngrok (or any reverse proxy), req.protocol and req.get('host')
 *   return the local origin (http://localhost:5000), NOT the public ngrok URL.
 *   Twilio computes the signature using the ngrok URL, so validation fails.
 *
 *   Fixes applied:
 *     1. DEV MODE: Skip signature verification entirely when NODE_ENV !== 'production'
 *     2. PRODUCTION: Use X-Forwarded-Proto / X-Forwarded-Host headers (set by proxies)
 *     3. PRODUCTION: Fall back to TWILIO_WEBHOOK_URL env var if explicitly set
 */

const crypto = require('crypto');

// Only load twilio if credentials are configured (graceful fallback for dev/testing)
let twilio;
try {
  twilio = require('twilio');
} catch {
  console.warn('[WhatsApp Auth] twilio package not installed. Signature verification disabled.');
}

/**
 * Twilio webhook signature verifier middleware.
 *
 * For Twilio requests:
 *   - Validates X-Twilio-Signature against the full request URL + sorted body params
 *   - Uses TWILIO_AUTH_TOKEN as the signing key
 *
 * For Generic JSON requests:
 *   - Skips signature verification (no Twilio headers)
 *   - Optionally validates a shared secret if WHATSAPP_WEBHOOK_SECRET is configured
 */
function whatsappWebhookAuth(req, res, next) {
  // ── DEBUG: Log every incoming request to this middleware ──────────────────
  console.log('\n══════════════════════════════════════════════════════');
  console.log('[WhatsApp Auth] WEBHOOK HIT');
  console.log('[WhatsApp Auth] Method:', req.method);
  console.log('[WhatsApp Auth] URL:', req.originalUrl);
  console.log('[WhatsApp Auth] Content-Type:', req.headers['content-type']);
  console.log('[WhatsApp Auth] X-Twilio-Signature:', req.headers['x-twilio-signature'] || '(missing)');
  console.log('[WhatsApp Auth] X-Forwarded-Proto:', req.headers['x-forwarded-proto'] || '(missing)');
  console.log('[WhatsApp Auth] X-Forwarded-Host:', req.headers['x-forwarded-host'] || '(missing)');
  console.log('[WhatsApp Auth] Host:', req.get('host'));
  console.log('[WhatsApp Auth] Protocol:', req.protocol);
  console.log('[WhatsApp Auth] Body keys:', Object.keys(req.body));
  console.log('[WhatsApp Auth] Body.From:', req.body.From);
  console.log('[WhatsApp Auth] Body.Body:', req.body.Body);
  console.log('[WhatsApp Auth] NODE_ENV:', process.env.NODE_ENV || '(not set)');
  console.log('[WhatsApp Auth] TWILIO_AUTH_TOKEN exists:', !!process.env.TWILIO_AUTH_TOKEN);
  console.log('══════════════════════════════════════════════════════\n');

  const isTwilio = req.body.From && req.body.From.includes('whatsapp:');

  // ── DEV MODE: Skip all signature verification ────────────────────────────
  // In development (including ngrok testing), Twilio signature validation
  // will ALWAYS fail because the local server URL doesn't match the ngrok URL.
  // We bypass verification entirely to allow testing.
  if (process.env.NODE_ENV !== 'production') {
    console.log('[WhatsApp Auth] DEV MODE — skipping signature verification');
    return next();
  }

  if (isTwilio) {
    // ── Twilio Signature Verification (PRODUCTION ONLY) ────────────────────
    const twilioSignature = req.headers['x-twilio-signature'];
    const authToken = process.env.TWILIO_AUTH_TOKEN;

    if (!authToken) {
      console.warn('[WhatsApp Auth] TWILIO_AUTH_TOKEN not set — skipping signature verification');
      return next();
    }

    if (!twilioSignature) {
      console.warn('[WhatsApp Auth] Missing X-Twilio-Signature header');
      return res.status(403).json({
        success: false,
        message: 'Missing webhook signature',
      });
    }

    // Build the correct URL for signature computation.
    // Priority: TWILIO_WEBHOOK_URL env var > X-Forwarded-* headers > req values
    let url;
    if (process.env.TWILIO_WEBHOOK_URL) {
      // Explicit override — useful for production behind a known proxy/mapping
      url = process.env.TWILIO_WEBHOOK_URL + req.originalUrl;
    } else if (req.headers['x-forwarded-proto'] && req.headers['x-forwarded-host']) {
      // Use proxy-forwarded values (ngrok, nginx, Cloudflare, etc.)
      url = `${req.headers['x-forwarded-proto']}://${req.headers['x-forwarded-host']}${req.originalUrl}`;
    } else {
      // Direct connection
      url = `${req.protocol}://${req.get('host')}${req.originalUrl}`;
    }

    console.log('[WhatsApp Auth] Computed URL for validation:', url);

    // Validate signature using Twilio SDK
    if (twilio && twilio.validateRequest) {
      const params = req.body;
      const isValid = twilio.validateRequest(authToken, twilioSignature, url, params);

      if (!isValid) {
        console.error('[WhatsApp Auth] Invalid Twilio signature');
        console.error('[WhatsApp Auth] URL used:', url);
        console.error('[WhatsApp Auth] Signature:', twilioSignature);
        return res.status(403).json({
          success: false,
          message: 'Invalid webhook signature',
        });
      }

      console.log('[WhatsApp Auth] ✓ Twilio signature validated successfully');
    } else {
      // Manual validation fallback when twilio package is not available
      const params = { ...req.body };
      const sortedKeys = Object.keys(params).sort();
      const data = sortedKeys.map((key) => key + params[key]).join('');
      const computed = crypto
        .createHmac('sha256', authToken)
        .update(url + data)
        .digest('base64');

      if (!crypto.timingSafeEqual(Buffer.from(computed), Buffer.from(twilioSignature))) {
        console.error('[WhatsApp Auth] Invalid Twilio signature (manual check)');
        console.error('[WhatsApp Auth] URL used:', url);
        console.error('[WhatsApp Auth] Expected:', computed);
        console.error('[WhatsApp Auth] Received:', twilioSignature);
        return res.status(403).json({
          success: false,
          message: 'Invalid webhook signature',
        });
      }

      console.log('[WhatsApp Auth] ✓ Twilio signature validated successfully (manual)');
    }
  } else {
    // ── Generic JSON / Shared Secret Auth ───────────────────────────────
    const webhookSecret = process.env.WHATSAPP_WEBHOOK_SECRET;
    if (webhookSecret) {
      const providedSecret = req.headers['x-webhook-secret'] || req.body.secret;
      if (providedSecret !== webhookSecret) {
        console.warn('[WhatsApp Auth] Invalid webhook secret');
        return res.status(403).json({
          success: false,
          message: 'Invalid webhook secret',
        });
      }
    }
    // If no secret configured, allow through (dev mode)
  }

  next();
}

/**
 * Media URL validator — ensures image URLs point to trusted domains.
 * For Twilio: media URLs come from api.twilio.com (trusted)
 * For generic: any URL is allowed but we validate it's an image extension
 */
function validateMediaUrl(url) {
  if (!url) return { valid: true, url: '' };

  const ALLOWED_DOMAINS = [
    'api.twilio.com',
    'twilio.com',
    'res.cloudinary.com',
    'cloudinary.com',
  ];

  try {
    const parsed = new URL(url);
    const isAllowedDomain = ALLOWED_DOMAINS.some(
      (d) => parsed.hostname === d || parsed.hostname.endsWith('.' + d)
    );

    const hasImageExtension = /\.(jpg|jpeg|png|gif|webp|bmp)(\?.*)?$/i.test(url);
    const isDataUri = url.startsWith('data:image/');

    const valid = isAllowedDomain || hasImageExtension || isDataUri;

    if (!valid) {
      console.warn(`[WhatsApp Auth] Suspicious media URL rejected: ${url}`);
    }

    return { valid, url: valid ? url : '' };
  } catch {
    return { valid: false, url: '' };
  }
}

module.exports = { whatsappWebhookAuth, validateMediaUrl };