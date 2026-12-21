// AlcstaMall — Blacklist Checker, Appeal Form & Cap Merah (!) Security Modal
(function () {
  const { esc, request, openDialog, closeDialog, bindDialogLightDismiss, toast } = window.AlcstaAPI;

  function renderAuthorDot(blacklist) {
    if (!blacklist || blacklist.severity === 'clean') return '';
    const isDanger = blacklist.severity === 'danger';
    const title = isDanger
      ? `Tercatat di Pantau Penipu (${blacklist.report_count} laporan)`
      : `Perlu cek riwayat username (${blacklist.report_count} laporan)`;
    const bg = isDanger ? '#ef4444' : '#f59e0b';
    return `<span class="bl-author-dot" style="background:${bg}" title="${esc(title)}">${Icons.svg('bang')}</span>`;
  }

  function renderOfferWarningBanner(blacklist) {
    if (!blacklist || blacklist.severity === 'clean') return '';
    const isDanger = blacklist.severity === 'danger';
    const cls = isDanger ? 'badge-danger' : 'badge-warning';
    const label = isDanger ? 'TERCATAT DI PANTAU PENIPU' : 'CEK RIWAYAT USERNAME';
    const wallets = [...(blacklist.wallets || []), ...(blacklist.ton_wallets || [])].slice(0, 3);
    const krono = (blacklist.kronologi_urls || [])[0] || '';

    return `
      <div class="flex items-center justify-between gap-2 wrap" style="margin-bottom:4px">
        <div class="flex items-center gap-2 wrap">
          <span class="pill-badge ${cls}">${Icons.svg('alert')} ${label}</span>
          <span class="pill-badge tabular">${esc(blacklist.report_count)} laporan</span>
          ${(blacklist.matched_on || []).map((m) => `<span class="pill-badge">${esc(m)}</span>`).join('')}
        </div>
        ${krono ? `<a class="btn btn-sm ${isDanger ? 'btn-danger-solid' : 'btn-amber'}" href="${esc(krono)}" target="_blank" rel="noopener">Kronologi ${Icons.svg('arrowUpRight')}</a>` : ''}
      </div>
      ${wallets.length ? `<div class="text-xs muted tabular">Wallet terdeteksi: ${wallets.map(esc).join(' | ')}</div>` : ''}
    `;
  }

  function showSafetyConfirmModal(offer) {
    let dlg = document.getElementById('safety-confirm-dialog');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'safety-confirm-dialog';
      dlg.className = 'glass-dialog dialog-danger';
      document.body.appendChild(dlg);
      bindDialogLightDismiss(dlg);
    }
    const bl = offer.blacklist || {};
    const handle = String(offer.contact_handle || '').replace(/^@/, '');
    const tgLink = `https://t.me/${encodeURIComponent(handle)}`;
    const krono = (bl.kronologi_urls || [])[0] || '';
    const wallets = [...(bl.wallets || []), ...(bl.ton_wallets || [])];

    dlg.innerHTML = `
      <div class="flex items-center justify-between gap-3" style="margin-bottom:14px">
        <div class="flex items-center gap-2">
          <span class="pill-badge badge-danger">${Icons.svg('alert')} PERINGATAN KEAMANAN</span>
        </div>
        <button class="btn btn-icon btn-sm" data-close-safety aria-label="Tutup">${Icons.svg('close')}</button>
      </div>
      <h3 style="font-size:1.15rem;margin-bottom:8px">Akun @${esc(handle)} Tercatat di Pantau Penipu</h3>
      <p class="text-sm" style="color:#fecaca;margin-bottom:14px">
        Sistem mendeteksi kecocokan aktif pada basis data Pantau Penipu. Sangat disarankan membatalkan transaksi atau wajib menggunakan Rekber resmi.
      </p>
      <div class="glass-soft" style="padding:12px;margin-bottom:16px;border-color:rgba(239,68,68,0.45)">
        <div class="text-sm tabular"><strong>ID Telegram:</strong> ${esc(offer.seller_tg_id || '-')}</div>
        <div class="text-sm tabular"><strong>Jumlah Laporan:</strong> ${esc(bl.report_count || 0)} kasus aktif</div>
        <div class="text-sm"><strong>Cocok Pada:</strong> ${esc((bl.matched_on || []).join(', ') || '-')}</div>
        ${wallets.length ? `<div class="text-xs tabular" style="margin-top:6px;word-break:break-all"><strong>Wallet/TON:</strong> ${wallets.map(esc).join(', ')}</div>` : ''}
      </div>
      <div class="flex items-center justify-between gap-2 wrap">
        <div class="flex gap-2">
          <button class="btn" data-close-safety>Batal (Aman)</button>
          ${krono ? `<a class="btn btn-danger-solid" href="${esc(krono)}" target="_blank" rel="noopener">Lihat Kronologi ${Icons.svg('arrowUpRight')}</a>` : ''}
        </div>
        <a class="btn btn-danger" href="${esc(tgLink)}" target="_blank" rel="noopener" data-close-safety>Saya Sadar Risiko & Lanjut Chat</a>
      </div>
    `;
    dlg.querySelectorAll('[data-close-safety]').forEach((b) => {
      b.addEventListener('click', () => closeDialog(dlg));
    });
    openDialog(dlg);
  }

  async function renderBlacklistView(container, initialQuery = '') {
    container.innerHTML = `
      <div class="grid-2" style="align-items:start">
        <div class="glass" style="padding:22px">
          <div class="flex items-center gap-2" style="margin-bottom:8px">
            <span class="pill-badge badge-live">${Icons.svg('shieldCheck')} O(1) In-Memory Index</span>
          </div>
          <h2 style="font-size:1.35rem;font-weight:800;margin-bottom:6px">Cek Riwayat Blacklist</h2>
          <p class="text-sm muted" style="margin-bottom:16px">
            Masukkan ID Telegram numerik, @username, nomor e-wallet (08...), rekening bank, atau alamat dompet TON (UQ/EQ 48 karakter).
          </p>
          <form id="bl-check-form" class="flex gap-2" style="margin-bottom:16px">
            <input id="bl-check-input" class="input tabular" placeholder="Contoh: 9115500872, @ekcils, atau 0812..." value="${esc(initialQuery)}" required>
            <button class="btn btn-primary" type="submit">${Icons.svg('search')} Cek</button>
          </form>
          <div id="bl-result-box"></div>
        </div>

        <div class="glass" style="padding:22px">
          <h3 style="font-size:1.1rem;font-weight:800;margin-bottom:6px">Ajukan Banding / Klarifikasi</h3>
          <p class="text-sm muted" style="margin-bottom:14px">
            Merasa sudah menyelesaikan masalah atau salah sasaran? Kirim bukti klarifikasi untuk ditinjau admin.
          </p>
          <form id="bl-appeal-form" style="display:grid;gap:12px">
            <div>
              <label class="field-label">ID / @Username / Wallet Terkait</label>
              <input name="query_identifier" class="input" placeholder="Contoh: @username atau 9115500872" required>
            </div>
            <div class="grid-2" style="gap:10px">
              <div>
                <label class="field-label">Nama Pengaju</label>
                <input name="applicant_name" class="input" placeholder="Nama lengkap / alias" required>
              </div>
              <div>
                <label class="field-label">Kontak Telegram</label>
                <input name="applicant_contact" class="input" placeholder="@username anda" required>
              </div>
            </div>
            <div>
              <label class="field-label">Tautan Bukti Klarifikasi (https://t.me/...)</label>
              <input name="proof_url" class="input" type="url" placeholder="https://t.me/..." required>
            </div>
            <div>
              <label class="field-label">Penjelasan Singkat</label>
              <textarea name="reason" class="textarea" placeholder="Jelaskan status penyelesaian atau bukti kepemilikan baru..." required></textarea>
            </div>
            <button class="btn btn-primary" type="submit">${Icons.svg('send')} Kirim Banding</button>
          </form>
        </div>
      </div>
    `;

    const form = container.querySelector('#bl-check-form');
    const input = container.querySelector('#bl-check-input');
    const resultBox = container.querySelector('#bl-result-box');

    async function doCheck(q) {
      if (!q.trim()) return;
      resultBox.innerHTML = `<div class="glass-soft text-sm muted" style="padding:14px">Memeriksa basis data...</div>`;
      try {
        const res = await request(`/api/blacklist/check?q=${encodeURIComponent(q.trim())}`);
        if (res.severity === 'clean') {
          resultBox.innerHTML = `
            <div class="glass-soft" style="padding:16px;border-color:rgba(52,211,153,0.42)">
              <div class="flex items-center gap-2" style="margin-bottom:6px">
                <span class="pill-badge badge-live">${Icons.svg('shieldCheck')} BERSIH</span>
                <span class="text-xs muted tabular">${esc(res.index_stats?.active_cases || 0)} kasus aktif terindeks</span>
              </div>
              <div class="text-sm">Tidak ditemukan catatan aktif untuk <strong>${esc(res.query)}</strong>. Tetap gunakan Rekber resmi untuk transaksi bernilai besar.</div>
            </div>
          `;
        } else {
          const isDanger = res.severity === 'danger';
          const kronoLinks = (res.kronologi_urls || []).map(
            (u) => `<a class="btn btn-sm ${isDanger ? 'btn-danger-solid' : 'btn-amber'}" href="${esc(u)}" target="_blank" rel="noopener">Kronologi ${Icons.svg('arrowUpRight')}</a>`
          ).join(' ');
          resultBox.innerHTML = `
            <div class="glass-soft ${isDanger ? 'card-danger' : 'card-warning'}" style="padding:16px;display:grid;gap:10px">
              <div class="flex items-center justify-between gap-2 wrap">
                <span class="pill-badge ${isDanger ? 'badge-danger' : 'badge-warning'}">${Icons.svg('alert')} ${isDanger ? 'BAHAYA — HARD MATCH' : 'PERINGATAN — USERNAME MATCH'}</span>
                <span class="pill-badge tabular">${esc(res.report_count)} laporan</span>
              </div>
              <div class="text-sm"><strong>Query:</strong> ${esc(res.query)}</div>
              <div class="text-sm"><strong>Cocok pada:</strong> ${esc((res.matched_on || []).join(', '))}</div>
              ${(res.wallets || []).length ? `<div class="text-xs tabular"><strong>Wallet:</strong> ${res.wallets.map(esc).join(' | ')}</div>` : ''}
              ${(res.ton_wallets || []).length ? `<div class="text-xs tabular" style="word-break:break-all"><strong>TON:</strong> ${res.ton_wallets.map(esc).join(' | ')}</div>` : ''}
              ${(res.wallet_raws || []).length ? `<div class="text-xs muted"><strong>Catatan:</strong> ${esc(res.wallet_raws[0])}</div>` : ''}
              <div class="flex gap-2 wrap" style="margin-top:4px">${kronoLinks}</div>
            </div>
          `;
        }
      } catch (err) {
        resultBox.innerHTML = `<div class="glass-soft card-danger text-sm" style="padding:14px">${esc(err.message)}</div>`;
      }
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      doCheck(input.value);
    });

    if (initialQuery) doCheck(initialQuery);

    const appealForm = container.querySelector('#bl-appeal-form');
    appealForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(appealForm);
      try {
        const res = await request('/api/blacklist/appeal', {
          method: 'POST',
          body: JSON.stringify(Object.fromEntries(fd.entries()))
        });
        toast(`Banding terkirim (ID #${res.appeal_id}).`, 'success');
        appealForm.reset();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  window.BlacklistUI = {
    renderAuthorDot,
    renderOfferWarningBanner,
    showSafetyConfirmModal,
    renderBlacklistView
  };
})();
