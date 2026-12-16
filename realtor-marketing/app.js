(function () {
  const menuToggle = document.getElementById('rmMenuToggle');
  const navLinks = document.getElementById('rmNavLinks');

  if (menuToggle && navLinks) {
    menuToggle.addEventListener('click', () => {
      const isOpen = navLinks.classList.toggle('is-open');
      menuToggle.setAttribute('aria-expanded', String(isOpen));
    });

    navLinks.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        navLinks.classList.remove('is-open');
        menuToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  document.querySelectorAll('.rm-faq-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.rm-faq-item');
      if (!item) return;
      const isOpen = item.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', String(isOpen));
    });
  });

  const form = document.getElementById('rmLeadForm');
  const submitBtn = document.getElementById('rmSubmitBtn');
  const errorBox = document.getElementById('rmFormError');
  const successBox = document.getElementById('rmFormSuccess');

  if (!form || !submitBtn) return;

  let isSubmitting = false;

  function showError(msg) {
    if (successBox) {
      successBox.classList.remove('is-visible');
      successBox.textContent = '';
    }
    if (errorBox) {
      errorBox.textContent = msg;
      errorBox.classList.add('is-visible');
    }
  }

  function showSuccess(msg) {
    if (errorBox) {
      errorBox.classList.remove('is-visible');
      errorBox.textContent = '';
    }
    if (successBox) {
      successBox.textContent = msg;
      successBox.classList.add('is-visible');
    }
  }

  function trackLeadConversion(payload) {
    try {
      if (Array.isArray(window.dataLayer)) {
        window.dataLayer.push({
          event: 'realtor_marketing_lead_submitted',
          business_type: payload.businessType,
          lead_source: 'Instagram Website',
        });
      }
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'generate_lead', {
          event_category: 'realtor_marketing',
          event_label: payload.businessType,
        });
      }
      if (typeof window.fbq === 'function') {
        window.fbq('track', 'Lead');
      }
    } catch (_) {
      // Analytics placeholder is non-fatal
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    const formData = new FormData(form);
    const payload = {
      fullName: String(formData.get('fullName') || '').trim(),
      email: String(formData.get('email') || '').trim(),
      phone: String(formData.get('phone') || '').trim(),
      instagramUrl: String(formData.get('instagramUrl') || '').trim(),
      businessName: String(formData.get('businessName') || '').trim(),
      city: String(formData.get('city') || '').trim(),
      businessType: String(formData.get('businessType') || 'Real Estate Agent').trim(),
      marketingChallenge: String(formData.get('marketingChallenge') || '').trim(),
      website_url: String(formData.get('website_url') || '').trim(),
    };

    if (!payload.fullName || payload.fullName.length < 2) {
      showError('Please enter your full name.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
      showError('Please enter a valid email address.');
      return;
    }

    if (payload.instagramUrl && !/^https?:\/\//i.test(payload.instagramUrl)) {
      payload.instagramUrl = 'https://' + payload.instagramUrl.replace(/^@/, 'instagram.com/');
    }

    isSubmitting = true;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting Your Strategy Request...';
    if (errorBox) errorBox.classList.remove('is-visible');

    try {
      const response = await fetch('/api/realtor-marketing/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data.ok) {
        showError(
          data.error ||
            'We could not save your request right now. Please try again or reach out on Instagram.'
        );
        return;
      }

      showSuccess('Strategy request confirmed! Redirecting...');
      trackLeadConversion(payload);

      window.setTimeout(() => {
        window.location.href = '/realtor-marketing/thank-you';
      }, 400);
    } catch (_) {
      showError('Network error while submitting your request. Please check your connection and try again.');
    } finally {
      isSubmitting = false;
      submitBtn.disabled = false;
      submitBtn.textContent = 'Get My Free Strategy';
    }
  });
})();
