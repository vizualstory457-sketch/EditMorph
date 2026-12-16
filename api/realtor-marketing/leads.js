const { appendLeadRow } = require('./_sheets');

const ALLOWED_BUSINESS_TYPES = new Set([
  'Real Estate Agent',
  'Broker',
  'Agency',
  'Developer',
  'Other',
]);

// Simple sliding-window per-IP rate limiter (5 requests per 10 minutes per warm instance)
const rateMap = new Map();
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 5;

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function isRateLimited(ip) {
  const now = Date.now();
  const entries = (rateMap.get(ip) || []).filter((ts) => ts > now - RATE_WINDOW_MS);
  if (entries.length >= RATE_MAX_REQUESTS) {
    rateMap.set(ip, entries);
    return true;
  }
  entries.push(now);
  rateMap.set(ip, entries);
  return false;
}

async function parseJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  let body;
  try {
    body = await parseJsonBody(req);
  } catch (_) {
    return res.status(400).json({ ok: false, error: 'Invalid JSON request body' });
  }

  // Honeypot spam check: silently reject bots without writing to Google Sheets
  if (typeof body.website_url === 'string' && body.website_url.trim().length > 0) {
    return res.status(200).json({ ok: true, ignored: true });
  }

  const ip = getClientIp(req);
  if (isRateLimited(ip)) {
    return res.status(429).json({
      ok: false,
      error: 'Too many submissions from this network. Please wait a few minutes and try again.',
    });
  }

  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const instagramUrl = typeof body.instagramUrl === 'string' ? body.instagramUrl.trim() : '';
  const businessName = typeof body.businessName === 'string' ? body.businessName.trim() : '';
  const city = typeof body.city === 'string' ? body.city.trim() : '';
  const businessTypeRaw = typeof body.businessType === 'string' ? body.businessType.trim() : 'Real Estate Agent';
  const marketingChallenge = typeof body.marketingChallenge === 'string' ? body.marketingChallenge.trim() : '';

  if (fullName.length < 2 || fullName.length > 120) {
    return res.status(400).json({ ok: false, error: 'Full Name is required (2–120 characters).' });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 180) {
    return res.status(400).json({ ok: false, error: 'A valid Email Address is required.' });
  }

  if (phone.length > 40 || businessName.length > 140 || city.length > 100 || marketingChallenge.length > 1000) {
    return res.status(400).json({ ok: false, error: 'One or more fields exceed the maximum allowed length.' });
  }

  if (instagramUrl && !/^https?:\/\/(www\.)?instagram\.com\/.+/i.test(instagramUrl) && instagramUrl.length > 250) {
    return res.status(400).json({ ok: false, error: 'Please enter a valid Instagram Profile URL.' });
  }

  const businessType = ALLOWED_BUSINESS_TYPES.has(businessTypeRaw) ? businessTypeRaw : 'Other';

  try {
    const result = await appendLeadRow({
      fullName,
      email,
      phone,
      instagramUrl,
      businessName,
      city,
      businessType,
      marketingChallenge,
    });

    if (result.duplicate) {
      return res.status(409).json({
        ok: false,
        error: 'A strategy request with this email was already received recently. We will be in touch soon!',
      });
    }

    return res.status(201).json({ ok: true, lead: result.lead });
  } catch (err) {
    if (err.code === 'SHEETS_NOT_CONFIGURED') {
      return res.status(503).json({
        ok: false,
        error: 'Lead storage is not configured yet (missing Google Sheets API credentials on server).',
      });
    }
    console.error('[realtor-marketing/leads] Google Sheets error:', err.message);
    return res.status(502).json({
      ok: false,
      error: 'Unable to save your request to Google Sheets right now. Please try again shortly.',
    });
  }
};
