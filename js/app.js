// AlcstaMall SPA Router, Subdomain Auto-Tab, Presence, Mini WTB Spoiler, Footer & SSE Wiring
(function () {
  const { isWtbSubdomain, request, connectSse, esc } = window.AlcstaAPI;

  let currentTab = 'mall';

  function parseProductIdFromUrl() {
    const qs = new URLSearchParams(window.location.search);
    if (qs.get('product')) return qs.get('product').trim();
    const h = window.location.hash || '';
    if (h.startsWith('#product=')) {
      return decodeURIComponent(h.slice('#product='.length).split('&')[0]).trim();
    }
    return '';
  }

  function consumeGoogleAuthFromHash() {
    const h = window.location.hash || '';
    const qIdx = h.indexOf('?');
    if (qIdx === -1) return;
    const params = new URLSearchParams(h.slice(qIdx + 1));
    const gtok = params.get('google_token');
    const gerr = params.get('google_error');
    if (gtok) {
      window.AlcstaAPI.setToken(gtok);
      history.replaceState(null, '', '#wallet');
      window.AlcstaAPI.toast('Berhasil masuk dengan Google.', 'success');
    } else if (gerr) {
      history.replaceState(null, '', '#wallet');
      window.AlcstaAPI.toast(decodeURIComponent(gerr), 'error');
    }
  }

  function parsePayOrderIdFromUrl() {
    const h = window.location.hash || '';
    if (h.startsWith('#pay=')) {
      return decodeURIComponent(h.slice('#pay='.length).split('&')[0]).trim();
    }
    return '';
  }

  function initialTabFromUrl() {
    if (isWtbSubdomain) return 'wtb';
    const rawHash = (window.location.hash || '').replace(/^#/, '');
    const hash = rawHash.split('?')[0].toLowerCase();
    if (hash.startsWith('product=')) return 'mall';
    if (hash.startsWith('pay=')) return 'pay';
    const mapped = hash === 'dompet' ? 'wallet' : hash;
    if (['mall', 'wtb', 'blacklist', 'wallet', 'orders'].includes(mapped)) return mapped;
    return 'mall';
  }

  async function refreshSlotPill() {
    const el = document.getElementById('nav-slots-val');
    if (!el) return;
    try {
      const res = await request('/api/slots/status');
      el.textContent = `${res.ready_count}/${res.total_slots} Siap`;
      const dot = document.getElementById('nav-slots-dot');
      if (dot) {
        dot.style.background = res.ready_count > 0 ? '#34d399' : '#fbbf24';
      }
    } catch {
      el.textContent = 'Terputus';
    }
  }

  async function setTab(tab, opts = {}) {
    currentTab = tab;
    document.body.dataset.tab = tab;
    if (tab === 'pay' && opts.orderId) {
      const targetHash = `#pay=${encodeURIComponent(opts.orderId)}`;
      if (window.location.hash !== targetHash) {
        history.replaceState(null, '', targetHash);
      }
    } else if (tab !== 'pay' && window.location.hash !== `#${tab}`) {
      history.replaceState(null, '', `#${tab}`);
    }

    document.querySelectorAll('[data-nav-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.navTab === tab);
    });
    document.querySelectorAll('[data-dock-tab]').forEach((btn) => {
      const mapped = btn.dataset.dockTab;
      btn.classList.toggle('active', mapped === tab || (mapped === 'blacklist' && tab === 'orders'));
    });

    window.WtbSpoiler?.onTabChange();

    const view = document.getElementById('app-view');
    if (!view) return;
    if (tab === 'mall') await window.MallUI.renderMallView(view);
    else if (tab === 'pay') await window.MallUI.renderPayView(view, opts.orderId || parsePayOrderIdFromUrl(), opts.preloaded || null);
    else if (tab === 'wtb') await window.WtbUI.renderWtbView(view);
    else if (tab === 'blacklist') await window.BlacklistUI.renderBlacklistView(view, opts.query || '');
    else if (tab === 'wallet') await window.WalletUI.renderWalletView(view);
    else if (tab === 'orders') await window.WalletUI.renderOrdersView(view);
  }

  function injectHeaderIcons() {
    document.querySelectorAll('[data-svg]').forEach((el) => {
      el.innerHTML = Icons.svg(el.dataset.svg);
    });
  }

  async function init() {
    consumeGoogleAuthFromHash();
    const deepProductId = parseProductIdFromUrl();
    injectHeaderIcons();
    window.FooterUI?.renderFooter();
    window.PresenceUI?.init();
    window.WtbSpoiler?.init();
    await window.WalletUI.refreshMe();
    await refreshSlotPill();
    setInterval(refreshSlotPill, 30000);

    document.querySelectorAll('[data-nav-tab]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        setTab(btn.dataset.navTab);
      });
    });
    document.querySelectorAll('[data-dock-tab]').forEach((btn) => {
      btn.addEventListener('click', () => setTab(btn.dataset.dockTab));
    });

    document.getElementById('btn-create-wtb')?.addEventListener('click', () => window.WtbUI.openCreateWtbModal());
    document.getElementById('btn-create-wtb-mobile')?.addEventListener('click', () => window.WtbUI.openCreateWtbModal());
    document.getElementById('nav-saldo-chip')?.addEventListener('click', () => setTab('wallet'));

    const searchInput = document.getElementById('global-search-input');
    if (searchInput) {
      let t = null;
      searchInput.addEventListener('input', () => {
        clearTimeout(t);
        t = setTimeout(() => {
          const val = searchInput.value.trim();
          if (currentTab === 'wtb') {
            window.WtbUI.setSearch(val);
            window.WtbUI.renderWtbView(document.getElementById('app-view'));
          } else if (currentTab === 'mall') {
            window.MallUI.setSearch(val);
            window.MallUI.renderMallView(document.getElementById('app-view'));
          }
        }, 250);
      });
      searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && currentTab !== 'mall' && currentTab !== 'wtb') {
          setTab('blacklist', { query: searchInput.value.trim() });
        }
      });
    }

    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInput?.focus();
      }
    });

    // Real-time SSE streams
    connectSse('/api/wtb/stream', (evName, payload) => {
      if (['wtb_post_upsert', 'wtb_offer_upsert', 'wtb_post_deleted', 'blacklist_updated'].includes(evName)) {
        window.WtbUI.scheduleQuietRefresh();
        window.WtbSpoiler?.handleSseEvent(evName, payload);
      }
    });

    connectSse('/api/orders/stream', (evName, payload) => {
      if (evName === 'order_updated' && payload && payload.order_id === window.__ACTIVE_ORDER_ID) {
        const banner = document.getElementById('qris-status-banner');
        if (banner) {
          banner.innerHTML = `Status pesanan diperbarui: <strong>${esc(payload.status)}</strong>`;
        }
        refreshSlotPill();
        if (payload.status === 'SUCCESS') {
          window.WalletUI.refreshMe();
          const revSlot = document.getElementById('qris-review-slot');
          if (revSlot && !revSlot.innerHTML.trim() && String(payload.order_id).startsWith('ORD-')) {
            revSlot.innerHTML = window.MallUI.buildReviewFormHtml(payload.order_id, '');
            window.MallUI.bindReviewForm(revSlot, payload.order_id);
          }
        }
      }
    });

    await setTab(initialTabFromUrl(), { orderId: parsePayOrderIdFromUrl() });
    if (deepProductId) {
      setTimeout(() => window.MallUI.openProductDetailModal(deepProductId), 120);
    }
    window.addEventListener('hashchange', () => {
      const payId = parsePayOrderIdFromUrl();
      if (payId) {
        setTab('pay', { orderId: payId });
        return;
      }
      const pid = parseProductIdFromUrl();
      if (pid) window.MallUI.openProductDetailModal(pid);
    });
  }

  window.AlcstaApp = { setTab, refreshSlotPill };
  document.addEventListener('DOMContentLoaded', init);
})();
