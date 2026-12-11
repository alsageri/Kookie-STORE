/**
 * KOOKIE STORE HUB v3.0 — MANAJEMEN KAS TERPISAH:
 * 1. Kas Kookie Store (Bank Jago + QRIS Kookies Store Transit + BCA/BSI Geri/Seabank)
 * 2. Kas Ibu / Nasi Kuning (BSI Intan + QRIS Nasi Kuning Transit + Tunai Ibu)
 * Dilengkapi Modal Cairkan QRIS (Settlement) 1-Klik dengan catat otomatis Biaya MDR.
 */

(function () {
  const NAMA_BULAN = [
    '', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  const kookieState = {
    tahun: new Date().getFullYear(),
    bulan: new Date().getMonth() + 1,
    rekening: 'ALL',
    search: ''
  };

  const ibuState = {
    tahun: new Date().getFullYear(),
    bulan: new Date().getMonth() + 1,
    rekening: 'ALL',
    search: ''
  };

  // ==================== 1. MODUL KAS KOOKIE STORE ====================

  function renderKasKookie() {
    const container = document.getElementById('view-kas-kookie');
    if (!container) return;

    const d = KookieApp.computeAnalytics({ tahun: kookieState.tahun, bulan: kookieState.bulan });
    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;

    const transitSaldo = d.highlights.saldoTransitKookie;
    const bankJagoSaldo = d.highlights.saldoBankJago;
    const totalNonTransit = d.kasKookie.filter(r => !r.isTransit).reduce((s, r) => s + r.saldoAkhir, 0);

    // Filter mutasi khusus rekening Kookie Store
    const kookieTxs = (KookieApp.store.transaksi || []).filter(t => {
      if (KookieApp.isIbuAccount(t.metode_bayar)) return false;
      const tgl = String(t.tanggal || '');
      const y = tgl.length >= 4 ? Number(tgl.slice(0, 4)) : 0;
      const m = tgl.length >= 7 ? Number(tgl.slice(5, 7)) : 0;
      if (kookieState.tahun !== 'ALL' && y !== Number(kookieState.tahun)) return false;
      if (kookieState.bulan !== 'ALL' && m !== Number(kookieState.bulan)) return false;
      if (kookieState.rekening !== 'ALL' && String(t.metode_bayar || '').toLowerCase() !== kookieState.rekening.toLowerCase()) return false;
      if (kookieState.search) {
        const hay = `${t.kode} ${t.nama_pihak} ${t.nama_produk} ${t.kategori_transaksi} ${t.metode_bayar} ${t.catatan}`.toLowerCase();
        if (!hay.includes(kookieState.search.toLowerCase())) return false;
      }
      return true;
    });

    const bulanOpts = `<option value="ALL" ${kookieState.bulan === 'ALL' ? 'selected' : ''}>Semua Bulan</option>` +
      NAMA_BULAN.slice(1).map((n, i) => `<option value="${i + 1}" ${Number(kookieState.bulan) === i + 1 ? 'selected' : ''}>${n}</option>`).join('');
    const tahunOpts = `<option value="ALL" ${kookieState.tahun === 'ALL' ? 'selected' : ''}>Semua Tahun</option>` +
      d.periode.daftarTahun.map(y => `<option value="${y}" ${Number(kookieState.tahun) === y ? 'selected' : ''}>${y}</option>`).join('');
    const rekOpts = `<option value="ALL">Semua Rekening Kookie</option>` +
      d.kasKookie.map(r => `<option value="${esc(r.rekening)}" ${kookieState.rekening === r.rekening ? 'selected' : ''}>${esc(r.rekening)}</option>`).join('');

    container.innerHTML = `
      <div class="section-bar">
        <div>
          <div class="dash-greeting">Kas Kookie Store</div>
          <p class="dash-meta">Rekening utama: <b>Bank Jago</b> &bull; QRIS GoPay Merchant: <b>"Kookies Store"</b></p>
        </div>
        <div class="controls-row">
          <button type="button" id="btnKookieAddOrder" class="btn-primary sm">
            <i data-lucide="plus"></i><span>Order Kookie</span>
          </button>
          <button type="button" id="btnKookieAddStock" class="btn-pill">
            <i data-lucide="package-plus"></i><span>Belanja Stok</span>
          </button>
          <button type="button" id="btnKookieExport" class="btn-pill">
            <i data-lucide="download"></i><span>CSV</span>
          </button>
        </div>
      </div>

      <!-- BANNER DOMPET TRANSIT QRIS KOOKIES STORE -->
      <div class="transit-banner">
        <div class="transit-info">
          <h3>Dompet Transit QRIS "Kookies Store"</h3>
          <p>Menampung pembayaran QRIS harian sebelum cair H+1 ke <b>Bank Jago</b> (selisih otomatis tercatat sebagai Biaya MDR).</p>
        </div>
        <div class="controls-row">
          <div style="text-align:right;margin-right:6px;">
            <div style="font-size:0.72rem;opacity:0.85;">Saldo Menunggu Cair</div>
            <div class="transit-amount sensitive-value">${fmt(transitSaldo)}</div>
          </div>
          <button type="button" id="btnSettleKookie" class="btn-pill butter">
            <i data-lucide="arrow-right-left"></i>
            <span>Cairkan QRIS &rarr; Bank Jago</span>
          </button>
        </div>
      </div>

      <!-- 3 KPI RINGKAS KOOKIE -->
      <div class="kpi-grid-3">
        <div class="kpi-card maroon">
          <div class="kpi-top"><span class="kpi-label">Saldo Bank Jago (Real)</span><span class="badge-pill maroon">Utama</span></div>
          <div class="kpi-num sensitive-value">${fmt(bankJagoSaldo)}</div>
          <div class="kpi-sub">Rekening operasional &amp; tujuan cair QRIS</div>
        </div>
        <div class="kpi-card sage">
          <div class="kpi-top"><span class="kpi-label">Total Kas Kookie (Di Bank/Tunai)</span><span class="badge-pill sage">Cair</span></div>
          <div class="kpi-num sensitive-value">${fmt(totalNonTransit)}</div>
          <div class="kpi-sub">Di luar Transit QRIS (${fmt(transitSaldo)})</div>
        </div>
        <div class="kpi-card butter">
          <div class="kpi-top"><span class="kpi-label">BCA — Dana Bebas</span><span class="badge-pill butter">Terkunci</span></div>
          <div class="kpi-num sensitive-value">${fmt(d.titipanBca.danaBebasBca)}</div>
          <div class="kpi-sub">Total BCA ${fmt(d.titipanBca.saldoBcaTotal)} &minus; Wajib Endap ${fmt(d.titipanBca.wajibMengendap)}</div>
        </div>
      </div>

      <!-- TABEL SALDO REKENING KOOKIE -->
      <div class="clay-card" style="margin-bottom:14px;">
        <div class="section-head">
          <div>
            <h3 class="section-title">Posisi Saldo per Rekening Kookie Store</h3>
            <p class="section-sub">Cocokkan kolom Saldo Akhir dengan saldo m-banking masing-masing</p>
          </div>
        </div>
        <div class="table-scroll">
          <table class="clay-table dense">
            <thead>
              <tr>
                <th>Rekening / Dompet</th>
                <th class="num">Saldo Awal</th>
                <th class="num">Masuk Periode</th>
                <th class="num">Keluar Periode</th>
                <th class="num">Saldo Akhir</th>
              </tr>
            </thead>
            <tbody>
              ${d.kasKookie.map(r => `
                <tr>
                  <td class="font-bold">
                    ${esc(r.rekening)}
                    ${r.isTransit ? ' <span class="badge-pill butter">Transit</span>' : ''}
                  </td>
                  <td class="num sensitive-value">${fmt(r.saldoAwal)}</td>
                  <td class="num text-sage sensitive-value">${r.masukPeriode ? '+' + fmt(r.masukPeriode) : '-'}</td>
                  <td class="num text-terracotta sensitive-value">${r.keluarPeriode ? '-' + fmt(r.keluarPeriode) : '-'}</td>
                  <td class="num font-bold sensitive-value">${fmt(r.saldoAkhir)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- TABEL MUTASI KAS KOOKIE -->
      <div class="clay-card">
        <div class="section-head">
          <div>
            <h3 class="section-title">Mutasi Kas Kookie Store (${kookieTxs.length} baris)</h3>
            <p class="section-sub">Riwayat uang masuk, belanja stok, operasional, dan pencairan QRIS</p>
          </div>
        </div>
        <div class="filter-bar">
          <div class="search-wrap">
            <i data-lucide="search"></i>
            <input id="kkSearch" type="text" value="${esc(kookieState.search)}" placeholder="Cari kode, nama, produk, atau catatan..." />
          </div>
          <select id="kkBulan" class="clay-select">${bulanOpts}</select>
          <select id="kkTahun" class="clay-select">${tahunOpts}</select>
          <select id="kkRek" class="clay-select">${rekOpts}</select>
        </div>

        <div class="table-scroll">
          <table class="clay-table dense">
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Kode</th>
                <th>Kategori</th>
                <th>Pihak / Produk</th>
                <th>Rekening / QRIS</th>
                <th class="num">Masuk</th>
                <th class="num">Keluar</th>
                <th>Catatan</th>
              </tr>
            </thead>
            <tbody>
              ${kookieTxs.slice(0, 150).map(t => `
                <tr>
                  <td>${esc(t.tanggal)}</td>
                  <td class="font-bold">${esc(t.kode)}</td>
                  <td><span class="badge-pill ${t.kategori_transaksi === 'Settlement QRIS' ? 'butter' : ''}">${esc(t.kategori_transaksi)}</span></td>
                  <td>${esc(t.nama_pihak || '-')}${t.nama_produk ? ` <small class="muted">(${esc(t.nama_produk)})</small>` : ''}</td>
                  <td>${esc(t.metode_bayar)}</td>
                  <td class="num text-sage font-bold sensitive-value">${t.arus_kas === 'Masuk' ? fmt(t.nominal) : '-'}</td>
                  <td class="num text-terracotta font-bold sensitive-value">${t.arus_kas === 'Keluar' ? fmt(t.nominal) : '-'}</td>
                  <td class="muted">${esc(t.catatan || '-')}</td>
                </tr>
              `).join('') || '<tr><td colspan="8" class="empty-cell">Tidak ada mutasi kas Kookie Store pada filter ini.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('btnSettleKookie').addEventListener('click', () => openSettlementModal('kookie', transitSaldo));
    document.getElementById('btnKookieAddOrder').addEventListener('click', () => {
      window.KookieTx && window.KookieTx.openCreate({ kategori_transaksi: 'Order', metode_bayar: 'QRIS Kookies Store (Transit)' });
    });
    document.getElementById('btnKookieAddStock').addEventListener('click', () => {
      window.KookieTx && window.KookieTx.openCreate({ kategori_transaksi: 'Stock', metode_bayar: 'Bank Jago' });
    });
    document.getElementById('btnKookieExport').addEventListener('click', () => {
      KookieApp.downloadCsv(
        `Mutasi_Kas_Kookie_${KookieApp.todayISO()}.csv`,
        ['Tanggal', 'Kode', 'Kategori', 'Pihak', 'Produk', 'Rekening', 'Arus', 'Nominal', 'Catatan'],
        kookieTxs.map(t => [t.tanggal, t.kode, t.kategori_transaksi, t.nama_pihak, t.nama_produk, t.metode_bayar, t.arus_kas, t.nominal, t.catatan])
      );
    });

    document.getElementById('kkBulan').addEventListener('change', (e) => { kookieState.bulan = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value); renderKasKookie(); });
    document.getElementById('kkTahun').addEventListener('change', (e) => { kookieState.tahun = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value); renderKasKookie(); });
    document.getElementById('kkRek').addEventListener('change', (e) => { kookieState.rekening = e.target.value; renderKasKookie(); });
    let tmr;
    document.getElementById('kkSearch').addEventListener('input', (e) => {
      clearTimeout(tmr);
      tmr = setTimeout(() => { kookieState.search = e.target.value.trim(); renderKasKookie(); }, 250);
    });

    if (window.lucide) lucide.createIcons();
  }

  // ==================== 2. MODUL KAS IBU (NASI KUNING) ====================

  function renderKasIbu() {
    const container = document.getElementById('view-kas-ibu');
    if (!container) return;

    const d = KookieApp.computeAnalytics({ tahun: ibuState.tahun, bulan: ibuState.bulan });
    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;

    const ibu = d.ibuIntan;
    const transitIbu = d.highlights.saldoTransitIbu;
    const bsiIntan = d.highlights.saldoBsiIntan;

    const ibuTxs = (KookieApp.store.transaksi || []).filter(t => {
      const katLow = String(t.kategori_transaksi || '').toLowerCase();
      const isIbuTx = katLow.includes('ibu') || KookieApp.isIbuAccount(t.metode_bayar);
      if (!isIbuTx) return false;
      const tgl = String(t.tanggal || '');
      const y = tgl.length >= 4 ? Number(tgl.slice(0, 4)) : 0;
      const m = tgl.length >= 7 ? Number(tgl.slice(5, 7)) : 0;
      if (ibuState.tahun !== 'ALL' && y !== Number(ibuState.tahun)) return false;
      if (ibuState.bulan !== 'ALL' && m !== Number(ibuState.bulan)) return false;
      if (ibuState.rekening !== 'ALL' && String(t.metode_bayar || '').toLowerCase() !== ibuState.rekening.toLowerCase()) return false;
      if (ibuState.search) {
        const hay = `${t.kode} ${t.nama_pihak} ${t.nama_produk} ${t.kategori_transaksi} ${t.metode_bayar} ${t.catatan}`.toLowerCase();
        if (!hay.includes(ibuState.search.toLowerCase())) return false;
      }
      return true;
    });

    const bulanOpts = `<option value="ALL" ${ibuState.bulan === 'ALL' ? 'selected' : ''}>Semua Bulan</option>` +
      NAMA_BULAN.slice(1).map((n, i) => `<option value="${i + 1}" ${Number(ibuState.bulan) === i + 1 ? 'selected' : ''}>${n}</option>`).join('');
    const tahunOpts = `<option value="ALL" ${ibuState.tahun === 'ALL' ? 'selected' : ''}>Semua Tahun</option>` +
      d.periode.daftarTahun.map(y => `<option value="${y}" ${Number(ibuState.tahun) === y ? 'selected' : ''}>${y}</option>`).join('');
    const rekOpts = `<option value="ALL">Semua Kantong Ibu</option>` +
      d.kasIbu.map(r => `<option value="${esc(r.rekening)}" ${ibuState.rekening === r.rekening ? 'selected' : ''}>${esc(r.rekening)}</option>`).join('');

    container.innerHTML = `
      <div class="section-bar">
        <div>
          <div class="dash-greeting">Kas Kuliner Ibu Intan (Nasi Kuning)</div>
          <p class="dash-meta">Rekening masuk: <b>BSI Intan (BSI I)</b> &bull; QRIS GoPay Merchant: <b>"Nasi Kuning"</b></p>
        </div>
        <div class="controls-row">
          <button type="button" id="btnIbuAddJualan" class="btn-primary sm sage">
            <i data-lucide="plus"></i><span>Jualan Ibu</span>
          </button>
          <button type="button" id="btnIbuAddHutang" class="btn-pill">
            <i data-lucide="minus-circle"></i><span>Pengeluaran / Hutang Ibu</span>
          </button>
          <button type="button" id="btnIbuExport" class="btn-pill">
            <i data-lucide="download"></i><span>CSV</span>
          </button>
        </div>
      </div>

      <!-- BANNER DOMPET TRANSIT QRIS NASI KUNING -->
      <div class="transit-banner ibu">
        <div class="transit-info">
          <h3>Dompet Transit QRIS "Nasi Kuning"</h3>
          <p>Menampung pembayaran QRIS Nasi Kuning harian sebelum cair H+1 ke <b>BSI Intan (BSI I)</b>.</p>
        </div>
        <div class="controls-row">
          <div style="text-align:right;margin-right:6px;">
            <div style="font-size:0.72rem;opacity:0.85;">Saldo Menunggu Cair</div>
            <div class="transit-amount sensitive-value">${fmt(transitIbu)}</div>
          </div>
          <button type="button" id="btnSettleIbu" class="btn-pill butter">
            <i data-lucide="arrow-right-left"></i>
            <span>Cairkan QRIS &rarr; BSI Intan</span>
          </button>
        </div>
      </div>

      <!-- 3 KPI RINGKAS KAS IBU -->
      <div class="kpi-grid-3">
        <div class="kpi-card sage">
          <div class="kpi-top"><span class="kpi-label">Hak Bersih Ibu Intan (Kumulatif)</span><span class="badge-pill sage">Hak Ibu</span></div>
          <div class="kpi-num sensitive-value">${fmt(ibu.hakBersihIbu)}</div>
          <div class="kpi-sub">Saldo Awal ${fmt(ibu.saldoAwal)} + Jualan &minus; Pengeluaran/MDR</div>
        </div>
        <div class="kpi-card maroon">
          <div class="kpi-top"><span class="kpi-label">Saldo BSI Intan (Real)</span><span class="badge-pill maroon">BSI I</span></div>
          <div class="kpi-num sensitive-value">${fmt(bsiIntan)}</div>
          <div class="kpi-sub">Total Kantong Ibu (BSI+Transit+Tunai): ${fmt(ibu.totalKasKantongIbu)}</div>
        </div>
        <div class="kpi-card butter">
          <div class="kpi-top"><span class="kpi-label">Periode Terpilih</span><span class="badge-pill butter">Arus Ibu</span></div>
          <div class="kpi-num text-sage sensitive-value">+${fmt(ibu.masukPeriode)}</div>
          <div class="kpi-sub">Pengeluaran/Hutang periode ini: <b class="text-terracotta sensitive-value">-${fmt(ibu.keluarPeriode)}</b></div>
        </div>
      </div>

      <!-- TABEL SALDO KANTONG IBU & REKONSILIASI -->
      <div class="clay-card" style="margin-bottom:14px;">
        <div class="section-head">
          <div>
            <h3 class="section-title">Rekonsiliasi Rekening BSI Intan &amp; Kantong Ibu</h3>
            <p class="section-sub">Memisahkan transparan antara Hak Kuliner Ibu Intan dan sisa dana Kookie Store (jika ada)</p>
          </div>
        </div>
        <div class="table-scroll">
          <table class="clay-table dense">
            <thead>
              <tr>
                <th>Kantong / Rekening</th>
                <th class="num">Saldo Awal</th>
                <th class="num">Masuk Periode</th>
                <th class="num">Keluar Periode</th>
                <th class="num">Saldo Akhir</th>
              </tr>
            </thead>
            <tbody>
              ${d.kasIbu.map(r => `
                <tr>
                  <td class="font-bold">
                    ${esc(r.rekening)}
                    ${r.isTransit ? ' <span class="badge-pill butter">Transit</span>' : ''}
                  </td>
                  <td class="num sensitive-value">${fmt(r.saldoAwal)}</td>
                  <td class="num text-sage sensitive-value">${r.masukPeriode ? '+' + fmt(r.masukPeriode) : '-'}</td>
                  <td class="num text-terracotta sensitive-value">${r.keluarPeriode ? '-' + fmt(r.keluarPeriode) : '-'}</td>
                  <td class="num font-bold sensitive-value">${fmt(r.saldoAkhir)}</td>
                </tr>
              `).join('')}
              <tr class="total-row">
                <td>Total Uang di Kantong Ibu (BSI I + Transit + Tunai Ibu)</td>
                <td colspan="3" class="muted"></td>
                <td class="num sensitive-value">${fmt(ibu.totalKasKantongIbu)}</td>
              </tr>
              <tr>
                <td class="font-bold text-sage">Hak Bersih Kuliner Ibu Intan</td>
                <td colspan="3" class="muted">Saldo Awal Ibu + Semua Jualan Ibu &minus; Semua Pengeluaran/Hutang/MDR Ibu</td>
                <td class="num font-bold text-sage sensitive-value">${fmt(ibu.hakBersihIbu)}</td>
              </tr>
              <tr>
                <td class="font-bold text-maroon">Selisih (Dana Kookie Store di BSI Intan / Belum Dipindah)</td>
                <td colspan="3" class="muted">Jika positif, dana milik Kookie Store masih berada di rekening BSI Intan</td>
                <td class="num font-bold text-maroon sensitive-value">${fmt(ibu.selisihUangKookieDiBsi)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- TABEL MUTASI KAS IBU -->
      <div class="clay-card">
        <div class="section-head">
          <div>
            <h3 class="section-title">Mutasi Kas Ibu Intan (${ibuTxs.length} baris)</h3>
            <p class="section-sub">Seluruh catatan penjualan Nasi Kuning, pengeluaran/hutang Ibu, dan pencairan QRIS</p>
          </div>
        </div>
        <div class="filter-bar">
          <div class="search-wrap">
            <i data-lucide="search"></i>
            <input id="ibSearch" type="text" value="${esc(ibuState.search)}" placeholder="Cari kode, uraian menu/keperluan, atau catatan..." />
          </div>
          <select id="ibBulan" class="clay-select">${bulanOpts}</select>
          <select id="ibTahun" class="clay-select">${tahunOpts}</select>
          <select id="ibRek" class="clay-select">${rekOpts}</select>
        </div>
        <div class="table-scroll">
          <table class="clay-table dense">
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Kode</th>
                <th>Kategori</th>
                <th>Uraian / Pihak</th>
                <th>Rekening / QRIS</th>
                <th class="num">Masuk</th>
                <th class="num">Keluar</th>
                <th>Catatan</th>
              </tr>
            </thead>
            <tbody>
              ${ibuTxs.slice(0, 150).map(t => `
                <tr>
                  <td>${esc(t.tanggal)}</td>
                  <td class="font-bold">${esc(t.kode)}</td>
                  <td><span class="badge-pill ${t.kategori_transaksi === 'Jualan Ibu Intan' ? 'sage' : (t.kategori_transaksi === 'Settlement QRIS' ? 'butter' : 'terracotta')}">${esc(t.kategori_transaksi)}</span></td>
                  <td>${esc(t.nama_pihak || t.nama_produk || '-')}</td>
                  <td>${esc(t.metode_bayar)}</td>
                  <td class="num text-sage font-bold sensitive-value">${t.arus_kas === 'Masuk' ? fmt(t.nominal) : '-'}</td>
                  <td class="num text-terracotta font-bold sensitive-value">${t.arus_kas === 'Keluar' ? fmt(t.nominal) : '-'}</td>
                  <td class="muted">${esc(t.catatan || '-')}</td>
                </tr>
              `).join('') || '<tr><td colspan="8" class="empty-cell">Belum ada mutasi kas Ibu Intan pada filter ini.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('btnSettleIbu').addEventListener('click', () => openSettlementModal('ibu', transitIbu));
    document.getElementById('btnIbuAddJualan').addEventListener('click', () => {
      window.KookieTx && window.KookieTx.openCreate({
        kategori_transaksi: 'Jualan Ibu Intan',
        nama_pihak: 'Ibu Intan (Nasi Kuning)',
        nama_produk: 'Naskun',
        metode_bayar: 'QRIS Nasi Kuning (Transit)'
      });
    });
    document.getElementById('btnIbuAddHutang').addEventListener('click', () => {
      window.KookieTx && window.KookieTx.openCreate({
        kategori_transaksi: 'Hutang Ibu Intan',
        nama_pihak: 'Ibu Intan (Nasi Kuning)',
        nama_produk: 'Naskun',
        metode_bayar: 'BSI Intan'
      });
    });
    document.getElementById('btnIbuExport').addEventListener('click', () => {
      KookieApp.downloadCsv(
        `Mutasi_Kas_Ibu_${KookieApp.todayISO()}.csv`,
        ['Tanggal', 'Kode', 'Kategori', 'Uraian', 'Rekening', 'Arus', 'Nominal', 'Catatan'],
        ibuTxs.map(t => [t.tanggal, t.kode, t.kategori_transaksi, t.nama_pihak || t.nama_produk, t.metode_bayar, t.arus_kas, t.nominal, t.catatan])
      );
    });

    document.getElementById('ibBulan').addEventListener('change', (e) => { ibuState.bulan = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value); renderKasIbu(); });
    document.getElementById('ibTahun').addEventListener('change', (e) => { ibuState.tahun = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value); renderKasIbu(); });
    document.getElementById('ibRek').addEventListener('change', (e) => { ibuState.rekening = e.target.value; renderKasIbu(); });
    let tmr;
    document.getElementById('ibSearch').addEventListener('input', (e) => {
      clearTimeout(tmr);
      tmr = setTimeout(() => { ibuState.search = e.target.value.trim(); renderKasIbu(); }, 250);
    });

    if (window.lucide) lucide.createIcons();
  }

  // ==================== 3. MODAL CAIRKAN QRIS (SETTLEMENT 1-KLIK) ====================

  function openSettlementModal(unit, defaultBruto) {
    const isIbu = unit === 'ibu';
    const srcWallet = isIbu ? 'QRIS Nasi Kuning (Transit)' : 'QRIS Kookies Store (Transit)';
    const dstBank = isIbu ? 'BSI Intan' : 'Bank Jago';
    const labelUnit = isIbu ? 'QRIS "Nasi Kuning" → BSI Intan' : 'QRIS "Kookies Store" → Bank Jago';
    const initVal = Math.max(0, Math.round(Number(defaultBruto) || 0));

    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="settleBackdrop">
        <div class="modal-card sm">
          <div class="modal-head">
            <h3>Cairkan QRIS (${isIbu ? 'Kas Ibu' : 'Kookie Store'})</h3>
            <button type="button" class="icon-btn" id="btnCloseSettle"><i data-lucide="x"></i></button>
          </div>

          <div class="mode-banner">
            Jalur: <strong>${labelUnit}</strong><br/>
            Masukkan nominal bruto yang dicairkan dan nominal bersih yang masuk di m-banking. Selisihnya otomatis dicatat sebagai <b>Biaya Admin / MDR QRIS</b>.
          </div>

          <form id="formSettleQris">
            <div class="field-group" style="margin-bottom:10px;">
              <label for="stTanggal">Tanggal Cair (Di M-Banking)</label>
              <input id="stTanggal" type="date" value="${KookieApp.todayISO()}" required />
            </div>

            <div class="form-grid-2" style="margin-bottom:10px;">
              <div class="field-group">
                <label for="stBruto">Nominal Bruto Transit (Rp)</label>
                <input id="stBruto" type="number" min="1" step="1" value="${initVal}" required />
              </div>
              <div class="field-group">
                <label for="stBersih">Nominal Bersih Masuk ${dstBank} (Rp)</label>
                <input id="stBersih" type="number" min="0" step="1" value="${initVal}" required />
              </div>
            </div>

            <div class="bca-lock-bar" style="margin-bottom:10px;">
              <span>Otomatis dicatat sebagai Biaya Admin / MDR:</span>
              <strong id="stMdrPreview" class="text-terracotta">Rp 0</strong>
            </div>

            <div class="field-group">
              <label for="stCatatan">Catatan (Opsional)</label>
              <input id="stCatatan" type="text" placeholder="Mis. Pencairan GoPay Merchant H+1" />
            </div>

            <div class="modal-foot">
              <button type="button" class="btn-pill" id="btnCancelSettle">Batal</button>
              <button type="submit" id="btnSubmitSettle" class="btn-primary ${isIbu ? 'sage' : ''}">
                <i data-lucide="check-circle-2"></i>
                <span>Proses Cairkan QRIS</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    `;

    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnCloseSettle').addEventListener('click', close);
    document.getElementById('btnCancelSettle').addEventListener('click', close);
    document.getElementById('settleBackdrop').addEventListener('click', (e) => { if (e.target.id === 'settleBackdrop') close(); });

    const inpBruto = document.getElementById('stBruto');
    const inpBersih = document.getElementById('stBersih');
    const mdrEl = document.getElementById('stMdrPreview');
    const updateMdr = () => {
      const mdr = Math.max(0, (Number(inpBruto.value) || 0) - (Number(inpBersih.value) || 0));
      mdrEl.textContent = KookieApp.formatRupiah(mdr);
    };
    inpBruto.addEventListener('input', updateMdr);
    inpBersih.addEventListener('input', updateMdr);

    document.getElementById('formSettleQris').addEventListener('submit', async (e) => {
      e.preventDefault();
      const tanggal = document.getElementById('stTanggal').value;
      const bruto = Math.round(Number(inpBruto.value) || 0);
      const bersih = Math.round(Number(inpBersih.value) || 0);
      const catatan = document.getElementById('stCatatan').value.trim();

      if (bruto <= 0 || bersih < 0 || bersih > bruto) {
        KookieApp.showToast('Nominal bersih tidak boleh melebihi nominal bruto.');
        return;
      }

      const mdr = bruto - bersih;
      const btn = document.getElementById('btnSubmitSettle');
      btn.disabled = true;
      btn.textContent = 'Menyimpan pencairan...';

      try {
        const baseStlKode = KookieApp.generateNextKode('Settlement QRIS');
        const baseNum = parseInt(baseStlKode.split('-')[1], 10) || 1;
        const kodeOut = 'STL-' + String(baseNum).padStart(4, '0');
        const kodeIn = 'STL-' + String(baseNum + 1).padStart(4, '0');
        const pihak = isIbu ? 'Ibu Intan (Nasi Kuning)' : 'Kookie Store (GoPay Merchant)';
        const produk = isIbu ? 'Naskun' : '-';
        const noteText = catatan || `Cairkan ${labelUnit}`;

        const rows = [];
        if (bersih > 0) {
          rows.push({
            kode: kodeOut,
            tanggal,
            kategori_transaksi: 'Settlement QRIS',
            nama_pihak: pihak,
            no_wa: '',
            nama_produk: produk,
            jenis_akun: '-',
            durasi: '-',
            email_akun: '',
            password: '',
            profile: '-',
            pin: '-',
            nominal: bersih,
            arus_kas: 'Keluar',
            metode_bayar: srcWallet,
            tgl_expired: null,
            catatan: noteText + ' (Keluar Transit)'
          });
          rows.push({
            kode: kodeIn,
            tanggal,
            kategori_transaksi: 'Settlement QRIS',
            nama_pihak: pihak,
            no_wa: '',
            nama_produk: produk,
            jenis_akun: '-',
            durasi: '-',
            email_akun: '',
            password: '',
            profile: '-',
            pin: '-',
            nominal: bersih,
            arus_kas: 'Masuk',
            metode_bayar: dstBank,
            tgl_expired: null,
            catatan: noteText + ' (Masuk Rekening)'
          });
        }

        if (mdr > 0) {
          const mdrKat = isIbu ? 'Hutang Ibu Intan' : 'Operasional';
          const mdrKode = KookieApp.generateNextKode(mdrKat);
          rows.push({
            kode: mdrKode,
            tanggal,
            kategori_transaksi: mdrKat,
            nama_pihak: pihak,
            no_wa: '',
            nama_produk: produk,
            jenis_akun: '-',
            durasi: '-',
            email_akun: '',
            password: '',
            profile: '-',
            pin: '-',
            nominal: mdr,
            arus_kas: 'Keluar',
            metode_bayar: srcWallet,
            tgl_expired: null,
            catatan: `Biaya Admin / MDR ${srcWallet}`
          });
        }

        KookieApp.state.pauseRealtime = true;
        const { error } = await KookieApp.sb.from('transaksi').insert(rows);
        if (error) throw error;

        close();
        KookieApp.showToast(`Pencairan QRIS berhasil! ${KookieApp.formatRupiah(bersih)} masuk ke ${dstBank}` + (mdr > 0 ? ` (MDR ${KookieApp.formatRupiah(mdr)})` : ''));
        await KookieApp.syncAllData(true);
      } catch (err) {
        KookieApp.showToast('Gagal mencairkan QRIS: ' + err.message);
        btn.disabled = false;
        btn.textContent = 'Proses Cairkan QRIS';
      } finally {
        KookieApp.state.pauseRealtime = false;
      }
    });

    if (window.lucide) lucide.createIcons();
  }

  window.KookieKas = { openSettlementModal };
  KookieApp.registerModule('kas-kookie', renderKasKookie);
  KookieApp.registerModule('kas-ibu', renderKasIbu);
})();
