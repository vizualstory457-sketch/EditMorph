(function () {
  const CATEGORIES = [
    {
      id: 'talking-head',
      title: '1. Talking Head & Motion Graphics',
      videos: ['1259192790', '1259192791', '1259192788', '1259192789'],
    },
    {
      id: 'ugc-healthcare',
      title: '2. UGC & Healthcare Content',
      videos: ['1259192922', '1259192923', '1259192925', '1259192924'],
    },
    {
      id: 'local-realestate',
      title: '3. Local Business & Real Estate',
      videos: ['1259192440', '1259192441', '1259192439'],
    },
  ];

  const root = document.getElementById('pfCategoriesRoot');
  const filterBar = document.getElementById('pfFilterBar');
  if (!root) return;

  const playerEntries = [];

  function setButtonState(btn, muted) {
    btn.classList.toggle('is-unmuted', !muted);
    btn.setAttribute('aria-pressed', String(!muted));
    btn.textContent = muted ? '🔇 Unmute' : '🔊 Sound On';
  }

  function muteAllExcept(activeEntry) {
    playerEntries.forEach((entry) => {
      if (entry === activeEntry) return;
      if (!entry.muted) {
        entry.muted = true;
        setButtonState(entry.button, true);
        if (entry.player) {
          entry.player.setMuted(true).catch(() => {});
        }
      }
    });
  }

  function initVimeoPlayers() {
    if (typeof window.Vimeo === 'undefined' || !window.Vimeo.Player) return;
    playerEntries.forEach((entry) => {
      if (entry.player) return;
      const player = new window.Vimeo.Player(entry.iframe);
      entry.player = player;
      player.setLoop(true).catch(() => {});
      player.setMuted(true).catch(() => {});
      player.play().catch(() => {});
    });
  }

  CATEGORIES.forEach((cat) => {
    const section = document.createElement('section');
    section.className = 'pf-cat-section';
    section.dataset.category = cat.id;

    const header = document.createElement('div');
    header.className = 'pf-cat-header';

    const title = document.createElement('h2');
    title.className = 'pf-cat-title';
    title.textContent = cat.title;

    const count = document.createElement('span');
    count.className = 'pf-cat-count';
    count.textContent = `${cat.videos.length} Videos`;

    header.append(title, count);

    const grid = document.createElement('div');
    grid.className = 'pf-work-grid';

    cat.videos.forEach((vimeoId, idx) => {
      const card = document.createElement('div');
      card.className = 'pf-auto-card';

      const iframe = document.createElement('iframe');
      iframe.src = `https://player.vimeo.com/video/${vimeoId}?autoplay=1&loop=1&muted=1&autopause=0&controls=0&playsinline=1&title=0&byline=0&portrait=0`;
      iframe.title = `${cat.title} Video ${idx + 1}`;
      iframe.allow = 'autoplay; fullscreen; picture-in-picture';
      iframe.allowFullscreen = true;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pf-mute-btn';
      setButtonState(btn, true);

      const entry = {
        iframe,
        button: btn,
        player: null,
        muted: true,
      };
      playerEntries.push(entry);

      btn.addEventListener('click', async () => {
        if (!entry.player && typeof window.Vimeo !== 'undefined' && window.Vimeo.Player) {
          entry.player = new window.Vimeo.Player(iframe);
        }

        const nextMuted = !entry.muted;
        if (!nextMuted) {
          muteAllExcept(entry);
        }

        entry.muted = nextMuted;
        setButtonState(btn, nextMuted);

        if (entry.player) {
          try {
            await entry.player.setMuted(nextMuted);
            if (!nextMuted) {
              await entry.player.setVolume(1);
              await entry.player.play().catch(() => {});
            }
          } catch (_) {
            // Non-fatal Vimeo SDK fallback
          }
        }
      });

      card.append(iframe, btn);
      grid.appendChild(card);
    });

    section.append(header, grid);
    root.appendChild(section);
  });

  if (filterBar) {
    filterBar.querySelectorAll('.pf-filter-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        const selected = pill.dataset.cat || 'all';
        filterBar.querySelectorAll('.pf-filter-pill').forEach((p) => {
          p.classList.toggle('is-active', p === pill);
        });

        root.querySelectorAll('.pf-cat-section').forEach((sec) => {
          const match = selected === 'all' || sec.dataset.category === selected;
          sec.style.display = match ? 'block' : 'none';
        });
      });
    });
  }

  window.addEventListener('load', initVimeoPlayers);
  if (document.readyState === 'complete') {
    initVimeoPlayers();
  }
})();
