// AlcstaMall — Synchronized Live Online Presence & Top Announcement Bar (WebSocket + REST Fallback)
(function () {
  const { API_BASE, request } = window.AlcstaAPI;

  let ws = null;
  let retryDelay = 2000;
  let fallbackTimer = null;
  let lastDisplayed = null;

  function deriveWsUrl() {
    if (API_BASE) {
      return API_BASE.replace(/^https:\/\//i, 'wss://').replace(/^http:\/\//i, 'ws://') + '/api/ws/presence';
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/api/ws/presence`;
  }

  function applyPayload(data) {
    if (!data || typeof data !== 'object') return;
    const countEl = document.getElementById('presence-online-count');
    const textEl = document.getElementById('presence-announcement-text');
    const ctaLink = document.getElementById('presence-announcement-cta');
    const ctaLabel = document.getElementById('presence-cta-label');

    const num = Number(data.online || 0);
    if (countEl && Number.isFinite(num) && num > 0) {
      if (lastDisplayed !== num) {
        countEl.textContent = num.toLocaleString('id-ID');
        countEl.classList.remove('presence-tick');
        void countEl.offsetWidth;
        countEl.classList.add('presence-tick');
        lastDisplayed = num;
      }
    }
    if (textEl && data.announcement) {
      textEl.textContent = String(data.announcement);
    }
    if (ctaLink && ctaLabel) {
      const label = String(data.announcement_cta || '').trim();
      const url = String(data.announcement_url || '#wallet').trim();
      if (label) {
        ctaLabel.textContent = label;
        ctaLink.href = url;
        ctaLink.classList.remove('hidden');
        ctaLink.onclick = (e) => {
          if (url.startsWith('#')) {
            e.preventDefault();
            const rawTab = url.replace(/^#/, '').toLowerCase();
            const mapped = rawTab === 'dompet' ? 'wallet' : rawTab;
            if (['mall', 'wtb', 'blacklist', 'wallet', 'orders'].includes(mapped)) {
              window.AlcstaApp?.setTab(mapped);
            }
          }
        };
      } else {
        ctaLink.classList.add('hidden');
      }
    }
  }

  async function fetchRestFallback() {
    try {
      const res = await request('/api/presence');
      applyPayload(res);
    } catch {}
  }

  function startRestFallback() {
    if (fallbackTimer) return;
    fetchRestFallback();
    fallbackTimer = setInterval(fetchRestFallback, 15000);
  }

  function stopRestFallback() {
    if (fallbackTimer) {
      clearInterval(fallbackTimer);
      fallbackTimer = null;
    }
  }

  function connectWs() {
    if (!('WebSocket' in window)) {
      startRestFallback();
      return;
    }
    try {
      ws = new WebSocket(deriveWsUrl());
    } catch {
      startRestFallback();
      return;
    }

    ws.onopen = () => {
      retryDelay = 2000;
      stopRestFallback();
    };

    ws.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data);
        applyPayload(parsed);
      } catch {}
    };

    ws.onerror = () => {
      try { ws.close(); } catch {}
    };

    ws.onclose = () => {
      ws = null;
      startRestFallback();
      setTimeout(connectWs, Math.min(retryDelay, 30000));
      retryDelay = Math.min(retryDelay * 1.8, 30000);
    };
  }

  function init() {
    fetchRestFallback();
    connectWs();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        fetchRestFallback();
        if (!ws || ws.readyState !== WebSocket.OPEN) {
          connectWs();
        }
      }
    });
  }

  window.PresenceUI = { init, applyPayload, fetchRestFallback };
})();
