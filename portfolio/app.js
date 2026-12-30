(function () {
  // Replace videoUrl with your Vimeo/YouTube embed URL or MP4 URL when ready
  const HERO_VSL = {
    title: 'Portfolio Intro — High-Retention Editing System',
    videoUrl: '',
  };

  const REEL_ITEMS = [
    { id: 1, title: 'Reel Showcase #1', views: 'Featured', tag: 'Hook + Retention Edit', videoUrl: '' },
    { id: 2, title: 'Reel Showcase #2', views: 'Featured', tag: 'Talking Head + B-Roll', videoUrl: '' },
    { id: 3, title: 'Reel Showcase #3', views: 'Featured', tag: 'Sound Design + Captions', videoUrl: '' },
    { id: 4, title: 'Reel Showcase #4', views: 'Featured', tag: 'Real Estate Brand Reel', videoUrl: '' },
    { id: 5, title: 'Reel Showcase #5', views: 'Featured', tag: 'Motion Graphics Cut', videoUrl: '' },
    { id: 6, title: 'Reel Showcase #6', views: 'Featured', tag: 'Direct-Response Reel', videoUrl: '' },
  ];

  const reelGrid = document.getElementById('pfReelGrid');
  const videoModal = document.getElementById('pfVideoModal');
  const videoModalTitle = document.getElementById('pfVideoModalTitle');
  const videoStage = document.getElementById('pfVideoStage');
  const closeVideoBtn = document.getElementById('pfCloseVideoModal');

  const callModal = document.getElementById('pfCallModal');
  const closeCallBtn = document.getElementById('pfCloseCallModal');

  function openVideoModal(title, videoUrl, vertical) {
    if (!videoModal || !videoStage || !videoModalTitle) return;
    videoModalTitle.textContent = title;
    videoStage.classList.toggle('is-vertical', Boolean(vertical));
    videoStage.innerHTML = '';

    if (videoUrl) {
      if (/\.(mp4|webm|mov)(\?|$)/i.test(videoUrl)) {
        const vid = document.createElement('video');
        vid.src = videoUrl;
        vid.controls = true;
        vid.autoplay = true;
        vid.style.width = '100%';
        vid.style.height = '100%';
        vid.style.borderRadius = '12px';
        videoStage.appendChild(vid);
      } else {
        const iframe = document.createElement('iframe');
        iframe.src = videoUrl;
        iframe.allow = 'autoplay; fullscreen; picture-in-picture';
        iframe.allowFullscreen = true;
        iframe.style.width = '100%';
        iframe.style.height = '100%';
        iframe.style.border = '0';
        iframe.style.borderRadius = '12px';
        videoStage.appendChild(iframe);
      }
    } else {
      const strong = document.createElement('strong');
      strong.style.color = '#ffffff';
      strong.style.marginBottom = '8px';
      strong.textContent = title;
      const p = document.createElement('p');
      p.style.margin = '0';
      p.textContent = 'Video slot ready — add your Vimeo, YouTube, or MP4 URL in portfolio/app.js.';
      videoStage.append(strong, p);
    }

    videoModal.classList.add('is-open');
  }

  function closeVideoModal() {
    if (!videoModal || !videoStage) return;
    videoModal.classList.remove('is-open');
    videoStage.innerHTML = '';
  }

  if (reelGrid) {
    REEL_ITEMS.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'pf-reel-card';
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-label', `Preview ${item.title}`);

      const views = document.createElement('div');
      views.className = 'pf-reel-views';
      views.textContent = `👁 ${item.views}`;

      const play = document.createElement('div');
      play.className = 'pf-reel-play';
      const tri = document.createElement('span');
      tri.className = 'pf-play-triangle';
      play.appendChild(tri);

      const meta = document.createElement('div');
      meta.className = 'pf-reel-meta';
      const titleEl = document.createElement('div');
      titleEl.className = 'pf-reel-title';
      titleEl.textContent = item.title;
      const tagEl = document.createElement('div');
      tagEl.className = 'pf-reel-tag';
      tagEl.textContent = item.tag;
      meta.append(titleEl, tagEl);

      card.append(views, play, meta);
      card.addEventListener('click', () => openVideoModal(item.title, item.videoUrl, true));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openVideoModal(item.title, item.videoUrl, true);
        }
      });

      reelGrid.appendChild(card);
    });
  }

  const heroVsl = document.getElementById('pfHeroVsl');
  if (heroVsl) {
    heroVsl.addEventListener('click', () => openVideoModal(HERO_VSL.title, HERO_VSL.videoUrl, false));
    heroVsl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openVideoModal(HERO_VSL.title, HERO_VSL.videoUrl, false);
      }
    });
  }

  if (closeVideoBtn && videoModal) {
    closeVideoBtn.addEventListener('click', closeVideoModal);
    videoModal.addEventListener('click', (e) => {
      if (e.target === videoModal) closeVideoModal();
    });
  }

  document.querySelectorAll('[data-book-call]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (callModal) callModal.classList.add('is-open');
    });
  });

  if (closeCallBtn && callModal) {
    closeCallBtn.addEventListener('click', () => callModal.classList.remove('is-open'));
    callModal.addEventListener('click', (e) => {
      if (e.target === callModal) callModal.classList.remove('is-open');
    });
  }
})();
