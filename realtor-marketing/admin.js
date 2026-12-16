(function () {
  const loginView = document.getElementById('rmLoginView');
  const dashboardView = document.getElementById('rmDashboardView');
  const logoutBtn = document.getElementById('rmLogoutBtn');
  const loginForm = document.getElementById('rmAdminLoginForm');
  const loginError = document.getElementById('rmLoginError');
  const adminError = document.getElementById('rmAdminError');
  const adminSuccess = document.getElementById('rmAdminSuccess');
  const searchInput = document.getElementById('rmSearchInput');
  const statusFilter = document.getElementById('rmStatusFilter');
  const refreshBtn = document.getElementById('rmRefreshBtn');
  const tbody = document.getElementById('rmLeadsTbody');
  const leadCount = document.getElementById('rmLeadCount');
  const modalBackdrop = document.getElementById('rmDetailModal');
  const modalBody = document.getElementById('rmModalBody');
  const closeModalBtn = document.getElementById('rmCloseModal');

  const STATUS_OPTIONS = ['New', 'Contacted', 'Qualified', 'Converted', 'Lost'];

  function setAlert(el, msg) {
    if (!el) return;
    if (msg) {
      el.textContent = msg;
      el.classList.add('is-visible');
    } else {
      el.textContent = '';
      el.classList.remove('is-visible');
    }
  }

  function setAuthenticatedUI(isAuth) {
    if (loginView) loginView.style.display = isAuth ? 'none' : 'block';
    if (dashboardView) dashboardView.style.display = isAuth ? 'block' : 'none';
    if (logoutBtn) logoutBtn.style.display = isAuth ? 'inline-flex' : 'none';
  }

  function openDetailModal(lead) {
    if (!modalBackdrop || !modalBody) return;
    modalBody.innerHTML = '';
    const rows = [
      ['Lead ID', lead.leadId],
      ['Submitted', lead.submissionDate ? new Date(lead.submissionDate).toLocaleString() : '—'],
      ['Full Name', lead.fullName],
      ['Email', lead.email],
      ['Phone / WhatsApp', lead.phone || '—'],
      ['Instagram URL', lead.instagramUrl || '—'],
      ['Business Name', lead.businessName || '—'],
      ['City / Location', lead.city || '—'],
      ['Business Type', lead.businessType || '—'],
      ['Challenge', lead.marketingChallenge || '—'],
      ['Lead Source', lead.leadSource || 'Instagram Website'],
      ['Lead Status', lead.leadStatus || 'New'],
    ];

    rows.forEach(([label, value]) => {
      const k = document.createElement('div');
      k.className = 'rm-detail-label';
      k.textContent = label;
      const v = document.createElement('div');
      v.textContent = String(value || '—');
      modalBody.appendChild(k);
      modalBody.appendChild(v);
    });

    modalBackdrop.classList.add('is-open');
  }

  if (closeModalBtn && modalBackdrop) {
    closeModalBtn.addEventListener('click', () => modalBackdrop.classList.remove('is-open'));
    modalBackdrop.addEventListener('click', (e) => {
      if (e.target === modalBackdrop) modalBackdrop.classList.remove('is-open');
    });
  }

  async function loadLeads() {
    setAlert(adminError, '');
    const params = new URLSearchParams();
    const search = (searchInput?.value || '').trim();
    const status = statusFilter?.value || 'All';
    if (search) params.set('search', search);
    if (status && status !== 'All') params.set('status', status);

    const res = await fetch(`/api/realtor-marketing/admin-leads?${params.toString()}`, {
      credentials: 'same-origin',
    });

    if (res.status === 401) {
      setAuthenticatedUI(false);
      return;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      setAlert(adminError, data.error || 'Failed to load leads.');
      return;
    }

    const leads = Array.isArray(data.leads) ? data.leads : [];
    if (leadCount) leadCount.textContent = `${leads.length} lead${leads.length === 1 ? '' : 's'}`;
    if (!tbody) return;
    tbody.innerHTML = '';

    if (leads.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 7;
      td.style.textAlign = 'center';
      td.style.color = 'var(--rm-text-muted)';
      td.textContent = 'No leads found.';
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }

    leads.forEach((lead) => {
      const tr = document.createElement('tr');

      const tdDate = document.createElement('td');
      tdDate.textContent = lead.submissionDate ? new Date(lead.submissionDate).toLocaleDateString() : '—';

      const tdName = document.createElement('td');
      tdName.style.fontWeight = '600';
      tdName.textContent = lead.fullName || '—';

      const tdEmail = document.createElement('td');
      tdEmail.textContent = lead.email || '—';

      const tdBiz = document.createElement('td');
      tdBiz.textContent = [lead.businessName, lead.city].filter(Boolean).join(' • ') || '—';

      const tdType = document.createElement('td');
      tdType.textContent = lead.businessType || '—';

      const tdStatus = document.createElement('td');
      const select = document.createElement('select');
      select.className = 'rm-select';
      select.style.padding = '6px 10px';
      select.style.fontSize = '0.84rem';
      STATUS_OPTIONS.forEach((st) => {
        const opt = document.createElement('option');
        opt.value = st;
        opt.textContent = st;
        if (st === (lead.leadStatus || 'New')) opt.selected = true;
        select.appendChild(opt);
      });

      select.addEventListener('change', async () => {
        const nextStatus = select.value;
        select.disabled = true;
        setAlert(adminError, '');
        setAlert(adminSuccess, '');
        try {
          const patchRes = await fetch('/api/realtor-marketing/admin-leads', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({
              rowNumber: lead.rowNumber,
              leadId: lead.leadId,
              leadStatus: nextStatus,
            }),
          });
          const patchData = await patchRes.json().catch(() => ({}));
          if (!patchRes.ok || !patchData.ok) {
            setAlert(adminError, patchData.error || 'Failed to update status in Google Sheets.');
            select.value = lead.leadStatus || 'New';
          } else {
            lead.leadStatus = nextStatus;
            setAlert(adminSuccess, `Updated ${lead.fullName} to "${nextStatus}" in Google Sheets.`);
          }
        } catch (_) {
          setAlert(adminError, 'Network error updating lead status.');
          select.value = lead.leadStatus || 'New';
        } finally {
          select.disabled = false;
        }
      });
      tdStatus.appendChild(select);

      const tdActions = document.createElement('td');
      const viewBtn = document.createElement('button');
      viewBtn.type = 'button';
      viewBtn.className = 'rm-btn rm-btn-secondary';
      viewBtn.style.padding = '6px 12px';
      viewBtn.style.fontSize = '0.82rem';
      viewBtn.textContent = 'View';
      viewBtn.addEventListener('click', () => openDetailModal(lead));
      tdActions.appendChild(viewBtn);

      tr.append(tdDate, tdName, tdEmail, tdBiz, tdType, tdStatus, tdActions);
      tbody.appendChild(tr);
    });
  }

  async function checkAuth() {
    const res = await fetch('/api/realtor-marketing/admin-auth', { credentials: 'same-origin' });
    const data = await res.json().catch(() => ({}));
    if (data.authenticated) {
      setAuthenticatedUI(true);
      await loadLeads();
    } else {
      setAuthenticatedUI(false);
    }
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      setAlert(loginError, '');
      const password = document.getElementById('rmAdminPassword')?.value || '';
      const res = await fetch('/api/realtor-marketing/admin-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setAlert(loginError, data.error || 'Authentication failed.');
        return;
      }
      setAuthenticatedUI(true);
      await loadLeads();
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      await fetch('/api/realtor-marketing/admin-auth', {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      setAuthenticatedUI(false);
    });
  }

  if (refreshBtn) refreshBtn.addEventListener('click', () => void loadLeads());
  if (statusFilter) statusFilter.addEventListener('change', () => void loadLeads());
  if (searchInput) {
    let timer = null;
    searchInput.addEventListener('input', () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void loadLeads(), 250);
    });
  }

  void checkAuth();
})();
