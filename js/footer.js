// AlcstaMall — Formal Glass Footer & Legal / About / Credits / Help Modals (Zero Emoji)
(function () {
  const { esc, openDialog, closeDialog, bindDialogLightDismiss } = window.AlcstaAPI;

  const DOCS = {
    about: {
      title: 'Tentang Kami',
      body: `
        <p><strong>AlcstaMall</strong> (alcstamall.my.id) adalah platform perdagangan produk digital otomatis yang dilengkapi direktori komunitas <strong>Pasar WTB</strong> serta perlindungan basis data daftar hitam secara waktu nyata.</p>
        <h4>Layanan Resmi &amp; Pemisahan Peran</h4>
        <ul class="legal-list">
          <li><strong>Layanan Instan (24 Jam):</strong> Katalog produk prabayar (E-Wallet, Game, Pulsa &amp; Data, PLN Token, serta Aplikasi Premium) yang diproses otomatis melalui jalur mitra pembayaran.</li>
          <li><strong>Stok Ready AlcstaMall:</strong> Produk persediaan gudang lokal yang dikirim secara otomatis segera setelah pembayaran terkonfirmasi.</li>
          <li><strong>Order Manual Pemilik Resmi (@CeXenon):</strong> Layanan khusus seperti Telegram Stars, Telegram Premium, Telegram Gift, maupun permintaan di luar stok diproses langsung oleh pemilik resmi.</li>
          <li><strong>Direktori Pasar WTB:</strong> Ruang informasi permintaan dan penawaran komunitas pihak ketiga. Pihak yang berpromosi di Pasar WTB belum tentu merupakan bagian dari AlcstaMall.</li>
        </ul>
        <h4>Saldo Alcsta</h4>
        <p>Saldo Alcsta bernilai tetap <strong>1 Alcsta = Rp 1</strong> dan digunakan untuk mempercepat transaksi katalog serta menerima pengembalian dana otomatis apabila pemrosesan pesanan mengalami kendala.</p>
      `
    },
    terms: {
      title: 'Syarat & Ketentuan',
      body: `
        <h4>1. Ketentuan Transaksi Katalog</h4>
        <ul class="legal-list">
          <li>Pembeli wajib memeriksa ketepatan data tujuan (ID Game, Zone ID, nomor ponsel, nomor meter, atau alamat email) sebelum menyelesaikan pembayaran.</li>
          <li>Kesalahan pengisian data tujuan oleh pembeli berada di luar tanggung jawab pengembalian dana.</li>
          <li>Setiap tagihan QRIS memiliki batas waktu pembayaran otomatis. Harap mentransfer sesuai nominal persis termasuk kode unik.</li>
        </ul>
        <h4>2. Pengembalian Dana &amp; Layanan Manual</h4>
        <ul class="legal-list">
          <li>Apabila pesanan katalog resmi gagal diproses oleh sistem atau stok lokal habis, dana yang terpotong dari Saldo Alcsta dikembalikan penuh 100% secara otomatis.</li>
          <li>Pesanan khusus (Telegram Stars, Premium, Gift, serta permintaan kustom) dikonfirmasi dan diproses langsung oleh pemilik resmi <strong>@CeXenon</strong>.</li>
        </ul>
        <h4>3. Penafian Pasar WTB</h4>
        <p>AlcstaMall hanya menyediakan agregasi informasi dan fitur auto-scan daftar hitam sebagai alat bantu kewaspadaan. Transaksi antar-pihak ketiga di Pasar WTB merupakan tanggung jawab masing-masing pihak. Kami sangat menganjurkan penggunaan rekening bersama (rekber) untuk transaksi bernilai besar.</p>
      `
    },
    privacy: {
      title: 'Kebijakan Privasi',
      body: `
        <h4>Pengelolaan Data Pengguna</h4>
        <p>Kami mengumpulkan data minimum yang diperlukan untuk memproses akun dan riwayat transaksi Anda, meliputi nama pengguna, kata sandi terenkripsi (Argon2), pegangan Telegram opsional, serta catatan mutasi pesanan.</p>
        <h4>Keamanan &amp; Transparansi</h4>
        <ul class="legal-list">
          <li>Kata sandi disimpan dalam bentuk hash kriptografis satu arah dan tidak pernah disimpan dalam teks terbuka.</li>
          <li>Rincian internal jumlah pengguna daring asli maupun data administratif hanya dapat diakses oleh administrator resmi sistem.</li>
          <li>Pemilik identitas yang tercantum pada basis data daftar hitam berhak mengajukan klarifikasi atau banding melalui formulir resmi pada tab Daftar Hitam.</li>
        </ul>
      `
    },
    credits: {
      title: 'Kredit & Pengakuan',
      body: `
        <p>AlcstaMall dirancang, dikembangkan, dan dioperasikan oleh <strong>AlcstaMall Operation Team</strong>.</p>
        <h4>Arsitektur &amp; Teknologi</h4>
        <ul class="legal-list">
          <li><strong>Backend &amp; Mesin Waktu Nyata:</strong> Rust (Axum, Tokio, SQLx, Reqwest, Tower-HTTP) dengan WebSocket &amp; Server-Sent Events.</li>
          <li><strong>Basis Data Awan:</strong> Neon PostgreSQL dengan indeks daftar hitam in-memory O(1).</li>
          <li><strong>Sinkronisasi Komunitas:</strong> Layanan pekerja asinkron Python Telethon untuk pembaruan bertahap 24 jam.</li>
        </ul>
        <h4>Atribusi Sumber Terbuka</h4>
        <ul class="legal-list">
          <li>Tipografi: Google Fonts (Plus Jakarta Sans &amp; Inter).</li>
          <li>Ikon Merek: Simple Icons &amp; Lobe Icons Static SVG.</li>
        </ul>
      `
    },
    help: {
      title: 'Pusat Bantuan',
      body: `
        <h4>Penyelesaian Kendala Pembayaran &amp; Pesanan</h4>
        <ul class="legal-list">
          <li>Buka tab <strong>Pesanan</strong> lalu masukkan ID Pesanan (format <code>ORD-...</code> atau <code>DEP-...</code>) untuk memantau status, nomor referensi (SN), atau detail pengiriman akun.</li>
          <li>Apabila pembayaran QRIS telah dilakukan tetapi status belum berubah setelah waktu habis, mohon hubungi pemilik resmi dengan menyertakan bukti transfer dan ID Pesanan.</li>
          <li>Untuk pemesanan Telegram Stars, Premium, Gift, maupun pertanyaan stok lokal, silakan hubungi pemilik resmi secara langsung.</li>
        </ul>
        <div style="margin-top:14px">
          <a class="btn btn-primary" href="https://t.me/CeXenon" target="_blank" rel="noopener">
            ${Icons.svg('send')} Hubungi Pemilik Resmi (@CeXenon) ${Icons.svg('arrowUpRight')}
          </a>
        </div>
      `
    }
  };

  function openLegalModal(key) {
    const doc = DOCS[key];
    if (!doc) return;
    let dlg = document.getElementById('legal-doc-dialog');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'legal-doc-dialog';
      dlg.className = 'glass-dialog legal-dialog';
      document.body.appendChild(dlg);
      bindDialogLightDismiss(dlg);
    }
    dlg.innerHTML = `
      <div class="flex items-center justify-between gap-3" style="margin-bottom:14px">
        <span class="pill-badge">${Icons.svg('book')} Informasi Resmi</span>
        <button class="btn btn-icon btn-sm" id="legal-close-btn" aria-label="Tutup">${Icons.svg('close')}</button>
      </div>
      <h3 style="font-size:1.25rem;font-weight:800;margin-bottom:12px">${esc(doc.title)}</h3>
      <div class="legal-body">${doc.body}</div>
      <div style="margin-top:18px;text-align:right">
        <button class="btn btn-sm" id="legal-done-btn">Tutup</button>
      </div>
    `;
    const close = () => closeDialog(dlg);
    dlg.querySelector('#legal-close-btn')?.addEventListener('click', close);
    dlg.querySelector('#legal-done-btn')?.addEventListener('click', close);
    openDialog(dlg);
  }

  function renderFooter() {
    const el = document.getElementById('app-footer');
    if (!el) return;
    el.innerHTML = `
      <div class="footer-grid">
        <div class="footer-col">
          <div class="flex items-center gap-2" style="margin-bottom:10px">
            ${Icons.brandImg(28)}
            <strong style="font-size:1.05rem;font-family:var(--font-display)">AlcstaMall</strong>
          </div>
          <p class="footer-desc">
            Platform perdagangan produk digital otomatis dan direktori Pasar WTB dengan perlindungan data daftar hitam secara waktu nyata.
          </p>
          <span class="pill-badge badge-live" style="margin-top:10px"><span class="live-dot"></span> Layanan Otomatis 24 Jam</span>
        </div>

        <div class="footer-col">
          <h4 class="footer-heading">Layanan</h4>
          <ul class="footer-links">
            <li><button type="button" data-footer-tab="mall">Katalog Produk</button></li>
            <li><button type="button" data-footer-tab="wtb">Pasar WTB</button></li>
            <li><button type="button" data-footer-tab="wallet">Dompet Saldo Alcsta</button></li>
            <li><button type="button" data-footer-tab="orders">Cek Pesanan</button></li>
            <li><button type="button" data-footer-tab="blacklist">Cek Daftar Hitam</button></li>
          </ul>
        </div>

        <div class="footer-col">
          <h4 class="footer-heading">Informasi &amp; Legal</h4>
          <ul class="footer-links">
            <li><button type="button" data-legal-key="about">Tentang Kami</button></li>
            <li><button type="button" data-legal-key="terms">Syarat &amp; Ketentuan</button></li>
            <li><button type="button" data-legal-key="privacy">Kebijakan Privasi</button></li>
            <li><button type="button" data-legal-key="credits">Kredit &amp; Pengakuan</button></li>
            <li><button type="button" data-legal-key="help">Pusat Bantuan</button></li>
            <li><a href="https://t.me/CeXenon" target="_blank" rel="noopener">Kontak Resmi @CeXenon</a></li>
          </ul>
        </div>
      </div>
      <div class="footer-bottom">
        <span>&copy; 2026 AlcstaMall (alcstamall.my.id). Seluruh hak cipta dilindungi.</span>
        <span class="muted">AlcstaMall Operation Team</span>
      </div>
    `;

    el.querySelectorAll('[data-footer-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        window.AlcstaApp?.setTab(b.dataset.footerTab);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
    el.querySelectorAll('[data-legal-key]').forEach((b) => {
      b.addEventListener('click', () => openLegalModal(b.dataset.legalKey));
    });
  }

  window.FooterUI = { renderFooter, openLegalModal };
})();
