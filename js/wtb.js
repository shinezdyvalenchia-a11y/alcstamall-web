// AlcstaMall — Pasar WTB Master-Detail (20s Settle Mode, Zero-Flicker Scroll, Auto-Flagging, Zero Emoji)
(function () {
  const { esc, formatRp, timeShort, iconUrl, request, openDialog, closeDialog, bindDialogLightDismiss, toast } = window.AlcstaAPI;

  let posts = [];
  let pendingPosts = null;
  let pendingNewCount = 0;
  let selectedPostId = null;
  let activeDetail = null;
  let lastDetailSig = '';
  let activeCategory = 'Semua';
  let activeSort = 'termurah';
  let rekberOnly = false;
  let searchQuery = '';
  let rootContainer = null;
  let syncStatus = null;
  let silentTimer = null;
  let sseDebounceTimer = null;
  let lastScrollTs = 0;
  let winScrollBound = false;
  let isFetching = false;

  const SETTLE_REFRESH_MS = 20000;
  const CATS = ['Semua', 'AI', 'Sosmed', 'Jasa', 'Game', 'Streaming', 'VPS', 'Editing'];

  function detailSig(detail) {
    if (!detail || !detail.post) return '';
    const ids = (detail.offers || []).map((o) => `${o.id}:${o.price ?? ''}:${o.blacklist?.severity || ''}`).join(',');
    return `${detail.post.id}|${activeSort}|${detail.offers?.length || 0}|${ids}`;
  }

  async function fetchSyncStatus() {
    try {
      syncStatus = await request('/api/wtb/sync-status');
    } catch {}
  }

  async function fetchPostsList() {
    const params = new URLSearchParams();
    if (activeCategory && activeCategory !== 'Semua') params.set('category', activeCategory);
    if (searchQuery) params.set('q', searchQuery);
    if (rekberOnly) params.set('rekber', 'true');
    const res = await request(`/api/wtb?${params.toString()}`);
    return res.posts || [];
  }

  async function fetchDetail(postId) {
    if (!postId) { activeDetail = null; return null; }
    const res = await request(`/api/wtb/${postId}?sort=${encodeURIComponent(activeSort)}`);
    activeDetail = res;
    return res;
  }

  function renderIconTile(post, lg = false) {
    const glow = post.brand_glow || '#38bdf8';
    const inv = post.brand_invert ? 'invert-icon' : '';
    const dot = window.BlacklistUI.renderAuthorDot(post.blacklist);
    return `
      <div class="wtb-icon-tile ${lg ? 'lg' : ''} ${inv}" style="box-shadow:0 0 18px ${esc(glow)}2a;border-color:${esc(glow)}44">
        <img src="${esc(iconUrl(post.brand_icon))}" alt="${esc(post.brand_slug)}" loading="lazy" decoding="async">
        ${dot}
      </div>
    `;
  }

  function renderPostCard(p) {
    const isSel = p.id === selectedPostId;
    const isDanger = p.blacklist && p.blacklist.severity === 'danger';
    const cls = isSel ? 'prism-active' : (isDanger ? 'card-danger' : '');
    const minPrice = p.min_clean_price ? `<span class="pill-badge badge-cheapest tabular">Mulai ${formatRp(p.min_clean_price)}</span>` : '';
    const dangerOffers = Number(p.danger_offer_count || 0);
    const scamFlag = dangerOffers > 0
      ? `<span class="pill-badge badge-danger tabular">${Icons.svg('bang')} ${dangerOffers} waspada</span>`
      : '';
    const offerLabel = p.offer_count > 0 ? `${p.offer_count} penawaran` : 'Menunggu penawaran';

    return `
      <article class="glass wtb-card ${cls}" data-wtb-id="${esc(p.id)}">
        ${renderIconTile(p, false)}
        <div style="flex:1;min-width:0;display:grid;gap:4px">
          <div class="flex items-center justify-between gap-2 text-xs muted">
            <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(p.category)} &middot; ${esc(p.source_name)}</span>
            <span class="tabular" style="flex-shrink:0">${esc(timeShort(p.created_at))}</span>
          </div>
          <div style="font-weight:700;font-size:0.93rem;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">
            ${esc(p.title)}
          </div>
          <div class="flex items-center justify-between gap-2 wrap" style="margin-top:2px">
            <span class="text-xs muted tabular">${esc(offerLabel)}${p.require_rekber ? ' &middot; Rekber' : ''}</span>
            <div class="flex items-center gap-2 wrap">${scamFlag}${minPrice}</div>
          </div>
        </div>
      </article>
    `;
  }

  function renderOfferCard(o) {
    const sev = o.blacklist?.severity || 'clean';
    const isDanger = sev === 'danger';
    const isWarning = sev === 'warning';
    const cardCls = isDanger
      ? 'card-danger'
      : (isWarning ? 'card-warning' : (o.is_cheapest ? 'prism-active' : ''));
    const initial = (o.seller_name || o.contact_handle || 'P').charAt(0).toUpperCase();
    const handle = String(o.contact_handle || '').replace(/^@/, '');
    const tgLink = `https://t.me/${encodeURIComponent(handle)}`;

    const chatBtn = isDanger
      ? `<button class="btn btn-danger btn-sm" data-safety-offer-id="${esc(o.id)}">${Icons.svg('alert')} Tetap Chat</button>`
      : `<a class="btn btn-sm ${o.is_cheapest ? 'btn-primary' : ''}" href="${esc(tgLink)}" target="_blank" rel="noopener">${Icons.svg('send')} Chat @${esc(handle)}</a>`;

    const tags = (o.tags || []).filter(Boolean).slice(0, 4);

    return `
      <div class="glass-soft offer-card ${cardCls}">
        ${window.BlacklistUI.renderOfferWarningBanner(o.blacklist)}
        <div class="flex items-center justify-between gap-3 wrap">
          <div class="flex items-center gap-2" style="min-width:0">
            <div class="offer-avatar">${esc(initial)}</div>
            <div style="min-width:0">
              <div class="flex items-center gap-2 wrap">
                <strong class="text-sm">${esc(o.seller_name)}</strong>
                ${o.is_cheapest ? `<span class="pill-badge badge-cheapest">Termurah</span>` : ''}
                ${o.rekber ? `<span class="pill-badge badge-live">${Icons.svg('shieldCheck')} Rekber</span>` : ''}
              </div>
              <div class="text-xs muted" style="margin-top:1px">@${esc(handle)}${tags.length ? ' &middot; ' + tags.map(esc).join(' &middot; ') : ''}</div>
            </div>
          </div>
          <div style="text-align:right;flex-shrink:0">
            ${o.price ? `<div class="tabular" style="font-size:1.06rem;font-weight:800">${formatRp(o.price)}${o.unit ? `<span class="text-xs muted">/${esc(o.unit)}</span>` : ''}</div>` : `<div class="text-xs muted">Nego / Tanya PL</div>`}
          </div>
        </div>
        ${o.note ? `<div class="offer-note-text">${esc(o.note)}</div>` : ''}
        <div class="flex items-center justify-between gap-2 wrap" style="margin-top:2px">
          <div>
            ${o.proof_url ? `<a class="btn btn-sm" href="${esc(o.proof_url)}" target="_blank" rel="noopener">Lihat Bukti ${Icons.svg('arrowUpRight')}</a>` : `<span class="text-xs muted">Tanpa tautan bukti</span>`}
          </div>
          ${chatBtn}
        </div>
      </div>
    `;
  }

  function renderDetailInner() {
    if (!activeDetail || !activeDetail.post) {
      return `
        <div style="text-align:center;padding:42px 16px" class="muted">
          <div style="margin-bottom:10px">${Icons.svg('tag')}</div>
          <div class="text-sm">Pilih salah satu postingan WTB di sebelah kiri untuk melihat rincian dan penawaran penjual.</div>
        </div>
      `;
    }
    const p = activeDetail.post;
    const offers = activeDetail.offers || [];
    const authorHandle = p.author_username ? `@${String(p.author_username).replace(/^@/, '')}` : '';
    const hasBio = p.raw_text && p.raw_text.trim() !== p.title.trim();

    return `
      <div class="flex items-center justify-between gap-3 wrap">
        <div class="flex items-center gap-3" style="min-width:0;flex:1">
          ${renderIconTile(p, true)}
          <div style="min-width:0">
            <div class="text-xs muted">${esc(p.category)} &middot; ${esc(p.source_name)} &middot; ${esc(timeShort(p.created_at))}</div>
            <h2 style="font-size:1.18rem;font-weight:800;line-height:1.25;margin-top:2px">${esc(p.title)}</h2>
            <div class="text-xs muted tabular" style="margin-top:4px">
              ${offers.length} penawaran${p.require_rekber ? ' &middot; Siap Rekber' : ''}${p.tier ? ' &middot; ' + esc(p.tier) : ''}${authorHandle ? ' &middot; ' + esc(authorHandle) : ''}
            </div>
          </div>
        </div>
      </div>

      ${hasBio ? `<div class="wtb-bio-box">${esc(p.raw_text.trim())}</div>` : ''}

      ${window.BlacklistUI.renderOfferWarningBanner(p.blacklist)}

      <div class="flex items-center justify-between gap-2 wrap">
        <div class="flex items-center gap-2 wrap">
          ${['termurah', 'terbaru', 'rekber'].map((s) => `
            <button class="chip chip-sm ${activeSort === s ? 'active' : ''}" data-wtb-sort="${s}">${s === 'termurah' ? 'Termurah' : (s === 'terbaru' ? 'Terbaru' : 'Rekber')}</button>
          `).join('')}
        </div>
        <span class="text-xs muted">Diurutkan otomatis, indikasi penipu selalu di paling bawah.</span>
      </div>

      <div style="display:grid;gap:10px">
        ${offers.length ? offers.map(renderOfferCard).join('') : `<div class="glass-soft text-sm muted" style="padding:18px;text-align:center">Belum ada komentar atau penawaran masuk untuk postingan ini. Punya stok? Drop penawaran di bawah.</div>`}
      </div>

      <form id="wtb-offer-form" class="flex gap-2" style="margin-top:4px">
        <input name="raw_text" class="input" placeholder="Drop penawaran, harga &amp; @username (mis: 2k/akun @kamu rekber)" required>
        <button class="btn btn-primary btn-icon" type="submit" aria-label="Kirim penawaran">${Icons.svg('arrowUp')}</button>
      </form>
    `;
  }

  function renderStatusBarText() {
    const cases = Number(syncStatus?.total_blacklist_cases || 0).toLocaleString('id-ID');
    const hb = syncStatus?.worker_heartbeat_at ? timeShort(syncStatus.worker_heartbeat_at) : '--:--';
    const alive = !!syncStatus?.worker_alive;
    return `
      <span class="live-dot" style="background:${alive ? 'var(--emerald)' : 'var(--amber)'}"></span>
      <span class="tabular">Scan Daftar Hitam: <strong>${cases}</strong> kasus</span>
      <span>&middot;</span>
      <span class="tabular">Mode tunda 20 detik</span>
      <span>&middot;</span>
      <span class="tabular">Update ${esc(hb)}</span>
    `;
  }

  function updateStatusBar() {
    if (!rootContainer) return;
    const bar = rootContainer.querySelector('#wtb-status-bar');
    if (bar) bar.innerHTML = renderStatusBarText();
  }

  function bindListCardEvents(listPanel) {
    listPanel.querySelectorAll('[data-wtb-id]').forEach((card) => {
      card.addEventListener('click', async () => {
        const nextId = Number(card.dataset.wtbId);
        selectedPostId = nextId;
        listPanel.querySelectorAll('[data-wtb-id]').forEach((c) => {
          c.classList.toggle('prism-active', Number(c.dataset.wtbId) === nextId);
        });
        await fetchDetail(selectedPostId);
        lastDetailSig = detailSig(activeDetail);
        if (window.innerWidth <= 960) {
          openMobileDetailSheet();
        } else {
          updateDetailPanel();
        }
      });
    });

    const loadBtn = listPanel.querySelector('#wtb-load-new-btn');
    if (loadBtn) {
      loadBtn.addEventListener('click', () => {
        if (pendingPosts) {
          posts = pendingPosts;
          pendingPosts = null;
          pendingNewCount = 0;
          updateListPanel(true);
          listPanel.scrollTop = 0;
        }
      });
    }
  }

  function updateListPanel(forceTop = false) {
    if (!rootContainer) return;
    const listPanel = rootContainer.querySelector('#wtb-list-panel');
    if (!listPanel) return;

    const prevTop = listPanel.scrollTop;
    const banner = pendingNewCount > 0
      ? `<button type="button" id="wtb-load-new-btn" class="btn btn-primary btn-sm wtb-new-pill">${Icons.svg('refresh')} ${pendingNewCount} postingan baru &mdash; Tampilkan</button>`
      : '';
    listPanel.innerHTML = banner + (
      posts.length
        ? posts.map(renderPostCard).join('')
        : `<div class="glass text-sm muted" style="padding:20px">Belum ada postingan WTB yang sesuai filter.</div>`
    );
    bindListCardEvents(listPanel);
    if (!forceTop) listPanel.scrollTop = prevTop;
  }

  function bindDetailEvents(scope) {
    scope.querySelectorAll('[data-wtb-sort]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        activeSort = btn.dataset.wtbSort;
        await fetchDetail(selectedPostId);
        lastDetailSig = detailSig(activeDetail);
        scope.innerHTML = renderDetailInner();
        bindDetailEvents(scope);
      });
    });

    scope.querySelectorAll('[data-safety-offer-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const oid = Number(btn.dataset.safetyOfferId);
        const found = (activeDetail?.offers || []).find((x) => x.id === oid);
        if (found) window.BlacklistUI.showSafetyConfirmModal(found);
      });
    });

    const offerForm = scope.querySelector('#wtb-offer-form');
    if (offerForm) {
      offerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const raw = new FormData(offerForm).get('raw_text');
        const btn = offerForm.querySelector('button[type="submit"]');
        if (btn) btn.disabled = true;
        try {
          await request(`/api/wtb/${selectedPostId}/offers`, {
            method: 'POST',
            body: JSON.stringify({
              raw_text: raw,
              seller_username: window.__ALCSTA_USER?.telegram_handle || undefined,
              seller_tg_id: window.__ALCSTA_USER?.telegram_id || undefined
            })
          });
          toast('Penawaran kamu sudah tayang.', 'success');
          posts = await fetchPostsList();
          await fetchDetail(selectedPostId);
          lastDetailSig = detailSig(activeDetail);
          updateListPanel(false);
          updateDetailPanel(true);
          const mobileBody = document.getElementById('wtb-sheet-body');
          if (mobileBody && document.getElementById('wtb-mobile-sheet')?.open) {
            mobileBody.innerHTML = renderDetailInner();
            bindDetailEvents(mobileBody);
          }
        } catch (err) {
          toast(err.message, 'error');
        } finally {
          if (btn) btn.disabled = false;
        }
      });
    }
  }

  function updateDetailPanel(force = false) {
    if (!rootContainer) return;
    const panel = rootContainer.querySelector('#wtb-detail-desktop');
    if (!panel) return;
    const activeEl = document.activeElement;
    if (!force && activeEl && activeEl.closest && activeEl.closest('#wtb-offer-form')) return;
    const prevTop = panel.scrollTop;
    panel.innerHTML = renderDetailInner();
    bindDetailEvents(panel);
    panel.scrollTop = force ? 0 : prevTop;
  }

  function paintShell(container) {
    container.innerHTML = `
      <div class="wtb-toolbar">
        <div>
          <h1 style="font-size:1.45rem;font-weight:800;letter-spacing:-0.02em">Pasar WTB</h1>
          <div id="wtb-status-bar" class="text-xs muted flex items-center gap-2 wrap">${renderStatusBarText()}</div>
        </div>
        <div class="chips-row">
          ${CATS.map((c) => `<button class="chip ${activeCategory === c ? 'active' : ''}" data-wtb-cat="${c}">${c}</button>`).join('')}
        </div>
        <label class="switch-wrap">
          <input id="wtb-rekber-toggle" type="checkbox" ${rekberOnly ? 'checked' : ''}>
          Hanya Rekber
        </label>
      </div>

      <div class="wtb-safety-notice" role="note">
        <span class="notice-icon">${Icons.svg('shield')}</span>
        <div class="text-xs">
          <strong>Catatan Keamanan:</strong> Seller yang promosi di Pasar WTB belum tentu tim resmi AlcstaMall. Selalu cek riwayat daftar hitam dan biasakan pakai rekber kalau nominal transaksi besar. &mdash; <strong>AlcstaMall Operation Team</strong>
        </div>
      </div>

      <div class="wtb-split">
        <div class="wtb-list-panel" id="wtb-list-panel"></div>
        <div id="wtb-detail-desktop" class="glass wtb-detail-panel desktop-only"></div>
      </div>
    `;

    const listPanel = container.querySelector('#wtb-list-panel');
    if (listPanel) {
      listPanel.addEventListener('scroll', () => { lastScrollTs = Date.now(); }, { passive: true });
    }
    if (!winScrollBound) {
      winScrollBound = true;
      window.addEventListener('scroll', () => {
        if (document.body.dataset.tab === 'wtb') lastScrollTs = Date.now();
      }, { passive: true });
    }

    container.querySelectorAll('[data-wtb-cat]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        activeCategory = btn.dataset.wtbCat;
        pendingPosts = null;
        pendingNewCount = 0;
        container.querySelectorAll('[data-wtb-cat]').forEach((b) => b.classList.toggle('active', b.dataset.wtbCat === activeCategory));
        posts = await fetchPostsList();
        selectedPostId = posts[0]?.id || null;
        await fetchDetail(selectedPostId);
        lastDetailSig = detailSig(activeDetail);
        updateListPanel(true);
        updateDetailPanel(true);
      });
    });

    const toggle = container.querySelector('#wtb-rekber-toggle');
    if (toggle) {
      toggle.addEventListener('change', async () => {
        rekberOnly = toggle.checked;
        pendingPosts = null;
        pendingNewCount = 0;
        posts = await fetchPostsList();
        selectedPostId = posts[0]?.id || null;
        await fetchDetail(selectedPostId);
        lastDetailSig = detailSig(activeDetail);
        updateListPanel(true);
        updateDetailPanel(true);
      });
    }

    updateListPanel(true);
    updateDetailPanel(true);
  }

  function openMobileDetailSheet() {
    let dlg = document.getElementById('wtb-mobile-sheet');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'wtb-mobile-sheet';
      dlg.className = 'glass-dialog';
      document.body.appendChild(dlg);
      bindDialogLightDismiss(dlg);
    }
    dlg.innerHTML = `
      <div class="flex items-center justify-between" style="margin-bottom:12px">
        <span class="pill-badge badge-live">Penawaran WTB</span>
        <button class="btn btn-icon btn-sm" id="sheet-close-btn" aria-label="Tutup">${Icons.svg('close')}</button>
      </div>
      <div id="wtb-sheet-body">${renderDetailInner()}</div>
    `;
    dlg.querySelector('#sheet-close-btn').addEventListener('click', () => closeDialog(dlg));
    bindDetailEvents(dlg.querySelector('#wtb-sheet-body'));
    openDialog(dlg);
  }

  function openCreateWtbModal() {
    let dlg = document.getElementById('create-wtb-dialog');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'create-wtb-dialog';
      dlg.className = 'glass-dialog';
      document.body.appendChild(dlg);
      bindDialogLightDismiss(dlg);
    }

    dlg.innerHTML = `
      <div class="flex items-center justify-between" style="margin-bottom:14px">
        <h3 style="font-size:1.15rem;font-weight:800">Buat Request WTB</h3>
        <button class="btn btn-icon btn-sm" id="cwtb-close" aria-label="Tutup">${Icons.svg('close')}</button>
      </div>
      <div id="cwtb-preview" class="glass-soft flex items-center gap-3" style="padding:12px;margin-bottom:14px">
        <div class="wtb-icon-tile"><img id="cwtb-prev-img" src="${esc(iconUrl('/api/icons/general'))}" alt="Pratinjau ikon"></div>
        <div>
          <div class="text-xs muted">Deteksi Ikon Otomatis</div>
          <strong id="cwtb-prev-label" class="text-sm">Umum</strong>
        </div>
      </div>
      <form id="cwtb-form" style="display:grid;gap:12px">
        <div>
          <label class="field-label">Mau cari apa?</label>
          <input id="cwtb-title" name="title" class="input" placeholder="Contoh: Butuh Gmail fresh, pw dari pembeli" required>
        </div>
        <div>
          <label class="field-label">Detail &amp; Budget (opsional)</label>
          <textarea name="raw_text" class="textarea" placeholder="Tulis spesifikasi, budget, atau syarat transaksi..."></textarea>
        </div>
        <div class="grid-2" style="gap:10px">
          <div>
            <label class="field-label">Username Telegram</label>
            <input name="author_username" class="input" placeholder="@username" value="${esc(window.__ALCSTA_USER?.telegram_handle || '')}">
          </div>
          <div style="display:flex;align-items:end;padding-bottom:8px">
            <label class="switch-wrap">
              <input type="checkbox" name="require_rekber" checked>
              Wajib / Siap Rekber
            </label>
          </div>
        </div>
        <button class="btn btn-primary w-full" type="submit">${Icons.svg('plus')} Tayangkan Request</button>
      </form>
    `;

    openDialog(dlg);
    dlg.querySelector('#cwtb-close').addEventListener('click', () => closeDialog(dlg));

    const titleInput = dlg.querySelector('#cwtb-title');
    const prevImg = dlg.querySelector('#cwtb-prev-img');
    const prevLabel = dlg.querySelector('#cwtb-prev-label');
    let previewTimer = null;

    titleInput.addEventListener('input', () => {
      clearTimeout(previewTimer);
      previewTimer = setTimeout(async () => {
        try {
          const r = await request(`/api/brands/preview?q=${encodeURIComponent(titleInput.value)}`);
          if (r.brand) {
            prevImg.src = iconUrl(r.brand.icon);
            prevLabel.textContent = `${r.brand.label} (${r.brand.category}${r.brand.tier ? ' | ' + r.brand.tier : ''})`;
          }
        } catch {}
      }, 220);
    });

    dlg.querySelector('#cwtb-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      try {
        const res = await request('/api/wtb', {
          method: 'POST',
          body: JSON.stringify({
            title: fd.get('title'),
            raw_text: fd.get('raw_text') || fd.get('title'),
            source_name: 'WEB',
            author_username: fd.get('author_username') || undefined,
            require_rekber: fd.get('require_rekber') === 'on'
          })
        });
        closeDialog(dlg);
        selectedPostId = res.id;
        toast('Request WTB kamu sudah dipublikasikan.', 'success');
        if (rootContainer) await renderWtbView(rootContainer);
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  function ensureSilentPoller() {
    if (silentTimer) return;
    silentTimer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (document.body.dataset.tab !== 'wtb' || !rootContainer) return;
      refreshIfVisible(true);
    }, SETTLE_REFRESH_MS);
  }

  function scheduleQuietRefresh() {
    if (document.body.dataset.tab !== 'wtb' || !rootContainer) return;
    if (sseDebounceTimer) return;
    // Wait 20 seconds so incoming posts have time to gather seller comments before refreshing UI.
    sseDebounceTimer = setTimeout(() => {
      sseDebounceTimer = null;
      refreshIfVisible(true);
    }, SETTLE_REFRESH_MS);
  }

  async function refreshIfVisible(quiet = true) {
    if (!rootContainer || document.body.dataset.tab !== 'wtb' || isFetching) return;
    // Never interrupt scrolling!
    if (quiet && Date.now() - lastScrollTs < 2500) return;

    const listEl = rootContainer.querySelector('#wtb-list-panel');
    if (!listEl) return;

    isFetching = true;
    try {
      const [_, newPosts] = await Promise.all([fetchSyncStatus(), fetchPostsList()]);
      updateStatusBar();

      const oldTopId = posts[0]?.id || 0;
      const newCount = newPosts.filter((p) => p.id > oldTopId).length;
      const scrolledDown = listEl.scrollTop > 80 || window.scrollY > 180;

      if (quiet && newCount > 0 && scrolledDown) {
        pendingPosts = newPosts;
        pendingNewCount = newCount;
        const btn = listEl.querySelector('#wtb-load-new-btn');
        if (btn) {
          btn.innerHTML = `${Icons.svg('refresh')} ${pendingNewCount} postingan baru &mdash; Tampilkan`;
        } else {
          listEl.insertAdjacentHTML('afterbegin', `<button type="button" id="wtb-load-new-btn" class="btn btn-primary btn-sm wtb-new-pill">${Icons.svg('refresh')} ${pendingNewCount} postingan baru &mdash; Tampilkan</button>`);
          listEl.querySelector('#wtb-load-new-btn')?.addEventListener('click', () => {
            if (pendingPosts) {
              posts = pendingPosts;
              pendingPosts = null;
              pendingNewCount = 0;
              updateListPanel(true);
              listEl.scrollTop = 0;
            }
          });
        }
      } else {
        const listChanged = newPosts.length !== posts.length || newPosts.some((p, i) => p.id !== posts[i]?.id || p.offer_count !== posts[i]?.offer_count);
        if (listChanged) {
          posts = newPosts;
          updateListPanel(false);
        }
      }

      if (selectedPostId) {
        const detail = await fetchDetail(selectedPostId);
        const sig = detailSig(detail);
        if (sig !== lastDetailSig) {
          lastDetailSig = sig;
          updateDetailPanel(false);
        }
      }
    } catch {
      // keep existing UI intact on transient failure
    } finally {
      isFetching = false;
    }
  }

  async function renderWtbView(container) {
    rootContainer = container;
    if (!container.querySelector('#wtb-list-panel')) {
      container.innerHTML = `<div class="glass" style="padding:24px">Memuat Pasar WTB...</div>`;
    }
    try {
      const [_, fetched] = await Promise.all([fetchSyncStatus(), fetchPostsList()]);
      posts = fetched;
      pendingPosts = null;
      pendingNewCount = 0;
      if (!selectedPostId && posts.length) {
        selectedPostId = posts[0].id;
      } else if (selectedPostId && !posts.some((p) => p.id === selectedPostId)) {
        selectedPostId = posts[0]?.id || null;
      }
      await fetchDetail(selectedPostId);
      lastDetailSig = detailSig(activeDetail);
      paintShell(container);
      ensureSilentPoller();
    } catch (err) {
      container.innerHTML = `<div class="glass card-danger" style="padding:24px">Gagal memuat Pasar WTB: ${esc(err.message)}</div>`;
    }
  }

  async function openPostById(postId) {
    selectedPostId = Number(postId);
    await window.AlcstaApp?.setTab('wtb');
    await fetchDetail(selectedPostId);
    lastDetailSig = detailSig(activeDetail);
    if (window.innerWidth <= 960) {
      openMobileDetailSheet();
    } else if (rootContainer) {
      updateListPanel(false);
      updateDetailPanel(true);
    }
  }

  window.WtbUI = {
    renderWtbView,
    openCreateWtbModal,
    openPostById,
    setSearch(q) { searchQuery = String(q || '').trim(); },
    refreshIfVisible,
    scheduleQuietRefresh
  };
})();
