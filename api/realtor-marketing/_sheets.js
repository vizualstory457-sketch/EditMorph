const crypto = require('crypto');

const SHEET_HEADERS = [
  'Lead ID',
  'Submission Date',
  'Full Name',
  'Email',
  'Phone',
  'Instagram URL',
  'Business Name',
  'City',
  'Business Type',
  'Marketing Challenge',
  'Lead Source',
  'Lead Status',
];

const VALID_LEAD_STATUSES = ['New', 'Contacted', 'Qualified', 'Converted', 'Lost'];

let cachedToken = null;
let cachedTokenExpiresAt = 0;

function getSheetsConfig() {
  const spreadsheetId = (process.env.GOOGLE_SHEETS_ID || '').trim();
  const clientEmail = (process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || '').trim();
  const privateKeyRaw = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY || '';
  const privateKey = privateKeyRaw.replace(/\\n/g, '\n').trim();
  const sheetTab = (process.env.GOOGLE_SHEETS_TAB || 'Leads').trim();

  if (!spreadsheetId || !clientEmail || !privateKey) {
    return null;
  }
  return { spreadsheetId, clientEmail, privateKey, sheetTab };
}

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input, 'utf8');
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

async function getAccessToken(cfg) {
  const nowSec = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedTokenExpiresAt - 60 > nowSec) {
    return cachedToken;
  }

  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: cfg.clientEmail,
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: 'https://oauth2.googleapis.com/token',
      exp: nowSec + 3600,
      iat: nowSec,
    })
  );

  const unsignedJwt = `${header}.${claimSet}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsignedJwt);
  signer.end();
  const signature = base64UrlEncode(signer.sign(cfg.privateKey));
  const assertion = `${unsignedJwt}.${signature}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }).toString(),
  });

  const tokenJson = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error(tokenJson.error_description || tokenJson.error || 'Failed to obtain Google OAuth access token');
  }

  cachedToken = tokenJson.access_token;
  cachedTokenExpiresAt = nowSec + Number(tokenJson.expires_in || 3600);
  return cachedToken;
}

async function sheetsFetch(cfg, pathSuffix, options = {}) {
  const token = await getAccessToken(cfg);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cfg.spreadsheetId)}${pathSuffix}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `Google Sheets API error (${res.status})`;
    throw new Error(msg);
  }
  return data;
}

async function ensureHeaders(cfg) {
  const range = encodeURIComponent(`${cfg.sheetTab}!A1:L1`);
  const existing = await sheetsFetch(cfg, `/values/${range}`);
  const firstRow = existing.values?.[0] || [];
  if (firstRow.length === 0) {
    await sheetsFetch(cfg, `/values/${range}?valueInputOption=USER_ENTERED`, {
      method: 'PUT',
      body: JSON.stringify({ values: [SHEET_HEADERS] }),
    });
  }
}

async function listLeads() {
  const cfg = getSheetsConfig();
  if (!cfg) {
    const err = new Error('Google Sheets credentials are not configured on the server.');
    err.code = 'SHEETS_NOT_CONFIGURED';
    throw err;
  }

  await ensureHeaders(cfg);
  const range = encodeURIComponent(`${cfg.sheetTab}!A2:L`);
  const data = await sheetsFetch(cfg, `/values/${range}`);
  const rows = Array.isArray(data.values) ? data.values : [];

  return rows
    .map((row, idx) => ({
      rowNumber: idx + 2,
      leadId: row[0] || '',
      submissionDate: row[1] || '',
      fullName: row[2] || '',
      email: row[3] || '',
      phone: row[4] || '',
      instagramUrl: row[5] || '',
      businessName: row[6] || '',
      city: row[7] || '',
      businessType: row[8] || '',
      marketingChallenge: row[9] || '',
      leadSource: row[10] || 'Instagram Website',
      leadStatus: row[11] || 'New',
    }))
    .filter((r) => r.leadId || r.email || r.fullName);
}

async function appendLeadRow(lead) {
  const cfg = getSheetsConfig();
  if (!cfg) {
    const err = new Error('Google Sheets credentials are not configured on the server.');
    err.code = 'SHEETS_NOT_CONFIGURED';
    throw err;
  }

  await ensureHeaders(cfg);

  // Duplicate prevention: check if same email was submitted within last 24 hours
  const existingLeads = await listLeads();
  const normalizedEmail = lead.email.toLowerCase();
  const cutoffMs = Date.now() - 24 * 60 * 60 * 1000;
  const recentDuplicate = existingLeads.find((item) => {
    if ((item.email || '').toLowerCase() !== normalizedEmail) return false;
    const ts = Date.parse(item.submissionDate);
    return Number.isFinite(ts) && ts >= cutoffMs;
  });

  if (recentDuplicate) {
    return { duplicate: true, existingLeadId: recentDuplicate.leadId };
  }

  const leadId = `RM-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const submissionDate = new Date().toISOString();
  const rowValues = [
    leadId,
    submissionDate,
    lead.fullName,
    lead.email,
    lead.phone || '',
    lead.instagramUrl || '',
    lead.businessName || '',
    lead.city || '',
    lead.businessType || 'Real Estate Agent',
    lead.marketingChallenge || '',
    'Instagram Website',
    'New',
  ];

  const range = encodeURIComponent(`${cfg.sheetTab}!A:L`);
  await sheetsFetch(cfg, `/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`, {
    method: 'POST',
    body: JSON.stringify({ values: [rowValues] }),
  });

  return {
    duplicate: false,
    lead: {
      leadId,
      submissionDate,
      fullName: lead.fullName,
      email: lead.email,
      leadSource: 'Instagram Website',
      leadStatus: 'New',
    },
  };
}

async function updateLeadStatus(rowNumber, leadId, nextStatus) {
  if (!VALID_LEAD_STATUSES.includes(nextStatus)) {
    const err = new Error('Invalid lead status');
    err.statusCode = 400;
    throw err;
  }

  const cfg = getSheetsConfig();
  if (!cfg) {
    const err = new Error('Google Sheets credentials are not configured on the server.');
    err.code = 'SHEETS_NOT_CONFIGURED';
    throw err;
  }

  const rowRange = encodeURIComponent(`${cfg.sheetTab}!A${rowNumber}:L${rowNumber}`);
  const current = await sheetsFetch(cfg, `/values/${rowRange}`);
  const row = current.values?.[0];
  if (!row || (leadId && row[0] !== leadId)) {
    const err = new Error('Lead row not found or out of sync with Google Sheet');
    err.statusCode = 404;
    throw err;
  }

  const statusRange = encodeURIComponent(`${cfg.sheetTab}!L${rowNumber}`);
  await sheetsFetch(cfg, `/values/${statusRange}?valueInputOption=USER_ENTERED`, {
    method: 'PUT',
    body: JSON.stringify({ values: [[nextStatus]] }),
  });

  return { rowNumber, leadId: row[0], leadStatus: nextStatus };
}

module.exports = {
  SHEET_HEADERS,
  VALID_LEAD_STATUSES,
  getSheetsConfig,
  listLeads,
  appendLeadRow,
  updateLeadStatus,
};
