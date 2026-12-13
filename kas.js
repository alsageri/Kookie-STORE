/**
 * KOOKIE STORE HUB v4.4 — MANAJEMEN KAS TERPISAH (KOOKIE STORE & KAS IBU + DD-MM-YYYY) & TERPADU (SORTABLE + CROSS-LINKED):
 * 1. Kas Kookie Store (3 Kantong Bank Jago terpadu + QRIS Kookies Store Transit + BCA/BSI Geri/Seabank)
 * 2. Kas Ibu / Nasi Kuning (BSI Intan + QRIS Nasi Kuning Transit + Tunai Ibu + Pindah Dana BSI Intan -> Bank Jago 1-Klik)
 * Dilengkapi Modal Cairkan QRIS (Settlement), Filter Anti-Piutang, Pencarian Anti-Blur, dan Pagination Mutasi.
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
    search: '',
    sortCol: 'tanggal',
    sortDir: 'desc',
    page: 1,
    pageSize: 50,
    showAll: false,
    showNonBisnis: false
  };

  const ibuState = {
    tahun: new Date().getFullYear(),
    bulan: new Date().getMonth() + 1,
    rekening: 'ALL',
    search: '',
    sortCol: 'tanggal',
    sortDir: 'desc',
    page: 1,
    pageSize: 50,
    showAll: false,
    showNonBisnis: false
  };

  function sortKasList(list, col, dir) {
    const mult = dir === 'asc' ? 1 : -1;
    const cmpStr = (a, b) => String(a || '').localeCompare(String(b || ''), 'id', { sensitivity: 'base' });
    const cmpDate = (a, b) => {
      const c = String(a.tanggal || '').localeCompare(String(b.tanggal || ''));
      return c !== 0 ? c : (Number(a.id) - Number(b.id));
    };
    list.sort((a, b) => {
      switch (col) {
        case 'kode': return cmpStr(a.kode, b.kode) * mult;
        case 'kategori': return (cmpStr(a.kategori_transaksi, b.kategori_transaksi) * mult) || -cmpDate(a, b);
        case 'pihak': return (cmpStr(a.nama_pihak || a.nama_produk, b.nama_pihak || b.nama_produk) * mult) || -cmpDate(a, b);
        case 'rekening': return (cmpStr(a.metode_bayar, b.metode_bayar) * mult) || -cmpDate(a, b);
        case 'masuk': {
          const va = a.arus_kas === 'Masuk' ? (Number(a.nominal) || 0) : -1;
          const vb = b.arus_kas === 'Masuk' ? (Number(b.nominal) || 0) : -1;
          return ((va - vb) * mult) || -cmpDate(a, b);
        }
        case 'keluar': {
          const va = a.arus_kas === 'Keluar' ? (Number(a.nominal) || 0) : -1;
          const vb = b.arus_kas === 'Keluar' ? (Number(b.nominal) || 0) : -1;
          return ((va - vb) * mult) || -cmpDate(a, b);
        }
        case 'nominal': return (((Number(a.nominal) || 0) - (Number(b.nominal) || 0)) * mult) || -cmpDate(a, b);
        case 'tanggal':
        default:
          return cmpDate(a, b) * mult;
      }
    });
  }

  function badgeClassForKategori(kat) {
    const low = String(kat || '').toLowerCase();
    if (low === 'order' || low === 'renewal' || low === 'jualan ibu intan' || low === 'refund supplier') return 'sage';
    if (low === 'settlement qris' || low === 'pindah kantong jago' || low === 'transfer antar kas') return 'butter';
    if (low === 'stock' || low === 'hutang ibu intan' || low === 'operasional' || low === 'refund customer') return 'terracotta';
    return '';
  }

  function jagoPocketBadge(rek) {
    const low = String(rek || '').toLowerCase();
    if (low === 'bank jago') return ' <span class="badge-pill maroon">Kantong Utama</span>';
    if (low === 'jago - kantong kookies store') return ' <span class="badge-pill sage">Modal Putar</span>';
    if (low === 'jago - kantong tabungan') return ' <span class="badge-pill butter">Tabungan</span>';
    return '';
  }

  // ==================== 1. MODUL KAS KOOKIE STORE ====================

  function renderKasKookie() {
    const container = document.getElementById('view-kas-kookie');
    if (!container) return;

    const d = KookieApp.computeAnalytics({ tahun: kookieState.tahun, bulan: kookieState.bulan });
    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;

    const transitSaldo = d.highlights.saldoTransitKookie;
    const jp = d.jagoPockets || {
      utama: d.highlights.saldoBankJago || 0,
      modal: d.highlights.saldoJagoModal || 0,
      tabungan: d.highlights.saldoJagoTabungan || 0,
      total: d.highlights.saldoJagoTotal || d.highlights.saldoBankJago || 0
    };
    const totalNonTransit = d.kasKookie.filter(r => !r.isTransit).reduce((s, r) => s + r.saldoAkhir, 0);

    // Filter mutasi khusus rekening Kookie Store (3 Kantong Bank Jago & QRIS Kookies Store)
    const qSearch = String(kookieState.search || '').trim().toLowerCase();
    const kookieTxs = (KookieApp.store.transaksi || []).filter(t => {
      if (!KookieApp.isKookieAccount(t.metode_bayar)) return false;
      if (KookieApp.isNonCashMethod(t.metode_bayar)) return false;
      const katLow = String(t.kategori_transaksi || '').toLowerCase();
      if (!kookieState.showNonBisnis && (katLow === 'arus luar bisnis' || katLow === 'titipan bca')) return false;
      const tgl = String(t.tanggal || '');
      const y = tgl.length >= 4 ? Number(tgl.slice(0, 4)) : 0;
      const m = tgl.length >= 7 ? Number(tgl.slice(5, 7)) : 0;
      if (kookieState.tahun !== 'ALL' && y !== Number(kookieState.tahun)) return false;
      if (kookieState.bulan !== 'ALL' && m !== Number(kookieState.bulan)) return false;
      if (kookieState.rekening !== 'ALL' && String(t.metode_bayar || '').toLowerCase() !== kookieState.rekening.toLowerCase()) return false;
      if (qSearch) {
        const hay = `${t.kode} ${t.nama_pihak} ${t.nama_produk} ${t.kategori_transaksi} ${t.metode_bayar} ${t.catatan}`.toLowerCase();
        if (!hay.includes(qSearch)) return false;
      }
      return true;
    });

    sortKasList(kookieTxs, kookieState.sortCol, kookieState.sortDir);
    const totalPages = Math.max(1, Math.ceil(kookieTxs.length / kookieState.pageSize));
    if (kookieState.page > totalPages) kookieState.page = totalPages;
    const startIdx = kookieState.showAll ? 0 : (kookieState.page - 1) * kookieState.pageSize;
    const visibleTxs = kookieState.showAll ? kookieTxs : kookieTxs.slice(startIdx, startIdx + kookieState.pageSize);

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
          <p class="dash-meta">Rekening utama: <b>Bank Jago (3 Kantong)</b> &bull; QRIS GoPay Merchant: <b>"Kookies Store"</b></p>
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

      <!-- PANEL TERPADU: MANAJEMEN 3 KANTONG BANK JAGO -->
      <div id="jagoKantongPanel" class="clay-card jago-pocket-card" style="margin-bottom:14px;">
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
      </div>

      <!-- 2 KPI RINGKAS KAS CAIR KOOKIE & PIUTANG -->
      <div class="global-grid-2">
        <div class="kpi-card sage">
          <div class="kpi-top"><span class="kpi-label">Total Kas Cair Kookie Store</span><span class="badge-pill sage">3 Kantong Jago</span></div>
          <div class="kpi-num sensitive-value">${fmt(totalNonTransit)}</div>
          <div class="kpi-sub">Di luar Dompet Transit QRIS (${fmt(transitSaldo)}) &bull; Rekening pribadi/BCA kini di menu <b>Kas Pribadi &amp; Titipan</b></div>
        </div>
        <div class="kpi-card ${d.piutang && d.piutang.jumlahTrx > 0 ? 'terracotta' : 'butter'}">
          <div class="kpi-top"><span class="kpi-label">Piutang Kookie (Belum Bayar)</span><span class="badge-pill ${d.piutang && d.piutang.jumlahTrx > 0 ? 'terracotta' : 'sage'}">${d.piutang ? d.piutang.jumlahTrx : 0} trx</span></div>
          <div class="kpi-num sensitive-value">${fmt(d.piutang ? d.piutang.totalNominal : 0)}</div>
          <div class="kpi-sub">Tagihan aktif customer di luar saldo Bank Jago</div>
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
            <tbody id="kkSaldoBody">
              ${d.kasKookie.map(r => `
                <tr class="tx-clickable ${r.rekening.toLowerCase() === 'bca' ? 'highlight-bca' : ''} ${kookieState.rekening.toLowerCase() === r.rekening.toLowerCase() ? 'row-selected' : ''}" data-kk-pick-rek="${esc(r.rekening)}" title="Klik untuk filter mutasi ke rekening ini">
                  <td class="font-bold">
                    ${esc(r.rekening)}
                    ${r.isTransit ? ' <span class="badge-pill butter">Transit</span>' : ''}
                    ${jagoPocketBadge(r.rekening)}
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
            <h3 class="section-title">Mutasi Kas Kookie Store (${kookieTxs.length.toLocaleString('id-ID')} baris)</h3>
            <p class="section-sub">Riwayat uang masuk, belanja stok, operasional, pindah kantong &amp; pencairan QRIS (tanpa Piutang belum bayar)</p>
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
          <select id="kkSort" class="clay-select" aria-label="Urutkan Mutasi Kookie">
            <option value="tanggal_desc" ${kookieState.sortCol === 'tanggal' && kookieState.sortDir === 'desc' ? 'selected' : ''}>Urut: Terbaru</option>
            <option value="tanggal_asc" ${kookieState.sortCol === 'tanggal' && kookieState.sortDir === 'asc' ? 'selected' : ''}>Urut: Terlama</option>
            <option value="nominal_desc" ${kookieState.sortCol === 'nominal' && kookieState.sortDir === 'desc' ? 'selected' : ''}>Urut: Nominal Tertinggi</option>
            <option value="nominal_asc" ${kookieState.sortCol === 'nominal' && kookieState.sortDir === 'asc' ? 'selected' : ''}>Urut: Nominal Terendah</option>
            <option value="kategori_asc" ${kookieState.sortCol === 'kategori' ? 'selected' : ''}>Urut: Kategori A–Z</option>
            <option value="rekening_asc" ${kookieState.sortCol === 'rekening' ? 'selected' : ''}>Urut: Rekening A–Z</option>
          </select>
          <label class="checkbox-row" style="font-size:0.76rem;white-space:nowrap;">
            <input id="kkShowNonBisnis" type="checkbox" ${kookieState.showNonBisnis ? 'checked' : ''} />
            <span>Sertakan Non-Bisnis</span>
          </label>
          ${(kookieState.rekening !== 'ALL' || qSearch || kookieState.sortCol !== 'tanggal' || kookieState.sortDir !== 'desc')
            ? `<button type="button" id="kkReset" class="btn-chip terracotta"><i data-lucide="rotate-ccw"></i> Reset</button>`
            : ''}
        </div>

        <div class="table-scroll">
          <table class="clay-table dense" id="kkMutasiTable">
            <thead>
              <tr>
                ${KookieApp.sortTh('Tanggal', 'tanggal', kookieState.sortCol, kookieState.sortDir)}
                ${KookieApp.sortTh('Kode', 'kode', kookieState.sortCol, kookieState.sortDir)}
                ${KookieApp.sortTh('Kategori', 'kategori', kookieState.sortCol, kookieState.sortDir)}
                ${KookieApp.sortTh('Pihak / Produk', 'pihak', kookieState.sortCol, kookieState.sortDir)}
                ${KookieApp.sortTh('Rekening / QRIS', 'rekening', kookieState.sortCol, kookieState.sortDir)}
                ${KookieApp.sortTh('Masuk', 'masuk', kookieState.sortCol, kookieState.sortDir, 'num')}
                ${KookieApp.sortTh('Keluar', 'keluar', kookieState.sortCol, kookieState.sortDir, 'num')}
                <th>Catatan</th>
                <th class="num">Aksi</th>
              </tr>
            </thead>
            <tbody id="kkMutasiBody">
              ${visibleTxs.map(t => `
                <tr class="tx-clickable" data-open-rd="${t.id}" title="Klik untuk lihat Rundown Alur">
                  <td>${esc(KookieApp.formatDateID(t.tanggal))}</td>
                  <td class="font-bold">${esc(t.kode)}</td>
                  <td><span class="badge-pill ${badgeClassForKategori(t.kategori_transaksi)}">${esc(t.kategori_transaksi)}</span></td>
                  <td>${t.nama_pihak ? `<button type="button" class="entity-link" data-kas-contact="${esc(t.nama_pihak)}" data-kas-wa="${esc(t.no_wa || '')}">${esc(t.nama_pihak)}</button>` : '-'}${t.nama_produk && t.nama_produk !== '-' ? ` <small class="muted">(${esc(t.nama_produk)})</small>` : ''}</td>
                  <td>${esc(t.metode_bayar)}</td>
                  <td class="num text-sage font-bold sensitive-value">${t.arus_kas === 'Masuk' ? fmt(t.nominal) : '-'}</td>
                  <td class="num text-terracotta font-bold sensitive-value">${t.arus_kas === 'Keluar' ? fmt(t.nominal) : '-'}</td>
                  <td class="muted">${esc(t.catatan || '-')}</td>
                  <td class="num" style="white-space:nowrap;">
                    <button type="button" class="btn-chip" data-kas-edit="${t.id}" title="Edit Transaksi"><i data-lucide="pencil"></i></button>
                    <button type="button" class="btn-chip terracotta" data-kas-del="${t.id}" title="Hapus Transaksi"><i data-lucide="trash-2"></i></button>
                  </td>
                </tr>
              `).join('') || '<tr><td colspan="9" class="empty-cell">Tidak ada mutasi kas Kookie Store pada filter ini.</td></tr>'}
            </tbody>
          </table>
        </div>

        ${kookieTxs.length > kookieState.pageSize ? `
          <div class="pagination-bar">
            <span class="muted">
              ${kookieState.showAll
                ? `Menampilkan seluruh <b>${kookieTxs.length.toLocaleString('id-ID')}</b> baris`
                : `Halaman <b>${kookieState.page}</b> dari <b>${totalPages}</b> (Baris ${startIdx + 1}–${startIdx + visibleTxs.length} dari ${kookieTxs.length.toLocaleString('id-ID')})`}
            </span>
            <div class="controls-row">
              ${!kookieState.showAll ? `
                <button type="button" class="btn-pill" id="kkPrev" ${kookieState.page <= 1 ? 'disabled' : ''}>&larr; Sebelumnya</button>
                <button type="button" class="btn-pill" id="kkNext" ${kookieState.page >= totalPages ? 'disabled' : ''}>Berikutnya &rarr;</button>
              ` : ''}
              <button type="button" class="btn-pill" id="kkToggleAll">
                ${kookieState.showAll ? 'Mode Per Halaman (50)' : `Tampilkan Semua (${kookieTxs.length.toLocaleString('id-ID')})`}
              </button>
            </div>
          </div>
        ` : ''}
      </div>
    `;

    document.getElementById('btnSettleKookie').addEventListener('click', () => openSettlementModal('kookie', transitSaldo));
    document.getElementById('btnKookieAddOrder').addEventListener('click', () => {
      window.KookieTx && window.KookieTx.openCreate({ kategori_transaksi: 'Order', metode_bayar: 'QRIS Kookies Store (Transit)' });
    });
    document.getElementById('btnKookieAddStock').addEventListener('click', () => {
      window.KookieTx && window.KookieTx.openCreate({ kategori_transaksi: 'Stock', metode_bayar: 'Jago - Kantong Kookies Store' });
    });
    document.getElementById('btnKookieExport').addEventListener('click', () => {
      KookieApp.downloadCsv(
        `Mutasi_Kas_Kookie_${KookieApp.todayISO()}.csv`,
        ['Tanggal', 'Kode', 'Kategori', 'Pihak', 'Produk', 'Rekening', 'Arus', 'Nominal', 'Catatan'],
        kookieTxs.map(t => [KookieApp.formatDateID(t.tanggal), t.kode, t.kategori_transaksi, t.nama_pihak, t.nama_produk, t.metode_bayar, t.arus_kas, t.nominal, t.catatan])
      );
    });

    // Tombol 3 Kantong Bank Jago (terhubung ke modal di jago-kantong.js)
    const btnTutup = document.getElementById('btnJagoTutupBuku');
    const btnPindah = document.getElementById('btnJagoPindah');
    const btnSaldo = document.getElementById('btnJagoSaldoAwal');
    if (btnTutup) btnTutup.addEventListener('click', () => window.KookieJago && window.KookieJago.openTutupBukuModal());
    if (btnPindah) btnPindah.addEventListener('click', () => window.KookieJago && window.KookieJago.openTransferModal());
    if (btnSaldo) btnSaldo.addEventListener('click', () => window.KookieJago && window.KookieJago.openSaldoAwalJagoModal());

    document.getElementById('kkBulan').addEventListener('change', (e) => { kookieState.bulan = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value); kookieState.page = 1; renderKasKookie(); });
    document.getElementById('kkTahun').addEventListener('change', (e) => { kookieState.tahun = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value); kookieState.page = 1; renderKasKookie(); });
    document.getElementById('kkRek').addEventListener('change', (e) => { kookieState.rekening = e.target.value; kookieState.page = 1; renderKasKookie(); });
    const kkNonChk = document.getElementById('kkShowNonBisnis'); if (kkNonChk) kkNonChk.addEventListener('change', (e) => { kookieState.showNonBisnis = e.target.checked; kookieState.page = 1; renderKasKookie(); });

    let tmr;
    document.getElementById('kkSearch').addEventListener('input', (e) => {
      clearTimeout(tmr);
      const val = e.target.value;
      tmr = setTimeout(() => {
        kookieState.search = val;
        kookieState.page = 1;
        if (typeof KookieApp.preserveFocusRender === 'function') {
          KookieApp.preserveFocusRender('kkSearch', renderKasKookie);
        } else {
          renderKasKookie();
        }
      }, 220);
    });

    const kkPrev = document.getElementById('kkPrev');
    const kkNext = document.getElementById('kkNext');
    const kkToggleAll = document.getElementById('kkToggleAll');
    if (kkPrev) kkPrev.addEventListener('click', () => { if (kookieState.page > 1) { kookieState.page--; renderKasKookie(); } });
    if (kkNext) kkNext.addEventListener('click', () => { if (kookieState.page < totalPages) { kookieState.page++; renderKasKookie(); } });
    if (kkToggleAll) kkToggleAll.addEventListener('click', () => { kookieState.showAll = !kookieState.showAll; kookieState.page = 1; renderKasKookie(); });

    const kkSaldoBody = document.getElementById('kkSaldoBody');
    if (kkSaldoBody) {
      kkSaldoBody.addEventListener('click', (e) => {
        const tr = e.target.closest('tr[data-kk-pick-rek]');
        if (!tr) return;
        const picked = tr.dataset.kkPickRek;
        kookieState.rekening = kookieState.rekening.toLowerCase() === picked.toLowerCase() ? 'ALL' : picked;
        kookieState.page = 1;
        renderKasKookie();
      });
    }

    const kkSortSel = document.getElementById('kkSort');
    if (kkSortSel) {
      kkSortSel.addEventListener('change', (e) => {
        const [c, dir] = e.target.value.split('_');
        kookieState.sortCol = c;
        kookieState.sortDir = dir;
        kookieState.page = 1;
        renderKasKookie();
      });
    }
    const kkResetBtn = document.getElementById('kkReset');
    if (kkResetBtn) {
      kkResetBtn.addEventListener('click', () => {
        kookieState.rekening = 'ALL';
        kookieState.search = '';
        kookieState.sortCol = 'tanggal';
        kookieState.sortDir = 'desc';
        kookieState.page = 1;
        renderKasKookie();
      });
    }
    const kkTbl = document.getElementById('kkMutasiTable');
    if (kkTbl) {
      kkTbl.querySelector('thead').addEventListener('click', (e) => {
        const th = e.target.closest('th[data-sort-col]');
        if (!th) return;
        const col = th.dataset.sortCol;
        KookieApp.toggleSort(kookieState, col, (col === 'tanggal' || col === 'masuk' || col === 'keluar') ? 'desc' : 'asc');
        kookieState.page = 1;
        renderKasKookie();
      });
    }

    const kkBody = document.getElementById('kkMutasiBody');
    if (kkBody) {
      kkBody.addEventListener('click', async (e) => {
        const edBtn = e.target.closest('[data-kas-edit]');
        if (edBtn) {
          const tx = (KookieApp.store.transaksi || []).find(x => Number(x.id) === Number(edBtn.dataset.kasEdit));
          if (tx && window.KookieTx) window.KookieTx.openEdit(tx);
          return;
        }
        const dlBtn = e.target.closest('[data-kas-del]');
        if (dlBtn) {
          const tx = (KookieApp.store.transaksi || []).find(x => Number(x.id) === Number(dlBtn.dataset.kasDel));
          if (tx && window.KookieTx) await window.KookieTx.deleteTx(tx);
          return;
        }
        const cBtn = e.target.closest('[data-kas-contact]');
        if (cBtn) {
          e.stopPropagation();
          window.KookieFlow && window.KookieFlow.openContactDrawer({ nama: cBtn.dataset.kasContact, no_wa: cBtn.dataset.kasWa || '' });
          return;
        }
        if (e.target.closest('button, a')) return;
        const tr = e.target.closest('tr[data-open-rd]');
        if (tr && window.KookieFlow) window.KookieFlow.openRundownDrawer(Number(tr.dataset.openRd));
      });
    }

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

    const qSearch = String(ibuState.search || '').trim().toLowerCase();
    const ibuTxs = (KookieApp.store.transaksi || []).filter(t => {
      if (KookieApp.isNonCashMethod(t.metode_bayar)) return false;
      const katLow = String(t.kategori_transaksi || '').toLowerCase();
      if (!ibuState.showNonBisnis && (katLow === 'arus luar bisnis' || katLow === 'titipan bca')) return false;
      const isIbuTx = katLow.includes('ibu') || KookieApp.isIbuAccount(t.metode_bayar);
      if (!isIbuTx) return false;
      const tgl = String(t.tanggal || '');
      const y = tgl.length >= 4 ? Number(tgl.slice(0, 4)) : 0;
      const m = tgl.length >= 7 ? Number(tgl.slice(5, 7)) : 0;
      if (ibuState.tahun !== 'ALL' && y !== Number(ibuState.tahun)) return false;
      if (ibuState.bulan !== 'ALL' && m !== Number(ibuState.bulan)) return false;
      if (ibuState.rekening !== 'ALL' && String(t.metode_bayar || '').toLowerCase() !== ibuState.rekening.toLowerCase()) return false;
      if (qSearch) {
        const hay = `${t.kode} ${t.nama_pihak} ${t.nama_produk} ${t.kategori_transaksi} ${t.metode_bayar} ${t.catatan}`.toLowerCase();
        if (!hay.includes(qSearch)) return false;
      }
      return true;
    });

    sortKasList(ibuTxs, ibuState.sortCol, ibuState.sortDir);
    const totalPages = Math.max(1, Math.ceil(ibuTxs.length / ibuState.pageSize));
    if (ibuState.page > totalPages) ibuState.page = totalPages;
    const startIdx = ibuState.showAll ? 0 : (ibuState.page - 1) * ibuState.pageSize;
    const visibleTxs = ibuState.showAll ? ibuTxs : ibuTxs.slice(startIdx, startIdx + ibuState.pageSize);

    const bulanOpts = `<option value="ALL" ${ibuState.bulan === 'ALL' ? 'selected' : ''}>Semua Bulan</option>` +
      NAMA_BULAN.slice(1).map((n, i) => `<option value="${i + 1}" ${Number(ibuState.bulan) === i + 1 ? 'selected' : ''}>${n}</option>`).join('');
    const tahunOpts = `<option value="ALL" ${ibuState.tahun === 'ALL' ? 'selected' : ''}>Semua Tahun</option>` +
      d.periode.daftarTahun.map(y => `<option value="${y}" ${Number(ibuState.tahun) === y ? 'selected' : ''}>${y}</option>`).join('');
    const rekOpts = `<option value="ALL">Semua Kantong Ibu</option>` +
      d.kasIbu.map(r => `<option value="${esc(r.rekening)}" ${ibuState.rekening === r.rekening ? 'selected' : ''}>${esc(r.rekening)}</option>`).join('');

    const hasSelisihPositif = ibu.selisihUangKookieDiBsi > 0;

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
          <button type="button" id="btnMoveBsiToJago" class="btn-chip ${hasSelisihPositif ? 'maroon' : 'butter'}">
            <i data-lucide="arrow-right-left"></i>
            <span>Pindah Dana BSI Intan &rarr; Bank Jago</span>
          </button>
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
            <tbody id="ibSaldoBody">
              ${d.kasIbu.map(r => `
                <tr class="tx-clickable ${ibuState.rekening.toLowerCase() === r.rekening.toLowerCase() ? 'row-selected' : ''}" data-ib-pick-rek="${esc(r.rekening)}" title="Klik untuk filter mutasi ke kantong ini">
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
              ${ibu.nonBisnisDiBsi ? `
                <tr>
                  <td class="font-bold">Mutasi Arus Luar Bisnis di BSI Intan</td>
                  <td colspan="3" class="muted">Transaksi pribadi yang memakai rekening BSI Intan (terpisah dari Hak Ibu)</td>
                  <td class="num font-bold sensitive-value">${fmt(ibu.nonBisnisDiBsi)}</td>
                </tr>
              ` : ''}
              <tr style="${hasSelisihPositif ? 'background:#FDF4F6;' : ''}">
                <td class="font-bold text-maroon">Selisih (Dana Kookie Store di BSI Intan / Belum Dipindah)</td>
                <td colspan="3" class="muted">
                  ${hasSelisihPositif
                    ? 'Dana milik Kookie Store masih berada di rekening BSI Intan — klik tombol <b>Pindah Dana BSI Intan &rarr; Bank Jago</b> di atas saat sudah ditransfer.'
                    : 'Jika positif, dana milik Kookie Store masih berada di rekening BSI Intan'}
                </td>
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
            <h3 class="section-title">Mutasi Kas Ibu Intan (${ibuTxs.length.toLocaleString('id-ID')} baris)</h3>
            <p class="section-sub">Seluruh catatan penjualan Nasi Kuning, pengeluaran/hutang Ibu, transfer antar kas, dan pencairan QRIS</p>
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
          <select id="ibSort" class="clay-select" aria-label="Urutkan Mutasi Ibu">
            <option value="tanggal_desc" ${ibuState.sortCol === 'tanggal' && ibuState.sortDir === 'desc' ? 'selected' : ''}>Urut: Terbaru</option>
            <option value="tanggal_asc" ${ibuState.sortCol === 'tanggal' && ibuState.sortDir === 'asc' ? 'selected' : ''}>Urut: Terlama</option>
            <option value="nominal_desc" ${ibuState.sortCol === 'nominal' && ibuState.sortDir === 'desc' ? 'selected' : ''}>Urut: Nominal Tertinggi</option>
            <option value="nominal_asc" ${ibuState.sortCol === 'nominal' && ibuState.sortDir === 'asc' ? 'selected' : ''}>Urut: Nominal Terendah</option>
            <option value="kategori_asc" ${ibuState.sortCol === 'kategori' ? 'selected' : ''}>Urut: Kategori A–Z</option>
            <option value="rekening_asc" ${ibuState.sortCol === 'rekening' ? 'selected' : ''}>Urut: Kantong A–Z</option>
          </select>
          <label class="checkbox-row" style="font-size:0.76rem;white-space:nowrap;">
            <input id="ibShowNonBisnis" type="checkbox" ${ibuState.showNonBisnis ? 'checked' : ''} />
            <span>Sertakan Non-Bisnis</span>
          </label>
          ${(ibuState.rekening !== 'ALL' || qSearch || ibuState.sortCol !== 'tanggal' || ibuState.sortDir !== 'desc')
            ? `<button type="button" id="ibReset" class="btn-chip terracotta"><i data-lucide="rotate-ccw"></i> Reset</button>`
            : ''}
        </div>
        <div class="table-scroll">
          <table class="clay-table dense" id="ibMutasiTable">
            <thead>
              <tr>
                ${KookieApp.sortTh('Tanggal', 'tanggal', ibuState.sortCol, ibuState.sortDir)}
                ${KookieApp.sortTh('Kode', 'kode', ibuState.sortCol, ibuState.sortDir)}
                ${KookieApp.sortTh('Kategori', 'kategori', ibuState.sortCol, ibuState.sortDir)}
                ${KookieApp.sortTh('Uraian / Pihak', 'pihak', ibuState.sortCol, ibuState.sortDir)}
                ${KookieApp.sortTh('Rekening / QRIS', 'rekening', ibuState.sortCol, ibuState.sortDir)}
                ${KookieApp.sortTh('Masuk', 'masuk', ibuState.sortCol, ibuState.sortDir, 'num')}
                ${KookieApp.sortTh('Keluar', 'keluar', ibuState.sortCol, ibuState.sortDir, 'num')}
                <th>Catatan</th>
                <th class="num">Aksi</th>
              </tr>
            </thead>
            <tbody id="ibMutasiBody">
              ${visibleTxs.map(t => `
                <tr class="tx-clickable" data-open-rd="${t.id}" title="Klik untuk lihat Rundown Alur">
                  <td>${esc(KookieApp.formatDateID(t.tanggal))}</td>
                  <td class="font-bold">${esc(t.kode)}</td>
                  <td><span class="badge-pill ${badgeClassForKategori(t.kategori_transaksi)}">${esc(t.kategori_transaksi)}</span></td>
                  <td>${esc(t.nama_pihak || t.nama_produk || '-')}</td>
                  <td>${esc(t.metode_bayar)}</td>
                  <td class="num text-sage font-bold sensitive-value">${t.arus_kas === 'Masuk' ? fmt(t.nominal) : '-'}</td>
                  <td class="num text-terracotta font-bold sensitive-value">${t.arus_kas === 'Keluar' ? fmt(t.nominal) : '-'}</td>
                  <td class="muted">${esc(t.catatan || '-')}</td>
                  <td class="num" style="white-space:nowrap;">
                    <button type="button" class="btn-chip" data-kas-edit="${t.id}" title="Edit Transaksi"><i data-lucide="pencil"></i></button>
                    <button type="button" class="btn-chip terracotta" data-kas-del="${t.id}" title="Hapus Transaksi"><i data-lucide="trash-2"></i></button>
                  </td>
                </tr>
              `).join('') || '<tr><td colspan="9" class="empty-cell">Belum ada mutasi kas Ibu Intan pada filter ini.</td></tr>'}
            </tbody>
          </table>
        </div>

        ${ibuTxs.length > ibuState.pageSize ? `
          <div class="pagination-bar">
            <span class="muted">
              ${ibuState.showAll
                ? `Menampilkan seluruh <b>${ibuTxs.length.toLocaleString('id-ID')}</b> baris`
                : `Halaman <b>${ibuState.page}</b> dari <b>${totalPages}</b> (Baris ${startIdx + 1}–${startIdx + visibleTxs.length} dari ${ibuTxs.length.toLocaleString('id-ID')})`}
            </span>
            <div class="controls-row">
              ${!ibuState.showAll ? `
                <button type="button" class="btn-pill" id="ibPrev" ${ibuState.page <= 1 ? 'disabled' : ''}>&larr; Sebelumnya</button>
                <button type="button" class="btn-pill" id="ibNext" ${ibuState.page >= totalPages ? 'disabled' : ''}>Berikutnya &rarr;</button>
              ` : ''}
              <button type="button" class="btn-pill" id="ibToggleAll">
                ${ibuState.showAll ? 'Mode Per Halaman (50)' : `Tampilkan Semua (${ibuTxs.length.toLocaleString('id-ID')})`}
              </button>
            </div>
          </div>
        ` : ''}
      </div>
    `;

    document.getElementById('btnSettleIbu').addEventListener('click', () => openSettlementModal('ibu', transitIbu));
    document.getElementById('btnMoveBsiToJago').addEventListener('click', () => openTransferBsiToJagoModal(ibu, bsiIntan));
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
        ibuTxs.map(t => [KookieApp.formatDateID(t.tanggal), t.kode, t.kategori_transaksi, t.nama_pihak || t.nama_produk, t.metode_bayar, t.arus_kas, t.nominal, t.catatan])
      );
    });

    document.getElementById('ibBulan').addEventListener('change', (e) => { ibuState.bulan = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value); ibuState.page = 1; renderKasIbu(); });
    document.getElementById('ibTahun').addEventListener('change', (e) => { ibuState.tahun = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value); ibuState.page = 1; renderKasIbu(); });
    document.getElementById('ibRek').addEventListener('change', (e) => { ibuState.rekening = e.target.value; ibuState.page = 1; renderKasIbu(); });
    const ibNonChk = document.getElementById('ibShowNonBisnis'); if (ibNonChk) ibNonChk.addEventListener('change', (e) => { ibuState.showNonBisnis = e.target.checked; ibuState.page = 1; renderKasIbu(); });

    let tmr;
    document.getElementById('ibSearch').addEventListener('input', (e) => {
      clearTimeout(tmr);
      const val = e.target.value;
      tmr = setTimeout(() => {
        ibuState.search = val;
        ibuState.page = 1;
        if (typeof KookieApp.preserveFocusRender === 'function') {
          KookieApp.preserveFocusRender('ibSearch', renderKasIbu);
        } else {
          renderKasIbu();
        }
      }, 220);
    });

    const ibPrev = document.getElementById('ibPrev');
    const ibNext = document.getElementById('ibNext');
    const ibToggleAll = document.getElementById('ibToggleAll');
    if (ibPrev) ibPrev.addEventListener('click', () => { if (ibuState.page > 1) { ibuState.page--; renderKasIbu(); } });
    if (ibNext) ibNext.addEventListener('click', () => { if (ibuState.page < totalPages) { ibuState.page++; renderKasIbu(); } });
    if (ibToggleAll) ibToggleAll.addEventListener('click', () => { ibuState.showAll = !ibuState.showAll; ibuState.page = 1; renderKasIbu(); });

    const ibSaldoBody = document.getElementById('ibSaldoBody');
    if (ibSaldoBody) {
      ibSaldoBody.addEventListener('click', (e) => {
        const tr = e.target.closest('tr[data-ib-pick-rek]');
        if (!tr) return;
        const picked = tr.dataset.ibPickRek;
        ibuState.rekening = ibuState.rekening.toLowerCase() === picked.toLowerCase() ? 'ALL' : picked;
        ibuState.page = 1;
        renderKasIbu();
      });
    }

    const ibSortSel = document.getElementById('ibSort');
    if (ibSortSel) {
      ibSortSel.addEventListener('change', (e) => {
        const [c, dir] = e.target.value.split('_');
        ibuState.sortCol = c;
        ibuState.sortDir = dir;
        ibuState.page = 1;
        renderKasIbu();
      });
    }
    const ibResetBtn = document.getElementById('ibReset');
    if (ibResetBtn) {
      ibResetBtn.addEventListener('click', () => {
        ibuState.rekening = 'ALL';
        ibuState.search = '';
        ibuState.sortCol = 'tanggal';
        ibuState.sortDir = 'desc';
        ibuState.page = 1;
        renderKasIbu();
      });
    }
    const ibTbl = document.getElementById('ibMutasiTable');
    if (ibTbl) {
      ibTbl.querySelector('thead').addEventListener('click', (e) => {
        const th = e.target.closest('th[data-sort-col]');
        if (!th) return;
        const col = th.dataset.sortCol;
        KookieApp.toggleSort(ibuState, col, (col === 'tanggal' || col === 'masuk' || col === 'keluar') ? 'desc' : 'asc');
        ibuState.page = 1;
        renderKasIbu();
      });
    }

    const ibBody = document.getElementById('ibMutasiBody');
    if (ibBody) {
      ibBody.addEventListener('click', async (e) => {
        const edBtn = e.target.closest('[data-kas-edit]');
        if (edBtn) {
          const tx = (KookieApp.store.transaksi || []).find(x => Number(x.id) === Number(edBtn.dataset.kasEdit));
          if (tx && window.KookieTx) window.KookieTx.openEdit(tx);
          return;
        }
        const dlBtn = e.target.closest('[data-kas-del]');
        if (dlBtn) {
          const tx = (KookieApp.store.transaksi || []).find(x => Number(x.id) === Number(dlBtn.dataset.kasDel));
          if (tx && window.KookieTx) await window.KookieTx.deleteTx(tx);
          return;
        }
        if (e.target.closest('button, a')) return;
        const tr = e.target.closest('tr[data-open-rd]');
        if (tr && window.KookieFlow) window.KookieFlow.openRundownDrawer(Number(tr.dataset.openRd));
      });
    }

    if (window.lucide) lucide.createIcons();
  }

  // ==================== 3. MODAL PINDAH DANA KOOKIE: BSI INTAN -> BANK JAGO ====================

  function openTransferBsiToJagoModal(ibuSummary, bsiIntanSaldo) {
    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;
    const selisih = Math.round(Number(ibuSummary && ibuSummary.selisihUangKookieDiBsi) || 0);
    const defaultNom = selisih > 0 ? selisih : 0;

    const tujuanList = [
      'Bank Jago',
      'Jago - Kantong Kookies Store',
      'Jago - Kantong Tabungan',
      'BSI Geri',
      'BCA',
      'Seabank',
      'Tunai'
    ];

    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="trfBsiBackdrop">
        <div class="modal-card sm">
          <div class="modal-head">
            <h3>Pindah Dana Kookie: BSI Intan &rarr; Bank Jago</h3>
            <button type="button" class="icon-btn" id="btnCloseTrfBsi"><i data-lucide="x"></i></button>
          </div>

          <div class="mode-banner">
            Saldo BSI Intan saat ini: <strong class="sensitive-value">${fmt(bsiIntanSaldo)}</strong><br/>
            Hak Bersih Ibu Intan: <strong class="text-sage sensitive-value">${fmt(ibuSummary ? ibuSummary.hakBersihIbu : 0)}</strong><br/>
            Selisih Dana Kookie di BSI Intan: <strong class="text-maroon sensitive-value">${fmt(selisih)}</strong><br/>
            <small>Tercatat sebagai <code>Transfer Antar Kas</code> (Keluar BSI Intan &rarr; Masuk rekening Kookie), <b>tidak mengubah Omzet, Laba, maupun Hak Bersih Ibu Intan</b>.</small>
          </div>

          <form id="formTrfBsiJago">
            <div class="field-group" style="margin-bottom:10px;">
              <label for="trfTgl">Tanggal Transfer</label>
              <input id="trfTgl" type="date" value="${KookieApp.todayISO()}" required />
            </div>

            <div class="form-grid-2" style="margin-bottom:10px;">
              <div class="field-group">
                <label for="trfDari">Dari Rekening</label>
                <select id="trfDari">
                  <option value="BSI Intan" selected>BSI Intan</option>
                  <option value="Tunai Ibu">Tunai Ibu</option>
                </select>
              </div>
              <div class="field-group">
                <label for="trfKe">Ke Rekening Kookie</label>
                <select id="trfKe">
                  ${tujuanList.map(r => `<option value="${esc(r)}" ${r === 'Bank Jago' ? 'selected' : ''}>${esc(r)}</option>`).join('')}
                </select>
              </div>
            </div>

            <div class="field-group" style="margin-bottom:10px;">
              <label for="trfNom">Nominal Dipindahkan (Rp)</label>
              <input id="trfNom" type="number" min="1" step="1" value="${defaultNom || ''}" placeholder="Masukkan nominal transfer" required />
            </div>

            <div class="field-group">
              <label for="trfCat">Catatan</label>
              <input id="trfCat" type="text" value="Pindah dana Kookie Store dari BSI Intan ke Bank Jago" />
            </div>

            <div class="modal-foot">
              <button type="button" class="btn-pill" id="btnCancelTrfBsi">Batal</button>
              <button type="submit" id="btnSubmitTrfBsi" class="btn-primary">
                <i data-lucide="arrow-right-left"></i>
                <span>Proses Pindah Dana</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    `;

    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnCloseTrfBsi').addEventListener('click', close);
    document.getElementById('btnCancelTrfBsi').addEventListener('click', close);
    document.getElementById('trfBsiBackdrop').addEventListener('click', (e) => { if (e.target.id === 'trfBsiBackdrop') KookieApp.nudgeModal('trfBsiBackdrop'); });

    document.getElementById('formTrfBsiJago').addEventListener('submit', async (e) => {
      e.preventDefault();
      const tgl = document.getElementById('trfTgl').value;
      const dari = document.getElementById('trfDari').value;
      const ke = document.getElementById('trfKe').value;
      const nom = Math.round(Number(document.getElementById('trfNom').value) || 0);
      const cat = document.getElementById('trfCat').value.trim() || `Transfer dana Kookie ${dari} -> ${ke}`;

      if (nom <= 0) {
        KookieApp.showToast('Nominal transfer harus lebih dari Rp 0.');
        return;
      }

      const btn = document.getElementById('btnSubmitTrfBsi');
      btn.disabled = true;
      btn.textContent = 'Memproses transfer...';

      const baseKode = KookieApp.generateNextKode('Transfer Antar Kas');
      const rows = [
        {
          kode: baseKode + '-OUT',
          tanggal: tgl,
          kategori_transaksi: 'Transfer Antar Kas',
          nama_pihak: `Transfer dana Kookie ke ${ke}`,
          no_wa: '',
          nama_produk: '-',
          jenis_akun: '-',
          durasi: '-',
          email_akun: '',
          password: '',
          profile: '-',
          pin: '-',
          nominal: nom,
          arus_kas: 'Keluar',
          metode_bayar: dari,
          tgl_expired: null,
          catatan: cat
        },
        {
          kode: baseKode + '-IN',
          tanggal: tgl,
          kategori_transaksi: 'Transfer Antar Kas',
          nama_pihak: `Terima dana Kookie dari ${dari}`,
          no_wa: '',
          nama_produk: '-',
          jenis_akun: '-',
          durasi: '-',
          email_akun: '',
          password: '',
          profile: '-',
          pin: '-',
          nominal: nom,
          arus_kas: 'Masuk',
          metode_bayar: ke,
          tgl_expired: null,
          catatan: cat
        }
      ];

      try {
        KookieApp.state.pauseRealtime = true;
        const { error } = await KookieApp.sb.from('transaksi').insert(rows);
        if (error) throw error;
        close();
        KookieApp.showToast(`Berhasil! ${fmt(nom)} dipindahkan dari ${dari} ke ${ke}.`);
        await KookieApp.syncAllData(true);
      } catch (err) {
        KookieApp.showToast('Gagal memindahkan dana: ' + err.message);
        btn.disabled = false;
        btn.textContent = 'Proses Pindah Dana';
      } finally {
        KookieApp.state.pauseRealtime = false;
      }
    });

    KookieApp.bindDatePreviews(root);
    if (window.lucide) lucide.createIcons();
  }

  // ==================== 4. MODAL CAIRKAN QRIS (SETTLEMENT 1-KLIK) ====================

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
    document.getElementById('settleBackdrop').addEventListener('click', (e) => { if (e.target.id === 'settleBackdrop') KookieApp.nudgeModal('settleBackdrop'); });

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
        if (typeof KookieApp.celebratePetals === 'function') KookieApp.celebratePetals();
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

    KookieApp.bindDatePreviews(root);
    if (window.lucide) lucide.createIcons();
  }

  window.KookieKas = {
    openSettlementModal,
    openTransferBsiToJagoModal,
    openKookieFiltered(opts = {}) {
      if (opts.tahun !== undefined) kookieState.tahun = opts.tahun;
      if (opts.bulan !== undefined) kookieState.bulan = opts.bulan;
      kookieState.rekening = opts.rekening || 'ALL';
      kookieState.search = opts.search || '';
      kookieState.page = 1;
      KookieApp.switchTab('kas-kookie');
    },
    openIbuFiltered(opts = {}) {
      if (opts.tahun !== undefined) ibuState.tahun = opts.tahun;
      if (opts.bulan !== undefined) ibuState.bulan = opts.bulan;
      ibuState.rekening = opts.rekening || 'ALL';
      ibuState.search = opts.search || '';
      ibuState.page = 1;
      KookieApp.switchTab('kas-ibu');
    }
  };
  KookieApp.registerModule('kas-kookie', renderKasKookie);
  KookieApp.registerModule('kas-ibu', renderKasIbu);
})();
