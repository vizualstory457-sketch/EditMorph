(function () {
  const form = document.getElementById('rmFunnelForm');
  if (!form) return;

  const steps = [
    document.getElementById('rmStep1'),
    document.getElementById('rmStep2'),
    document.getElementById('rmStep3'),
  ];
  const segs = [
    document.getElementById('rmSeg1'),
    document.getElementById('rmSeg2'),
    document.getElementById('rmSeg3'),
  ];

  const beginBtn = document.getElementById('rmBeginBtn');
  const finishStep2Btn = document.getElementById('rmFinishStep2Btn');
  const backTo1Btn = document.getElementById('rmBackTo1Btn');
  const backTo2Btn = document.getElementById('rmBackTo2Btn');
  const submitBtn = document.getElementById('rmSubmitBtn');

  const step1Err = document.getElementById('rmStep1Error');
  const step2Err = document.getElementById('rmStep2Error');
  const step3Err = document.getElementById('rmStep3Error');
  const step3Success = document.getElementById('rmStep3Success');

  let currentStep = 1;
  let isSubmitting = false;

  function showAlert(el, msg) {
    if (!el) return;
    if (msg) {
      el.textContent = msg;
      el.classList.add('is-visible');
    } else {
      el.textContent = '';
      el.classList.remove('is-visible');
    }
  }

  function goToStep(stepNum) {
    currentStep = stepNum;
    steps.forEach((el, idx) => {
      if (el) el.classList.toggle('is-active', idx + 1 === stepNum);
    });
    segs.forEach((el, idx) => {
      if (el) el.classList.toggle('is-active', idx + 1 <= stepNum);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (beginBtn) {
    beginBtn.addEventListener('click', () => {
      const challenge = (document.getElementById('marketingChallenge')?.value || '').trim();
      if (!challenge) {
        showAlert(step1Err, 'Please select an option to continue.');
        return;
      }
      showAlert(step1Err, '');
      goToStep(2);
    });
  }

  if (finishStep2Btn) {
    finishStep2Btn.addEventListener('click', () => {
      const businessType = (document.getElementById('businessType')?.value || '').trim();
      const city = (document.getElementById('city')?.value || '').trim();
      const experience = (document.getElementById('experience')?.value || '').trim();
      const postingFreq = (document.getElementById('postingFreq')?.value || '').trim();

      if (!businessType || !city || !experience || !postingFreq) {
        showAlert(step2Err, 'Please complete all required fields before continuing.');
        return;
      }
      showAlert(step2Err, '');
      goToStep(3);
    });
  }

  if (backTo1Btn) backTo1Btn.addEventListener('click', () => goToStep(1));
  if (backTo2Btn) backTo2Btn.addEventListener('click', () => goToStep(2));

  function normalizeInstagramUrl(raw) {
    const val = raw.trim();
    if (!val) return '';
    if (/^https?:\/\//i.test(val)) return val;
    const handle = val.replace(/^@+/, '').replace(/^instagram\.com\//i, '');
    return `https://instagram.com/${handle}`;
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
      // Analytics placeholder
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isSubmitting || currentStep !== 3) return;

    const fullName = (document.getElementById('fullName')?.value || '').trim();
    const email = (document.getElementById('email')?.value || '').trim();
    const igRaw = (document.getElementById('instagramUrl')?.value || '').trim();
    const phone = (document.getElementById('phone')?.value || '').trim();
    const businessName = (document.getElementById('businessName')?.value || '').trim();
    const city = (document.getElementById('city')?.value || '').trim();
    const businessType = (document.getElementById('businessType')?.value || 'Real Estate Agent').trim();
    const challengeBase = (document.getElementById('marketingChallenge')?.value || '').trim();
    const experience = (document.getElementById('experience')?.value || '').trim();
    const postingFreq = (document.getElementById('postingFreq')?.value || '').trim();
    const honeypot = (document.getElementById('website_url')?.value || '').trim();

    if (fullName.length < 2) {
      showAlert(step3Err, 'Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showAlert(step3Err, 'Please enter a valid email address.');
      return;
    }
    if (!igRaw) {
      showAlert(step3Err, 'Please enter your Instagram handle or URL.');
      return;
    }

    const challengeSummary = [
      challengeBase,
      experience ? `Experience: ${experience}` : '',
      postingFreq ? `IG Posting: ${postingFreq}` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    const payload = {
      fullName,
      email,
      phone,
      instagramUrl: normalizeInstagramUrl(igRaw),
      businessName,
      city,
      businessType,
      marketingChallenge: challengeSummary,
      website_url: honeypot,
    };

    isSubmitting = true;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Saving Your Request...';
    showAlert(step3Err, '');

    try {
      const response = await fetch('/api/realtor-marketing/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) {
        showAlert(
          step3Err,
          data.error || 'Unable to save your request right now. Please try again shortly.'
        );
        return;
      }

      showAlert(step3Success, 'Request confirmed! Redirecting...');
      trackLeadConversion(payload);

      window.setTimeout(() => {
        window.location.href = '/realtor-marketing/thank-you';
      }, 400);
    } catch (_) {
      showAlert(step3Err, 'Network error while submitting your request. Please try again.');
    } finally {
      isSubmitting = false;
      submitBtn.disabled = false;
      submitBtn.textContent = 'Get My Free Strategy';
    }
  });
})();
