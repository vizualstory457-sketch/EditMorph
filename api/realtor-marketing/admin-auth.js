const crypto = require('crypto');

const COOKIE_NAME = 'rm_admin_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

function getAuthSecrets() {
  const adminPassword = (process.env.REALTOR_ADMIN_PASSWORD || '').trim();
  const signingSecret = (process.env.REALTOR_ADMIN_SECRET || adminPassword).trim();
  if (!adminPassword || !signingSecret) return null;
  return { adminPassword, signingSecret };
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const map = {};
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      map[k] = decodeURIComponent(v);
    }
  });
  return map;
}

function signSessionToken(signingSecret, expiresAt) {
  const payload = `admin:${expiresAt}`;
  const sig = crypto.createHmac('sha256', signingSecret).update(payload).digest('hex');
  return `${payload}:${sig}`;
}

function verifyAdminRequest(req) {
  const secrets = getAuthSecrets();
  if (!secrets) return { configured: false, authenticated: false };

  const cookies = parseCookies(req);
  const token = cookies[COOKIE_NAME];
  if (!token) return { configured: true, authenticated: false };

  const parts = token.split(':');
  if (parts.length !== 3 || parts[0] !== 'admin') return { configured: true, authenticated: false };
  const expiresAt = Number(parts[1]);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) {
    return { configured: true, authenticated: false };
  }

  const expectedSig = crypto
    .createHmac('sha256', secrets.signingSecret)
    .update(`admin:${expiresAt}`)
    .digest('hex');

  const a = Buffer.from(parts[2], 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { configured: true, authenticated: false };
  }

  return { configured: true, authenticated: true };
}

function buildCookieHeader(value, maxAgeSec) {
  const isProd = process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isProd) parts.push('Secure');
  return parts.join('; ');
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

async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    const status = verifyAdminRequest(req);
    return res.status(200).json({ ok: true, ...status });
  }

  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', buildCookieHeader('', 0));
    return res.status(200).json({ ok: true, authenticated: false });
  }

  if (req.method === 'POST') {
    const secrets = getAuthSecrets();
    if (!secrets) {
      return res.status(503).json({
        ok: false,
        error: 'Admin authentication is not configured (set REALTOR_ADMIN_PASSWORD in server environment).',
      });
    }

    let body;
    try {
      body = await parseJsonBody(req);
    } catch (_) {
      return res.status(400).json({ ok: false, error: 'Invalid JSON request body' });
    }

    const supplied = typeof body.password === 'string' ? body.password : '';
    const suppliedHash = crypto.createHash('sha256').update(supplied).digest();
    const expectedHash = crypto.createHash('sha256').update(secrets.adminPassword).digest();

    if (!crypto.timingSafeEqual(suppliedHash, expectedHash)) {
      return res.status(401).json({ ok: false, error: 'Invalid admin password.' });
    }

    const expiresAt = Date.now() + SESSION_TTL_MS;
    const token = signSessionToken(secrets.signingSecret, expiresAt);
    res.setHeader('Set-Cookie', buildCookieHeader(token, Math.floor(SESSION_TTL_MS / 1000)));
    return res.status(200).json({ ok: true, authenticated: true });
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed' });
}

handler.verifyAdminRequest = verifyAdminRequest;
module.exports = handler;
