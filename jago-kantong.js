/**
 * KOOKIE STORE HUB v3.7 — MANAJEMEN 3 KANTONG BANK JAGO
 * Alur:
 * 1. Pencairan QRIS / Pembayaran masuk ke 'Bank Jago' (Kantong Utama)
 * 2. Akhir bulan -> Tutup Buku 1-Klik:
 *    - Modal awal bulan dipindah ke 'Jago - Kantong Kookies Store'
 *    - Sisanya dipindah ke 'Jago - Kantong Tabungan'
 * 3. Bebas pindah antar kantong tanpa mengubah P&L (kategori 'Pindah Kantong Jago')
 */

(function () {
  const JAGO_POCKETS = [
    { key: 'Bank Jago', label: 'Kantong Utama (Bank Jago)', desc: 'Pintu masuk pencairan QRIS & hasil penjualan', badge: 'maroon', tag: 'Pintu Masuk' },
    { key: 'Jago - Kantong Kookies Store', label: 'Kantong Kookies Store', desc: 'Modal putar awal bulan & belanja stok', badge: 'sage', tag: 'Modal Putar' },
    { key: 'Jago - Kantong Tabungan', label: 'Kantong Tabungan', desc: 'Sisa profit akhir bulan (Saving)', badge: 'butter', tag: 'Tabungan' }
  ];

  let _observer = null;
  let _injecting = false;

  function renderJagoPanelInto(container) {
    if (!container || _injecting) return;
    if (!window.KookieApp || !KookieApp.state || !KookieApp.state.isLoaded) return;

    _injecting = true;
    try {
      const existing = container.querySelector('#jagoKantongPanel');
      if (existing) existing.remove();

      const d = KookieApp.computeAnalytics({ tahun: 'ALL', bulan: 'ALL' });
      const jp = d.jagoPockets || { utama: d.highlights.saldoBankJago || 0, modal: 0, tabungan: 0, total: d.highlights.saldoBankJago || 0 };
      const fmt = KookieApp.formatRupiah;
      const esc = KookieApp.escapeHtml;

      const panel = document.createElement('div');
      panel.id = 'jagoKantongPanel';
      panel.className = 'clay-card jago-pocket-card';
      panel.style.marginBottom = '14px';
      panel.innerHTML = `
        <div class="section-head">
          <div>
            <h3 class="section-title">Manajemen 3 Kantong Bank Jago</h3>
            <p class="section-sub">
              Total Gabungan Bank Jago: <b class="text-maroon sensitive-value">${fmt(jp.total)}</b>
              &bull; Pencairan QRIS masuk ke <b>Kantong Utama</b>, akhir bulan dibagi ke <b>Kookies Store</b> &amp; <b>Tabungan</b>
            </p>
          </div>
          <div class="controls-row">
            <button type="button" id="btnJagoTutupBuku" class="btn-primary sm">
              <i data-lucide="split"></i><span>Tutup Buku Akhir Bulan</span>
            </button>
            <button type="button" id="btnJagoPindah" class="btn-pill">
              <i data-lucide="arrow-right-left"></i><span>Pindah Kantong</span>
            </button>
            <button type="button" id="btnJagoSaldoAwal" class="btn-pill">
              <i data-lucide="sliders-horizontal"></i><span>Saldo Awal</span>
            </button>
          </div>
        </div>

        <div class="kpi-grid-3" style="margin-bottom:0;">
          <div class="kpi-card maroon" style="margin-bottom:0;">
            <div class="kpi-top">
              <span class="kpi-label">1. Kantong Utama (Bank Jago)</span>
              <span class="badge-pill maroon">Pintu Masuk</span>
            </div>
            <div class="kpi-num sensitive-value">${fmt(jp.utama)}</div>
            <div class="kpi-sub">Pencairan QRIS &amp; hasil penjualan berjalan</div>
          </div>

          <div class="kpi-card sage" style="margin-bottom:0;">
            <div class="kpi-top">
              <span class="kpi-label">2. Kantong Kookies Store</span>
              <span class="badge-pill sage">Modal Putar</span>
            </div>
            <div class="kpi-num sensitive-value">${fmt(jp.modal)}</div>
            <div class="kpi-sub">Modal awal bulan untuk belanja stok &amp; induk</div>
          </div>

          <div class="kpi-card butter" style="margin-bottom:0;">
            <div class="kpi-top">
              <span class="kpi-label">3. Kantong Tabungan</span>
              <span class="badge-pill butter">Saving</span>
            </div>
            <div class="kpi-num sensitive-value">${fmt(jp.tabungan)}</div>
            <div class="kpi-sub">Sisa hasil penjualan setelah sisihkan modal</div>
          </div>
        </div>
      `;

      // Sisipkan tepat setelah banner Transit QRIS (atau di paling atas jika banner tidak ada)
      const transitBanner = container.querySelector('.transit-banner');
      if (transitBanner && transitBanner.parentNode === container) {
        transitBanner.insertAdjacentElement('afterend', panel);
      } else {
        container.prepend(panel);
      }

      const btnTutup = panel.querySelector('#btnJagoTutupBuku');
      const btnPindah = panel.querySelector('#btnJagoPindah');
      const btnSaldo = panel.querySelector('#btnJagoSaldoAwal');
      if (btnTutup) btnTutup.addEventListener('click', openTutupBukuModal);
      if (btnPindah) btnPindah.addEventListener('click', openTransferModal);
      if (btnSaldo) btnSaldo.addEventListener('click', openSaldoAwalJagoModal);

      if (window.lucide) lucide.createIcons();
    } finally {
      _injecting = false;
    }
  }

  function enhanceKasKookieView() {
    const container = document.getElementById('view-kas-kookie');
    if (!container) return;
    renderJagoPanelInto(container);

    // Pasang observer sekali saja agar saat kas.js re-render (mis. ganti filter), panel 3 Kantong Jago tetap tampil
    if (!_observer) {
      _observer = new MutationObserver(() => {
        if (_injecting) return;
        const c = document.getElementById('view-kas-kookie');
        if (c && c.children.length > 0 && !c.querySelector('#jagoKantongPanel')) {
          renderJagoPanelInto(c);
        }
      });
      _observer.observe(container, { childList: true });
    }
  }

  // ==================== MODAL 1: TUTUP BUKU AKHIR BULAN (1-KLIK BAGI 2 KANTONG) ====================

  function openTutupBukuModal() {
    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;
    const d = KookieApp.computeAnalytics({ tahun: 'ALL', bulan: 'ALL' });
    const saldoUtama = d.jagoPockets ? d.jagoPockets.utama : (d.highlights.saldoBankJago || 0);
    const targetModal = Number((KookieApp.store.pengaturan.parameter || {}).modal_putar) || 0;

    const defModal = saldoUtama > 0 ? Math.min(saldoUtama, targetModal > 0 ? targetModal : 0) : 0;
    const defTabungan = Math.max(0, saldoUtama - defModal);
    const today = KookieApp.todayISO();

    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="tbBackdrop">
        <div class="modal-card sm">
          <div class="modal-head">
            <h3>Tutup Buku Akhir Bulan — Bagi Kantong Jago</h3>
            <button type="button" class="icon-btn" id="btnCloseTb"><i data-lucide="x"></i></button>
          </div>

          <div class="mode-banner">
            Saldo <strong>Kantong Utama (Bank Jago)</strong> saat ini: <strong class="sensitive-value">${fmt(saldoUtama)}</strong><br/>
            Target Modal Putar (Pengaturan): <strong class="sensitive-value">${fmt(targetModal)}</strong><br/>
            <small>Transfer antar kantong tercatat sebagai <code>Pindah Kantong Jago</code> sehingga <b>tidak mengubah Omzet maupun Laba</b>.</small>
          </div>

          <form id="formTutupBuku">
            <div class="field-group" style="margin-bottom:10px;">
              <label for="tbTgl">Tanggal Tutup Buku</label>
              <input id="tbTgl" type="date" value="${esc(today)}" required />
            </div>

            <div class="field-group" style="margin-bottom:10px;">
              <label for="tbModal">1. Pindah ke Kantong Kookies Store (Modal Awal Bulan)</label>
              <input id="tbModal" type="number" min="0" step="1" value="${Math.round(defModal)}" required />
            </div>

            <div class="field-group" style="margin-bottom:10px;">
              <label for="tbTabungan">2. Sisanya Pindah ke Kantong Tabungan (Saving)</label>
              <input id="tbTabungan" type="number" min="0" step="1" value="${Math.round(defTabungan)}" required />
            </div>

            <div id="tbPreview" style="padding:9px 12px;border-radius:10px;background:var(--sage-soft);font-size:0.78rem;margin-bottom:10px;"></div>

            <div class="field-group" style="margin-bottom:10px;">
              <label for="tbCatatan">Catatan Tutup Buku</label>
              <input id="tbCatatan" type="text" value="Tutup buku akhir bulan — pembagian kantong Bank Jago" />
            </div>

            <div class="modal-foot">
              <button type="button" class="btn-pill" id="btnCancelTb">Batal</button>
              <button type="submit" id="btnSaveTb" class="btn-primary">
                <i data-lucide="split"></i><span>Eksekusi Pembagian Kantong</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    `;

    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnCloseTb').addEventListener('click', close);
    document.getElementById('btnCancelTb').addEventListener('click', close);
    document.getElementById('tbBackdrop').addEventListener('click', (e) => { if (e.target.id === 'tbBackdrop') close(); });

    const inpModal = document.getElementById('tbModal');
    const inpTab = document.getElementById('tbTabungan');
    const previewEl = document.getElementById('tbPreview');

    const updatePreview = (autoTab = false) => {
      const mVal = Math.max(0, Math.round(Number(inpModal.value) || 0));
      if (autoTab) {
        inpTab.value = Math.max(0, saldoUtama - mVal);
      }
      const tVal = Math.max(0, Math.round(Number(inpTab.value) || 0));
      const totalKeluar = mVal + tVal;
      const sisaUtama = saldoUtama - totalKeluar;
      previewEl.style.background = sisaUtama < 0 ? 'var(--terracotta-soft)' : 'var(--sage-soft)';
      previewEl.innerHTML = `
        Total dipindahkan dari Kantong Utama: <b>${fmt(totalKeluar)}</b><br/>
        Sisa di Kantong Utama setelah tutup buku: <b class="${sisaUtama < 0 ? 'text-terracotta' : 'text-sage'}">${fmt(sisaUtama)}</b>
      `;
    };

    inpModal.addEventListener('input', () => updatePreview(true));
    inpTab.addEventListener('input', () => updatePreview(false));
    updatePreview(false);

    document.getElementById('formTutupBuku').addEventListener('submit', async (e) => {
      e.preventDefault();
      const tgl = document.getElementById('tbTgl').value;
      const keModal = Math.max(0, Math.round(Number(inpModal.value) || 0));
      const keTab = Math.max(0, Math.round(Number(inpTab.value) || 0));
      const cat = document.getElementById('tbCatatan').value.trim();

      if (keModal === 0 && keTab === 0) {
        KookieApp.showToast('Masukkan minimal satu nominal transfer di atas Rp 0.');
        return;
      }

      const btn = document.getElementById('btnSaveTb');
      btn.disabled = true;
      btn.textContent = 'Memproses...';

      const baseKode = KookieApp.generateNextKode('Pindah Kantong Jago');
      const rows = [];

      if (keModal > 0) {
        rows.push(
          {
            kode: baseKode + '-A1', tanggal: tgl, kategori_transaksi: 'Pindah Kantong Jago',
            nama_pihak: 'Pindah ke Kantong Kookies Store (Modal)', no_wa: '', nama_produk: '-',
            jenis_akun: '-', durasi: '-', email_akun: '', password: '', profile: '-', pin: '-',
            nominal: keModal, arus_kas: 'Keluar', metode_bayar: 'Bank Jago', tgl_expired: null, catatan: cat
          },
          {
            kode: baseKode + '-A2', tanggal: tgl, kategori_transaksi: 'Pindah Kantong Jago',
            nama_pihak: 'Modal Awal Bulan dari Kantong Utama', no_wa: '', nama_produk: '-',
            jenis_akun: '-', durasi: '-', email_akun: '', password: '', profile: '-', pin: '-',
            nominal: keModal, arus_kas: 'Masuk', metode_bayar: 'Jago - Kantong Kookies Store', tgl_expired: null, catatan: cat
          }
        );
      }

      if (keTab > 0) {
        rows.push(
          {
            kode: baseKode + '-B1', tanggal: tgl, kategori_transaksi: 'Pindah Kantong Jago',
            nama_pihak: 'Pindah ke Kantong Tabungan (Saving)', no_wa: '', nama_produk: '-',
            jenis_akun: '-', durasi: '-', email_akun: '', password: '', profile: '-', pin: '-',
            nominal: keTab, arus_kas: 'Keluar', metode_bayar: 'Bank Jago', tgl_expired: null, catatan: cat
          },
          {
            kode: baseKode + '-B2', tanggal: tgl, kategori_transaksi: 'Pindah Kantong Jago',
            nama_pihak: 'Saving Akhir Bulan dari Kantong Utama', no_wa: '', nama_produk: '-',
            jenis_akun: '-', durasi: '-', email_akun: '', password: '', profile: '-', pin: '-',
            nominal: keTab, arus_kas: 'Masuk', metode_bayar: 'Jago - Kantong Tabungan', tgl_expired: null, catatan: cat
          }
        );
      }

      try {
        KookieApp.state.pauseRealtime = true;
        const { error } = await KookieApp.sb.from('transaksi').insert(rows);
        if (error) throw error;
        close();
        KookieApp.showToast(`Tutup buku selesai! Modal ${fmt(keModal)} & Tabungan ${fmt(keTab)} berhasil dipindahkan.`);
        await KookieApp.syncAllData(true);
      } catch (err) {
        KookieApp.showToast('Gagal tutup buku: ' + err.message);
        btn.disabled = false;
        btn.textContent = 'Eksekusi Pembagian Kantong';
      } finally {
        KookieApp.state.pauseRealtime = false;
      }
    });

    if (window.lucide) lucide.createIcons();
  }

  // ==================== MODAL 2: PINDAH ANTAR KANTONG BEBAS ====================

  function openTransferModal() {
    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;
    const d = KookieApp.computeAnalytics({ tahun: 'ALL', bulan: 'ALL' });
    const jp = d.jagoPockets || { utama: 0, modal: 0, tabungan: 0 };
    const salMap = {
      'Bank Jago': jp.utama,
      'Jago - Kantong Kookies Store': jp.modal,
      'Jago - Kantong Tabungan': jp.tabungan
    };

    const opts = (sel) => JAGO_POCKETS.map(p =>
      `<option value="${esc(p.key)}" ${p.key === sel ? 'selected' : ''}>${esc(p.label)} (${fmt(salMap[p.key] || 0)})</option>`
    ).join('');

    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="pjBackdrop">
        <div class="modal-card sm">
          <div class="modal-head">
            <h3>Pindah Antar Kantong Bank Jago</h3>
            <button type="button" class="icon-btn" id="btnClosePj"><i data-lucide="x"></i></button>
          </div>

          <form id="formPindahJago">
            <div class="field-group" style="margin-bottom:10px;">
              <label for="pjTgl">Tanggal</label>
              <input id="pjTgl" type="date" value="${KookieApp.todayISO()}" required />
            </div>
            <div class="field-group" style="margin-bottom:10px;">
              <label for="pjDari">Dari Kantong</label>
              <select id="pjDari" required>${opts('Bank Jago')}</select>
            </div>
            <div class="field-group" style="margin-bottom:10px;">
              <label for="pjKe">Ke Kantong</label>
              <select id="pjKe" required>${opts('Jago - Kantong Kookies Store')}</select>
            </div>
            <div class="field-group" style="margin-bottom:10px;">
              <label for="pjNom">Nominal (Rp)</label>
              <input id="pjNom" type="number" min="1" step="1" placeholder="Mis. 500000" required />
            </div>
            <div class="field-group" style="margin-bottom:10px;">
              <label for="pjCat">Catatan</label>
              <input id="pjCat" type="text" placeholder="Mis. Tambah modal stok / ambil tabungan" />
            </div>
            <div class="modal-foot">
              <button type="button" class="btn-pill" id="btnCancelPj">Batal</button>
              <button type="submit" id="btnSavePj" class="btn-primary">
                <i data-lucide="arrow-right-left"></i><span>Pindahkan Sekarang</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    `;

    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnClosePj').addEventListener('click', close);
    document.getElementById('btnCancelPj').addEventListener('click', close);
    document.getElementById('pjBackdrop').addEventListener('click', (e) => { if (e.target.id === 'pjBackdrop') close(); });

    document.getElementById('formPindahJago').addEventListener('submit', async (e) => {
      e.preventDefault();
      const tgl = document.getElementById('pjTgl').value;
      const dari = document.getElementById('pjDari').value;
      const ke = document.getElementById('pjKe').value;
      const nom = Math.round(Number(document.getElementById('pjNom').value) || 0);
      const cat = document.getElementById('pjCat').value.trim();

      if (dari === ke) {
        KookieApp.showToast('Kantong asal dan kantong tujuan tidak boleh sama.');
        return;
      }
      if (nom <= 0) {
        KookieApp.showToast('Nominal harus lebih dari 0.');
        return;
      }

      const btn = document.getElementById('btnSavePj');
      btn.disabled = true;
      btn.textContent = 'Memproses...';

      const baseKode = KookieApp.generateNextKode('Pindah Kantong Jago');
      const rows = [
        {
          kode: baseKode + '-OUT', tanggal: tgl, kategori_transaksi: 'Pindah Kantong Jago',
          nama_pihak: `Transfer ke ${ke}`, no_wa: '', nama_produk: '-',
          jenis_akun: '-', durasi: '-', email_akun: '', password: '', profile: '-', pin: '-',
          nominal: nom, arus_kas: 'Keluar', metode_bayar: dari, tgl_expired: null, catatan: cat
        },
        {
          kode: baseKode + '-IN', tanggal: tgl, kategori_transaksi: 'Pindah Kantong Jago',
          nama_pihak: `Terima dari ${dari}`, no_wa: '', nama_produk: '-',
          jenis_akun: '-', durasi: '-', email_akun: '', password: '', profile: '-', pin: '-',
          nominal: nom, arus_kas: 'Masuk', metode_bayar: ke, tgl_expired: null, catatan: cat
        }
      ];

      try {
        KookieApp.state.pauseRealtime = true;
        const { error } = await KookieApp.sb.from('transaksi').insert(rows);
        if (error) throw error;
        close();
        KookieApp.showToast(`${fmt(nom)} dipindahkan dari ${dari} ke ${ke}!`);
        await KookieApp.syncAllData(true);
      } catch (err) {
        KookieApp.showToast('Gagal pindah kantong: ' + err.message);
        btn.disabled = false;
        btn.textContent = 'Pindahkan Sekarang';
      } finally {
        KookieApp.state.pauseRealtime = false;
      }
    });

    if (window.lucide) lucide.createIcons();
  }

  // ==================== MODAL 3: ATUR SALDO AWAL 3 KANTONG BANK JAGO ====================

  function openSaldoAwalJagoModal() {
    const sa = Object.assign({}, (KookieApp.store.pengaturan || {}).saldo_awal || {});
    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="sajBackdrop">
        <div class="modal-card sm">
          <div class="modal-head">
            <h3>Saldo Awal 3 Kantong Bank Jago</h3>
            <button type="button" class="icon-btn" id="btnCloseSaj"><i data-lucide="x"></i></button>
          </div>
          <div class="mode-banner">
            Atur saldo awal masing-masing kantong Bank Jago agar Saldo Akhir di aplikasi 100% cocok dengan aplikasi Jago di HP-mu.
          </div>
          <form id="formSaj">
            <div class="field-group" style="margin-bottom:10px;">
              <label for="sajUtama">Saldo Awal — Kantong Utama (Bank Jago)</label>
              <input id="sajUtama" type="number" step="1" value="${Number(sa['Bank Jago']) || 0}" required />
            </div>
            <div class="field-group" style="margin-bottom:10px;">
              <label for="sajModal">Saldo Awal — Kantong Kookies Store (Modal)</label>
              <input id="sajModal" type="number" step="1" value="${Number(sa['Jago - Kantong Kookies Store']) || 0}" required />
            </div>
            <div class="field-group" style="margin-bottom:10px;">
              <label for="sajTab">Saldo Awal — Kantong Tabungan</label>
              <input id="sajTab" type="number" step="1" value="${Number(sa['Jago - Kantong Tabungan']) || 0}" required />
            </div>
            <div class="modal-foot">
              <button type="button" class="btn-pill" id="btnCancelSaj">Batal</button>
              <button type="submit" id="btnSaveSaj" class="btn-primary">
                <i data-lucide="save"></i><span>Simpan Saldo Awal</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    `;

    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnCloseSaj').addEventListener('click', close);
    document.getElementById('btnCancelSaj').addEventListener('click', close);
    document.getElementById('sajBackdrop').addEventListener('click', (e) => { if (e.target.id === 'sajBackdrop') close(); });

    document.getElementById('formSaj').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('btnSaveSaj');
      btn.disabled = true;
      btn.textContent = 'Menyimpan...';

      const nextSa = Object.assign({}, (KookieApp.store.pengaturan || {}).saldo_awal || {}, {
        'Bank Jago': Math.round(Number(document.getElementById('sajUtama').value) || 0),
        'Jago - Kantong Kookies Store': Math.round(Number(document.getElementById('sajModal').value) || 0),
        'Jago - Kantong Tabungan': Math.round(Number(document.getElementById('sajTab').value) || 0)
      });

      try {
        KookieApp.state.pauseRealtime = true;
        await KookieApp.savePengaturanKey('saldo_awal', nextSa);
        close();
        KookieApp.showToast('Saldo awal 3 Kantong Bank Jago berhasil disimpan!');
        await KookieApp.syncAllData(true);
      } catch (err) {
        KookieApp.showToast('Gagal menyimpan saldo awal: ' + err.message);
        btn.disabled = false;
        btn.textContent = 'Simpan Saldo Awal';
      } finally {
        KookieApp.state.pauseRealtime = false;
      }
    });

    if (window.lucide) lucide.createIcons();
  }

  window.KookieJago = {
    enhanceKasKookieView,
    openTutupBukuModal,
    openTransferModal,
    openSaldoAwalJagoModal
  };
})();
