// AlcstaMall — Admin Panel Dashboard (Reconciliation, Presence, Catalog Sync, Reviews, 2-Slot, Withdraws, Stock)
(function () {
  const { esc, formatRp, request, toast } = window.AlcstaAPI;

  function getAdminToken() {
    try { return sessionStorage.getItem('alcsta_admin_token') || ''; } catch { return ''; }
  }
  function setAdminToken(t) {
    try {
      if (t) sessionStorage.setItem('alcsta_admin_token', t);
      else sessionStorage.removeItem('alcsta_admin_token');
    } catch {}
  }

  async function adminReq(path, opts = {}) {
    const tok = getAdminToken();
    const headers = Object.assign({ 'X-Admin-Token': tok }, opts.headers || {});
    return request(path, { ...opts, headers });
  }

  function renderLogin(root) {
    root.innerHTML = `
      <div class="glass" style="max-width:440px;margin:70px auto;padding:28px">
        <div class="flex items-center gap-2" style="margin-bottom:10px">
          ${Icons.brandImg(28)}
          <h1 style="font-size:1.25rem;font-weight:800">Panel Admin AlcstaMall</h1>
        </div>
        <p class="text-sm muted" style="margin-bottom:16px">Masukkan ADMIN_TOKEN untuk mengelola katalog, kehadiran daring, ulasan pembeli, slot KioPay, dan moderasi daftar hitam.</p>
        <form id="admin-login-form" style="display:grid;gap:12px">
          <div>
            <label class="field-label">ADMIN_TOKEN</label>
            <input name="token" type="password" class="input" placeholder="Token rahasia administrator" required>
          </div>
          <button class="btn btn-primary w-full" type="submit">Masuk Panel Admin</button>
        </form>
      </div>
    `;
    root.querySelector('#admin-login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const tok = new FormData(e.currentTarget).get('token');
      setAdminToken(String(tok || '').trim());
      try {
        await renderDashboard(root);
      } catch (err) {
        setAdminToken('');
        toast(err.message, 'error');
        renderLogin(root);
      }
    });
  }

  async function renderDashboard(root) {
    const [recRes, wdRes, revRes, appRes, mkRes, ordRes, presRes, prodRevRes] = await Promise.all([
      adminReq('/api/admin/reconcile'),
      adminReq('/api/admin/withdrawals'),
      adminReq('/api/admin/blacklist/reviews'),
      adminReq('/api/admin/blacklist/appeals'),
      adminReq('/api/admin/markups'),
      adminReq('/api/admin/orders'),
      adminReq('/api/admin/presence'),
      adminReq('/api/admin/reviews?limit=30')
    ]);

    const r = recRes.reconcile;
    const s = recRes.settings || {};
    const c = recRes.counters || {};
    const pr = presRes.presence || {};

    root.innerHTML = `
      <div class="flex items-center justify-between gap-3 wrap" style="margin-bottom:18px">
        <div class="flex items-center gap-3">
          ${Icons.brandImg(30)}
          <div>
            <h1 style="font-size:1.35rem;font-weight:800">Panel Admin AlcstaMall</h1>
            <div class="text-xs muted">
              Mode: <strong>${recRes.dry_run ? 'DRY-RUN SIMULASI' : 'LIVE PRODUKSI'}</strong> |
              Executor: <strong>${s.kico_executor_url ? 'Split (Aktif)' : 'Langsung'}</strong> |
              DB: <strong>${esc(recRes.db_backend || 'neon')}</strong> |
              Produk Aktif: <strong>${esc(c.active_products || 0)}</strong> |
              Blacklist: ${esc(c.active_blacklist_cases || 0)} |
              Ulasan Riil: ${esc(c.total_product_reviews || 0)}
            </div>
          </div>
        </div>
        <div class="flex gap-2 wrap">
          <button id="adm-sync-catalog" class="btn btn-primary btn-sm">${Icons.svg('refresh')} Sinkronisasi Katalog KioPay</button>
          <button id="adm-refresh" class="btn btn-sm">${Icons.svg('refresh')} Muat Ulang</button>
          <a href="/" class="btn btn-sm">Ke Etalase</a>
          <button id="adm-logout" class="btn btn-danger btn-sm">${Icons.svg('logout')} Keluar</button>
        </div>
      </div>

      <div class="grid-3" style="margin-bottom:16px">
        <div class="glass stat-card">
          <div class="text-xs muted">Slot 1 (Primer)</div>
          <div class="stat-val tabular">${formatRp(r.slot_1_balance)}</div>
          <div class="flex items-center justify-between gap-2 wrap" style="margin-top:10px">
            <span class="pill-badge">${esc(r.slots?.[0]?.status || 'READY')}</span>
            <div class="flex gap-2">
              <button class="btn btn-sm" data-check-slot="1">Periksa Login</button>
              <button class="btn btn-sm" data-release-slot="1">Lepas</button>
            </div>
          </div>
        </div>
        <div class="glass stat-card">
          <div class="text-xs muted">Slot 2 (Overflow)</div>
          <div class="stat-val tabular">${formatRp(r.slot_2_balance)}</div>
          <div class="flex items-center justify-between gap-2 wrap" style="margin-top:10px">
            <span class="pill-badge">${esc(r.slots?.[1]?.status || 'READY')}</span>
            <div class="flex gap-2">
              <button class="btn btn-sm" data-check-slot="2">Periksa Login</button>
              <button class="btn btn-sm" data-release-slot="2">Lepas</button>
            </div>
          </div>
        </div>
        <div class="glass stat-card ${r.invariant_ok ? 'prism-active' : 'card-danger'}">
          <div class="text-xs muted">Invarian Saldo Gabungan vs Kewajiban</div>
          <div class="stat-val tabular">${formatRp(r.total_slot_balance)}</div>
          <div class="text-xs tabular" style="margin-top:6px">
            User Alcsta: ${formatRp(r.total_user_alcsta)} | Profit: ${formatRp(r.profit_pocket_balance)} |
            Selisih: <strong style="color:${r.invariant_ok ? 'var(--emerald)' : 'var(--danger)'}">${formatRp(r.surplus_or_deficit)}</strong>
          </div>
        </div>
      </div>

      <div class="glass" style="padding:18px;margin-bottom:16px">
        <div class="flex items-center justify-between gap-3 wrap" style="margin-bottom:12px">
          <h2 style="font-size:1.05rem;font-weight:800">Live Presence &amp; Pengumuman Atas</h2>
          <div class="flex gap-2 wrap text-xs tabular">
            <span class="pill-badge badge-live">Daring Asli: ${esc(pr.real_online ?? 0)}</span>
            <span class="pill-badge">Dummy Aktif: ${esc(pr.dummy_online ?? 0)}</span>
            <span class="pill-badge badge-cheapest">Tampil Publik: ${esc(pr.displayed_online ?? 0)}</span>
          </div>
        </div>
        <form id="adm-presence-form" style="display:grid;gap:10px">
          <div class="grid-2" style="gap:10px">
            <label class="switch-wrap">
              <input type="checkbox" name="dummy_enabled" ${pr.dummy_enabled ? 'checked' : ''}>
              Aktifkan Dummy Trafik Berbasis Jam WIB
            </label>
            <div>
              <label class="field-label">Pengali Trafik (0.1 - 5.0)</label>
              <input name="multiplier" type="number" step="0.1" min="0.1" max="5" class="input tabular" value="${esc(pr.multiplier ?? 1.0)}">
            </div>
          </div>
          <div>
            <label class="field-label">Teks Pengumuman Atas</label>
            <input name="announcement" class="input" maxlength="260" value="${esc(pr.announcement || '')}">
          </div>
          <div class="grid-2" style="gap:10px">
            <div><label class="field-label">Label Tombol Aksi</label><input name="announcement_cta" class="input" value="${esc(pr.announcement_cta || '')}"></div>
            <div><label class="field-label">Tautan Tujuan (#wallet, #wtb, atau URL)</label><input name="announcement_url" class="input" value="${esc(pr.announcement_url || '')}"></div>
          </div>
          <button class="btn btn-primary" type="submit">Simpan &amp; Siarkan Pengumuman</button>
        </form>
      </div>

      <div class="grid-2" style="margin-bottom:16px;align-items:start">
        <div class="glass" style="padding:18px">
          <div class="flex items-center justify-between" style="margin-bottom:10px">
            <h2 style="font-size:1.05rem;font-weight:800">Pengaturan Sistem &amp; Auto-Cashout DANA</h2>
            <button id="adm-trigger-cashout" class="btn btn-emerald btn-sm">Cairkan Profit</button>
          </div>
          <form id="adm-settings-form" style="display:grid;gap:10px">
            <label class="switch-wrap">
              <input type="checkbox" name="auto_cashout_enabled" ${s.auto_cashout_enabled === 'true' ? 'checked' : ''}>
              Aktifkan Auto-Cashout Profit
            </label>
            <div class="grid-2" style="gap:10px">
              <div><label class="field-label">Nomor DANA Tujuan</label><input name="auto_cashout_dana_number" class="input tabular" value="${esc(s.auto_cashout_dana_number)}"></div>
              <div><label class="field-label">Nominal DANA</label><input name="auto_cashout_nominal" class="input tabular" value="${esc(s.auto_cashout_nominal)}"></div>
            </div>
            <div class="grid-2" style="gap:10px">
              <div><label class="field-label">Modal KioPay</label><input name="auto_cashout_cost_modal" class="input tabular" value="${esc(s.auto_cashout_cost_modal)}"></div>
              <div><label class="field-label">Buffer Aman</label><input name="auto_cashout_buffer" class="input tabular" value="${esc(s.auto_cashout_buffer)}"></div>
            </div>
            <label class="switch-wrap">
              <input type="checkbox" name="maintenance_qris" ${s.maintenance_qris === 'true' ? 'checked' : ''}>
              Maintenance QRIS (Jeda TopUp)
            </label>
            <div style="border-top:1px solid rgba(255,255,255,0.08);padding-top:10px;display:grid;gap:8px">
              <label class="field-label">URL Executor KioPay (Split Execution / Tunnel)</label>
              <div class="flex gap-2 wrap">
                <input name="kico_executor_url" type="url" class="input" style="flex:1;min-width:220px" placeholder="https://contoh-tunnel.trycloudflare.com (kosong = langsung)" value="${esc(s.kico_executor_url || '')}">
                <button id="adm-ping-executor" class="btn btn-sm" type="button">Uji Koneksi Executor</button>
              </div>
              <div class="text-xs muted">Digunakan untuk meneruskan panggilan KioPay melalui HMAC-SHA256 ke binary executor lokal/Termux tanpa biaya VPS.</div>
            </div>
            <label class="switch-wrap">
              <input type="checkbox" name="kico_dry_run" ${recRes.dry_run ? 'checked' : ''}>
              Mode Simulasi (KICO_DRY_RUN)
            </label>
            <label class="switch-wrap">
              <input type="checkbox" name="enable_dummy_reviews" ${s.enable_dummy_reviews !== 'false' ? 'checked' : ''}>
              Aktifkan Rating &amp; Terjual Dasar Hybrid (4.5 - 5.0)
            </label>
            <button class="btn btn-primary" type="submit">Simpan Pengaturan</button>
          </form>
        </div>

        <div class="glass" style="padding:18px;display:grid;gap:16px">
          <div>
            <h2 style="font-size:1.05rem;font-weight:800;margin-bottom:10px">Tambah Stok Lokal APK Premium</h2>
            <form id="adm-stock-form" style="display:grid;gap:10px">
              <div>
                <label class="field-label">ID Produk Stok Lokal</label>
                <input name="product_id" class="input" value="apk-gemini-pro" required>
              </div>
              <div>
                <label class="field-label">Daftar Stok (1 baris = 1 akun/kode)</label>
                <textarea name="payloads" class="textarea" placeholder="email1@domain.com:sandi1&#10;email2@domain.com:sandi2" required></textarea>
              </div>
              <button class="btn btn-primary" type="submit">Tambahkan Stok</button>
            </form>
          </div>
          <div style="border-top:1px solid rgba(255,255,255,0.1);padding-top:14px">
            <h3 style="font-size:0.98rem;font-weight:800;margin-bottom:8px">Sunting Deskripsi &amp; Petunjuk Produk</h3>
            <form id="adm-prod-desc-form" style="display:grid;gap:8px">
              <input name="product_id" class="input" placeholder="Contoh: tg-stars-100 atau kp-2249747" required>
              <textarea name="description" class="textarea" style="min-height:56px" placeholder="Deskripsi baru (kosongkan jika tidak diubah)"></textarea>
              <textarea name="instructions" class="textarea" style="min-height:56px" placeholder="Petunjuk transaksi baru (pisahkan dengan baris baru)"></textarea>
              <button class="btn btn-sm" type="submit">Simpan Detail Produk</button>
            </form>
          </div>
        </div>
      </div>

      <div class="glass" style="padding:18px;margin-bottom:16px">
        <h2 style="font-size:1.05rem;font-weight:800;margin-bottom:10px">Ulasan &amp; Kritik Pembeli (${(prodRevRes.reviews || []).length})</h2>
        <div style="display:grid;gap:10px;max-height:360px;overflow-y:auto">
          ${(prodRevRes.reviews || []).map((rv) => `
            <div class="glass-soft" style="padding:12px">
              <div class="flex items-center justify-between gap-2 wrap">
                <div class="flex items-center gap-2 wrap">
                  <strong class="text-sm">${esc(rv.reviewer_name)}</strong>
                  <span class="pill-badge tabular">${esc(rv.rating)} Bintang</span>
                  <span class="text-xs muted">${esc(rv.product_id)} | ${esc(rv.order_id)}</span>
                </div>
                <span class="pill-badge">${rv.is_visible ? 'Tampil' : 'Disembunyikan'}</span>
              </div>
              <div class="text-sm" style="margin:6px 0">${esc(rv.review_text || '-')}</div>
              ${rv.critique_text ? `<div class="text-xs" style="color:var(--amber);margin-bottom:6px"><strong>Kritik &amp; Saran:</strong> ${esc(rv.critique_text)}</div>` : ''}
              <form class="flex gap-2 wrap adm-reply-form" data-rev-id="${esc(rv.id)}">
                <input name="admin_reply" class="input" style="flex:1;min-width:180px" placeholder="Balasan resmi Tim AlcstaMall..." value="${esc(rv.admin_reply || '')}">
                <button class="btn btn-primary btn-sm" type="submit">Simpan Balasan</button>
                <button class="btn btn-sm" type="button" data-toggle-vis="${esc(rv.id)}" data-cur-vis="${rv.is_visible ? '1' : '0'}">${rv.is_visible ? 'Sembunyikan' : 'Tampilkan'}</button>
              </form>
            </div>
          `).join('') || `<div class="text-sm muted">Belum terdapat ulasan pembeli riil.</div>`}
        </div>
      </div>

      <div class="glass" style="padding:18px;margin-bottom:16px">
        <h2 style="font-size:1.05rem;font-weight:800;margin-bottom:10px">Antrean Penarikan Saldo</h2>
        <div class="table-wrap">
          <table class="glass-table">
            <thead><tr><th>ID</th><th>Mode / Penyedia</th><th>Tujuan</th><th>Nominal</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              ${(wdRes.withdrawals || []).map((w) => `
                <tr>
                  <td class="tabular"><strong>${esc(w.withdraw_id)}</strong><div class="text-xs muted">${esc(w.created_at)}</div></td>
                  <td>${esc(w.mode)} | ${esc(w.provider)}</td>
                  <td class="tabular">${esc(w.destination)}</td>
                  <td class="tabular">${formatRp(w.nominal)} (potong ${formatRp(w.total_deducted)})</td>
                  <td><span class="pill-badge">${esc(w.status)}</span></td>
                  <td>
                    ${(w.status === 'PENDING' || w.status === 'MENUNGGU_GABUNG_SALDO') ? `
                      <div class="flex gap-2">
                        <button class="btn btn-emerald btn-sm" data-wd-id="${esc(w.withdraw_id)}" data-wd-dec="approve">Setujui</button>
                        <button class="btn btn-danger btn-sm" data-wd-id="${esc(w.withdraw_id)}" data-wd-dec="reject">Tolak</button>
                      </div>
                    ` : '-'}
                  </td>
                </tr>
              `).join('') || `<tr><td colspan="6" class="muted">Belum terdapat permintaan penarikan.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:16px;align-items:start">
        <div class="glass" style="padding:18px">
          <h2 style="font-size:1.05rem;font-weight:800;margin-bottom:10px">Banding Daftar Hitam (${(appRes.appeals || []).length})</h2>
          <div style="display:grid;gap:8px;max-height:320px;overflow-y:auto">
            ${(appRes.appeals || []).map((a) => `
              <div class="glass-soft" style="padding:12px">
                <div class="flex items-center justify-between gap-2">
                  <strong>#${esc(a.id)} ${esc(a.query_identifier)}</strong>
                  <span class="pill-badge">${esc(a.status)}</span>
                </div>
                <div class="text-xs muted">${esc(a.applicant_name)} (${esc(a.applicant_contact)})</div>
                <div class="text-xs" style="margin:6px 0">${esc(a.reason)}</div>
                ${a.status === 'pending' ? `
                  <div class="flex gap-2">
                    <button class="btn btn-emerald btn-sm" data-app-id="${esc(a.id)}" data-app-dec="approve">Setujui</button>
                    <button class="btn btn-danger btn-sm" data-app-id="${esc(a.id)}" data-app-dec="reject">Tolak</button>
                  </div>` : ''}
              </div>
            `).join('') || `<div class="text-sm muted">Tidak terdapat banding menunggu tinjauan.</div>`}
          </div>
        </div>

        <div class="glass" style="padding:18px">
          <h2 style="font-size:1.05rem;font-weight:800;margin-bottom:10px">Antrean Klarifikasi (${(revRes.reviews || []).length})</h2>
          <div style="display:grid;gap:8px;max-height:320px;overflow-y:auto">
            ${(revRes.reviews || []).slice(0, 15).map((rv) => `
              <div class="glass-soft" style="padding:12px">
                <div class="flex items-center justify-between gap-2">
                  <span class="pill-badge badge-warning">${esc(rv.review_kind)}</span>
                  <span class="pill-badge">${esc(rv.status)}</span>
                </div>
                <div class="text-xs muted" style="margin:4px 0">Msg #${esc(rv.source_msg_id)} ${rv.referenced_msg_id ? `| Ref #${esc(rv.referenced_msg_id)}` : ''}</div>
                <div class="text-xs" style="margin-bottom:6px">${esc((rv.raw_text || '').slice(0, 180))}</div>
                ${rv.status === 'pending' ? `
                  <div class="flex gap-2">
                    <button class="btn btn-emerald btn-sm" data-rev-id="${esc(rv.id)}" data-rev-dec="approve">Selesaikan Kasus</button>
                    <button class="btn btn-danger btn-sm" data-rev-id="${esc(rv.id)}" data-rev-dec="reject">Abaikan</button>
                  </div>` : ''}
              </div>
            `).join('') || `<div class="text-sm muted">Tidak terdapat antrean klarifikasi.</div>`}
          </div>
        </div>
      </div>

      <div class="grid-2" style="align-items:start">
        <div class="glass" style="padding:18px">
          <h2 style="font-size:1.05rem;font-weight:800;margin-bottom:10px">Aturan Markup Kategori</h2>
          <div class="table-wrap">
            <table class="glass-table">
              <thead><tr><th>Kategori</th><th>Markup %</th><th>Min Profit</th><th>Pembulatan</th></tr></thead>
              <tbody>
                ${(mkRes.markups || []).map((m) => `
                  <tr>
                    <td><strong>${esc(m.category)}</strong></td>
                    <td class="tabular">${esc(m.markup_percent)}%</td>
                    <td class="tabular">${formatRp(m.min_profit)}</td>
                    <td class="tabular">${formatRp(m.round_to)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="glass" style="padding:18px">
          <h2 style="font-size:1.05rem;font-weight:800;margin-bottom:10px">Pesanan Terbaru (${(ordRes.orders || []).length})</h2>
          <div style="max-height:280px;overflow-y:auto" class="table-wrap">
            <table class="glass-table">
              <thead><tr><th>ID</th><th>Produk</th><th>Total</th><th>Status</th></tr></thead>
              <tbody>
                ${(ordRes.orders || []).slice(0, 20).map((o) => `
                  <tr>
                    <td class="tabular text-xs"><strong>${esc(o.order_id)}</strong></td>
                    <td class="text-xs">${esc(o.product_name)}</td>
                    <td class="tabular text-xs">${formatRp(o.total_bayar)}</td>
                    <td><span class="pill-badge">${esc(o.status)}</span></td>
                  </tr>
                `).join('') || `<tr><td colspan="4" class="muted">Belum terdapat pesanan.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    root.querySelector('#adm-refresh').addEventListener('click', () => renderDashboard(root));
    root.querySelector('#adm-logout').addEventListener('click', () => { setAdminToken(''); renderLogin(root); });

    root.querySelector('#adm-sync-catalog').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      toast('Memulai sinkronisasi penuh katalog KioPay...', 'info');
      try {
        const res = await adminReq('/api/admin/catalog/sync', { method: 'POST' });
        const st = res.stats || {};
        toast(`Sinkronisasi selesai: ${st.categories_crawled || 0} kategori, ${st.products_upserted || 0} produk diperbarui.`, 'success');
        renderDashboard(root);
      } catch (err) {
        toast(err.message, 'error');
        btn.disabled = false;
      }
    });

    root.querySelector('#adm-presence-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      try {
        await adminReq('/api/admin/presence', {
          method: 'PUT',
          body: JSON.stringify({
            dummy_enabled: fd.get('dummy_enabled') === 'on',
            multiplier: Number(fd.get('multiplier') || 1.0),
            announcement: String(fd.get('announcement') || ''),
            announcement_cta: String(fd.get('announcement_cta') || ''),
            announcement_url: String(fd.get('announcement_url') || '')
          })
        });
        toast('Pengaturan kehadiran & pengumuman berhasil disiarkan.', 'success');
        renderDashboard(root);
      } catch (err) { toast(err.message, 'error'); }
    });

    root.querySelector('#adm-prod-desc-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const pid = String(fd.get('product_id') || '').trim();
      const body = {};
      if (String(fd.get('description') || '').trim()) body.description = String(fd.get('description')).trim();
      if (String(fd.get('instructions') || '').trim()) body.instructions = String(fd.get('instructions')).trim();
      try {
        await adminReq(`/api/admin/products/${encodeURIComponent(pid)}/details`, { method: 'PUT', body: JSON.stringify(body) });
        toast(`Detail produk ${pid} berhasil diperbarui.`, 'success');
      } catch (err) { toast(err.message, 'error'); }
    });

    root.querySelectorAll('.adm-reply-form').forEach((form) => {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const reply = String(new FormData(form).get('admin_reply') || '').trim();
        try {
          await adminReq(`/api/admin/reviews/${form.dataset.revId}`, {
            method: 'PUT',
            body: JSON.stringify({ admin_reply: reply })
          });
          toast('Balasan resmi tersimpan.', 'success');
          renderDashboard(root);
        } catch (err) { toast(err.message, 'error'); }
      });
    });

    root.querySelectorAll('[data-toggle-vis]').forEach((b) => {
      b.addEventListener('click', async () => {
        const nextVis = b.dataset.curVis !== '1';
        try {
          await adminReq(`/api/admin/reviews/${b.dataset.toggleVis}`, {
            method: 'PUT',
            body: JSON.stringify({ is_visible: nextVis })
          });
          toast('Visibilitas ulasan diperbarui.', 'success');
          renderDashboard(root);
        } catch (err) { toast(err.message, 'error'); }
      });
    });

    root.querySelectorAll('[data-release-slot]').forEach((b) => {
      b.addEventListener('click', async () => {
        try {
          await adminReq(`/api/admin/slots/${b.dataset.releaseSlot}/force-release`, { method: 'POST' });
          toast(`Slot ${b.dataset.releaseSlot} dilepaskan ke READY.`, 'success');
          renderDashboard(root);
        } catch (err) { toast(err.message, 'error'); }
      });
    });

    root.querySelectorAll('[data-check-slot]').forEach((b) => {
      b.addEventListener('click', async () => {
        b.disabled = true;
        try {
          const res = await adminReq(`/api/admin/slots/${b.dataset.checkSlot}/check-balance`, { method: 'POST' });
          toast(`Slot ${res.slot_id} valid. Saldo: ${formatRp(res.balance)}`, 'success');
          renderDashboard(root);
        } catch (err) {
          toast(err.message, 'error');
          b.disabled = false;
        }
      });
    });

    root.querySelector('#adm-trigger-cashout').addEventListener('click', async () => {
      try {
        const res = await adminReq('/api/admin/cashout/trigger', { method: 'POST' });
        toast(res.triggered ? `Pencairan ${res.cashout_id} berhasil.` : 'Belum memenuhi syarat saldo atau buffer profit.', res.triggered ? 'success' : 'info');
        renderDashboard(root);
      } catch (err) { toast(err.message, 'error'); }
    });

    root.querySelector('#adm-ping-executor').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try {
        const res = await adminReq('/api/admin/executor/ping', { method: 'POST' });
        const slots = (res.remote?.slots_configured || []).join(', ') || '-';
        toast(`Executor aktif (${res.latency_ms} ms). Slot terkonfigurasi: ${slots}`, 'success');
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        btn.disabled = false;
      }
    });

    root.querySelector('#adm-settings-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const payload = {
        auto_cashout_enabled: fd.get('auto_cashout_enabled') === 'on' ? 'true' : 'false',
        auto_cashout_dana_number: String(fd.get('auto_cashout_dana_number') || ''),
        auto_cashout_nominal: String(fd.get('auto_cashout_nominal') || '10000'),
        auto_cashout_cost_modal: String(fd.get('auto_cashout_cost_modal') || '10350'),
        auto_cashout_buffer: String(fd.get('auto_cashout_buffer') || '5000'),
        maintenance_qris: fd.get('maintenance_qris') === 'on' ? 'true' : 'false',
        kico_executor_url: String(fd.get('kico_executor_url') || '').trim(),
        kico_dry_run: fd.get('kico_dry_run') === 'on' ? 'true' : 'false',
        enable_dummy_reviews: fd.get('enable_dummy_reviews') === 'on' ? 'true' : 'false'
      };
      try {
        await adminReq('/api/admin/settings', { method: 'PUT', body: JSON.stringify(payload) });
        toast('Pengaturan sistem berhasil disimpan.', 'success');
        renderDashboard(root);
      } catch (err) { toast(err.message, 'error'); }
    });

    root.querySelector('#adm-stock-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const lines = String(fd.get('payloads') || '').split('\n').map((x) => x.trim()).filter(Boolean);
      try {
        const res = await adminReq('/api/admin/stock', {
          method: 'POST',
          body: JSON.stringify({ product_id: fd.get('product_id'), payloads: lines })
        });
        toast(`Berhasil menambahkan ${res.added} stok.`, 'success');
        e.currentTarget.reset();
      } catch (err) { toast(err.message, 'error'); }
    });

    root.querySelectorAll('[data-wd-id]').forEach((b) => {
      b.addEventListener('click', async () => {
        try {
          await adminReq(`/api/admin/withdrawals/${encodeURIComponent(b.dataset.wdId)}/decide`, {
            method: 'POST',
            body: JSON.stringify({ decision: b.dataset.wdDec })
          });
          toast('Keputusan penarikan berhasil disimpan.', 'success');
          renderDashboard(root);
        } catch (err) { toast(err.message, 'error'); }
      });
    });

    root.querySelectorAll('[data-app-id]').forEach((b) => {
      b.addEventListener('click', async () => {
        try {
          await adminReq(`/api/admin/blacklist/appeals/${b.dataset.appId}/decide`, {
            method: 'POST',
            body: JSON.stringify({ decision: b.dataset.appDec })
          });
          toast('Keputusan banding berhasil disimpan.', 'success');
          renderDashboard(root);
        } catch (err) { toast(err.message, 'error'); }
      });
    });

    root.querySelectorAll('[data-rev-id]').forEach((b) => {
      b.addEventListener('click', async () => {
        try {
          await adminReq(`/api/admin/blacklist/reviews/${b.dataset.revId}/decide`, {
            method: 'POST',
            body: JSON.stringify({ decision: b.dataset.revDec })
          });
          toast('Keputusan klarifikasi berhasil disimpan.', 'success');
          renderDashboard(root);
        } catch (err) { toast(err.message, 'error'); }
      });
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const root = document.getElementById('admin-root');
    if (!root) return;
    if (!getAdminToken()) return renderLogin(root);
    renderDashboard(root).catch(() => { setAdminToken(''); renderLogin(root); });
  });
})();
