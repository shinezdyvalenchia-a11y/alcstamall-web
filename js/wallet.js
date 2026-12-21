// AlcstaMall — Dompet Saldo Alcsta (1:1 Rp), Deposit QRIS, Withdraw Auto/Manual & Cek Pesanan + Penilaian
(function () {
  const { esc, formatRp, getToken, setToken, request, toast } = window.AlcstaAPI;

  async function refreshMe() {
    if (!getToken()) {
      window.__ALCSTA_USER = null;
      updateNavbarBalance();
      return null;
    }
    try {
      const res = await request('/api/wallet/me');
      window.__ALCSTA_USER = res.user;
      updateNavbarBalance();
      return res;
    } catch {
      setToken('');
      window.__ALCSTA_USER = null;
      updateNavbarBalance();
      return null;
    }
  }

  function updateNavbarBalance() {
    const el = document.getElementById('nav-saldo-val');
    if (!el) return;
    el.textContent = window.__ALCSTA_USER ? formatRp(window.__ALCSTA_USER.alcsta_balance) : 'Masuk';
  }

  function renderAuthForm(container, onSuccess) {
    container.innerHTML = `
      <div class="grid-2" style="align-items:start">
        <div class="glass" style="padding:24px">
          <h2 style="font-size:1.3rem;font-weight:800;margin-bottom:6px">Masuk Dompet Alcsta</h2>
          <p class="text-sm muted" style="margin-bottom:16px">Kelola Saldo Alcsta (1 Alcsta = Rp 1), deposit QRIS, penarikan saldo e-wallet, serta riwayat pesanan Anda.</p>
          <form id="login-form" style="display:grid;gap:12px">
            <div><label class="field-label">Nama Pengguna</label><input name="username" class="input" required></div>
            <div><label class="field-label">Kata Sandi</label><input name="password" class="input" type="password" required></div>
            <button class="btn btn-primary w-full" type="submit">Masuk</button>
          </form>
          <div style="display:flex;align-items:center;gap:10px;margin:14px 0">
            <span style="flex:1;height:1px;background:rgba(255,255,255,0.10)"></span>
            <span class="text-xs muted">atau</span>
            <span style="flex:1;height:1px;background:rgba(255,255,255,0.10)"></span>
          </div>
          <button id="google-login-btn" class="btn w-full" type="button">
            ${Icons.svg('google')} Masuk dengan Google
          </button>
        </div>

        <div class="glass" style="padding:24px">
          <h2 style="font-size:1.3rem;font-weight:800;margin-bottom:6px">Pendaftaran Akun Baru</h2>
          <p class="text-sm muted" style="margin-bottom:16px">Opsional tautkan username Telegram Anda untuk kemudahan verifikasi saat transaksi.</p>
          <form id="register-form" style="display:grid;gap:12px">
            <div><label class="field-label">Nama Pengguna</label><input name="username" class="input" placeholder="Minimal 3 karakter" required></div>
            <div><label class="field-label">Kata Sandi</label><input name="password" class="input" type="password" placeholder="Minimal 6 karakter" required></div>
            <div><label class="field-label">Username Telegram (opsional)</label><input name="telegram_handle" class="input" placeholder="@username"></div>
            <button class="btn w-full" type="submit">Buat Akun</button>
          </form>
        </div>
      </div>
    `;

    const gBtn = container.querySelector('#google-login-btn');
    if (gBtn) {
      gBtn.addEventListener('click', async () => {
        try {
          const cfg = await request('/api/auth/google/config');
          if (!cfg.enabled) {
            toast('Login Google belum diaktifkan di server.', 'error');
            return;
          }
          const apiBase = window.AlcstaAPI.API_BASE || '';
          const ret = encodeURIComponent(window.location.origin);
          window.location.href = `${apiBase}/api/auth/google/start?return_to=${ret}`;
        } catch (err) {
          toast(err.message || 'Gagal membuka login Google.', 'error');
        }
      });
    }

    container.querySelector('#login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      try {
        const res = await request('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify(Object.fromEntries(fd.entries()))
        });
        setToken(res.token);
        await refreshMe();
        toast(`Selamat datang kembali, ${res.user.username}.`, 'success');
        onSuccess();
      } catch (err) { toast(err.message, 'error'); }
    });

    container.querySelector('#register-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      try {
        const res = await request('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify(Object.fromEntries(fd.entries()))
        });
        setToken(res.token);
        await refreshMe();
        toast('Pendaftaran akun berhasil diselesaikan.', 'success');
        onSuccess();
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  async function renderWalletView(container) {
    const me = await refreshMe();
    if (!me) {
      return renderAuthForm(container, () => renderWalletView(container));
    }

    let ewalletProducts = [];
    try {
      const pr = await request('/api/products?group=E-Wallet&limit=50');
      ewalletProducts = (pr.items || pr.products || []).filter((p) => p.sell_price > 0);
    } catch {}

    const ledgerRows = (me.ledger || []).map((l) => `
      <tr>
        <td class="text-xs muted tabular">${esc(l.created_at)}</td>
        <td><span class="pill-badge">${esc(l.tx_type)}</span></td>
        <td class="tabular" style="font-weight:700;color:${l.delta >= 0 ? 'var(--emerald)' : 'var(--danger)'}">${l.delta >= 0 ? '+' : ''}${formatRp(l.delta)}</td>
        <td class="tabular">${formatRp(l.balance_after)}</td>
        <td class="text-xs muted">${esc(l.note || l.ref_id || '')}</td>
      </tr>
    `).join('');

    container.innerHTML = `
      <div class="grid-3" style="margin-bottom:16px">
        <div class="glass stat-card prism-active">
          <div class="text-xs muted">Saldo Alcsta Aktif</div>
          <div class="stat-val tabular">${formatRp(me.user.alcsta_balance)}</div>
          <div class="text-xs muted" style="margin-top:4px">1 Alcsta = Rp 1 | Akun: ${esc(me.user.username)}</div>
        </div>
        <div class="glass stat-card">
          <div class="text-xs muted">Deposit melalui QRIS Otomatis</div>
          <form id="dep-form" class="flex gap-2" style="margin-top:10px">
            <input name="amount" class="input tabular" type="number" min="1000" step="100" value="10000" required>
            <button class="btn btn-primary" type="submit">Isi Saldo</button>
          </form>
        </div>
        <div class="glass stat-card flex items-center justify-between">
          <div>
            <div class="text-xs muted">Sesi Akun Aktif</div>
            <div style="font-weight:700;margin-top:4px">${esc(me.user.telegram_handle ? '@' + me.user.telegram_handle : me.user.username)}</div>
          </div>
          <button id="logout-btn" class="btn btn-danger btn-sm">${Icons.svg('logout')} Keluar</button>
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:16px;align-items:start">
        <div class="glass" style="padding:20px">
          <h3 style="font-size:1.05rem;font-weight:800;margin-bottom:10px">Penarikan Otomatis E-Wallet</h3>
          <form id="wd-auto-form" style="display:grid;gap:10px">
            <div>
              <label class="field-label">Pilih Produk E-Wallet</label>
              <select name="product_id" class="select" required>
                ${ewalletProducts.map((p) => `<option value="${esc(p.id)}">${esc(p.name)} — Potong ${formatRp(p.sell_price)}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="field-label">Nomor Tujuan E-Wallet</label>
              <input name="destination" class="input tabular" placeholder="08xxxxxxxxxx" required>
            </div>
            <button class="btn btn-primary" type="submit">Ajukan Penarikan Otomatis</button>
          </form>
        </div>

        <div class="glass" style="padding:20px">
          <h3 style="font-size:1.05rem;font-weight:800;margin-bottom:10px">Penarikan Manual (Administrator)</h3>
          <form id="wd-manual-form" style="display:grid;gap:10px">
            <div class="grid-2" style="gap:10px">
              <div>
                <label class="field-label">Penyedia</label>
                <select name="provider" class="select">
                  <option value="DANA">DANA</option>
                  <option value="GOPAY">GoPay</option>
                  <option value="OVO">OVO</option>
                  <option value="SHOPEEPAY">ShopeePay</option>
                  <option value="BANK">Transfer Bank</option>
                </select>
              </div>
              <div>
                <label class="field-label">Nominal (min Rp 5.000)</label>
                <input name="nominal" class="input tabular" type="number" min="5000" value="10000" required>
              </div>
            </div>
            <div>
              <label class="field-label">Nomor Tujuan / Rekening</label>
              <input name="destination" class="input tabular" placeholder="Masukkan nomor tujuan" required>
            </div>
            <button class="btn" type="submit">Ajukan Penarikan Manual</button>
          </form>
        </div>
      </div>

      <div class="glass" style="padding:20px">
        <h3 style="font-size:1.05rem;font-weight:800;margin-bottom:10px">Riwayat Mutasi Saldo Alcsta</h3>
        <div class="table-wrap">
          <table class="glass-table">
            <thead><tr><th>Waktu</th><th>Jenis</th><th>Mutasi</th><th>Saldo Akhir</th><th>Catatan</th></tr></thead>
            <tbody>${ledgerRows || `<tr><td colspan="5" class="muted">Belum terdapat mutasi saldo.</td></tr>`}</tbody>
          </table>
        </div>
      </div>
    `;

    container.querySelector('#logout-btn').addEventListener('click', async () => {
      try { await request('/api/auth/logout', { method: 'POST' }); } catch {}
      setToken('');
      window.__ALCSTA_USER = null;
      updateNavbarBalance();
      renderWalletView(container);
    });

    container.querySelector('#dep-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const formEl = e.currentTarget;
      const btn = formEl.querySelector('button[type="submit"]');
      const amount = Number(new FormData(formEl).get('amount'));
      if (btn) { btn.disabled = true; btn.textContent = 'Memuat QRIS...'; }
      try {
        const res = await request('/api/wallet/deposit', {
          method: 'POST',
          body: JSON.stringify({ amount })
        });
        window.MallUI.openPaymentRoom(res);
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Isi Saldo'; }
      }
    });

    container.querySelector('#wd-auto-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const pid = String(fd.get('product_id'));
      const provider = pid.toUpperCase().includes('GOPAY') ? 'GOPAY'
        : pid.toUpperCase().includes('OVO') ? 'OVO'
          : pid.toUpperCase().includes('SHOPEE') ? 'SHOPEEPAY' : 'DANA';
      try {
        const res = await request('/api/withdraw/auto', {
          method: 'POST',
          body: JSON.stringify({ provider, product_id: pid, destination: fd.get('destination') })
        });
        toast(`Penarikan ${res.withdraw_id}: ${res.status}`, res.ok ? 'success' : 'error');
        renderWalletView(container);
      } catch (err) { toast(err.message, 'error'); }
    });

    container.querySelector('#wd-manual-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      try {
        const res = await request('/api/withdraw/manual', {
          method: 'POST',
          body: JSON.stringify({
            provider: fd.get('provider'),
            destination: fd.get('destination'),
            nominal: Number(fd.get('nominal'))
          })
        });
        toast(`Permintaan penarikan manual ${res.withdraw_id} telah masuk antrean administrator.`, 'success');
        renderWalletView(container);
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  async function renderOrdersView(container) {
    container.innerHTML = `
      <div class="glass" style="padding:20px;margin-bottom:16px">
        <h2 style="font-size:1.25rem;font-weight:800;margin-bottom:8px">Pelacakan Pesanan (Nomor Referensi / Akun)</h2>
        <form id="track-order-form" class="flex gap-2">
          <input name="order_id" class="input tabular" placeholder="Masukkan ID Pesanan (ORD-... atau DEP-...)" required>
          <button class="btn btn-primary" type="submit">${Icons.svg('search')} Periksa</button>
        </form>
        <div id="track-order-res" style="margin-top:12px"></div>
      </div>
      <div id="my-orders-box" class="glass" style="padding:20px">
        <div class="text-sm muted">Memuat daftar pesanan Anda...</div>
      </div>
    `;

    container.querySelector('#track-order-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const oid = new FormData(e.currentTarget).get('order_id');
      const box = container.querySelector('#track-order-res');
      try {
        const r = await request(`/api/orders/${encodeURIComponent(oid)}`);
        const o = r.order;
        box.innerHTML = `
          <div class="glass-soft" style="padding:14px;display:grid;gap:8px">
            <div class="flex items-center justify-between gap-2 wrap">
              <strong class="tabular">${esc(o.order_id)}</strong>
              <span class="pill-badge">${esc(o.status)}</span>
            </div>
            <div class="text-sm">${esc(o.product_name)} — <strong class="tabular">${formatRp(o.total_bayar)}</strong></div>
            ${o.sn_ref ? `<div class="text-sm tabular"><strong>SN / Referensi:</strong> ${esc(o.sn_ref)}</div>` : ''}
            ${o.delivery_result ? `<div class="text-sm" style="color:var(--emerald)">${esc(o.delivery_result)}</div>` : ''}
            <div id="track-review-slot"></div>
          </div>
        `;
        const revSlot = box.querySelector('#track-review-slot');
        if (r.can_review && revSlot) {
          revSlot.innerHTML = window.MallUI.buildReviewFormHtml(o.order_id, o.target_input || '');
          window.MallUI.bindReviewForm(revSlot, o.order_id);
        } else if (r.existing_review && revSlot) {
          revSlot.innerHTML = `<div class="text-xs muted">Anda telah memberikan penilaian ${esc(r.existing_review.rating)} bintang untuk pesanan ini.</div>`;
        }
      } catch (err) {
        box.innerHTML = `<div class="glass-soft card-danger text-sm" style="padding:12px">${esc(err.message)}</div>`;
      }
    });

    const myBox = container.querySelector('#my-orders-box');
    if (!getToken()) {
      myBox.innerHTML = `<div class="text-sm muted">Silakan masuk melalui tab Dompet untuk melihat seluruh riwayat pesanan akun Anda.</div>`;
      return;
    }
    try {
      const r = await request('/api/orders');
      const ordersList = r.orders || [];
      const rows = ordersList.map((o) => `
        <tr>
          <td class="tabular"><strong>${esc(o.order_id)}</strong><div class="text-xs muted">${esc(o.created_at)}</div></td>
          <td>${esc(o.product_name)}</td>
          <td class="tabular">${formatRp(o.total_bayar)}</td>
          <td><span class="pill-badge">${esc(o.status)}</span></td>
          <td class="text-xs">
            ${esc(o.delivery_result || o.sn_ref || '-')}
            ${o.can_review ? `<div style="margin-top:6px"><button type="button" class="btn btn-primary btn-sm" data-open-review="${esc(o.order_id)}" data-open-target="${esc(o.target_input || '')}">Beri Penilaian</button></div>` : ''}
          </td>
        </tr>
      `).join('');
      myBox.innerHTML = `
        <h3 style="font-size:1.05rem;font-weight:800;margin-bottom:10px">Riwayat Pesanan Saya</h3>
        <div id="hist-review-box" style="margin-bottom:12px"></div>
        <div class="table-wrap">
          <table class="glass-table">
            <thead><tr><th>ID</th><th>Produk</th><th>Total</th><th>Status</th><th>Hasil / Penilaian</th></tr></thead>
            <tbody>${rows || `<tr><td colspan="5" class="muted">Belum terdapat riwayat pesanan.</td></tr>`}</tbody>
          </table>
        </div>
      `;
      myBox.querySelectorAll('[data-open-review]').forEach((b) => {
        b.addEventListener('click', () => {
          const slot = myBox.querySelector('#hist-review-box');
          if (!slot) return;
          slot.innerHTML = window.MallUI.buildReviewFormHtml(b.dataset.openReview, b.dataset.openTarget);
          window.MallUI.bindReviewForm(slot, b.dataset.openReview, () => renderOrdersView(container));
          slot.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
      });
    } catch (err) {
      myBox.innerHTML = `<div class="text-sm muted">${esc(err.message)}</div>`;
    }
  }

  window.WalletUI = {
    refreshMe,
    renderWalletView,
    renderOrdersView
  };
})();
