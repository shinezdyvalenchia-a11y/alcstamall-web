// AlcstaMall — 2-Layer Katalog (900+ Produk), 3 Fulfillment Modes, Rich Product Detail & Verified Reviews
(function () {
  const { esc, formatRp, iconUrl, request, openDialog, closeDialog, bindDialogLightDismiss, toast } = window.AlcstaAPI;

  let categoriesData = [];
  let totalCatalogCount = 0;
  let items = [];
  let totalMatching = 0;
  let currentPage = 1;
  let totalPages = 1;
  let activeGroup = 'Semua';
  let activeSub = 'Semua';
  let activeFulfill = 'Semua';
  let activeSort = 'popular';
  let searchQuery = '';
  let qrisTimerId = null;
  let rootContainer = null;

  const FULFILL_CHIPS = [
    { key: 'Semua', label: 'Semua Layanan' },
    { key: 'kico_auto', label: 'Instan 24 Jam' },
    { key: 'custom_stock', label: 'Stok Ready' },
    { key: 'manual_owner', label: 'Order Owner' }
  ];

  const STAR_LABELS = {
    1: 'Sangat Kurang',
    2: 'Kurang',
    3: 'Cukup',
    4: 'Baik',
    5: 'Sangat Baik'
  };

  async function loadCategories() {
    const res = await request('/api/catalog/categories');
    categoriesData = res.groups || [];
    totalCatalogCount = Number(res.total_products || 0);
    return res;
  }

  async function loadProductsPage(append = false) {
    const params = new URLSearchParams();
    params.set('page', String(currentPage));
    params.set('limit', '48');
    params.set('sort', activeSort);
    if (activeGroup !== 'Semua') params.set('group', activeGroup);
    if (activeSub !== 'Semua') params.set('sub_category', activeSub);
    if (activeFulfill !== 'Semua') params.set('fulfillment', activeFulfill);
    if (searchQuery) params.set('q', searchQuery);

    const res = await request(`/api/products?${params.toString()}`);
    window.__ALCSTA_DRY_RUN = !!res.dry_run;
    const fetched = res.items || res.products || [];
    items = append ? items.concat(fetched) : fetched;
    totalMatching = Number(res.total ?? fetched.length);
    totalPages = Number(res.total_pages || 1);
    return res;
  }

  function fulfillmentBadgeHtml(p) {
    if (p.fulfillment_type === 'manual_owner') {
      return `<span class="pill-badge badge-owner">Order via Owner</span>`;
    }
    if (p.fulfillment_type === 'custom_stock') {
      const st = Number(p.stock_available ?? 0);
      return st > 0
        ? `<span class="pill-badge badge-ready">Stok Ready (${st})</span>`
        : `<span class="pill-badge badge-warning">Stok Habis - Hubungi Owner</span>`;
    }
    return `<span class="pill-badge badge-instant">Instan 24 Jam</span>`;
  }

  function renderProductThumb(p, cls = 'prod-thumb') {
    if (p.thumbnail_url && !p.thumbnail_url.includes('inspektorat.palembang.go.id')) {
      return `<img class="${cls}" src="${esc(p.thumbnail_url)}" alt="${esc(p.name)}" loading="lazy" decoding="async" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'"><div class="${cls} thumb-fallback" style="display:none">${Icons.svg('package')}</div>`;
    }
    if (p.brand_slug) {
      return `<div class="${cls} thumb-fallback"><img src="${esc(iconUrl('/api/icons/' + p.brand_slug))}" alt="${esc(p.brand_slug)}" loading="lazy" decoding="async" style="width:42px;height:42px;object-fit:contain"></div>`;
    }
    return `<div class="${cls} thumb-fallback">${Icons.svg(p.fulfillment_type === 'manual_owner' ? 'send' : 'bolt')}</div>`;
  }

  function renderProductCard(p) {
    const avg = Number(p.avg_rating || 0);
    const revCount = Number(p.review_count || 0);
    const sold = Number(p.sold_count || 0);
    const priceStr = p.pricing_mode === 'custom_quote' || p.sell_price <= 0 ? 'Cek Rate via Owner' : formatRp(p.sell_price);
    const ratingLine = revCount > 0
      ? `<span class="rating-inline tabular">${Icons.svg('starFilled', 'star-mini')} ${avg.toFixed(1)} (${revCount.toLocaleString('id-ID')})</span>`
      : `<span class="rating-inline muted">Baru</span>`;

    return `
      <article class="glass product-card" data-product-id="${esc(p.id)}">
        <div class="prod-thumb-wrap">
          ${renderProductThumb(p)}
        </div>
        <div class="flex items-center justify-between gap-2 wrap">
          <span class="text-xs muted prod-sub-label">${esc(p.sub_category || p.main_group)}</span>
          ${fulfillmentBadgeHtml(p)}
        </div>
        <div class="prod-name">${esc(p.name)}</div>
        <div class="flex items-center justify-between gap-2 text-xs muted">
          ${ratingLine}
          <span class="tabular">${sold.toLocaleString('id-ID')} terjual</span>
        </div>
        <div class="flex items-center justify-between gap-2" style="margin-top:auto;padding-top:4px">
          <div>
            <div class="prod-price tabular">${priceStr}</div>
            ${p.flash_strike_price ? `<div class="strike tabular">${formatRp(p.flash_strike_price)}</div>` : ''}
          </div>
          <span class="btn btn-icon btn-sm" aria-hidden="true">${Icons.svg(p.fulfillment_type === 'manual_owner' ? 'arrowUpRight' : 'cart')}</span>
        </div>
      </article>
    `;
  }

  function buildReviewFormHtml(orderId, targetInput = '') {
    return `
      <div class="review-compose glass-soft" data-review-order="${esc(orderId)}">
        <h4 style="font-size:0.95rem;font-weight:700;margin-bottom:4px">Berikan Penilaian Pesanan Anda</h4>
        <p class="text-xs muted" style="margin-bottom:10px">Penilaian Anda membantu pembeli lain dan meningkatkan kualitas layanan AlcstaMall.</p>
        <div class="star-picker" role="radiogroup" aria-label="Pilih rating bintang">
          ${[1, 2, 3, 4, 5].map((n) => `
            <button type="button" class="star-pick-btn active" data-star-val="${n}" aria-label="${n} bintang">
              ${Icons.svg('starFilled')}
            </button>
          `).join('')}
          <span class="text-xs muted star-pick-label" id="star-label-${esc(orderId)}">Sangat Baik</span>
        </div>
        <form class="review-form-inner" style="display:grid;gap:9px;margin-top:10px">
          <input type="hidden" name="rating" value="5">
          <input type="hidden" name="target_input" value="${esc(targetInput)}">
          <div>
            <label class="field-label">Ulasan Produk (ditampilkan pada halaman detail)</label>
            <textarea name="review_text" class="textarea" style="min-height:66px" maxlength="800" placeholder="Tuliskan pengalaman Anda terkait produk ini..." required></textarea>
          </div>
          <div>
            <label class="field-label">Kritik dan Saran untuk Layanan (opsional)</label>
            <textarea name="critique_text" class="textarea" style="min-height:56px" maxlength="800" placeholder="Masukan untuk tim operasional AlcstaMall..."></textarea>
          </div>
          <button type="submit" class="btn btn-primary btn-sm">Kirim Penilaian</button>
        </form>
      </div>
    `;
  }

  function bindReviewForm(wrapper, orderId, onSubmitted) {
    const form = wrapper.querySelector('.review-form-inner');
    if (!form) return;
    const ratingInput = form.querySelector('input[name="rating"]');
    const labelEl = wrapper.querySelector('.star-pick-label');
    const btns = wrapper.querySelectorAll('.star-pick-btn');

    function paintStars(val) {
      btns.forEach((b) => {
        const bv = Number(b.dataset.starVal);
        b.classList.toggle('active', bv <= val);
      });
      if (labelEl) labelEl.textContent = STAR_LABELS[val] || '';
      if (ratingInput) ratingInput.value = String(val);
    }

    btns.forEach((b) => {
      b.addEventListener('click', () => paintStars(Number(b.dataset.starVal)));
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const submitBtn = form.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      try {
        await request(`/api/orders/${encodeURIComponent(orderId)}/review`, {
          method: 'POST',
          body: JSON.stringify({
            rating: Number(fd.get('rating') || 5),
            review_text: String(fd.get('review_text') || ''),
            critique_text: String(fd.get('critique_text') || ''),
            target_input: String(fd.get('target_input') || '')
          })
        });
        wrapper.innerHTML = `<div class="glass-soft" style="padding:12px;border-color:rgba(52,211,153,0.48)"><strong style="color:var(--emerald)">Terima kasih.</strong> Penilaian Anda telah tersimpan dan memperbarui peringkat produk.</div>`;
        toast('Penilaian pesanan berhasil dikirim.', 'success');
        if (onSubmitted) onSubmitted();
      } catch (err) {
        toast(err.message, 'error');
        submitBtn.disabled = false;
      }
    });
  }

  function sanitizeQrDataUri(raw) {
    const s = String(raw || '').trim();
    if (
      s.startsWith('data:image/svg+xml;base64,') ||
      s.startsWith('data:image/png;base64,') ||
      s.startsWith('data:image/jpeg;base64,')
    ) {
      return s;
    }
    return '';
  }

  function statusLabel(st) {
    const map = {
      WAITING_PAYMENT: ['Belum Dibayar', 'badge-warning'],
      PAID_PROCESSING: ['Sedang Diproses', 'badge-instant'],
      SUCCESS: ['Berhasil', 'badge-live'],
      CANCELLED: ['Dibatalkan', 'badge-danger'],
      EXPIRED: ['Kedaluwarsa', 'badge-danger'],
      FAILED_REFUNDED: ['Gagal (Saldo Kembali)', 'badge-danger'],
      PERLU_CEK_ADMIN: ['Menunggu Verifikasi', 'badge-warning']
    };
    return map[st] || [st || '-', ''];
  }

  function stopPayTimers() {
    if (qrisTimerId) { clearInterval(qrisTimerId); qrisTimerId = null; }
    if (window.__QRIS_POLL_ID) { clearInterval(window.__QRIS_POLL_ID); window.__QRIS_POLL_ID = null; }
  }

  function openPaymentRoom(order) {
    // Route directly to the full-page AlcstaMall-branded payment view (#pay=<order_id>).
    if (order && order.order_id) {
      window.__PRELOADED_PAY_ORDER = order;
      window.__ACTIVE_ORDER_ID = order.order_id;
      if (window.AlcstaApp?.setTab) {
        window.AlcstaApp.setTab('pay', { orderId: order.order_id, preloaded: order });
      } else {
        window.location.hash = `#pay=${encodeURIComponent(order.order_id)}`;
      }
    }
  }

  async function renderPayView(container, orderId, preloaded) {
    stopPayTimers();
    if (!orderId) {
      container.innerHTML = `<div class="glass" style="padding:24px;max-width:560px;margin:0 auto">ID pembayaran tidak valid.</div>`;
      return;
    }
    window.__ACTIVE_ORDER_ID = orderId;
    let order = (preloaded && preloaded.order_id === orderId)
      ? preloaded
      : (window.__PRELOADED_PAY_ORDER && window.__PRELOADED_PAY_ORDER.order_id === orderId ? window.__PRELOADED_PAY_ORDER : null);
    window.__PRELOADED_PAY_ORDER = null;

    if (!order) {
      container.innerHTML = `<div class="glass" style="padding:28px;max-width:560px;margin:0 auto;text-align:center" class="muted">Memuat halaman pembayaran AlcstaMall...</div>`;
      try {
        const res = await request(`/api/orders/${encodeURIComponent(orderId)}`);
        order = res.order;
        order.can_review = !!res.can_review;
      } catch (err) {
        container.innerHTML = `
          <div class="glass card-danger" style="padding:24px;max-width:560px;margin:0 auto;display:grid;gap:12px">
            <h2 style="font-size:1.15rem;font-weight:800">Tagihan Tidak Ditemukan</h2>
            <p class="text-sm">${esc(err.message)}</p>
            <div><button class="btn btn-primary btn-sm" id="pay-back-err">${Icons.svg('arrowLeft')} Kembali ke Katalog</button></div>
          </div>`;
        container.querySelector('#pay-back-err')?.addEventListener('click', () => window.AlcstaApp?.setTab('mall'));
        return;
      }
    }

    const total = Number(order.total_bayar || 0);
    const totalStr = total.toLocaleString('id-ID');
    const uniqueCode = Number(order.unique_code || 0);
    const uniqueStr = String(uniqueCode).padStart(3, '0');
    const prefixStr = uniqueCode > 0 ? totalStr.slice(0, Math.max(0, totalStr.length - 3)) : totalStr;
    const safeQrImg = sanitizeQrDataUri(order.qris_image_data);
    const status = order.status || 'WAITING_PAYMENT';
    const [stText, stCls] = statusLabel(status);
    const isWaiting = status === 'WAITING_PAYMENT';
    const isSuccess = status === 'SUCCESS';
    const itemTitle = order.product_name || (order.order_kind === 'deposit' ? 'Deposit Saldo Alcsta' : 'Pembayaran AlcstaMall');
    const extFallbackUrl = (!safeQrImg && order.qris_url && String(order.qris_url).startsWith('https://')) ? order.qris_url : '';

    container.innerHTML = `
      <section class="pay-shell">
        <div class="glass pay-card">
          <div class="flex items-center justify-between gap-2 wrap" style="margin-bottom:16px">
            <div class="flex items-center gap-2">
              ${Icons.brandImg(26)}
              <div>
                <div style="font-weight:800;font-size:0.96rem;line-height:1.1">AlcstaMall Pay</div>
                <div class="text-xs muted">QRIS Instan AlcstaMall</div>
              </div>
            </div>
            <span id="pay-status-pill" class="pill-badge ${stCls}">${esc(stText)}</span>
          </div>

          <div class="pay-meta glass-soft" style="padding:12px 14px;margin-bottom:16px;display:grid;gap:4px">
            <div class="text-sm" style="font-weight:700">${esc(itemTitle)}</div>
            <div class="flex items-center justify-between gap-2 wrap text-xs muted">
              <span>No. Tagihan: <strong class="tabular" style="color:var(--text-main)">${esc(order.order_id)}</strong></span>
              <span class="tabular">Kanal: <strong>QRIS Instan</strong></span>
            </div>
          </div>

          ${isWaiting ? `
            ${safeQrImg ? `
              <div class="pay-qr-frame">
                <img src="${esc(safeQrImg)}" alt="Kode QRIS AlcstaMall">
                <div class="pay-qr-cap">Pindai dengan DANA, GoPay, OVO, ShopeePay, atau Mobile Banking</div>
              </div>
              <div class="flex gap-2 wrap" style="justify-content:center;margin-bottom:16px">
                <button type="button" class="btn btn-sm" id="pay-download-qr">${Icons.svg('download')} Unduh QRIS</button>
                <button type="button" class="btn btn-sm" id="pay-copy-amount">${Icons.svg('copy')} Salin Nominal</button>
              </div>
            ` : `
              <div class="glass-soft text-sm" style="padding:14px;margin-bottom:14px;text-align:center">
                Klik tombol di bawah untuk melanjutkan pembayaran pada tautan cadangan.
                ${extFallbackUrl ? `<div style="margin-top:10px"><a class="btn btn-primary btn-sm" href="${esc(extFallbackUrl)}" target="_blank" rel="noopener">Buka Halaman Pembayaran ${Icons.svg('arrowUpRight')}</a></div>` : ''}
              </div>
              <div style="text-align:center;margin-bottom:14px">
                <button type="button" class="btn btn-sm" id="pay-copy-amount">${Icons.svg('copy')} Salin Nominal</button>
              </div>
            `}

            <div class="pay-amount-box" style="margin-bottom:14px">
              <div class="text-xs muted" style="margin-bottom:4px">Transfer tepat hingga 3 digit terakhir</div>
              <div class="tabular" style="font-size:1.9rem;font-weight:800;letter-spacing:-0.02em">
                Rp ${esc(prefixStr)}${uniqueCode > 0 ? `<span class="pay-unique">${esc(totalStr.slice(-3))}</span>` : ''}
              </div>
              ${uniqueCode > 0 ? `<div class="text-xs muted tabular" style="margin-top:4px">Termasuk kode unik verifikasi: Rp ${esc(uniqueStr)}</div>` : ''}
            </div>

            <div class="flex items-center justify-between glass-soft" style="padding:10px 14px;margin-bottom:14px">
              <span class="text-sm flex items-center gap-2">${Icons.svg('clock')} Batas waktu pembayaran</span>
              <strong id="qris-countdown" class="tabular" style="color:var(--amber)">--:--</strong>
            </div>

            <div id="qris-status-banner" class="glass-soft text-sm" style="padding:11px 14px;margin-bottom:14px">
              Sistem memverifikasi pembayaran Anda secara otomatis setiap beberapa detik. Jangan tutup sebelum menekan Bayar atau Batalkan jika ingin mengganti nominal.
            </div>

            <div style="display:grid;gap:8px">
              <button type="button" class="btn btn-primary w-full" id="pay-check-btn">${Icons.svg('refresh')} Cek Status Pembayaran</button>
              ${order.dry_run ? `<button type="button" class="btn btn-emerald w-full" id="qris-sim-pay-btn">${Icons.svg('check')} Simulasi Pembayaran Berhasil (Dry-Run)</button>` : ''}
              <button type="button" class="btn btn-danger w-full" id="qris-cancel-btn">${Icons.svg('close')} Batalkan Pesanan</button>
            </div>
          ` : `
            <div id="qris-status-banner" class="glass-soft ${isSuccess ? '' : 'card-danger'}" style="padding:16px;margin-bottom:14px;${isSuccess ? 'border-color:rgba(52,211,153,0.5)' : ''}">
              <div style="font-weight:800;font-size:1.02rem;margin-bottom:4px;color:${isSuccess ? 'var(--emerald)' : 'var(--danger)'}">${esc(stText)}</div>
              <div class="text-sm">${esc(order.delivery_result || (isSuccess ? 'Pembayaran telah diterima dan pesanan selesai diproses.' : 'Tagihan ini sudah tidak aktif. Anda dapat membuat pesanan baru kapan saja.'))}</div>
              ${order.sn_ref ? `<div class="text-xs tabular" style="margin-top:8px"><strong>Referensi:</strong> ${esc(order.sn_ref)}</div>` : ''}
            </div>
          `}

          <div id="qris-review-slot" style="margin-top:12px"></div>

          <div class="flex gap-2 wrap" style="margin-top:16px;padding-top:12px;border-top:1px solid rgba(255,255,255,0.08)">
            <button type="button" class="btn btn-sm" id="pay-go-orders">${Icons.svg('clock')} Riwayat Pesanan</button>
            <button type="button" class="btn btn-sm" id="pay-go-wallet">${Icons.svg('wallet')} Dompet Alcsta</button>
            <button type="button" class="btn btn-sm" id="pay-go-mall">${Icons.svg('arrowLeft')} Katalog</button>
          </div>
        </div>
      </section>
    `;

    container.querySelector('#pay-go-orders')?.addEventListener('click', () => { stopPayTimers(); window.AlcstaApp?.setTab('orders'); });
    container.querySelector('#pay-go-wallet')?.addEventListener('click', () => { stopPayTimers(); window.AlcstaApp?.setTab('wallet'); });
    container.querySelector('#pay-go-mall')?.addEventListener('click', () => { stopPayTimers(); window.AlcstaApp?.setTab('mall'); });

    if (!isWaiting) {
      if (isSuccess && order.order_kind === 'product' && order.can_review) {
        const revSlot = container.querySelector('#qris-review-slot');
        if (revSlot) {
          revSlot.innerHTML = buildReviewFormHtml(order.order_id, order.target_input || '');
          bindReviewForm(revSlot, order.order_id);
        }
      }
      return;
    }

    container.querySelector('#pay-copy-amount')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(String(total));
        toast(`Nominal ${formatRp(total)} disalin.`, 'success');
      } catch {
        window.prompt('Salin nominal pembayaran:', String(total));
      }
    });

    container.querySelector('#pay-download-qr')?.addEventListener('click', () => {
      if (!safeQrImg) return;
      const ext = safeQrImg.includes('image/png') ? 'png' : (safeQrImg.includes('image/jpeg') ? 'jpg' : 'svg');
      const a = document.createElement('a');
      a.href = safeQrImg;
      a.download = `QRIS-AlcstaMall-${order.order_id}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast('Kode QRIS diunduh.', 'success');
    });

    const countdownEl = container.querySelector('#qris-countdown');
    const bannerEl = container.querySelector('#qris-status-banner');
    const softEnd = Number(order.soft_expires_at || (Math.floor(Date.now() / 1000) + 90));

    qrisTimerId = setInterval(() => {
      const rem = Math.max(0, softEnd - Math.floor(Date.now() / 1000));
      const m = String(Math.floor(rem / 60)).padStart(2, '0');
      const s = String(rem % 60).padStart(2, '0');
      if (countdownEl) countdownEl.textContent = `${m}:${s}`;
      if (rem <= 0) {
        if (qrisTimerId) { clearInterval(qrisTimerId); qrisTimerId = null; }
        if (bannerEl) bannerEl.textContent = 'Waktu pembayaran habis. Sistem sedang memastikan status akhir sebelum melepaskan slot.';
      }
    }, 500);

    async function checkStatusOnce(manual = false) {
      if (window.__ACTIVE_ORDER_ID !== order.order_id) { stopPayTimers(); return; }
      try {
        const stRes = await request(`/api/orders/${encodeURIComponent(order.order_id)}`);
        const ord = stRes.order;
        if (!ord) return;
        if (ord.status !== 'WAITING_PAYMENT') {
          stopPayTimers();
          if (window.WalletUI?.refreshMe) window.WalletUI.refreshMe();
          window.AlcstaApp?.refreshSlotPill?.();
          await renderPayView(container, order.order_id, { ...ord, can_review: !!stRes.can_review });
          return;
        }
        if (manual) toast('Pembayaran belum terdeteksi. Silakan tunggu beberapa detik setelah transfer.', 'info');
      } catch (err) {
        if (manual) toast(err.message, 'error');
      }
    }

    container.querySelector('#pay-check-btn')?.addEventListener('click', () => checkStatusOnce(true));
    window.__QRIS_POLL_ID = setInterval(() => {
      if (document.visibilityState === 'visible') checkStatusOnce(false);
    }, 4500);

    container.querySelector('#qris-cancel-btn')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = 'Membatalkan...';
      try {
        await request(`/api/orders/${encodeURIComponent(order.order_id)}/cancel`, { method: 'POST' });
        stopPayTimers();
        window.AlcstaApp?.refreshSlotPill?.();
        toast('Tagihan dibatalkan dan slot pembayaran langsung dilepaskan.', 'success');
        await renderPayView(container, order.order_id, null);
      } catch (err) {
        toast(err.message, 'error');
        btn.disabled = false;
        btn.innerHTML = `${Icons.svg('close')} Batalkan Pesanan`;
      }
    });

    const simBtn = container.querySelector('#qris-sim-pay-btn');
    if (simBtn) {
      simBtn.addEventListener('click', async () => {
        simBtn.disabled = true;
        try {
          await request(`/api/orders/${encodeURIComponent(order.order_id)}/simulate-pay`, { method: 'POST' });
          stopPayTimers();
          if (window.WalletUI?.refreshMe) window.WalletUI.refreshMe();
          await renderPayView(container, order.order_id, null);
        } catch (err) {
          toast(err.message, 'error');
          simBtn.disabled = false;
        }
      });
    }
  }

  function renderReviewsListHtml(reviews) {
    if (!reviews || !reviews.length) {
      return `<div class="glass-soft text-sm muted" style="padding:14px">Belum ada ulasan untuk filter bintang ini.</div>`;
    }
    return reviews.map((rv) => `
      <div class="glass-soft review-item">
        <div class="flex items-center justify-between gap-2 wrap" style="margin-bottom:4px">
          <div class="flex items-center gap-2 wrap">
            <strong class="text-sm">${esc(rv.reviewer_name)}</strong>
            ${rv.verified_purchase ? `<span class="pill-badge badge-live">${Icons.svg('shieldCheck')} Pembeli Terverifikasi</span>` : ''}
          </div>
          <span class="text-xs muted tabular">${esc((rv.created_at || '').slice(0, 10))}</span>
        </div>
        <div style="margin-bottom:6px">${Icons.starRow(rv.rating, 13)}</div>
        <p class="text-sm" style="color:var(--text-muted)">${esc(rv.review_text || 'Pembeli tidak menuliskan ulasan teks.')}</p>
        ${rv.critique_text ? `<div class="text-xs muted" style="margin-top:6px">Catatan masukan: ${esc(rv.critique_text)}</div>` : ''}
        ${rv.admin_reply ? `
          <div class="review-reply">
            <strong class="text-xs" style="color:var(--cyan)">Tim AlcstaMall</strong>
            <div class="text-xs" style="margin-top:2px">${esc(rv.admin_reply)}</div>
          </div>
        ` : ''}
      </div>
    `).join('');
  }

  function renderDistributionBars(summary) {
    const dist = summary?.distribution || {};
    const total = Math.max(1, Number(summary?.review_count || 0));
    return [5, 4, 3, 2, 1].map((star) => {
      const cnt = Number(dist[String(star)] || 0);
      const pct = Math.round((cnt / total) * 100);
      return `
        <div class="dist-row">
          <span class="text-xs tabular dist-star">${star}</span>
          <div class="dist-bar-bg"><div class="dist-bar-fill" style="width:${pct}%"></div></div>
          <span class="text-xs muted tabular dist-cnt">${cnt}</span>
        </div>
      `;
    }).join('');
  }

  async function openProductDetailModal(productId) {
    let dlg = document.getElementById('product-detail-dialog');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'product-detail-dialog';
      dlg.className = 'glass-dialog detail-dialog';
      document.body.appendChild(dlg);
      bindDialogLightDismiss(dlg);
    }

    dlg.innerHTML = `<div style="padding:28px;text-align:center" class="muted">Memuat detail produk...</div>`;
    openDialog(dlg);

    let detail;
    try {
      detail = await request(`/api/products/${encodeURIComponent(productId)}`);
    } catch (err) {
      dlg.innerHTML = `<div class="card-danger" style="padding:20px;border-radius:14px">${esc(err.message)}</div>`;
      return;
    }

    const p = detail.product;
    const summary = detail.rating_summary || { avg_rating: 0, review_count: 0, distribution: {} };
    const reviews = detail.reviews || [];
    const bal = window.__ALCSTA_USER?.alcsta_balance ?? 0;
    const isLoggedIn = !!window.__ALCSTA_USER;
    const ownerHandle = String(p.owner_contact_username || 'CeXenon').replace(/^@/, '');
    const isManual = p.fulfillment_type === 'manual_owner';
    const isOutStock = p.fulfillment_type === 'custom_stock' && Number(p.stock_available ?? 0) <= 0;
    const routeToOwner = isManual || isOutStock;

    const instrLines = String(p.instructions || '')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const actionHtml = routeToOwner
      ? `
        <div class="glass-soft" style="padding:16px;display:grid;gap:12px">
          <div class="flex items-center justify-between gap-2 wrap">
            <strong class="text-sm">${isOutStock ? 'Persediaan Lokal Habis' : 'Pemesanan Melalui Pemilik Resmi'}</strong>
            <span class="pill-badge badge-owner">@${esc(ownerHandle)}</span>
          </div>
          <div>
            <label class="field-label">Username Telegram Tujuan (opsional)</label>
            <input id="owner-target-input" class="input" placeholder="Contoh: @username_anda">
          </div>
          <div>
            <label class="field-label">Catatan / Jumlah Pesanan (opsional)</label>
            <input id="owner-note-input" class="input" placeholder="Contoh: jumlah atau permintaan khusus">
          </div>
          <a id="owner-tg-btn" class="btn btn-primary w-full" href="https://t.me/${encodeURIComponent(ownerHandle)}" target="_blank" rel="noopener">
            ${Icons.svg('send')} Pesan via Telegram (@${esc(ownerHandle)}) ${Icons.svg('arrowUpRight')}
          </a>
          <p class="text-xs muted">Produk ini diproses langsung oleh pemilik resmi AlcstaMall (@${esc(ownerHandle)}) karena tidak tersedia pada stok otomatis.</p>
        </div>
      `
      : `
        <form id="detail-order-form" class="glass-soft" style="padding:16px;display:grid;gap:12px">
          <div>
            <label class="field-label">${esc(p.target_label || 'Data Tujuan Pesanan')}</label>
            <input name="target_input" class="input" type="${esc(p.target_input_type || 'text')}" placeholder="Masukkan data tujuan yang valid" required>
          </div>
          <div>
            <label class="field-label">Metode Pembayaran</label>
            <div style="display:grid;gap:8px">
              <label class="radio-card">
                <span class="flex items-center gap-2 text-sm">
                  <input type="radio" name="payment_method" value="qris2" checked>
                  QRIS Otomatis (Slot 1/2 Overflow)
                </span>
                <span class="pill-badge badge-instant">Otomatis</span>
              </label>
              <label class="radio-card" style="opacity:${isLoggedIn ? '1' : '0.6'};cursor:${isLoggedIn ? 'pointer' : 'not-allowed'}">
                <span class="flex items-center gap-2 text-sm">
                  <input type="radio" name="payment_method" value="alcsta" ${isLoggedIn ? '' : 'disabled'}>
                  Saldo Alcsta ${isLoggedIn ? `(${formatRp(bal)})` : '(Masuk terlebih dahulu)'}
                </span>
                <span class="pill-badge">0 Biaya</span>
              </label>
            </div>
          </div>
          <button class="btn btn-primary w-full" type="submit" id="detail-order-submit">
            Lanjutkan Pembayaran ${Icons.svg('arrowRight')}
          </button>
        </form>
      `;

    dlg.innerHTML = `
      <div class="flex items-center justify-between gap-2" style="margin-bottom:14px">
        <div class="flex items-center gap-2 wrap">
          <span class="pill-badge">${esc(p.main_group)}</span>
          <span class="pill-badge">${esc(p.sub_category)}</span>
          ${fulfillmentBadgeHtml(p)}
        </div>
        <div class="flex items-center gap-2">
          <button class="btn btn-sm" id="pdet-share-btn" type="button" title="Salin tautan produk">${Icons.svg('share')} Salin Link</button>
          <button class="btn btn-icon btn-sm" id="pdet-close" aria-label="Tutup">${Icons.svg('close')}</button>
        </div>
      </div>

      <div class="detail-top-grid">
        <div class="detail-thumb-box">
          ${renderProductThumb(p, 'detail-thumb')}
        </div>
        <div style="display:grid;gap:8px;align-content:start">
          <h2 style="font-size:1.3rem;font-weight:800;line-height:1.25">${esc(p.name)}</h2>
          <div class="flex items-center gap-3 wrap text-xs muted">
            <span class="flex items-center gap-2 tabular">${Icons.starRow(summary.avg_rating, 14)} <strong style="color:var(--text-main)">${Number(summary.avg_rating || 0).toFixed(1)}</strong> (${Number(summary.review_count || 0).toLocaleString('id-ID')} ulasan)</span>
            <span class="tabular">${Number(p.sold_count || 0).toLocaleString('id-ID')} terjual</span>
          </div>
          <div class="tabular" style="font-size:1.5rem;font-weight:800;color:var(--emerald)">
            ${p.pricing_mode === 'custom_quote' || p.sell_price <= 0 ? 'Cek Rate via Owner' : formatRp(p.sell_price)}
          </div>
          ${p.flash_strike_price ? `<div class="strike tabular">${formatRp(p.flash_strike_price)}</div>` : ''}
        </div>
      </div>

      <div class="detail-sections">
        ${actionHtml}

        <div class="glass-soft" style="padding:16px">
          <h4 class="detail-sec-title">Deskripsi Produk</h4>
          <p class="text-sm" style="color:var(--text-muted);line-height:1.65">${esc(p.description || 'Produk digital berkualitas dengan dukungan layanan resmi AlcstaMall.')}</p>
        </div>

        <div class="glass-soft" style="padding:16px">
          <h4 class="detail-sec-title">Petunjuk Transaksi</h4>
          <div class="instr-list">
            ${instrLines.map((ln) => `<div class="text-sm" style="color:var(--text-muted)">${esc(ln)}</div>`).join('')}
          </div>
        </div>

        <div class="glass-soft" style="padding:16px">
          <div class="flex items-center justify-between gap-2 wrap" style="margin-bottom:12px">
            <h4 class="detail-sec-title" style="margin:0">Ulasan Pembeli Terverifikasi</h4>
            <span class="text-xs muted tabular">${Number(summary.review_count || 0).toLocaleString('id-ID')} total ulasan</span>
          </div>

          <div class="rating-overview">
            <div class="rating-big">
              <div class="tabular" style="font-size:2.1rem;font-weight:800;line-height:1">${Number(summary.avg_rating || 0).toFixed(1)}</div>
              <div class="text-xs muted" style="margin:4px 0">dari 5,0</div>
              ${Icons.starRow(summary.avg_rating, 14)}
            </div>
            <div class="dist-wrap">${renderDistributionBars(summary)}</div>
          </div>

          <div class="chips-row" style="margin:12px 0">
            ${['all', '5', '4', '3', '2', '1'].map((st) => `
              <button type="button" class="chip ${st === 'all' ? 'active' : ''}" data-rev-star="${st}">${st === 'all' ? 'Semua' : st + ' Bintang'}</button>
            `).join('')}
          </div>

          <div id="pdet-reviews-list" style="display:grid;gap:10px">
            ${renderReviewsListHtml(reviews)}
          </div>
        </div>
      </div>
    `;

    const shareUrl = `https://alcstamall.my.id/#product=${encodeURIComponent(p.id)}`;
    try {
      if (window.location.hash !== `#product=${encodeURIComponent(p.id)}`) {
        history.replaceState(null, '', `#product=${encodeURIComponent(p.id)}`);
      }
    } catch {}
    dlg.onclose = () => {
      try {
        if (window.location.hash.startsWith('#product=')) {
          history.replaceState(null, '', '#mall');
        }
      } catch {}
    };
    dlg.querySelector('#pdet-share-btn')?.addEventListener('click', async () => {
      try {
        if (navigator.share) {
          await navigator.share({ title: `${p.name} - AlcstaMall`, url: shareUrl });
          return;
        }
      } catch {}
      try {
        await navigator.clipboard.writeText(shareUrl);
        toast('Tautan produk berhasil disalin.', 'success');
      } catch {
        window.prompt('Salin tautan produk ini:', shareUrl);
      }
    });
    dlg.querySelector('#pdet-close')?.addEventListener('click', () => closeDialog(dlg));

    if (routeToOwner) {
      const targetIn = dlg.querySelector('#owner-target-input');
      const noteIn = dlg.querySelector('#owner-note-input');
      const tgBtn = dlg.querySelector('#owner-tg-btn');
      const updateLink = () => {
        const tgt = String(targetIn?.value || '').trim();
        const note = String(noteIn?.value || '').trim();
        const msg = isOutStock
          ? `Halo Admin AlcstaMall, saya ingin menanyakan ketersediaan stok produk: ${p.name}.${tgt ? ' Target/Username: ' + tgt + '.' : ''}${note ? ' Catatan: ' + note + '.' : ''}`
          : `Halo @${ownerHandle}, saya ingin memesan ${p.name} melalui AlcstaMall.${tgt ? ' Target/Username: ' + tgt + '.' : ''}${note ? ' Catatan: ' + note + '.' : ''}`;
        tgBtn.href = `https://t.me/${encodeURIComponent(ownerHandle)}?text=${encodeURIComponent(msg)}`;
      };
      targetIn?.addEventListener('input', updateLink);
      noteIn?.addEventListener('input', updateLink);
      updateLink();
    } else {
      const form = dlg.querySelector('#detail-order-form');
      form?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const btn = dlg.querySelector('#detail-order-submit');
        btn.disabled = true;
        try {
          const targetVal = String(fd.get('target_input') || '').trim();
          const methodVal = String(fd.get('payment_method') || 'qris2');
          const res = await request('/api/orders', {
            method: 'POST',
            body: JSON.stringify({
              product_id: p.id,
              target_input: targetVal,
              payment_method: methodVal
            })
          });
          closeDialog(dlg);
          if (methodVal === 'qris2') {
            openPaymentRoom({ ...res, target_input: targetVal });
          } else {
            toast(`Pesanan ${res.order_id} berstatus ${res.status}.`, res.ok ? 'success' : 'error');
            if (window.WalletUI?.refreshMe) window.WalletUI.refreshMe();
            if (res.ok && res.status === 'SUCCESS') {
              window.AlcstaApp?.setTab('orders');
            }
          }
        } catch (err) {
          toast(err.message, 'error');
          btn.disabled = false;
        }
      });
    }

    dlg.querySelectorAll('[data-rev-star]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        dlg.querySelectorAll('[data-rev-star]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        try {
          const rr = await request(`/api/products/${encodeURIComponent(p.id)}/reviews?star=${btn.dataset.revStar}&limit=10`);
          const box = dlg.querySelector('#pdet-reviews-list');
          if (box) box.innerHTML = renderReviewsListHtml(rr.reviews || []);
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
  }

  function paintView() {
    if (!rootContainer) return;
    const userBal = window.__ALCSTA_USER?.alcsta_balance ?? 0;
    const flashItem = items.find((p) => p.is_flash_sale) || items[0];
    const activeGroupObj = categoriesData.find((g) => g.group === activeGroup);
    const subCats = activeGroupObj ? (activeGroupObj.sub_categories || []) : [];

    rootContainer.innerHTML = `
      <section class="bento-hero">
        <div class="glass hero-card">
          <div>
            <span class="pill-badge badge-live" style="margin-bottom:14px"><span class="live-dot"></span> Proses Otomatis 24 Jam</span>
            <h1 class="hero-title">Top Up &amp; Produk Digital Langsung Masuk</h1>
            <p class="text-sm muted" style="max-width:50ch;line-height:1.58">
              Saldo E-Wallet, voucher game, pulsa, token PLN, dan aplikasi premium diproses otomatis lewat QRIS atau Saldo Alcsta. Butuh Telegram Stars, Premium, atau pesanan khusus? Langsung chat <strong>@CeXenon</strong>.
            </p>
          </div>
          <div class="flex gap-2 wrap" style="margin-top:18px">
            <button class="btn btn-primary" data-go-tab="wtb">Buka Pasar WTB ${Icons.svg('arrowRight')}</button>
            <button class="btn" data-go-tab="blacklist">${Icons.svg('shieldCheck')} Cek Daftar Hitam</button>
          </div>
        </div>

        <div class="hero-side">
          <div class="glass side-card">
            <div>
              <div class="text-xs muted">Dompet Saldo Alcsta</div>
              <div class="stat-val tabular" style="font-size:1.38rem">${formatRp(userBal)}</div>
              <div class="text-xs muted">1 Alcsta = Rp 1 (Pengembalian otomatis)</div>
            </div>
            <button class="btn btn-primary btn-sm" data-go-tab="wallet">${Icons.svg('wallet')} Dompet</button>
          </div>

          ${flashItem ? `
          <div class="glass side-card" style="cursor:pointer" data-product-id="${esc(flashItem.id)}">
            <div style="min-width:0">
              <span class="pill-badge badge-warning" style="margin-bottom:6px">${Icons.svg('bolt')} Produk Pilihan</span>
              <div class="prod-name" style="font-size:0.9rem">${esc(flashItem.name)}</div>
              <div class="flex items-center gap-2" style="margin-top:4px">
                <strong class="tabular">${flashItem.sell_price > 0 ? formatRp(flashItem.sell_price) : 'Hubungi Owner'}</strong>
              </div>
            </div>
            <span class="btn btn-icon btn-sm">${Icons.svg('arrowRight')}</span>
          </div>` : ''}
        </div>
      </section>

      <div class="catalog-filter-panel glass-soft">
        <div class="chips-row">
          <button class="chip ${activeGroup === 'Semua' ? 'active' : ''}" data-mall-group="Semua">Semua (${totalCatalogCount.toLocaleString('id-ID')})</button>
          ${categoriesData.map((g) => `
            <button class="chip ${activeGroup === g.group ? 'active' : ''}" data-mall-group="${esc(g.group)}">${esc(g.group)} (${Number(g.count || 0).toLocaleString('id-ID')})</button>
          `).join('')}
        </div>

        ${subCats.length ? `
          <div class="chips-row sub-chips-row">
            <button class="chip chip-sub ${activeSub === 'Semua' ? 'active' : ''}" data-mall-sub="Semua">Semua ${esc(activeGroup)}</button>
            ${subCats.map((sc) => `
              <button class="chip chip-sub ${activeSub === sc.name ? 'active' : ''}" data-mall-sub="${esc(sc.name)}">${esc(sc.name)} (${sc.count})</button>
            `).join('')}
          </div>
        ` : ''}

        <div class="flex items-center justify-between gap-2 wrap" style="padding-top:6px;border-top:1px solid rgba(255,255,255,0.07)">
          <div class="chips-row">
            ${FULFILL_CHIPS.map((fc) => `
              <button class="chip chip-sm ${activeFulfill === fc.key ? 'active' : ''}" data-mall-fulfill="${fc.key}">${fc.label}</button>
            `).join('')}
          </div>
          <div class="flex items-center gap-2">
            <select id="mall-sort-select" class="select select-sm" aria-label="Urutkan produk">
              <option value="popular" ${activeSort === 'popular' ? 'selected' : ''}>Terpopuler</option>
              <option value="price_asc" ${activeSort === 'price_asc' ? 'selected' : ''}>Harga Terendah</option>
              <option value="price_desc" ${activeSort === 'price_desc' ? 'selected' : ''}>Harga Tertinggi</option>
            </select>
            <span class="text-xs muted tabular">${totalMatching.toLocaleString('id-ID')} produk</span>
          </div>
        </div>
      </div>

      <section class="products-grid">
        ${items.length ? items.map(renderProductCard).join('') : `<div class="glass text-sm muted" style="padding:24px;grid-column:1/-1;text-align:center">Produk tidak ditemukan untuk penyaringan saat ini.</div>`}
      </section>

      ${currentPage < totalPages ? `
        <div style="text-align:center;margin-top:20px">
          <button id="mall-load-more" class="btn btn-primary">Muat Lebih Banyak (${items.length} dari ${totalMatching.toLocaleString('id-ID')})</button>
        </div>
      ` : ''}
    `;

    rootContainer.querySelectorAll('[data-mall-group]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        activeGroup = btn.dataset.mallGroup;
        activeSub = 'Semua';
        currentPage = 1;
        await loadProductsPage(false);
        paintView();
      });
    });

    rootContainer.querySelectorAll('[data-mall-sub]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        activeSub = btn.dataset.mallSub;
        currentPage = 1;
        await loadProductsPage(false);
        paintView();
      });
    });

    rootContainer.querySelectorAll('[data-mall-fulfill]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        activeFulfill = btn.dataset.mallFulfill;
        currentPage = 1;
        await loadProductsPage(false);
        paintView();
      });
    });

    rootContainer.querySelector('#mall-sort-select')?.addEventListener('change', async (e) => {
      activeSort = e.target.value;
      currentPage = 1;
      await loadProductsPage(false);
      paintView();
    });

    rootContainer.querySelector('#mall-load-more')?.addEventListener('click', async (e) => {
      e.target.disabled = true;
      currentPage += 1;
      await loadProductsPage(true);
      paintView();
    });

    rootContainer.querySelectorAll('[data-go-tab]').forEach((btn) => {
      btn.addEventListener('click', () => window.AlcstaApp?.setTab(btn.dataset.goTab));
    });

    rootContainer.querySelectorAll('[data-product-id]').forEach((card) => {
      card.addEventListener('click', () => openProductDetailModal(card.dataset.productId));
    });
  }

  async function renderMallView(container) {
    rootContainer = container;
    container.innerHTML = `<div class="glass" style="padding:24px">Memuat katalog AlcstaMall...</div>`;
    try {
      currentPage = 1;
      await Promise.all([loadCategories(), loadProductsPage(false)]);
      paintView();
    } catch (err) {
      container.innerHTML = `<div class="glass card-danger" style="padding:24px">Gagal memuat katalog: ${esc(err.message)}</div>`;
    }
  }

  window.MallUI = {
    renderMallView,
    renderPayView,
    openPaymentRoom,
    openProductDetailModal,
    buildReviewFormHtml,
    bindReviewForm,
    setSearch(q) { searchQuery = String(q || '').trim().toLowerCase(); }
  };
})();
