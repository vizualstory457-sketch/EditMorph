(function () {
  const HERO_YOUTUBE_ID = 'G8efi3QOOb8';

  const PARTNERS = [
    { name: 'Devin', src: '/Clients/Devin.png' },
    { name: 'Dib', src: '/Clients/Dib.png' },
    { name: 'Mota', src: '/Clients/Mota.png' },
    { name: 'Paritosh', src: '/Clients/Paritosh.png' },
    { name: 'Prateek', src: '/Clients/Prateek.png' },
    { name: 'Shweena', src: '/Clients/Shweena.png' },
    { name: 'Sonny', src: '/Clients/Sonny.png' },
  ];

  // First 2 Vimeo reels live; slots 3-6 ready for remaining 4 videos
  const REEL_ITEMS = [
    { id: 1, title: 'Reel Edit #1', badge: '263K', tag: 'Click to Play', vimeoId: '1249223480' },
    { id: 2, title: 'Reel Edit #2', badge: '521K', tag: 'Click to Play', vimeoId: '1249051111' },
    { id: 3, title: 'Reel Slot #3', badge: '340K', tag: 'Add Vimeo link later', vimeoId: '' },
    { id: 4, title: 'Reel Slot #4', badge: '198K', tag: 'Add Vimeo link later', vimeoId: '' },
    { id: 5, title: 'Reel Slot #5', badge: '412K', tag: 'Add Vimeo link later', vimeoId: '' },
    { id: 6, title: 'Reel Slot #6', badge: '685K', tag: 'Add Vimeo link later', vimeoId: '' },
  ];

  // 1. Inline Hero YouTube VSL (starts playing directly inside the card, no popup)
  const heroVsl = document.getElementById('pfHeroVsl');
  if (heroVsl) {
    const startHeroVsl = () => {
      if (heroVsl.classList.contains('is-playing')) return;
      heroVsl.classList.add('is-playing');
      heroVsl.removeAttribute('role');
      heroVsl.removeAttribute('tabindex');
      heroVsl.innerHTML = '';

      const iframe = document.createElement('iframe');
      iframe.className = 'pf-inline-iframe';
      iframe.src = `https://www.youtube.com/embed/${HERO_YOUTUBE_ID}?autoplay=1&rel=0&playsinline=1`;
      iframe.title = 'Portfolio VSL';
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      iframe.allowFullscreen = true;
      heroVsl.appendChild(iframe);
    };

    heroVsl.addEventListener('click', startHeroVsl);
    heroVsl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        startHeroVsl();
      }
    });
  }

  // 2. Trusted Creative Partners Infinite 3-Set Sliding Marquee
  const partnersTrack = document.getElementById('pfPartnersTrack');
  if (partnersTrack) {
    for (let setIdx = 0; setIdx < 3; setIdx += 1) {
      const group = document.createElement('div');
      group.className = 'pf-marquee-group';
      if (setIdx > 0) group.setAttribute('aria-hidden', 'true');

      PARTNERS.forEach((partner) => {
        const card = document.createElement('div');
        card.className = 'pf-partner-card';
        card.title = partner.name;

        const img = document.createElement('img');
        img.src = partner.src;
        img.alt = setIdx === 0 ? partner.name : '';
        img.loading = 'lazy';
        img.className = 'pf-partner-logo';

        card.appendChild(img);
        group.appendChild(card);
      });

      partnersTrack.appendChild(group);
    }
  }

  // 3. Portfolio 6-Card Grid (2 Live Vimeo Reels playing inline + 4 upcoming slots)
  const reelGrid = document.getElementById('pfReelGrid');
  if (reelGrid) {
    REEL_ITEMS.forEach((item) => {
      const card = document.createElement('div');
      card.className = item.vimeoId ? 'pf-reel-card' : 'pf-reel-card is-placeholder';

      if (item.vimeoId) {
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');
        card.setAttribute('aria-label', `Play ${item.title}`);

        const thumb = document.createElement('img');
        thumb.className = 'pf-reel-thumb';
        thumb.alt = item.title;
        thumb.loading = 'lazy';
        thumb.src = `https://vumbnail.com/${item.vimeoId}.jpg`;
        thumb.onerror = () => {
          thumb.style.display = 'none';
        };

        const scrim = document.createElement('div');
        scrim.className = 'pf-reel-scrim';
        scrim.setAttribute('aria-hidden', 'true');

        card.append(thumb, scrim);

        // Also try official Vimeo oEmbed thumbnail for crispest cover
        fetch(`https://vimeo.com/api/oembed.json?url=https://vimeo.com/${item.vimeoId}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (data && data.thumbnail_url && !card.classList.contains('is-playing')) {
              thumb.src = data.thumbnail_url;
              thumb.style.display = 'block';
            }
          })
          .catch(() => {});
      }

      const views = document.createElement('div');
      views.className = 'pf-reel-views';
      views.innerHTML =
        '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
      const viewsText = document.createElement('span');
      viewsText.textContent = item.badge;
      views.appendChild(viewsText);

      const play = document.createElement('div');
      play.className = 'pf-reel-play';
      if (!item.vimeoId) play.style.opacity = '0.35';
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

      if (item.vimeoId) {
        const startReel = () => {
          if (card.classList.contains('is-playing')) return;
          card.classList.add('is-playing');
          card.removeAttribute('role');
          card.removeAttribute('tabindex');
          card.innerHTML = '';

          const iframe = document.createElement('iframe');
          iframe.className = 'pf-inline-iframe';
          iframe.src = `https://player.vimeo.com/video/${item.vimeoId}?autoplay=1&title=0&byline=0&portrait=0`;
          iframe.title = item.title;
          iframe.allow = 'autoplay; fullscreen; picture-in-picture';
          iframe.allowFullscreen = true;
          card.appendChild(iframe);
        };

        card.addEventListener('click', startReel);
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            startReel();
          }
        });
      }

      reelGrid.appendChild(card);
    });
  }

  // 4. Book A Call Modal
  const callModal = document.getElementById('pfCallModal');
  const closeCallBtn = document.getElementById('pfCloseCallModal');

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
