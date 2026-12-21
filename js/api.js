// AlcstaMall API Client + Subdomain Detection + Safe HTML Escaping + SSE Reconnect
(function () {
  const host = (window.location.hostname || '').toLowerCase();
  const isStaticCustomHost =
    host === 'alcstamall.my.id' ||
    host === 'www.alcstamall.my.id' ||
    host === 'wtb.alcstamall.my.id' ||
    host === 'admin.alcstamall.my.id' ||
    host.endsWith('.github.io');

  const API_BASE = window.ALCSTA_API_BASE
    ? window.ALCSTA_API_BASE.replace(/\/+$/, '')
    : (isStaticCustomHost ? 'https://api.alcstamall.my.id' : '');

  function getToken() {
    try { return localStorage.getItem('alcsta_token') || ''; } catch { return ''; }
  }
  function setToken(tok) {
    try {
      if (tok) localStorage.setItem('alcsta_token', tok);
      else localStorage.removeItem('alcsta_token');
    } catch {}
  }

  function esc(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatRp(num) {
    const n = Number(num || 0);
    return 'Rp ' + Math.round(n).toLocaleString('id-ID');
  }

  function timeShort(ts) {
    if (!ts) return '';
    const d = new Date(String(ts).replace(' ', 'T') + 'Z');
    if (Number.isNaN(d.getTime())) return String(ts).slice(11, 16) || '';
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function iconUrl(path) {
    if (!path) return '';
    if (path.startsWith('http://') || path.startsWith('https://')) return path;
    return `${API_BASE}${path}`;
  }

  async function request(path, opts = {}) {
    const headers = Object.assign({}, opts.headers || {});
    if (opts.body !== undefined && opts.body !== null && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    const token = getToken();
    if (token && !headers.Authorization) {
      headers.Authorization = `Bearer ${token}`;
    }
    const resp = await fetch(`${API_BASE}${path}`, {
      ...opts,
      headers,
      credentials: API_BASE ? 'omit' : 'same-origin'
    });
    const text = await resp.text();
    let json = {};
    try { json = text ? JSON.parse(text) : {}; } catch { json = { ok: false, message: text }; }
    if (!resp.ok) {
      const msg = json?.error?.message || json?.message || `Permintaan gagal (${resp.status})`;
      const err = new Error(msg);
      err.status = resp.status;
      err.payload = json;
      throw err;
    }
    return json;
  }

  function openDialog(dlg) {
    if (!dlg) return;
    if (typeof dlg.showModal === 'function') {
      if (!dlg.open) dlg.showModal();
    } else {
      dlg.setAttribute('open', '');
    }
  }

  function closeDialog(dlg) {
    if (!dlg) return;
    if (typeof dlg.close === 'function' && dlg.open) {
      dlg.close();
    } else {
      dlg.removeAttribute('open');
    }
  }

  function bindDialogLightDismiss(dlg) {
    if (!dlg || dlg.dataset.dismissBound) return;
    dlg.dataset.dismissBound = '1';
    dlg.addEventListener('click', (e) => {
      if (e.target !== dlg) return;
      const rect = dlg.getBoundingClientRect();
      const inside =
        e.clientX >= rect.left && e.clientX <= rect.right &&
        e.clientY >= rect.top && e.clientY <= rect.bottom;
      if (!inside) closeDialog(dlg);
    });
  }

  function connectSse(path, onEvent) {
    let es = null;
    let delay = 1500;
    let closed = false;

    function start() {
      if (closed) return;
      es = new EventSource(`${API_BASE}${path}`);
      es.onopen = () => { delay = 1500; };
      es.onmessage = (ev) => onEvent('message', ev.data);
      ['wtb_post_upsert', 'wtb_offer_upsert', 'wtb_post_deleted', 'blacklist_updated', 'order_updated']
        .forEach((evName) => {
          es.addEventListener(evName, (ev) => {
            try { onEvent(evName, JSON.parse(ev.data)); } catch { onEvent(evName, {}); }
          });
        });
      es.onerror = () => {
        if (es) es.close();
        if (!closed) {
          setTimeout(start, Math.min(delay, 20000));
          delay *= 1.8;
        }
      };
    }
    start();
    return () => { closed = true; if (es) es.close(); };
  }

  function toast(msg, kind = 'info') {
    let box = document.getElementById('toast-container');
    if (!box) {
      box = document.createElement('div');
      box.id = 'toast-container';
      box.className = 'toast-container';
      document.body.appendChild(box);
    }
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    const ic = kind === 'error' ? Icons.svg('alert') : (kind === 'success' ? Icons.svg('check') : Icons.svg('bell'));
    el.innerHTML = `${ic}<span>${esc(msg)}</span>`;
    box.appendChild(el);
    setTimeout(() => { el.remove(); }, 3800);
  }

  window.AlcstaAPI = {
    API_BASE,
    isWtbSubdomain: host.startsWith('wtb.'),
    getToken,
    setToken,
    esc,
    formatRp,
    timeShort,
    iconUrl,
    request,
    openDialog,
    closeDialog,
    bindDialogLightDismiss,
    connectSse,
    toast
  };
})();
