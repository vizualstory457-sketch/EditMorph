const { listLeads, updateLeadStatus, VALID_LEAD_STATUSES } = require('./_sheets');
const { verifyAdminRequest } = require('./admin-auth');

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

  const auth = verifyAdminRequest(req);
  if (!auth.configured) {
    return res.status(503).json({
      ok: false,
      error: 'Admin authentication is not configured (missing REALTOR_ADMIN_PASSWORD).',
    });
  }
  if (!auth.authenticated) {
    return res.status(401).json({ ok: false, error: 'Unauthorized. Please sign in.' });
  }

  if (req.method === 'GET') {
    try {
      const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      const search = (url.searchParams.get('search') || '').trim().toLowerCase();
      const statusFilter = (url.searchParams.get('status') || '').trim();

      let leads = await listLeads();

      if (statusFilter && statusFilter !== 'All') {
        leads = leads.filter((l) => (l.leadStatus || '').toLowerCase() === statusFilter.toLowerCase());
      }

      if (search) {
        leads = leads.filter(
          (l) =>
            (l.fullName || '').toLowerCase().includes(search) ||
            (l.email || '').toLowerCase().includes(search) ||
            (l.businessName || '').toLowerCase().includes(search) ||
            (l.city || '').toLowerCase().includes(search)
        );
      }

      // Most recent leads first
      leads.sort((a, b) => Date.parse(b.submissionDate || 0) - Date.parse(a.submissionDate || 0));

      return res.status(200).json({ ok: true, leads, validStatuses: VALID_LEAD_STATUSES });
    } catch (err) {
      if (err.code === 'SHEETS_NOT_CONFIGURED') {
        return res.status(503).json({
          ok: false,
          error: 'Google Sheets API credentials are not configured on the server.',
        });
      }
      return res.status(502).json({ ok: false, error: err.message || 'Failed to load leads from Google Sheets' });
    }
  }

  if (req.method === 'PATCH') {
    let body;
    try {
      body = await parseJsonBody(req);
    } catch (_) {
      return res.status(400).json({ ok: false, error: 'Invalid JSON request body' });
    }

    const rowNumber = Number(body.rowNumber);
    const leadId = typeof body.leadId === 'string' ? body.leadId.trim() : '';
    const leadStatus = typeof body.leadStatus === 'string' ? body.leadStatus.trim() : '';

    if (!Number.isInteger(rowNumber) || rowNumber < 2) {
      return res.status(400).json({ ok: false, error: 'Valid rowNumber (>= 2) is required.' });
    }
    if (!VALID_LEAD_STATUSES.includes(leadStatus)) {
      return res.status(400).json({ ok: false, error: `Invalid leadStatus. Allowed: ${VALID_LEAD_STATUSES.join(', ')}` });
    }

    try {
      const updated = await updateLeadStatus(rowNumber, leadId, leadStatus);
      return res.status(200).json({ ok: true, updated });
    } catch (err) {
      return res.status(err.statusCode || 502).json({
        ok: false,
        error: err.message || 'Failed to update lead status in Google Sheets',
      });
    }
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed' });
};
