// AlcstaMall — Mini Super-Mini WTB Live Chat Spoiler (Zero Emoji)
(function () {
  const { esc, timeShort, iconUrl, request } = window.AlcstaAPI;

  const STORE_KEY = 'alcsta_wtb_spoiler_state';
  let recentItems = [];
  let currentItem = null;
  let rootEl = null;

  function loadPref() {
    try { return sessionStorage.getItem(STORE_KEY) || 'open'; } catch { return 'open'; }
  }
  function savePref(v) {
    try { sessionStorage.setItem(STORE_KEY, v); } catch {}
  }

  function isHiddenContext() {
    if (document.body.dataset.tab === 'wtb') return true;
    return !!document.querySelector('dialog[open]');
  }

  function truncate(s, max = 48) {
    const str = String(s || '').trim();
    return str.length > max ? str.slice(0, max - 1) + '...' : str;
  }

  function render() {
    if (!rootEl) return;
    if (isHiddenContext()) {
      rootEl.innerHTML = '';
      return;
    }
    const pref = loadPref();
    if (pref === 'closed') {
      rootEl.innerHTML = '';
      return;
    }
    if (pref === 'mini') {
      rootEl.innerHTML = `
        <button class="wtb-spoiler-pill glass" id="wtb-spoiler-expand" type="button">
          <span class="live-dot"></span>
          <span>WTB Live</span>
          ${Icons.svg('chevronUp')}
        </button>
      `;
      rootEl.querySelector('#wtb-spoiler-expand')?.addEventListener('click', () => {
        savePref('open');
        render();
      });
      return;
    }

    const item = currentItem || recentItems[0];
    if (!item) {
      rootEl.innerHTML = '';
      return;
    }

    const isDanger = !!item.flagged;
    const label = item.kind === 'offer' ? 'Penawaran Masuk' : 'Permintaan WTB Baru';
    const timeStr = timeShort(item.created_at) || 'Baru';
    const icon = iconUrl(item.brand_icon || '/api/icons/general');

    rootEl.innerHTML = `
      <div class="wtb-spoiler-card glass ${isDanger ? 'card-danger' : ''}" role="status">
        <button type="button" class="wtb-spoiler-main" id="wtb-spoiler-open-post">
          <span class="wtb-spoiler-icon">
            <img src="${esc(icon)}" alt="Brand">
            ${isDanger ? `<span class="spoiler-bang">${Icons.svg('bang')}</span>` : ''}
          </span>
          <span class="wtb-spoiler-body">
            <span class="wtb-spoiler-meta">
              <span class="live-dot"></span>
              <span>${esc(label)}</span>
              <span class="muted tabular">${esc(timeStr)}</span>
            </span>
            <span class="wtb-spoiler-title">${esc(truncate(item.text, 48))}</span>
          </span>
        </button>
        <div class="wtb-spoiler-actions">
          <button type="button" class="spoiler-act-btn" id="wtb-spoiler-min" aria-label="Perkecil">${Icons.svg('chevronDown')}</button>
          <button type="button" class="spoiler-act-btn" id="wtb-spoiler-close" aria-label="Tutup">${Icons.svg('close')}</button>
        </div>
      </div>
    `;

    rootEl.querySelector('#wtb-spoiler-open-post')?.addEventListener('click', () => {
      if (item.post_id && window.WtbUI?.openPostById) {
        window.WtbUI.openPostById(item.post_id);
      } else {
        window.AlcstaApp?.setTab('wtb');
      }
    });
    rootEl.querySelector('#wtb-spoiler-min')?.addEventListener('click', (e) => {
      e.stopPropagation();
      savePref('mini');
      render();
    });
    rootEl.querySelector('#wtb-spoiler-close')?.addEventListener('click', (e) => {
      e.stopPropagation();
      savePref('closed');
      render();
    });
  }

  async function seedRecent() {
    try {
      const res = await request('/api/wtb?limit=3');
      const posts = res.posts || [];
      recentItems = posts.map((p) => ({
        kind: 'post',
        post_id: p.id,
        text: p.title,
        brand_icon: p.brand_icon,
        created_at: p.created_at,
        flagged: (p.blacklist?.severity === 'danger') || (p.danger_offer_count > 0)
      }));
      if (recentItems.length && !currentItem) {
        currentItem = recentItems[0];
      }
      render();
    } catch {}
  }

  async function handleSseEvent(evName, payload) {
    if (evName === 'wtb_post_upsert' || evName === 'wtb_offer_upsert') {
      const pid = payload?.post_id;
      if (pid) {
        try {
          const d = await request(`/api/wtb/${pid}?sort=terbaru`);
          if (d.post) {
            const latestOffer = (d.offers || [])[0];
            currentItem = evName === 'wtb_offer_upsert' && latestOffer
              ? {
                  kind: 'offer',
                  post_id: d.post.id,
                  text: `${latestOffer.contact_handle}: ${latestOffer.note || latestOffer.raw_text}`,
                  brand_icon: d.post.brand_icon,
                  created_at: latestOffer.created_at,
                  flagged: latestOffer.blacklist?.severity === 'danger'
                }
              : {
                  kind: 'post',
                  post_id: d.post.id,
                  text: d.post.title,
                  brand_icon: d.post.brand_icon,
                  created_at: d.post.created_at,
                  flagged: d.post.blacklist?.severity === 'danger'
                };
            render();
            return;
          }
        } catch {}
      }
      await seedRecent();
    }
  }

  function init() {
    rootEl = document.getElementById('wtb-spoiler-root');
    if (!rootEl) return;
    seedRecent();
    setInterval(render, 4000);
  }

  window.WtbSpoiler = {
    init,
    render,
    handleSseEvent,
    onTabChange() { render(); }
  };
})();
