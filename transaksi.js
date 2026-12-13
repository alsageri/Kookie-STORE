/**
 * KOOKIE STORE HUB v4.5.1 — BUKU TRANSAKSI (DD-MM-YYYY + PERINGATAN YT/CANVA + KAS PRIBADI) (UNIVERSAL SORT + CROSS-LINK HUB + SLOT PICKER 1A)
 * - Kode Transaksi otomatis per kategori
 * - Dropdown pencarian db_kontak (Customer / Supplier) + Auto-isi No WA + Auto-simpan kontak baru
 * - Tanggal Expired otomatis penuh dari Tanggal + Durasi
 * - Form dinamis 5 mode (Netflix + Pemilih Slot Master, Non-Netflix, Stock, Kuliner Ibu, Operasional/BCA)
 */

(function () {
  const NAMA_BULAN = [
    '', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  const txState = {
    viewMode: 'table', // 'table' | 'alur'
    unit: 'ALL',       // 'ALL' | 'Kookie' | 'Ibu' | 'Pribadi'
    tahun: 'ALL',
    bulan: 'ALL',
    kategori: 'ALL',   // exact kategori OR group: '__REFUND__' | '__TRANSFER__'
    produk: 'ALL',
    jenis: 'ALL',      // Jenis Akun (Private, Semi Private, Sharing Silver, dll.)
    durasi: 'ALL',     // Durasi (1 Hari, 1 Bulan, 1 Tahun, dll.)
    metode: 'ALL',
    arus: 'ALL',       // 'ALL' | 'Masuk' | 'Keluar'
    statusExp: 'ALL',  // 'ALL' | 'Aktif' | 'Akan Kedaluwarsa' | 'Kedaluwarsa' | 'NONE'
    sortBy: 'tanggal_desc',
    search: '',
    page: 1,
    pageSize: 50
  };

  function classifyTxUnit(t) {
    const kl = String(t.kategori_transaksi || '').toLowerCase();
    if (kl === 'jualan ibu intan' || kl === 'hutang ibu intan' || KookieApp.isIbuAccount(t.metode_bayar)) return 'Ibu';
    if (kl === 'titipan bca' || kl === 'arus luar bisnis') return 'Pribadi';
    if (kl === 'order' || kl === 'renewal' || kl === 'replace' || kl === 'stock' || kl === 'refund customer' || kl === 'refund supplier' || kl === 'operasional' || kl === 'pindah kantong jago' || kl === 'deposit customer' || kl === 'deposit supplier') return 'Kookie';
    if (KookieApp.isKookieAccount(t.metode_bayar) || KookieApp.isNonCashMethod(t.metode_bayar)) return 'Kookie';
    return 'Pribadi';
  }

  function buildTxExpiryContext() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayMs = today.getTime();

    const slots = (typeof KookieApp.getLatestAccountSlots === 'function')
      ? KookieApp.getLatestAccountSlots()
      : [];
    const slotById = {};
    const latestIdByKey = {};

    slots.forEach(s => {
      const sid = Number(s.id);
      slotById[sid] = s;
      const isNf = String(s.nama_produk || '').toUpperCase() === 'NETFLIX';
      const em = String(s.email_akun || '').trim().toLowerCase();
      const prof = String(s.profile || '-').trim().toLowerCase();
      const cust = String(s.nama_pihak || '').trim().toLowerCase();
      const pr = String(s.nama_produk || '').trim().toLowerCase();
      const key = isNf ? `${em}|${prof}|${cust}|${pr}` : `${em}|${cust}|${pr}`;
      latestIdByKey[key] = sid;
    });

    const getInfo = (t) => {
      if (!t || !t.tgl_expired) {
        return { status: 'NONE', label: '', cls: '', sisaHari: null };
      }
      const expD = new Date(String(t.tgl_expired).trim() + 'T00:00:00');
      if (isNaN(expD.getTime())) {
        return { status: 'NONE', label: '', cls: '', sisaHari: null };
      }
      const sisaHari = Math.round((expD.getTime() - todayMs) / 86400000);
      const kl = String(t.kategori_transaksi || '').toLowerCase();
      const isSub = (kl === 'order' || kl === 'renewal' || kl === 'replace') && !KookieApp.isOneTimeProduct(t.nama_produk);

      if (isSub) {
        const slot = slotById[Number(t.id)];
        if (slot) {
          if (slot.wasReplaced) {
            return { status: 'Kedaluwarsa', label: 'Digantikan', cls: 'terracotta', sisaHari };
          }
          if (slot.wasRefunded) {
            return { status: 'Kedaluwarsa', label: 'Refund', cls: 'terracotta', sisaHari };
          }
          if (slot.status === 'Aktif') {
            return { status: 'Aktif', label: `Aktif • ${sisaHari}h`, cls: 'sage', sisaHari };
          }
          if (slot.status === 'Akan Kedaluwarsa') {
            return { status: 'Akan Kedaluwarsa', label: sisaHari === 0 ? 'Exp Hari Ini' : `Akan Exp • ${sisaHari}h`, cls: 'butter', sisaHari };
          }
          return { status: 'Kedaluwarsa', label: `Exp ${Math.abs(sisaHari)}h lalu`, cls: 'terracotta', sisaHari };
        }
        // Cek apakah sudah digantikan oleh transaksi yang lebih baru pada slot email/produk/customer yang sama
        const isNf = String(t.nama_produk || '').toUpperCase() === 'NETFLIX';
        const em = String(t.email_akun || '').trim().toLowerCase();
        const prof = String(t.profile || '-').trim().toLowerCase();
        const cust = String(t.nama_pihak || '').trim().toLowerCase();
        const pr = String(t.nama_produk || '').trim().toLowerCase();
        const key = isNf ? `${em}|${prof}|${cust}|${pr}` : `${em}|${cust}|${pr}`;
        if (latestIdByKey[key] && latestIdByKey[key] !== Number(t.id)) {
          return {
            status: 'Kedaluwarsa',
            label: sisaHari >= 0 ? 'Diperpanjang' : `Exp ${Math.abs(sisaHari)}h lalu`,
            cls: 'terracotta',
            sisaHari
          };
        }
      }

      // Untuk Stock atau transaksi lain yang memiliki Tgl Expired
      if (sisaHari > 3) {
        return { status: 'Aktif', label: `Aktif • ${sisaHari}h`, cls: 'sage', sisaHari };
      }
      if (sisaHari >= 0) {
        return { status: 'Akan Kedaluwarsa', label: sisaHari === 0 ? 'Exp Hari Ini' : `Akan Exp • ${sisaHari}h`, cls: 'butter', sisaHari };
      }
      return { status: 'Kedaluwarsa', label: `Exp ${Math.abs(sisaHari)}h lalu`, cls: 'terracotta', sisaHari };
    };

    return { getInfo };
  }

  function getFilteredTransactions(opts = {}) {
    const expCtx = opts.expCtx || buildTxExpiryContext();
    const list = (KookieApp.store.transaksi || []).filter(t => {
      const tgl = String(t.tanggal || '');
      const y = tgl.length >= 4 ? Number(tgl.slice(0, 4)) : 0;
      const m = tgl.length >= 7 ? Number(tgl.slice(5, 7)) : 0;
      const kl = String(t.kategori_transaksi || '').toLowerCase();

      if (txState.unit !== 'ALL' && classifyTxUnit(t) !== txState.unit) return false;
      if (txState.tahun !== 'ALL' && y !== Number(txState.tahun)) return false;
      if (txState.bulan !== 'ALL' && m !== Number(txState.bulan)) return false;
      if (txState.kategori === '__REFUND__') {
        if (kl !== 'refund customer' && kl !== 'refund supplier') return false;
      } else if (txState.kategori === '__TRANSFER__') {
        if (kl !== 'settlement qris' && kl !== 'pindah kantong jago' && kl !== 'transfer antar kas') return false;
      } else if (txState.kategori === '__PPOB__') {
        if (!KookieApp.isOneTimeProduct(t.nama_produk)) return false;
      } else if (txState.kategori !== 'ALL' && kl !== txState.kategori.toLowerCase()) {
        return false;
      }
      if (txState.produk !== 'ALL' && String(t.nama_produk || '').toLowerCase() !== txState.produk.toLowerCase()) return false;
      if (txState.jenis !== 'ALL' && String(t.jenis_akun || '-').trim().toLowerCase() !== txState.jenis.toLowerCase()) return false;
      if (txState.durasi !== 'ALL' && String(t.durasi || '-').trim().toLowerCase() !== txState.durasi.toLowerCase()) return false;
      if (txState.metode !== 'ALL' && String(t.metode_bayar || '').toLowerCase() !== txState.metode.toLowerCase()) return false;
      if (txState.arus !== 'ALL' && String(t.arus_kas || '').toLowerCase() !== txState.arus.toLowerCase()) return false;
      if (!opts.ignoreStatusExp && txState.statusExp !== 'ALL') {
        const expInfo = expCtx.getInfo(t);
        if (expInfo.status !== txState.statusExp) return false;
      }
      const qSearch = String(txState.search || '').trim().toLowerCase();
      if (qSearch) {
        const hay = `${t.kode} ${t.nama_pihak} ${t.no_wa} ${t.nama_produk} ${t.jenis_akun} ${t.durasi} ${t.email_akun} ${t.profile} ${t.metode_bayar} ${t.catatan}`.toLowerCase();
        if (!hay.includes(qSearch)) return false;
      }
      return true;
    });

    const cmpStr = (a, b) => String(a || '').localeCompare(String(b || ''), 'id', { sensitivity: 'base' });
    const cmpDateAsc = (a, b) => {
      const d = String(a.tanggal || '').localeCompare(String(b.tanggal || ''));
      return d !== 0 ? d : (Number(a.id) - Number(b.id));
    };

    list.sort((a, b) => {
      switch (txState.sortBy) {
        case 'tanggal_asc':
          return cmpDateAsc(a, b);
        case 'kategori_asc':
          return cmpStr(a.kategori_transaksi, b.kategori_transaksi) || -cmpDateAsc(a, b);
        case 'kategori_desc':
          return cmpStr(b.kategori_transaksi, a.kategori_transaksi) || -cmpDateAsc(a, b);
        case 'nama_asc':
          return cmpStr(a.nama_pihak, b.nama_pihak) || -cmpDateAsc(a, b);
        case 'nama_desc':
          return cmpStr(b.nama_pihak, a.nama_pihak) || -cmpDateAsc(a, b);
        case 'produk_asc':
          return cmpStr(a.nama_produk, b.nama_produk) || -cmpDateAsc(a, b);
        case 'produk_desc':
          return cmpStr(b.nama_produk, a.nama_produk) || -cmpDateAsc(a, b);
        case 'metode_asc':
          return cmpStr(a.metode_bayar, b.metode_bayar) || -cmpDateAsc(a, b);
        case 'metode_desc':
          return cmpStr(b.metode_bayar, a.metode_bayar) || -cmpDateAsc(a, b);
        case 'expired_asc': {
          const ea = a.tgl_expired || '9999-12-31';
          const eb = b.tgl_expired || '9999-12-31';
          return ea !== eb ? ea.localeCompare(eb) : -cmpDateAsc(a, b);
        }
        case 'expired_desc': {
          const ea = a.tgl_expired || '0000-01-01';
          const eb = b.tgl_expired || '0000-01-01';
          return ea !== eb ? eb.localeCompare(ea) : -cmpDateAsc(a, b);
        }
        case 'nominal_desc':
          return (Number(b.nominal) || 0) - (Number(a.nominal) || 0) || -cmpDateAsc(a, b);
        case 'nominal_asc':
          return (Number(a.nominal) || 0) - (Number(b.nominal) || 0) || -cmpDateAsc(a, b);
        case 'tanggal_desc':
        default:
          return -cmpDateAsc(a, b);
      }
    });

    return list;
  }

  function renderTransaksi() {
    const container = document.getElementById('view-transaksi');
    if (!container) return;

    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;
    const dd = KookieApp.store.pengaturan.dropdowns || {};
    const expCtx = buildTxExpiryContext();
    const baseWithoutStatus = getFilteredTransactions({ ignoreStatusExp: true, expCtx });
    const cntExp = { ALL: baseWithoutStatus.length, Aktif: 0, 'Akan Kedaluwarsa': 0, Kedaluwarsa: 0, NONE: 0 };
    baseWithoutStatus.forEach(t => {
      const st = expCtx.getInfo(t).status;
      if (cntExp[st] !== undefined) cntExp[st]++;
    });
    const filtered = txState.statusExp === 'ALL'
      ? baseWithoutStatus
      : baseWithoutStatus.filter(t => expCtx.getInfo(t).status === txState.statusExp);

    const totalPages = Math.max(1, Math.ceil(filtered.length / txState.pageSize));
    if (txState.page > totalPages) txState.page = totalPages;
    const start = (txState.page - 1) * txState.pageSize;
    const pageItems = filtered.slice(start, start + txState.pageSize);

    // Kumpulkan tahun unik
    const tahunSet = new Set([new Date().getFullYear()]);
    (KookieApp.store.transaksi || []).forEach(t => {
      if (t.tanggal && t.tanggal.length >= 4) tahunSet.add(Number(t.tanggal.slice(0, 4)));
    });
    const tahunList = Array.from(tahunSet).sort((a, b) => b - a);

    const optBuilder = (arr, selected, labelAll) =>
      `<option value="ALL">${labelAll}</option>` +
      arr.map(v => `<option value="${esc(v)}" ${String(selected) === String(v) ? 'selected' : ''}>${esc(v)}</option>`).join('');

    const bulanOpts = `<option value="ALL" ${txState.bulan === 'ALL' ? 'selected' : ''}>Semua Bulan</option>` +
      NAMA_BULAN.slice(1).map((n, i) => `<option value="${i + 1}" ${Number(txState.bulan) === i + 1 ? 'selected' : ''}>${n}</option>`).join('');

    const isAlur = txState.viewMode === 'alur';
    container.innerHTML = `
      <div class="section-bar">
        <div>
          <div class="dash-greeting">${isAlur ? 'Alur &amp; Jejak Pelanggan' : 'Buku Transaksi'}</div>
          <p class="dash-meta">${isAlur
            ? 'Rangkaian terhubung Order &rarr; Stock &rarr; Replace &rarr; Renewal &rarr; Refund'
            : `Menampilkan ${filtered.length.toLocaleString('id-ID')} dari ${(KookieApp.store.transaksi || []).length.toLocaleString('id-ID')} transaksi &bull; Klik baris untuk lihat Rundown Alur`}</p>
        </div>
        <div class="controls-row">
          <div class="view-switcher" role="group" aria-label="Mode Buku Transaksi">
            <button type="button" class="vs-btn ${!isAlur ? 'active' : ''}" data-tx-view="table">
              <i data-lucide="receipt-text"></i><span>Daftar Transaksi</span>
            </button>
            <button type="button" class="vs-btn ${isAlur ? 'active' : ''}" data-tx-view="alur">
              <i data-lucide="git-branch"></i><span>Alur &amp; Jejak</span>
            </button>
          </div>
          ${!isAlur ? `
            <button type="button" id="btnTxExport" class="btn-pill">
              <i data-lucide="download"></i><span>Ekspor CSV</span>
            </button>
          ` : ''}
          <button type="button" id="btnTxAdd" class="btn-primary sm">
            <i data-lucide="plus"></i><span>Tambah Transaksi</span>
          </button>
        </div>
      </div>

      ${isAlur ? '<div id="txAlurHost"></div>' : ''}
      ${isAlur ? '' : `

      ${(() => {
        const unpaidList = (KookieApp.store.transaksi || []).filter(t => KookieApp.isPiutangMethod(t.metode_bayar));
        if (!unpaidList.length) return '';
        const unpaidTot = unpaidList.reduce((s, x) => s + (Number(x.nominal) || 0), 0);
        return `
          <div class="alert-banner" style="background:var(--terracotta-soft);border-color:#E7B7A8;color:#8F321B;">
            <div>
              <strong>Tagihan Belum Dibayar (Piutang):</strong> Ada <b>${unpaidList.length} transaksi</b> senilai <b class="sensitive-value">${fmt(unpaidTot)}</b> yang belum masuk kas bank/QRIS.
            </div>
            <button type="button" class="btn-chip terracotta" id="btnFilterPiutang">
              <i data-lucide="clock"></i><span>Tampilkan Belum Bayar (${unpaidList.length})</span>
            </button>
          </div>
        `;
      })()}

      <div class="clay-card">
        ${(() => {
          const allTxs = KookieApp.store.transaksi || [];
          const cntUnit = { ALL: allTxs.length, Kookie: 0, Ibu: 0, Pribadi: 0 };
          allTxs.forEach(t => { cntUnit[classifyTxUnit(t)]++; });
          const totMasuk = filtered.reduce((s, t) => s + (t.arus_kas === 'Masuk' ? (Number(t.nominal) || 0) : 0), 0);
          const totKeluar = filtered.reduce((s, t) => s + (t.arus_kas === 'Keluar' ? (Number(t.nominal) || 0) : 0), 0);
          const quickKatBtn = (val, label) => {
            const act = txState.kategori === val;
            return `<button type="button" class="vp-fbtn ${act ? 'active' : ''}" data-tx-qkat="${esc(val)}">${label}</button>`;
          };
          const unitPill = (u, label) => `
            <button type="button" class="flow-pill ${txState.unit === u ? 'active' : ''}" data-tx-unit="${u}">
              ${label} <span>${cntUnit[u]}</span>
            </button>
          `;
          return `
            <div class="tx-quick-bar">
              <div class="flow-pills-row" style="margin-bottom:0;">
                ${unitPill('ALL', 'Semua Unit')}
                ${unitPill('Kookie', 'Kookie Store')}
                ${unitPill('Ibu', 'Kas Ibu')}
                ${unitPill('Pribadi', 'Kas Pribadi &amp; Titipan')}
              </div>
              <div class="tx-qkat-row">
                <span class="muted" style="font-size:0.72rem;font-weight:700;">Jenis Cepat:</span>
                ${quickKatBtn('ALL', 'Semua')}
                ${quickKatBtn('Order', 'Order')}
                ${quickKatBtn('Renewal', 'Renewal')}
                ${quickKatBtn('Replace', 'Replace')}
                ${quickKatBtn('Stock', 'Stock')}
                ${quickKatBtn('__PPOB__', 'PPOB / Sekali Putus')}
                ${quickKatBtn('__REFUND__', 'Refund')}
                ${quickKatBtn('__TRANSFER__', 'Transfer / QRIS')}
                ${quickKatBtn('Arus Luar Bisnis', 'Luar Bisnis')}
                ${quickKatBtn('Deposit Customer', 'Dep. Cust')}
                ${quickKatBtn('Deposit Supplier', 'Dep. Supp')}
                ${quickKatBtn('Titipan BCA', 'Titipan BCA')}
              </div>
              <div class="tx-qstatus-row">
                <span class="muted" style="font-size:0.72rem;font-weight:700;">Status Expired:</span>
                <button type="button" class="vp-fbtn ${txState.statusExp === 'ALL' ? 'active' : ''}" data-tx-qstatus="ALL">Semua (${cntExp.ALL})</button>
                <button type="button" class="vp-fbtn st-sage ${txState.statusExp === 'Aktif' ? 'active' : ''}" data-tx-qstatus="Aktif">Aktif (${cntExp['Aktif']})</button>
                <button type="button" class="vp-fbtn st-butter ${txState.statusExp === 'Akan Kedaluwarsa' ? 'active' : ''}" data-tx-qstatus="Akan Kedaluwarsa">Akan Kedaluwarsa (${cntExp['Akan Kedaluwarsa']})</button>
                <button type="button" class="vp-fbtn st-terracotta ${txState.statusExp === 'Kedaluwarsa' ? 'active' : ''}" data-tx-qstatus="Kedaluwarsa">Kedaluwarsa (${cntExp['Kedaluwarsa']})</button>
              </div>
            </div>
            <div class="tx-summary-strip">
              <span>Terfilter: <b>${filtered.length.toLocaleString('id-ID')}</b> baris</span>
              <span>Masuk: <b class="text-sage sensitive-value">+${fmt(totMasuk)}</b></span>
              <span>Keluar: <b class="text-terracotta sensitive-value">-${fmt(totKeluar)}</b></span>
              <span>Selisih: <b class="text-maroon sensitive-value">${fmt(totMasuk - totKeluar)}</b></span>
            </div>
          `;
        })()}

        <div class="filter-bar">
          <div class="search-wrap">
            <i data-lucide="search"></i>
            <input id="txSearch" type="text" value="${esc(txState.search)}" placeholder="Cari kode, customer, supplier, WA, email akun, profil, jenis, catatan..." />
          </div>
          <select id="txBulan" class="clay-select" aria-label="Filter Bulan">${bulanOpts}</select>
          <select id="txTahun" class="clay-select" aria-label="Filter Tahun">${optBuilder(tahunList, txState.tahun, 'Semua Tahun')}</select>
          <select id="txKat" class="clay-select" aria-label="Filter Kategori">${optBuilder(dd.kategori || [], (txState.kategori.startsWith('__') ? 'ALL' : txState.kategori), 'Semua Kategori')}</select>
          <select id="txProd" class="clay-select" aria-label="Filter Produk">${optBuilder(dd.produk || [], txState.produk, 'Semua Produk')}</select>
          <select id="txJenis" class="clay-select" aria-label="Filter Jenis Akun">${optBuilder(dd.jenis_akun || [], txState.jenis, 'Semua Jenis Akun')}</select>
          <select id="txDurasi" class="clay-select" aria-label="Filter Durasi">${optBuilder(dd.durasi || [], txState.durasi, 'Semua Durasi')}</select>
          <select id="txMetode" class="clay-select" aria-label="Filter Metode Bayar">${optBuilder(dd.metode_bayar || [], txState.metode, 'Semua Metode')}</select>
          <select id="txArus" class="clay-select" aria-label="Filter Arus Kas">
            <option value="ALL" ${txState.arus === 'ALL' ? 'selected' : ''}>Semua Arus</option>
            <option value="Masuk" ${txState.arus === 'Masuk' ? 'selected' : ''}>Arus: Masuk</option>
            <option value="Keluar" ${txState.arus === 'Keluar' ? 'selected' : ''}>Arus: Keluar</option>
          </select>
          <select id="txStatusExp" class="clay-select" aria-label="Filter Status Expired">
            <option value="ALL" ${txState.statusExp === 'ALL' ? 'selected' : ''}>Semua Status Expired</option>
            <option value="Aktif" ${txState.statusExp === 'Aktif' ? 'selected' : ''}>Aktif (&gt; 3 Hari)</option>
            <option value="Akan Kedaluwarsa" ${txState.statusExp === 'Akan Kedaluwarsa' ? 'selected' : ''}>Akan Kedaluwarsa (&le; 3 Hari)</option>
            <option value="Kedaluwarsa" ${txState.statusExp === 'Kedaluwarsa' ? 'selected' : ''}>Kedaluwarsa / Diganti</option>
            <option value="NONE" ${txState.statusExp === 'NONE' ? 'selected' : ''}>Tanpa Tgl Expired</option>
          </select>
          <select id="txSort" class="clay-select" aria-label="Urutkan Transaksi">
            <option value="tanggal_desc" ${txState.sortBy === 'tanggal_desc' ? 'selected' : ''}>Urut: Terbaru Dulu</option>
            <option value="tanggal_asc" ${txState.sortBy === 'tanggal_asc' ? 'selected' : ''}>Urut: Terlama Dulu</option>
            <option value="expired_asc" ${txState.sortBy === 'expired_asc' ? 'selected' : ''}>Urut: Expired Terdekat</option>
            <option value="expired_desc" ${txState.sortBy === 'expired_desc' ? 'selected' : ''}>Urut: Expired Terjauh</option>
            <option value="nominal_desc" ${txState.sortBy === 'nominal_desc' ? 'selected' : ''}>Urut: Nominal Tertinggi</option>
            <option value="nominal_asc" ${txState.sortBy === 'nominal_asc' ? 'selected' : ''}>Urut: Nominal Terendah</option>
            <option value="nama_asc" ${txState.sortBy === 'nama_asc' ? 'selected' : ''}>Urut: Nama A–Z</option>
            <option value="nama_desc" ${txState.sortBy === 'nama_desc' ? 'selected' : ''}>Urut: Nama Z–A</option>
            <option value="produk_asc" ${txState.sortBy === 'produk_asc' ? 'selected' : ''}>Urut: Produk A–Z</option>
            <option value="kategori_asc" ${txState.sortBy === 'kategori_asc' ? 'selected' : ''}>Urut: Kategori A–Z</option>
            <option value="metode_asc" ${txState.sortBy === 'metode_asc' ? 'selected' : ''}>Urut: Metode A–Z</option>
          </select>
          ${(txState.unit !== 'ALL' || txState.tahun !== 'ALL' || txState.bulan !== 'ALL' || txState.kategori !== 'ALL' || txState.produk !== 'ALL' || txState.jenis !== 'ALL' || txState.durasi !== 'ALL' || txState.metode !== 'ALL' || txState.arus !== 'ALL' || txState.statusExp !== 'ALL' || String(txState.search || '').trim() !== '' || txState.sortBy !== 'tanggal_desc')
            ? `<button type="button" id="btnTxResetFilter" class="btn-chip terracotta" title="Reset semua filter & urutan"><i data-lucide="rotate-ccw"></i> Reset</button>`
            : ''}
        </div>

        <div class="table-scroll">
          <table class="clay-table dense sticky-actions" id="txMainTable">
            <thead>
              <tr>
                ${(() => {
                  const [sCol, sDir] = String(txState.sortBy || 'tanggal_desc').split('_');
                  return [
                    KookieApp.sortTh('Kode & Tgl', 'tanggal', sCol, sDir),
                    KookieApp.sortTh('Kategori', 'kategori', sCol, sDir),
                    KookieApp.sortTh('Pihak & WA', 'nama', sCol, sDir),
                    KookieApp.sortTh('Produk & Akun', 'produk', sCol, sDir),
                    KookieApp.sortTh('Expired', 'expired', sCol, sDir),
                    KookieApp.sortTh('Metode', 'metode', sCol, sDir),
                    KookieApp.sortTh('Nominal', 'nominal', sCol, sDir, 'num'),
                    '<th class="num">Aksi</th>'
                  ].join('');
                })()}
              </tr>
            </thead>
            <tbody id="txTableBody">
              ${pageItems.map(t => {
                const isIn = t.arus_kas === 'Masuk';
                const katLow = String(t.kategori_transaksi || '').toLowerCase();
                const isSub = katLow === 'order' || katLow === 'renewal' || katLow === 'replace';
                const isPiutang = KookieApp.isPiutangMethod(t.metode_bayar);
                const badgeCls = katLow === 'order' || katLow === 'renewal' || katLow === 'jualan ibu intan' || katLow === 'refund supplier' || katLow === 'deposit customer'
                  ? 'sage'
                  : (katLow === 'settlement qris' || katLow === 'pindah kantong jago' || katLow === 'transfer antar kas' ? 'butter' : (katLow === 'stock' || katLow === 'hutang ibu intan' || katLow === 'refund customer' || katLow === 'deposit supplier' ? 'terracotta' : (katLow === 'titipan bca' || katLow === 'arus luar bisnis' ? 'maroon' : '')));
                const hasMaster = t.email_akun ? KookieApp.findOwnedMaster(t.nama_produk, t.email_akun) : null;
                const akunDetail = t.email_akun
                  ? `<div class="muted sensitive-value" style="font-size:0.72rem;">${hasMaster
                      ? `<button type="button" class="entity-link" data-tx-master-prod="${esc(t.nama_produk)}" data-tx-master-email="${esc(t.email_akun)}" title="Buka Detail Akun Induk">${esc(t.email_akun)}</button>`
                      : esc(t.email_akun)}${t.profile && t.profile !== '-' ? ' &bull; ' + esc(t.profile) : ''}</div>`
                  : '';

                return `
                  <tr class="tx-clickable" data-tx-open="${t.id}" title="Klik baris untuk lihat Rundown Alur" style="${isPiutang ? 'background:#FFF7F4;' : ''}">
                    <td>
                      <div class="font-bold">${esc(t.kode)}</div>
                      <div class="muted" style="font-size:0.72rem;">${esc(KookieApp.formatDateID(t.tanggal))}</div>
                    </td>
                    <td><span class="badge-pill ${badgeCls}">${esc(t.kategori_transaksi)}</span></td>
                    <td>
                      <div class="font-bold">${t.nama_pihak
                        ? `<button type="button" class="entity-link" data-tx-contact="${esc(t.nama_pihak)}" data-tx-wa="${esc(t.no_wa || '')}" title="Buka Profil Kontak">${esc(t.nama_pihak)}</button>`
                        : '-'}</div>
                      ${t.no_wa ? `<div class="muted" style="font-size:0.72rem;">${esc(t.no_wa)}</div>` : ''}
                    </td>
                    <td>
                      <div>
                        <b>${esc(t.nama_produk || '-')}</b>
                        ${t.jenis_akun && t.jenis_akun !== '-' ? `<span class="badge-pill" style="margin-left:3px;font-size:0.66rem;padding:1px 6px;">${esc(t.jenis_akun)}</span>` : ''}
                        ${t.durasi && t.durasi !== '-' ? `<small class="muted">(${esc(t.durasi)})</small>` : ''}
                      </div>
                      ${akunDetail}
                    </td>
                    <td>${(() => {
                      if (!t.tgl_expired) return '<span class="muted">-</span>';
                      const ei = expCtx.getInfo(t);
                      return `
                        <div style="white-space:nowrap;">${esc(KookieApp.formatDateID(t.tgl_expired))}</div>
                        ${ei.label ? `<span class="badge-pill ${ei.cls}" style="margin-top:2px;font-size:0.64rem;padding:1px 6px;">${esc(ei.label)}</span>` : ''}
                      `;
                    })()}</td>
                    <td>${isPiutang ? '<span class="badge-pill terracotta">Belum Bayar</span>' : (KookieApp.isArchiveMethod(t.metode_bayar) ? '<span class="badge-pill">Arsip (Non-Kas)</span>' : (KookieApp.isDepositCustomerMethod(t.metode_bayar) ? '<span class="badge-pill sage">Potong Dep. Cust</span>' : (KookieApp.isDepositSupplierMethod(t.metode_bayar) ? '<span class="badge-pill butter">Potong Dep. Supp</span>' : `<small>${esc(t.metode_bayar || '-')}</small>`)))}</td>
                    <td class="num font-bold ${isIn ? 'text-sage' : 'text-terracotta'} sensitive-value">
                      ${isIn ? '+' : '-'}${fmt(t.nominal)}
                    </td>
                    <td class="num" style="white-space:nowrap;">
                      ${isPiutang ? `<button type="button" class="btn-chip sage" data-tx-act="lunasi" data-id="${t.id}" title="Tandai Sudah Bayar / Lunas"><i data-lucide="check-circle-2"></i> Lunasi</button>` : ''}
                      <button type="button" class="btn-chip" data-tx-act="alur" data-id="${t.id}" title="Lihat Rundown Alur"><i data-lucide="git-branch"></i></button>
                      ${isSub ? `<button type="button" class="btn-chip sage" data-tx-act="wa" data-id="${t.id}" title="Salin Format WA"><i data-lucide="copy"></i></button>` : ''}
                      <button type="button" class="btn-chip" data-tx-act="edit" data-id="${t.id}" title="Edit"><i data-lucide="pencil"></i></button>
                      <button type="button" class="btn-chip terracotta" data-tx-act="del" data-id="${t.id}" title="Hapus"><i data-lucide="trash-2"></i></button>
                    </td>
                  </tr>
                `;
              }).join('') || '<tr><td colspan="8" class="empty-cell">Belum ada transaksi yang sesuai filter.</td></tr>'}
            </tbody>
          </table>
        </div>

        <div class="pagination-bar">
          <span class="muted">Halaman <b>${txState.page}</b> dari <b>${totalPages}</b> (Menampilkan ${pageItems.length} baris)</span>
          <div class="controls-row">
            <button type="button" class="btn-pill" id="txPrev" ${txState.page <= 1 ? 'disabled' : ''}>&larr; Sebelumnya</button>
            <button type="button" class="btn-pill" id="txNext" ${txState.page >= totalPages ? 'disabled' : ''}>Berikutnya &rarr;</button>
          </div>
        </div>
      </div>`}
    `;

    // Bind events
    document.querySelectorAll('#view-transaksi [data-tx-view]').forEach(btn => {
      btn.addEventListener('click', () => {
        txState.viewMode = btn.dataset.txView;
        renderTransaksi();
      });
    });

    document.getElementById('btnTxAdd').addEventListener('click', () => openTxModal(null, {}));

    if (isAlur) {
      const host = document.getElementById('txAlurHost');
      if (host && window.KookieFlow) {
        window.KookieFlow.renderAlurListInto(host, () => {
          txState.viewMode = 'table';
          renderTransaksi();
        });
      }
      if (window.lucide) lucide.createIcons();
      return;
    }

    document.getElementById('btnTxExport').addEventListener('click', () => {
      KookieApp.downloadCsv(
        `Transaksi_KookieStore_${KookieApp.todayISO()}.csv`,
        ['Kode', 'Tanggal', 'Kategori_Transaksi', 'Nama_Pihak', 'No_WA', 'Nama_Produk', 'Jenis_Akun', 'Durasi', 'Email_Akun', 'Password', 'Profile', 'PIN', 'Nominal', 'Arus_Kas', 'Metode_Bayar', 'Tgl_Expired', 'Catatan'],
        filtered.map(t => [
          t.kode, t.tanggal, t.kategori_transaksi, t.nama_pihak, t.no_wa,
          t.nama_produk, t.jenis_akun, t.durasi, t.email_akun, t.password,
          t.profile, t.pin, t.nominal, t.arus_kas, t.metode_bayar, t.tgl_expired || '', t.catatan
        ])
      );
    });

    let tmr;
    document.getElementById('txSearch').addEventListener('input', (e) => {
      clearTimeout(tmr);
      const val = e.target.value;
      tmr = setTimeout(() => {
        txState.search = val;
        txState.page = 1;
        if (typeof KookieApp.preserveFocusRender === 'function') {
          KookieApp.preserveFocusRender('txSearch', renderTransaksi);
        } else {
          renderTransaksi();
        }
      }, 220);
    });
    container.querySelectorAll('[data-tx-unit]').forEach(btn => {
      btn.addEventListener('click', () => { txState.unit = btn.dataset.txUnit; txState.page = 1; renderTransaksi(); });
    });
    container.querySelectorAll('[data-tx-qkat]').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.txQkat;
        txState.kategori = txState.kategori === val ? 'ALL' : val;
        txState.page = 1;
        renderTransaksi();
      });
    });
    container.querySelectorAll('[data-tx-qstatus]').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.txQstatus;
        txState.statusExp = (val !== 'ALL' && txState.statusExp === val) ? 'ALL' : val;
        txState.page = 1;
        renderTransaksi();
      });
    });

    document.getElementById('txBulan').addEventListener('change', (e) => { txState.bulan = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value); txState.page = 1; renderTransaksi(); });
    document.getElementById('txTahun').addEventListener('change', (e) => { txState.tahun = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value); txState.page = 1; renderTransaksi(); });
    document.getElementById('txKat').addEventListener('change', (e) => { txState.kategori = e.target.value; txState.page = 1; renderTransaksi(); });
    document.getElementById('txProd').addEventListener('change', (e) => { txState.produk = e.target.value; txState.page = 1; renderTransaksi(); });
    document.getElementById('txJenis').addEventListener('change', (e) => { txState.jenis = e.target.value; txState.page = 1; renderTransaksi(); });
    document.getElementById('txDurasi').addEventListener('change', (e) => { txState.durasi = e.target.value; txState.page = 1; renderTransaksi(); });
    document.getElementById('txMetode').addEventListener('change', (e) => { txState.metode = e.target.value; txState.page = 1; renderTransaksi(); });
    document.getElementById('txArus').addEventListener('change', (e) => { txState.arus = e.target.value; txState.page = 1; renderTransaksi(); });
    document.getElementById('txStatusExp').addEventListener('change', (e) => { txState.statusExp = e.target.value; txState.page = 1; renderTransaksi(); });
    document.getElementById('txSort').addEventListener('change', (e) => { txState.sortBy = e.target.value; txState.page = 1; renderTransaksi(); });

    document.getElementById('txPrev').addEventListener('click', () => { if (txState.page > 1) { txState.page--; renderTransaksi(); } });
    document.getElementById('txNext').addEventListener('click', () => { if (txState.page < totalPages) { txState.page++; renderTransaksi(); } });

    const btnTxReset = document.getElementById('btnTxResetFilter');
    if (btnTxReset) {
      btnTxReset.addEventListener('click', () => {
        txState.unit = 'ALL';
        txState.tahun = 'ALL';
        txState.bulan = 'ALL';
        txState.kategori = 'ALL';
        txState.produk = 'ALL';
        txState.jenis = 'ALL';
        txState.durasi = 'ALL';
        txState.metode = 'ALL';
        txState.arus = 'ALL';
        txState.statusExp = 'ALL';
        txState.search = '';
        txState.sortBy = 'tanggal_desc';
        txState.page = 1;
        renderTransaksi();
      });
    }

    const txMainTbl = document.getElementById('txMainTable');
    if (txMainTbl) {
      txMainTbl.querySelector('thead').addEventListener('click', (e) => {
        const th = e.target.closest('th[data-sort-col]');
        if (!th) return;
        const col = th.dataset.sortCol;
        const [curCol, curDir] = String(txState.sortBy || 'tanggal_desc').split('_');
        const defaultDesc = (col === 'tanggal' || col === 'nominal');
        const nextDir = curCol === col ? (curDir === 'asc' ? 'desc' : 'asc') : (defaultDesc ? 'desc' : 'asc');
        txState.sortBy = `${col}_${nextDir}`;
        txState.page = 1;
        renderTransaksi();
      });
    }

    document.getElementById('txTableBody').addEventListener('click', (e) => {
      const cBtn = e.target.closest('[data-tx-contact]');
      if (cBtn) {
        e.stopPropagation();
        window.KookieFlow && window.KookieFlow.openContactDrawer({ nama: cBtn.dataset.txContact, no_wa: cBtn.dataset.txWa || '' });
        return;
      }
      const mBtn = e.target.closest('[data-tx-master-email]');
      if (mBtn) {
        e.stopPropagation();
        window.KookieFlow && window.KookieFlow.openMasterDrawer(mBtn.dataset.txMasterProd, mBtn.dataset.txMasterEmail);
        return;
      }
      const btn = e.target.closest('button[data-tx-act]');
      if (btn) {
        const id = Number(btn.dataset.id);
        const tx = (KookieApp.store.transaksi || []).find(x => Number(x.id) === id);
        if (!tx) return;

        const act = btn.dataset.txAct;
        if (act === 'alur') window.KookieFlow && window.KookieFlow.openRundownDrawer(tx);
        else if (act === 'lunasi') openLunasiPiutangModal(tx);
        else if (act === 'wa') copyFormatWA(tx);
        else if (act === 'edit') openTxModal(tx, {});
        else if (act === 'del') deleteTx(tx);
        return;
      }

      const tr = e.target.closest('tr[data-tx-open]');
      if (tr && window.KookieFlow) {
        window.KookieFlow.openRundownDrawer(Number(tr.dataset.txOpen));
      }
    });

    const btnPiutang = document.getElementById('btnFilterPiutang');
    if (btnPiutang) {
      btnPiutang.addEventListener('click', () => {
        txState.metode = 'Piutang (Belum Bayar)';
        txState.page = 1;
        renderTransaksi();
      });
    }

    if (window.lucide) lucide.createIcons();
  }

  // ==================== FORMAT SALIN WA 1-KLIK ====================

  function buildFormatWAText(tx) {
    if (KookieApp.isOneTimeProduct(tx.nama_produk)) {
      const isPiutang = KookieApp.isPiutangMethod(tx.metode_bayar);
      const snTrim = String(tx.password || '').trim();
      const lines = [
        '*KOOKIE STORE — STRUK TRANSAKSI*',
        `Kode     : ${tx.kode || '-'}`,
        `Tanggal  : ${KookieApp.formatDateID(tx.tanggal)}`,
        `Customer : ${tx.nama_pihak || '-'}`,
        `Produk   : ${tx.nama_produk || '-'}`,
        `Tujuan   : ${tx.email_akun || '-'}`
      ];
      if (snTrim) lines.push(`Token/SN : ${snTrim}`);
      lines.push(`Nominal  : ${KookieApp.formatRupiah(tx.nominal)}`);
      lines.push(`Status   : ${isPiutang ? 'Belum Bayar (Piutang)' : 'Lunas'}`);
      if (tx.catatan) lines.push(`Catatan  : ${tx.catatan}`);
      lines.push('Terima kasih sudah transaksi di Kookie Store!');
      return lines.join('\n');
    }

    const isNetflix = String(tx.nama_produk || '').toUpperCase() === 'NETFLIX';
    const pwTrim = String(tx.password || '').trim();
    const isOtpLogin = isNetflix && (!pwTrim || /otp|send|kode/i.test(pwTrim));
    const lines = [
      '*KOOKIE STORE — DETAIL AKUN*',
      `Kode     : ${tx.kode || '-'}`,
      `Customer : ${tx.nama_pihak || '-'}`,
      `Produk   : ${tx.nama_produk || '-'}${tx.jenis_akun && tx.jenis_akun !== '-' ? ' (' + tx.jenis_akun + ')' : ''}`,
      `Durasi   : ${tx.durasi || '-'}`,
      `Email/ID : ${tx.email_akun || '-'}`
    ];
    if (isNetflix) {
      // Kumpulkan seluruh profil pasangan (-P2, -P3, ...) atau tx._extraSlots saat baru simpan
      let extraSlots = Array.isArray(tx._extraSlots) ? tx._extraSlots : [];
      if (!extraSlots.length && tx.kode && !/-P[2-9]\d*$/i.test(String(tx.kode))) {
        const baseUp = String(tx.kode).trim().toUpperCase();
        const reSib = new RegExp('^' + baseUp.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '-P(\\d+)$', 'i');
        extraSlots = (KookieApp.store.transaksi || [])
          .filter(x => reSib.test(String(x.kode || '').trim().toUpperCase()))
          .sort((a, b) => {
            const na = Number((String(a.kode || '').match(/-P(\d+)$/i) || [])[1]) || 99;
            const nb = Number((String(b.kode || '').match(/-P(\d+)$/i) || [])[1]) || 99;
            return na - nb;
          });
      }

      lines.push(isOtpLogin ? 'Login    : Via Kode OTP (hubungi admin untuk minta kode)' : `Password : ${pwTrim}`);
      if (extraSlots.length > 0) {
        const em1Low = String(tx.email_akun || '').trim().toLowerCase();
        lines.push(`Profil 1 : ${tx.profile || '-'} | PIN: ${tx.pin || '-'}`);
        extraSlots.forEach((sl, idx) => {
          const num = idx + 2;
          const slEm = String(sl.email_akun || '').trim();
          if (slEm && slEm.toLowerCase() !== em1Low) {
            lines.push(`Akun ${num}   : ${slEm}`);
          }
          lines.push(`Profil ${num} : ${sl.profile || '-'} | PIN: ${sl.pin || '-'}`);
        });
      } else {
        lines.push(`Profil   : ${tx.profile || '-'} | PIN: ${tx.pin || '-'}`);
        if (String(tx.jenis_akun || '').toLowerCase() === 'semi private') {
          lines.push('Device   : 1 Profil (bisa login di 2 device)');
        }
      }
    } else if (pwTrim) {
      lines.push(`Password : ${pwTrim}`);
    }
    lines.push(`Expired  : ${tx.tgl_expired ? KookieApp.formatDateID(tx.tgl_expired) : '-'}`);
    lines.push('Terima kasih sudah order di Kookie Store!');
    return lines.join('\n');
  }

  function copyFormatWA(tx) {
    const text = buildFormatWAText(tx);
    const waClean = KookieApp.cleanPhone(tx.no_wa);
    const opts = waClean ? {
      actions: [{
        label: 'Buka WA Customer',
        href: `https://wa.me/${waClean}?text=${encodeURIComponent(text)}`,
        variant: 'sage'
      }],
      duration: 7000
    } : null;

    navigator.clipboard.writeText(text)
      .then(() => KookieApp.showToast('Format kirim akun WA disalin!', opts))
      .catch(() => KookieApp.showToast('Gagal menyalin otomatis, gunakan tombol WA.', opts));
  }

  // ==================== FORM MODAL INPUT CERDAS ====================

  function getNetflixAccountsForPicker() {
    const masters = (KookieApp.store.masterNetflix || []).filter(m => m.status_induk !== 'Nonaktif');
    const activeSlots = KookieApp.getLatestAccountSlots().filter(
      s => s.status !== 'Kedaluwarsa' && String(s.nama_produk || '').toUpperCase() === 'NETFLIX'
    );
    const allTxs = KookieApp.store.transaksi || [];
    const metaMap = KookieApp.store.masterMeta || {};

    const accounts = masters.map((m, mIdx) => {
      const ek = String(m.email_akun || '').trim().toLowerCase();
      const emailUsers = activeSlots.filter(s => String(s.email_akun || '').trim().toLowerCase() === ek);
      const hasPrivate = emailUsers.some(s => String(s.jenis_akun || '').toLowerCase() === 'private');
      const soonCount = emailUsers.filter(s => s.status === 'Akan Kedaluwarsa').length;
      const bebanEfektif = Math.max(0, emailUsers.length - soonCount);
      const maxCap = hasPrivate ? 6 : 10;
      const isOverCap = bebanEfektif >= maxCap;

      const modal = Number(m.modal_siklus) || 186000;
      let omzetSiklus = 0;
      allTxs.forEach(t => {
        if (String(t.email_akun || '').trim().toLowerCase() !== ek) return;
        if (m.tgl_mulai_siklus && String(t.tanggal || '') < String(m.tgl_mulai_siklus)) return;
        const k = String(t.kategori_transaksi || '').toLowerCase();
        const nom = Number(t.nominal) || 0;
        if (k === 'order' || k === 'renewal') omzetSiklus += nom;
        else if (k === 'refund customer') omzetSiklus -= nom;
      });

      const bepPct = modal > 0 ? Math.round((omzetSiklus / modal) * 100) : 100;
      const isBep = omzetSiklus >= modal;
      const kurangBep = Math.max(0, modal - omzetSiklus);
      const caraBayar = String((metaMap[ek] && metaMap[ek].cara_bayar) || m.catatan || '').trim();

      const profiles = [];
      let emptyCount = 0;
      for (let i = 1; i <= 5; i++) {
        const pName = String(m['profil_' + i] || `Profil ${i}`).trim();
        const pPin = String(m['pin_' + i] || '-').trim();
        const profUsers = emailUsers.filter(s => String(s.profile || '').trim().toLowerCase() === pName.toLowerCase());
        const cnt = profUsers.length;
        const isPrivateLocked = profUsers.some(u => String(u.jenis_akun || '').toLowerCase() === 'private');
        if (cnt === 0) emptyCount++;
        profiles.push({
          idx: i,
          name: pName,
          pin: pPin,
          count: cnt,
          users: profUsers.map(u => u.nama_pihak || '-'),
          isPrivateLocked,
          isEmpty: cnt === 0
        });
      }

      return {
        id: m.id,
        email: m.email_akun,
        ek,
        colorIdx: (mIdx % 6) + 1,
        activeCount: emailUsers.length,
        bebanEfektif,
        maxCap,
        hasPrivate,
        isOverCap,
        modal,
        omzetSiklus,
        bepPct,
        isBep,
        kurangBep,
        caraBayar,
        emptyCount,
        profiles
      };
    });

    // Prioritas cerdas: belum penuh -> ada slot kosong -> belum BEP -> beban paling ringan
    accounts.sort((a, b) => {
      if (a.isOverCap !== b.isOverCap) return a.isOverCap ? 1 : -1;
      if ((a.emptyCount > 0) !== (b.emptyCount > 0)) return a.emptyCount > 0 ? -1 : 1;
      if (a.isBep !== b.isBep) return a.isBep ? 1 : -1;
      return a.bebanEfektif - b.bebanEfektif;
    });
    return accounts;
  }

  function getOwnedOtherSuggestions(produk) {
    const prodUp = String(produk || '').trim().toUpperCase();
    if (!prodUp || prodUp === 'NETFLIX') return [];
    const masters = (KookieApp.store.masterLain || []).filter(
      m => m.status_induk !== 'Nonaktif' && String(m.produk || '').trim().toUpperCase() === prodUp
    );
    const activeSlots = KookieApp.getLatestAccountSlots().filter(
      s => s.status !== 'Kedaluwarsa' && String(s.nama_produk || '').trim().toUpperCase() === prodUp
    );
    const occupied = {};
    activeSlots.forEach(s => {
      const k = String(s.email_akun || '').trim().toLowerCase();
      occupied[k] = (occupied[k] || 0) + 1;
    });
    return masters.map(m => {
      const cnt = occupied[String(m.email_akun || '').trim().toLowerCase()] || 0;
      const cap = Number(m.max_user) || 5;
      return {
        email: m.email_akun,
        password: m.password || '',
        occupiedCount: cnt,
        label: `[${cnt}/${cap} user] ${m.email_akun}${m.tgl_exp_induk ? ' (Exp ' + KookieApp.formatDateID(m.tgl_exp_induk) + ')' : ''}`
      };
    }).sort((a, b) => a.occupiedCount - b.occupiedCount);
  }

  function openTxModal(editTx, prefill = {}) {
    const isEdit = Boolean(editTx);
    const dd = KookieApp.store.pengaturan.dropdowns || {};
    const esc = KookieApp.escapeHtml;

    const initKat = isEdit ? editTx.kategori_transaksi : (prefill.kategori_transaksi || 'Order');
    const initTgl = isEdit ? editTx.tanggal : (prefill.tanggal || KookieApp.todayISO());
    const initDur = isEdit ? (editTx.durasi || '1 Bulan') : (prefill.durasi || '1 Bulan');
    const initProd = isEdit ? (editTx.nama_produk || 'NETFLIX') : (prefill.nama_produk || (initKat.toLowerCase().includes('ibu') ? 'Naskun' : 'NETFLIX'));
    const initKode = isEdit ? editTx.kode : KookieApp.generateNextKode(initKat);
    const initExp = isEdit ? (editTx.tgl_expired || (prefill.fulfillPo ? KookieApp.calcExpiredDate(KookieApp.todayISO(), initDur) : '')) : (prefill.isPoMode ? '' : (prefill.tgl_expired !== undefined ? prefill.tgl_expired : KookieApp.calcExpiredDate(initTgl, initDur)));

    const defaultMetaForKat = (kat) => {
      const low = String(kat || '').toLowerCase();
      if (low === 'order' || low === 'renewal') return { arus: 'Masuk', metode: 'QRIS Kookies Store (Transit)', tipeKontak: 'Customer' };
      if (low === 'replace') return { arus: 'Keluar', metode: 'Bank Jago', tipeKontak: 'Customer' };
      if (low === 'stock') return { arus: 'Keluar', metode: 'Bank Jago', tipeKontak: 'Supplier' };
      if (low === 'refund customer') return { arus: 'Keluar', metode: 'Bank Jago', tipeKontak: 'Customer' };
      if (low === 'refund supplier') return { arus: 'Masuk', metode: 'Bank Jago', tipeKontak: 'Supplier' };
      if (low === 'deposit customer') return { arus: 'Masuk', metode: 'QRIS Kookies Store (Transit)', tipeKontak: 'Customer' };
      if (low === 'deposit supplier') return { arus: 'Keluar', metode: 'Jago - Kantong Kookies Store', tipeKontak: 'Supplier' };
      if (low === 'jualan ibu intan') return { arus: 'Masuk', metode: 'QRIS Nasi Kuning (Transit)', tipeKontak: 'Internal' };
      if (low === 'hutang ibu intan') return { arus: 'Keluar', metode: 'BSI Intan', tipeKontak: 'Internal' };
      if (low === 'titipan bca') return { arus: 'Masuk', metode: 'BCA', tipeKontak: 'Internal' };
      if (low === 'arus luar bisnis') return { arus: 'Keluar', metode: 'Seabank', tipeKontak: 'Internal' };
      return { arus: 'Keluar', metode: 'Bank Jago', tipeKontak: 'Internal' };
    };

    const defM = defaultMetaForKat(initKat);
    const initArus = isEdit ? editTx.arus_kas : (prefill.arus_kas || defM.arus);
    const initMetode = isEdit ? editTx.metode_bayar : (prefill.metode_bayar || defM.metode);

    const optList = (arr, cur) => {
      const list = [...(arr || [])];
      if (cur && !list.includes(cur)) list.unshift(cur);
      return list.map(v => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(v)}</option>`).join('');
    };

    const nfAccounts = getNetflixAccountsForPicker();
    const isEditingSecondProf = Boolean(isEdit && KookieApp.isSecondProfileTx(editTx));
    const existingSiblings = (isEdit && !isEditingSecondProf && editTx.kode)
      ? (KookieApp.store.transaksi || []).filter(x => {
          const baseUp = String(editTx.kode).trim().toUpperCase();
          const reSib = new RegExp('^' + baseUp.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '-P(\\d+)$', 'i');
          return reSib.test(String(x.kode || '').trim().toUpperCase());
        }).sort((a, b) => {
          const na = Number((String(a.kode || '').match(/-P(\d+)$/i) || [])[1]) || 99;
          const nb = Number((String(b.kode || '').match(/-P(\d+)$/i) || [])[1]) || 99;
          return na - nb;
        })
      : [];

    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="txBackdrop">
        <div class="modal-card">
          <div class="modal-head">
            <h3>${isEdit ? 'Edit Transaksi (' + esc(editTx.kode) + ')' : 'Input Transaksi Cerdas'}</h3>
            <button type="button" class="icon-btn" id="btnCloseTx"><i data-lucide="x"></i></button>
          </div>

          <div id="txModeBanner" class="mode-banner">Mode Input Aktif</div>

          <form id="formTx">
            <!-- Baris 1: Kategori, Kode Otomatis, Tanggal -->
            <div class="form-grid-3" style="margin-bottom:10px;">
              <div class="field-group">
                <label for="fKat">Kategori Transaksi</label>
                <select id="fKat" required>${optList(dd.kategori, initKat)}</select>
              </div>
              <div class="field-group">
                <label for="fKode">Kode Otomatis ${!isEdit ? '<a href="#" id="lnkUnlockKode" style="color:var(--maroon);font-weight:700;">(Ubah)</a>' : ''}</label>
                <input id="fKode" type="text" value="${esc(initKode)}" ${isEdit ? '' : 'readonly'} required />
              </div>
              <div class="field-group">
                <label for="fTgl">Tanggal Transaksi</label>
                <input id="fTgl" type="date" value="${esc(initTgl)}" required />
              </div>
            </div>

            <!-- Baris 2: Kontak Combobox (db_kontak) + Auto-WA -->
            <div class="form-grid-2" style="margin-bottom:10px;">
              <div class="field-group combo-wrap">
                <label for="fNama" id="lblNamaPihak">Nama Customer (db_kontak)</label>
                <input id="fNama" type="text" autocomplete="off" value="${esc(isEdit ? editTx.nama_pihak : (prefill.nama_pihak || ''))}" placeholder="Ketik untuk cari atau tambah baru..." required />
                <div id="fKontakList" class="combo-list hidden"></div>
              </div>
              <div class="field-group" id="wrapWa">
                <label for="fWa">Nomor WhatsApp (Otomatis dari Kontak)</label>
                <input id="fWa" type="text" value="${esc(isEdit ? editTx.no_wa : (prefill.no_wa || ''))}" placeholder="628xxxxxxxxxx" />
              </div>
            </div>

            <!-- Blok Produk & Durasi (disembunyikan untuk non-produk tertentu) -->
            <div id="blkProduk" class="form-grid-3" style="margin-bottom:10px;">
              <div class="field-group">
                <label for="fProd">Nama Produk</label>
                <select id="fProd">${optList(dd.produk, initProd)}</select>
              </div>
              <div class="field-group" id="wrapJenis">
                <label for="fJenis">Jenis Akun</label>
                <select id="fJenis">${optList(dd.jenis_akun, isEdit ? editTx.jenis_akun : (prefill.jenis_akun || 'Sharing'))}</select>
              </div>
              <div class="field-group" id="wrapDurasi">
                <label for="fDurasi">Durasi (Auto Expired)</label>
                <select id="fDurasi">
                  ${optList(dd.durasi, initDur)}
                  <option value="__CUSTOM__">+ Durasi Custom (Ketik sendiri)...</option>
                </select>
              </div>
            </div>

            <!-- Input Durasi Custom (muncul saat pilih + Durasi Custom...) -->
            <div id="wrapCustomDurasi" class="hidden" style="margin-bottom:10px;padding:9px 11px;border-radius:10px;background:var(--bg-soft);border:1px dashed var(--border-strong);">
              <div class="form-grid-2" style="align-items:end;gap:10px;">
                <div class="field-group">
                  <label for="fDurasiCustom">Ketik Durasi Custom (Auto-Hitung Expired)</label>
                  <input id="fDurasiCustom" type="text" placeholder="Mis. 5 Hari, 20 Hari, 2 Minggu, 4 Bulan" />
                </div>
                <label class="checkbox-row" style="font-size:0.77rem;padding-bottom:6px;">
                  <input id="chkSaveCustomDur" type="checkbox" checked />
                  <span>Simpan ke daftar dropdown Durasi permanen</span>
                </label>
              </div>
              <small id="fDurasiCustomHint" class="field-hint">Format yang didukung otomatis: <code>... Hari</code>, <code>... Minggu</code>, <code>... Bulan</code>, atau <code>... Tahun</code>.</small>
            </div>

            <!-- Mode PO / Menunggu Akun & Tombol Hitung Exp dari Hari Kirim -->
            <div id="blkPoHelper" class="hidden" style="margin-bottom:10px;padding:8px 11px;border-radius:10px;background:var(--butter-soft);border:1px solid #E5C878;font-size:0.77rem;">
              ${!isEdit ? `
                <label class="checkbox-row" style="font-weight:600;color:#6B4D0B;">
                  <input id="chkPoMode" type="checkbox" ${prefill.isPoMode ? 'checked' : ''} />
                  <span>Mode Menunggu Akun / PO (bayar dulu, Email &amp; Expired diisi nanti saat akun ready)</span>
                </label>
              ` : `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;color:#6B4D0B;">
                  <span><b>Kirim Akun PO:</b> Tgl Transaksi tetap terkunci di <b>${esc(KookieApp.formatDateID(editTx.tanggal))}</b> (sesuai m-banking).</span>
                  <button type="button" class="btn-chip maroon" id="btnCalcExpToday"><i data-lucide="calendar-check"></i> Hitung Exp dari Hari Ini</button>
                </div>
              `}
            </div>

            <!-- PILIHAN 1A: VISUAL SLOT PICKER NETFLIX + DAFTAR PROFIL TERPILIH TERPADU (v4.5.1) -->
            <div id="blkNetflixVisualPicker" class="nf-vpicker hidden">
              <div class="nf-vp-head">
                <div class="nf-vp-title">
                  <i data-lucide="sparkles"></i>
                  <span>Pilih Akun &amp; Profil Netflix (Klik untuk Masuk Daftar)</span>
                </div>
                <div class="nf-vp-filters" id="nfVpFilters">
                  <button type="button" class="vp-fbtn active" data-vp-f="ALL">Semua</button>
                  <button type="button" class="vp-fbtn" data-vp-f="EMPTY">Ada Kosong</button>
                  <button type="button" class="vp-fbtn" data-vp-f="BEP">Belum BEP</button>
                  <button type="button" class="vp-fbtn" data-vp-f="NONPRIV">Bukan Private</button>
                </div>
              </div>

              <div class="nf-vp-step-label">
                <span class="vp-step-badge">1</span>
                <span>Pilih Akun Induk (geser/klik kartu):</span>
                <input id="nfVpSearch" type="text" class="vp-mini-search" placeholder="Cari email/profil..." />
              </div>
              <div class="nf-vp-accounts" id="nfVpAccounts"></div>

              <div class="nf-vp-step-label" id="nfVpStep2Head" style="margin-top:9px;">
                <span class="vp-step-badge">2</span>
                <span id="nfVpStep2Title">Klik Profil untuk dimasukkan ke daftar (bisa pilih 1, 2, atau lebih dari akun sama/berbeda):</span>
              </div>
              <div class="nf-vp-profiles" id="nfVpProfiles"></div>
            </div>

            <!-- DAFTAR PROFIL NETFLIX TERPILIH (KERANJANG PROFIL — BERLAKU DI BUAT BARU & EDIT) -->
            <div id="blkNfSelectedList" class="nf-cart-box hidden">
              <div class="nf-cart-head">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <strong id="nfCartTitle" style="font-size:0.8rem;color:var(--maroon);">Daftar Profil Terpilih (0)</strong>
                  <span id="badgeNfDeviceRule" class="badge-pill">Pilih 1 profil atau lebih</span>
                </div>
                <div class="controls-row" style="gap:5px;">
                  ${!isEditingSecondProf ? `<button type="button" class="btn-chip" id="btnNfAddManualSlot" title="Tambah profil secara manual (jika email belum ada di Master)"><i data-lucide="plus"></i> Input Manual</button>` : ''}
                </div>
              </div>
              <div id="nfCartItems" class="nf-cart-items"></div>
              <div class="nf-cart-pass-row">
                <label for="fNfPassSync">Mode Login / Password:</label>
                <input id="fNfPassSync" type="text" value="${esc(isEdit ? (editTx.password || 'OTP (Send Code)') : (prefill.password || 'OTP (Send Code)'))}" placeholder="OTP (Send Code)" />
              </div>
            </div>

            <!-- Pemilih Akun Sendiri (Vidio, WeTV, Maxstream, Vision+) -->
            <div id="blkSlotPicker" class="field-group hidden" style="margin-bottom:10px;">
              <label for="fSlotPicker" id="lblSlotPicker">Isi Cepat dari Akun Sendiri</label>
              <select id="fSlotPicker">
                <option value="">-- Pilih akun sendiri (opsional) --</option>
              </select>
            </div>

            <!-- Peringatan Garansi YouTube (Limit 2/2 Family) & Canva (Back Free) -->
            <div id="blkWarrantyWarn" class="hidden"></div>

            <!-- Blok Kredensial Akun Digital (Non-Netflix & Stock) -->
            <div id="blkAkun" style="margin-bottom:10px;">
              <div class="form-grid-2" style="margin-bottom:8px;">
                <div class="field-group">
                  <label for="fEmail" id="lblEmail">Email Akun</label>
                  <input id="fEmail" type="text" value="${esc(isEdit ? editTx.email_akun : (prefill.email_akun || ''))}" placeholder="email@domain.com" />
                </div>
                <div class="field-group">
                  <label for="fPass" id="lblPass">Password Akun</label>
                  <input id="fPass" type="text" value="${esc(isEdit ? editTx.password : (prefill.password || ''))}" placeholder="Password login" />
                </div>
              </div>
              <div id="blkProfilPin" class="form-grid-2">
                <div class="field-group">
                  <label for="fProfile">Profil</label>
                  <input id="fProfile" type="text" value="${esc(isEdit ? editTx.profile : (prefill.profile || ''))}" placeholder="Mis. Profil 1 / Nama Profil" />
                </div>
                <div class="field-group">
                  <label for="fPin">PIN Profil</label>
                  <input id="fPin" type="text" value="${esc(isEdit ? editTx.pin : (prefill.pin || ''))}" placeholder="4 digit PIN" />
                </div>
              </div>

              <div id="wrapSyncPin" class="hidden" style="margin-top:8px;">
                <label class="checkbox-row" style="font-size:0.78rem;">
                  <input id="chkSyncPinMaster" type="checkbox" checked />
                  <span id="lblSyncPinMaster">Simpan PIN baru ini otomatis ke Master Netflix</span>
                </label>
              </div>
              <div id="blkGraceAnchor" class="hidden" style="margin-top:8px;padding:9px 12px;border-radius:10px;background:var(--sage-soft);border:1px solid #C5D9BD;">
                <label class="checkbox-row" style="font-size:0.78rem;font-weight:600;color:#2E4A24;">
                  <input id="chkUseGraceAnchor" type="checkbox" checked />
                  <span id="lblGraceAnchor">Lanjutkan siklus dari jatuh tempo lama (Mode Masa Tenggang)</span>
                </label>
                <div id="subGraceAnchor" class="muted" style="font-size:0.72rem;margin-top:3px;padding-left:22px;">
                  Tanggal kas tetap tercatat di tanggal bayar aktual agar saldo m-banking tetap akurat.
                </div>
              </div>
            </div>

            <!-- Panel Cepat PPOB / Produk Sekali Putus: Catat Modal E-Wallet + Admin Top-Up 1-Klik -->
            <div id="blkPpobModal" class="hidden" style="margin-bottom:10px;padding:10px 12px;border-radius:11px;background:#F7FAF5;border:1px solid #C2D6B8;">
              <label class="checkbox-row" style="font-size:0.79rem;font-weight:700;color:#2E4823;margin-bottom:8px;">
                <input id="chkPpobAutoStock" type="checkbox" checked />
                <span>Sekaligus catat Modal Beli (Stock) &amp; Biaya Admin Top-Up E-Wallet (1-Klik)</span>
              </label>
              <div id="ppobStockFields">
                <div class="form-grid-4" style="margin-bottom:8px;">
                  <div class="field-group">
                    <label for="fPpobModal">Harga Modal (Rp)</label>
                    <input id="fPpobModal" type="number" min="0" step="1" placeholder="Mis. 19500" />
                  </div>
                  <div class="field-group">
                    <label for="fPpobBank">Sumber Bank Modal</label>
                    <select id="fPpobBank">
                      ${(dd.metode_bayar || [])
                        .filter(m => !KookieApp.isPiutangMethod(m) && !KookieApp.isArchiveMethod(m) && !KookieApp.isDepositCustomerMethod(m) && !KookieApp.isTransitAccount(m))
                        .map(m => `<option value="${esc(m)}" ${m === 'Jago - Kantong Kookies Store' ? 'selected' : ''}>${esc(m)}</option>`).join('')}
                    </select>
                  </div>
                  <div class="field-group">
                    <label for="fPpobWallet">Via E-Wallet Promo</label>
                    <input id="fPpobWallet" type="text" list="dlPpobWallet" value="GoPay" placeholder="GoPay / ShopeePay / OVO" />
                    <datalist id="dlPpobWallet">
                      <option value="GoPay"></option>
                      <option value="ShopeePay"></option>
                      <option value="OVO"></option>
                      <option value="DANA"></option>
                      <option value="LinkAja"></option>
                      <option value="Seabank Langsung"></option>
                      <option value="Bank Jago Langsung"></option>
                    </datalist>
                  </div>
                  <div class="field-group">
                    <label for="fPpobAdmin">Admin Top-Up (Rp)</label>
                    <input id="fPpobAdmin" type="number" min="0" step="1" value="0" placeholder="0 jika gratis" />
                  </div>
                </div>
                <div id="ppobProfitPrev" style="font-size:0.75rem;color:#36522C;font-weight:600;">
                  Isi Harga Jual &amp; Harga Modal untuk melihat estimasi laba bersih.
                </div>
              </div>
            </div>

            <!-- Baris Keuangan: Nominal, Arus Kas, Metode Bayar, Tgl Expired Otomatis -->
            <div class="form-grid-4" style="margin-bottom:10px;">
              <div class="field-group">
                <label for="fNom">Nominal (Rp)</label>
                <input id="fNom" type="number" min="0" step="1" value="${esc(isEdit ? editTx.nominal : (prefill.nominal ?? ''))}" placeholder="0" required />
                <small id="fNomHint" class="field-hint hidden" style="color:var(--sage);"></small>
              </div>
              <div class="field-group">
                <label for="fArus">Arus Kas</label>
                <select id="fArus">
                  <option value="Masuk" ${initArus === 'Masuk' ? 'selected' : ''}>Masuk</option>
                  <option value="Keluar" ${initArus === 'Keluar' ? 'selected' : ''}>Keluar</option>
                </select>
              </div>
              <div class="field-group">
                <label for="fMetode">Metode Bayar</label>
                <select id="fMetode">${optList(dd.metode_bayar, initMetode)}</select>
                <small id="fMetodeHint" class="field-hint hidden" style="color:var(--maroon);"></small>
              </div>
              <div class="field-group" id="wrapExpired">
                <label for="fExp">Tgl Expired (Otomatis)</label>
                <input id="fExp" type="date" value="${esc(initExp)}" />
              </div>
            </div>

            <div class="field-group">
              <label for="fCatatan">Catatan</label>
              <input id="fCatatan" type="text" value="${esc(isEdit ? editTx.catatan : (prefill.catatan || ''))}" placeholder="Keterangan tambahan (opsional)" />
            </div>

            <div class="modal-foot">
              <button type="button" class="btn-pill" id="btnCancelTx">Batal</button>
              <button type="submit" id="btnSaveTx" class="btn-primary">
                <i data-lucide="save"></i>
                <span>${isEdit ? 'Simpan Perubahan' : 'Simpan Transaksi'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    `;

    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnCloseTx').addEventListener('click', close);
    document.getElementById('btnCancelTx').addEventListener('click', close);
    document.getElementById('txBackdrop').addEventListener('click', (e) => { if (e.target.id === 'txBackdrop') KookieApp.nudgeModal('txBackdrop'); });

    const fKat = document.getElementById('fKat');
    const fKode = document.getElementById('fKode');
    const fTgl = document.getElementById('fTgl');
    const fNama = document.getElementById('fNama');
    const fWa = document.getElementById('fWa');
    const fKontakList = document.getElementById('fKontakList');
    const fProd = document.getElementById('fProd');
    const fJenis = document.getElementById('fJenis');
    const fDurasi = document.getElementById('fDurasi');
    const fSlotPicker = document.getElementById('fSlotPicker');
    const fEmail = document.getElementById('fEmail');
    const fPass = document.getElementById('fPass');
    const fProfile = document.getElementById('fProfile');
    const fPin = document.getElementById('fPin');
    const fNom = document.getElementById('fNom');
    const fArus = document.getElementById('fArus');
    const fMetode = document.getElementById('fMetode');
    const fExp = document.getElementById('fExp');
    const fCatatan = document.getElementById('fCatatan');
    const wrapCustomDurasi = document.getElementById('wrapCustomDurasi');
    const fDurasiCustom = document.getElementById('fDurasiCustom');
    const chkSaveCustomDur = document.getElementById('chkSaveCustomDur');
    const fDurasiCustomHint = document.getElementById('fDurasiCustomHint');

    const blkNfSelectedList = document.getElementById('blkNfSelectedList');
    const nfCartTitle = document.getElementById('nfCartTitle');
    const nfCartItems = document.getElementById('nfCartItems');
    const badgeNfDeviceRule = document.getElementById('badgeNfDeviceRule');
    const fNfPassSync = document.getElementById('fNfPassSync');

    // Unified Selected Profiles List (Keranjang Profil Netflix — berlaku di Buat Baru & Edit)
    const selectedProfiles = [];
    {
      const initEm = String(isEdit ? (editTx.email_akun || '') : (prefill.email_akun || '')).trim();
      const initPr = String(isEdit ? (editTx.profile || '') : (prefill.profile || '')).trim();
      const initPn = String(isEdit ? (editTx.pin || '') : (prefill.pin || '')).trim();
      if (initEm || (initPr && initPr !== '-')) {
        selectedProfiles.push({
          email: initEm,
          profile: initPr === '-' ? '' : initPr,
          pin: initPn === '-' ? '' : initPn,
          existingId: isEdit ? editTx.id : null
        });
      }
      if (isEdit && existingSiblings.length > 0) {
        existingSiblings.forEach(sib => {
          selectedProfiles.push({
            email: String(sib.email_akun || '').trim(),
            profile: String(sib.profile || '').trim() === '-' ? '' : String(sib.profile || '').trim(),
            pin: String(sib.pin || '').trim() === '-' ? '' : String(sib.pin || '').trim(),
            existingId: sib.id
          });
        });
      }
    }

    const isNfCartModeActive = () => {
      const katLow = String(fKat.value || '').toLowerCase();
      return (katLow === 'order' || katLow === 'renewal' || katLow === 'replace') &&
        String(fProd.value || '').toUpperCase() === 'NETFLIX';
    };

    const syncCartToHiddenPrimary = () => {
      if (!isNfCartModeActive()) return;
      const first = selectedProfiles[0] || { email: '', profile: '', pin: '' };
      fEmail.value = first.email || '';
      fProfile.value = first.profile || '';
      fPin.value = first.pin || '';
      if (fNfPassSync) fPass.value = fNfPassSync.value.trim() || 'OTP (Send Code)';
    };

    const renderNfCart = () => {
      if (!blkNfSelectedList || !nfCartItems) return;
      const active = isNfCartModeActive();
      blkNfSelectedList.classList.toggle('hidden', !active);
      if (!active) return;

      syncCartToHiddenPrimary();

      const cnt = selectedProfiles.length;
      const jenisLow = String(fJenis.value || '').trim().toLowerCase();
      if (nfCartTitle) {
        nfCartTitle.textContent = isEditingSecondProf
          ? `Profil Terpilih (Baris Pasangan ${editTx.kode})`
          : `Daftar Profil Terpilih (${cnt})`;
      }
      if (badgeNfDeviceRule) {
        if (isEditingSecondProf) {
          badgeNfDeviceRule.textContent = 'Edit 1 Profil Pasangan';
          badgeNfDeviceRule.className = 'badge-pill butter';
        } else if (jenisLow === 'private') {
          badgeNfDeviceRule.textContent = cnt >= 2 ? `Private: ${cnt}/2 Profil ✓` : `Private: Pilih 2 Profil (${cnt}/2)`;
          badgeNfDeviceRule.className = cnt >= 2 ? 'badge-pill sage' : 'badge-pill maroon';
        } else if (jenisLow === 'semi private') {
          badgeNfDeviceRule.textContent = cnt >= 2 ? `Semi Private: ${cnt} Profil ✓` : 'Semi Private: 1 Profil (2 Device) • Klik profil lagi utk ke-2';
          badgeNfDeviceRule.className = cnt >= 2 ? 'badge-pill sage' : 'badge-pill butter';
        } else {
          badgeNfDeviceRule.textContent = cnt >= 2 ? `${cnt} Profil Terpilih ✓` : 'Klik profil di atas untuk masuk daftar';
          badgeNfDeviceRule.className = cnt >= 1 ? 'badge-pill sage' : 'badge-pill';
        }
      }

      if (cnt === 0) {
        nfCartItems.innerHTML = `
          <div class="nf-cart-empty">
            Belum ada profil dipilih. Klik <b>Akun Induk</b> lalu klik <b>Profil (P1–P5)</b> di atas — profil langsung masuk ke daftar ini!
          </div>
        `;
      } else {
        nfCartItems.innerHTML = selectedProfiles.map((sp, idx) => `
          <div class="nf-cart-item" data-cart-idx="${idx}">
            <div class="nf-cart-item-top">
              <span class="nf-cart-num">${idx === 0 ? '#1 Utama' : '#' + (idx + 1) + ' (-P' + (idx + 1) + ')'}</span>
              <span class="nf-cart-summary sensitive-value">${esc(sp.email || 'Ketik email...')} &rarr; <b>${esc(sp.profile || 'Ketik profil...')}</b></span>
              <button type="button" class="btn-chip terracotta nf-cart-rm" data-cart-rm="${idx}" title="Hapus profil ini dari daftar">&times;</button>
            </div>
            <div class="nf-cart-inputs">
              <input type="text" data-cart-field="email" data-cart-idx="${idx}" value="${esc(sp.email || '')}" placeholder="Email akun induk..." />
              <input type="text" data-cart-field="profile" data-cart-idx="${idx}" value="${esc(sp.profile || '')}" placeholder="Nama profil..." />
              <input type="text" data-cart-field="pin" data-cart-idx="${idx}" value="${esc(sp.pin || '')}" placeholder="PIN" class="nf-cart-pin-inp" />
            </div>
          </div>
        `).join('');
      }
      if (window.lucide) lucide.createIcons();
    };

    const getEffectiveDurasi = () => {
      if (fDurasi.value === '__CUSTOM__') return (fDurasiCustom ? fDurasiCustom.value.trim() : '') || '-';
      return fDurasi.value || '-';
    };

    const syncCustomDurasiUI = () => {
      if (!wrapCustomDurasi) return;
      const isCustom = fDurasi.value === '__CUSTOM__';
      wrapCustomDurasi.classList.toggle('hidden', !isCustom);
      if (isCustom && fDurasiCustomHint) {
        const val = fDurasiCustom.value.trim();
        const calc = val ? KookieApp.calcExpiredDate(fTgl.value, val) : '';
        fDurasiCustomHint.innerHTML = val
          ? (calc
              ? `Terdeteksi otomatis: Expired &rarr; <b class="text-sage">${KookieApp.formatDateID(calc)}</b>`
              : `Format belum dikenali — gunakan format angka + satuan (mis. <code>20 Hari</code>, <code>2 Minggu</code>, <code>4 Bulan</code>).`)
          : `Format yang didukung otomatis: <code>... Hari</code>, <code>... Minggu</code>, <code>... Bulan</code>, atau <code>... Tahun</code>.`;
      }
    };

    const syncNfMultiProfileUI = () => {
      renderNfCart();
      if (typeof renderVisualSlotPicker === 'function') renderVisualSlotPicker();
    };

    const unlockLink = document.getElementById('lnkUnlockKode');
    if (unlockLink) {
      unlockLink.addEventListener('click', (e) => {
        e.preventDefault();
        fKode.removeAttribute('readonly');
        fKode.focus();
      });
    }

    // ---- Helper: Dinamika Form Berdasarkan Kategori & Produk ----
    const applyDynamicMode = (userChangedKat = false) => {
      const kat = fKat.value;
      const katLow = kat.toLowerCase();
      const prodUpper = String(fProd.value || '').toUpperCase();
      const isSub = katLow === 'order' || katLow === 'renewal' || katLow === 'replace';
      const isStock = katLow === 'stock';
      const isRefundCust = katLow === 'refund customer';
      const isRefundSupp = katLow === 'refund supplier';
      const isDepositCust = katLow === 'deposit customer';
      const isDepositSupp = katLow === 'deposit supplier';
      const isRefund = isRefundCust || isRefundSupp;
      const isIbu = katLow.includes('ibu');
      const isNetflix = prodUpper === 'NETFLIX';

      if (userChangedKat && !isEdit) {
        fKode.value = KookieApp.generateNextKode(kat);
        const dm = defaultMetaForKat(kat);
        fArus.value = dm.arus;
        if ([...fMetode.options].some(o => o.value === dm.metode)) fMetode.value = dm.metode;
        if (isIbu && [...fProd.options].some(o => o.value === 'Naskun')) fProd.value = 'Naskun';
        if (katLow === 'replace') {
          fNom.value = 0;
          fNom.dataset.userEdited = '1';
          const nh = document.getElementById('fNomHint');
          if (nh) nh.classList.add('hidden');
        } else if (katLow === 'order' || katLow === 'renewal') {
          delete fNom.dataset.userEdited;
        }
      }

      // Label pihak & tampil/sembunyi WA
      const lblNama = document.getElementById('lblNamaPihak');
      const wrapWa = document.getElementById('wrapWa');
      if (isSub || isRefundCust || isDepositCust) {
        lblNama.textContent = 'Nama Customer (db_kontak)';
        wrapWa.classList.remove('hidden');
      } else if (isStock || isRefundSupp || isDepositSupp) {
        lblNama.textContent = (isStock && isNetflix) ? 'Sumber / Supplier Induk Netflix' : 'Nama Supplier (db_kontak)';
        wrapWa.classList.remove('hidden');
      } else if (isIbu) {
        lblNama.textContent = 'Uraian / Pihak (Kuliner Ibu Intan)';
        wrapWa.classList.add('hidden');
      } else {
        lblNama.textContent = 'Pihak / Uraian Transaksi';
        wrapWa.classList.add('hidden');
      }

      // Blok produk, jenis, durasi, akun, expired
      const blkProduk = document.getElementById('blkProduk');
      const wrapJenis = document.getElementById('wrapJenis');
      const wrapDurasi = document.getElementById('wrapDurasi');
      const blkSlotPicker = document.getElementById('blkSlotPicker');
      const blkAkun = document.getElementById('blkAkun');
      const blkProfilPin = document.getElementById('blkProfilPin');
      const wrapExpired = document.getElementById('wrapExpired');
      const lblEmail = document.getElementById('lblEmail');
      const banner = document.getElementById('txModeBanner');

      const isOneTime = KookieApp.isOneTimeProduct(fProd.value);
      const lblPass = document.getElementById('lblPass');
      const blkPpobModal = document.getElementById('blkPpobModal');
      const otherSuggs = (!isNetflix && !isOneTime && isSub) ? getOwnedOtherSuggestions(fProd.value) : [];
      const lblSlotPicker = document.getElementById('lblSlotPicker');

      if (blkPpobModal) {
        blkPpobModal.classList.toggle('hidden', !(!isEdit && katLow === 'order' && isOneTime));
      }

      if (isSub && isOneTime) {
        blkProduk.classList.remove('hidden');
        wrapJenis.classList.add('hidden');
        wrapDurasi.classList.add('hidden');
        document.getElementById('blkNetflixVisualPicker').classList.add('hidden');
        blkSlotPicker.classList.add('hidden');
        blkAkun.classList.remove('hidden');
        blkProfilPin.classList.add('hidden');
        wrapExpired.classList.add('hidden');
        lblEmail.textContent = 'No. HP Tujuan / ID Meter PLN / Tujuan';
        fEmail.placeholder = '08xxxxxxxxxx / ID Pelanggan PLN';
        if (lblPass) lblPass.textContent = 'No. Token / SN / Keterangan (Opsional)';
        fPass.placeholder = 'Nomor token listrik / SN transaksi (opsional)';
        banner.innerHTML = `<strong>Mode PPOB / Sekali Putus (${esc(prodUpper)}):</strong> Tanpa durasi &amp; tidak masuk Monitor Akun/PO. Bisa langsung catat <b>Modal + Sumber Bank (Jago/Seabank) + Via E-Wallet Promo + Admin Top-Up</b> dalam 1 klik!`;
      } else if (isSub) {
        blkProduk.classList.remove('hidden');
        wrapJenis.classList.remove('hidden');
        wrapDurasi.classList.remove('hidden');
        // Untuk langganan Netflix, kredensial dikelola terpadu di #blkNfSelectedList (Keranjang Profil)
        blkAkun.classList.toggle('hidden', isNetflix);
        wrapExpired.classList.remove('hidden');

        const blkNfVp = document.getElementById('blkNetflixVisualPicker');
        if (isNetflix && nfAccounts.length > 0) {
          blkNfVp.classList.remove('hidden');
          blkSlotPicker.classList.add('hidden');
          renderVisualSlotPicker();
        } else if (!isNetflix && otherSuggs.length > 0) {
          blkNfVp.classList.add('hidden');
          blkSlotPicker.classList.remove('hidden');
          lblSlotPicker.textContent = `Isi Cepat dari Akun Sendiri (${prodUpper})`;
          fSlotPicker.innerHTML = `<option value="">-- Pilih akun sendiri ${esc(prodUpper)} (opsional) --</option>` +
            otherSuggs.map((s, idx) => `<option value="oth:${idx}">${esc(s.label)}</option>`).join('');
          fSlotPicker._otherSuggs = otherSuggs;
        } else {
          blkNfVp.classList.add('hidden');
          blkSlotPicker.classList.add('hidden');
        }

        blkProfilPin.classList.toggle('hidden', !isNetflix);
        lblEmail.textContent = isNetflix ? 'Email Akun Induk Netflix' : 'Email / No. HP Akun';
        fEmail.placeholder = 'email@domain.com';
        if (lblPass) lblPass.textContent = 'Password Akun';
        fPass.placeholder = isNetflix ? 'OTP (Send Code) — password induk tidak dikirim ke cust' : 'Password login';
        banner.innerHTML = isNetflix
          ? `<strong>Mode ${esc(kat)} Netflix (Send OTP):</strong> Klik <b>Akun Induk &rarr; Profil</b> untuk memasukkan ke daftar. Mau 2 profil (akun sama atau beda akun)? Tinggal klik profil ke-2 langsung masuk daftar!`
          : (otherSuggs.length > 0
              ? `<strong>Mode ${esc(kat)} ${esc(prodUpper)} (Akun Sendiri Tersedia):</strong> Pilih dari dropdown Akun Sendiri di bawah atau ketik manual jika order ke supplier.`
              : `<strong>Mode ${esc(kat)} Non-Netflix:</strong> Jika customer belum bayar, pilih Metode <b>Piutang (Belum Bayar)</b> lalu lunasi 1-klik saat sudah transfer.`);
      } else if (isStock) {
        blkProduk.classList.remove('hidden');
        wrapJenis.classList.add('hidden');
        wrapDurasi.classList.toggle('hidden', isOneTime);
        document.getElementById('blkNetflixVisualPicker').classList.add('hidden');
        blkSlotPicker.classList.add('hidden');
        blkAkun.classList.remove('hidden');
        blkProfilPin.classList.add('hidden');
        wrapExpired.classList.toggle('hidden', isOneTime);
        const matchedMaster = KookieApp.findOwnedMaster(fProd.value, fEmail.value);
        lblEmail.textContent = isOneTime
          ? 'No. HP Tujuan / ID PLN (Opsional)'
          : ((isNetflix || matchedMaster)
              ? `Email / ID Akun Induk ${prodUpper} (Auto-update siklus)`
              : 'Email / ID Akun Customer (Kunci Dual-Expiry Supplier)');
        if (lblPass) lblPass.textContent = isOneTime ? 'No. Token / SN (Opsional)' : 'Password Akun';
        fPass.placeholder = isOneTime ? 'SN / Ref (opsional)' : ((isNetflix || matchedMaster) ? 'Kosongkan jika password induk tidak berubah' : 'Password (opsional)');
        banner.innerHTML = (isNetflix || matchedMaster)
          ? `<strong>Mode Perpanjangan Akun Induk (${esc(prodUpper)}):</strong> Mendukung <b>Masa Tenggang</b> — tanggal transaksi kas tetap sesuai hari bayar, sementara siklus induk tetap mengikuti jatuh tempo lama.`
          : `<strong>Mode Belanja Stok Supplier (Dual-Expiry):</strong> Isi <b>Email Akun</b> &amp; <b>Durasi</b> (mis. 3/6 Bulan) agar Monitor Akun otomatis memberi alarm saat stok supplier habis sebelum masa aktif customer selesai.`;
      } else if (isRefund) {
        blkProduk.classList.remove('hidden');
        wrapJenis.classList.add('hidden');
        wrapDurasi.classList.add('hidden');
        document.getElementById('blkNetflixVisualPicker').classList.add('hidden');
        blkSlotPicker.classList.add('hidden');
        blkAkun.classList.remove('hidden');
        blkProfilPin.classList.add('hidden');
        wrapExpired.classList.add('hidden');
        lblEmail.textContent = isRefundCust ? 'Email Akun yang Di-refund (Otomatis kosongkan slot)' : 'Email Akun yang Di-refund Supplier (Kurangi modal)';
        banner.innerHTML = isRefundCust
          ? `<strong>Mode Refund Customer:</strong> Arus kas <b>Keluar</b>, otomatis <b>mengurangi Omzet</b> &amp; mengosongkan slot customer di Monitor Akun.`
          : `<strong>Mode Refund Supplier:</strong> Arus kas <b>Masuk</b>, otomatis <b>mengurangi Modal Stok</b> produk terkait di Dashboard.`;
      } else if (isIbu) {
        blkProduk.classList.add('hidden');
        document.getElementById('blkNetflixVisualPicker').classList.add('hidden');
        blkSlotPicker.classList.add('hidden');
        blkAkun.classList.add('hidden');
        wrapExpired.classList.add('hidden');
        banner.innerHTML = `<strong>Mode Kuliner Ibu Intan (Nasi Kuning):</strong> Kolom akun digital disembunyikan. Masuk default ke <b>QRIS Nasi Kuning (Transit)</b>, keluar ke <b>BSI Intan</b>.`;
      } else if (isDepositCust || isDepositSupp) {
        blkProduk.classList.add('hidden');
        document.getElementById('blkNetflixVisualPicker').classList.add('hidden');
        blkSlotPicker.classList.add('hidden');
        blkAkun.classList.add('hidden');
        wrapExpired.classList.add('hidden');
        banner.innerHTML = isDepositCust
          ? `<strong>Mode Deposit Customer:</strong> Arus kas <b>Masuk</b> (menambah saldo bank &amp; saldo deposit customer, <b>belum dihitung Omzet</b>). Jika mengembalikan sisa deposit ke customer, ubah Arus Kas ke <b>Keluar</b>.`
          : `<strong>Mode Deposit Supplier:</strong> Arus kas <b>Keluar</b> (mengurangi saldo bank &amp; menambah saldo mengendap di supplier, <b>belum dihitung Modal Stok</b>). Jika supplier transfer balik, ubah Arus Kas ke <b>Masuk</b>.`;
      } else {
        blkProduk.classList.add('hidden');
        document.getElementById('blkNetflixVisualPicker').classList.add('hidden');
        blkSlotPicker.classList.add('hidden');
        blkAkun.classList.add('hidden');
        wrapExpired.classList.add('hidden');
        banner.innerHTML = `<strong>Mode ${esc(kat)}:</strong> Pencatatan arus kas ringkas.`;
      }

      syncNfMultiProfileUI(true);
      syncCustomDurasiUI();
      const blkPoHelper = document.getElementById('blkPoHelper');
      if (blkPoHelper) {
        const showPo = !isOneTime && (katLow === 'order' || katLow === 'renewal') && (!isEdit || Boolean(prefill.fulfillPo) || !editTx.email_akun || !editTx.tgl_expired);
        blkPoHelper.classList.toggle('hidden', !showPo);
      }

      if (!isEdit) {
        recalculateExpired();
        autoSuggestPrice();
      }
      refreshWarrantyWarning();
      KookieApp.refreshDatePreviews(root);
    };

    const blkGraceAnchor = document.getElementById('blkGraceAnchor');
    const chkUseGraceAnchor = document.getElementById('chkUseGraceAnchor');
    const lblGraceAnchor = document.getElementById('lblGraceAnchor');
    const wrapSyncPin = document.getElementById('wrapSyncPin');
    const chkSyncPinMaster = document.getElementById('chkSyncPinMaster');
    const lblSyncPinMaster = document.getElementById('lblSyncPinMaster');

    const getGraceAnchorDate = () => {
      if (fKat.value.toLowerCase() !== 'stock') return null;
      const found = KookieApp.findOwnedMaster(fProd.value, fEmail.value);
      const oldExp = (found && found.item && found.item.tgl_exp_induk) ? found.item.tgl_exp_induk : (prefill && prefill.anchorMulai ? prefill.anchorMulai : '');
      if (!oldExp) return null;
      // Cek apakah tanggal bayar masih dalam rentang masa tenggang / perpanjangan normal (-15h s/d +21h dari jatuh tempo lama)
      const payD = new Date((fTgl.value || KookieApp.todayISO()) + 'T00:00:00');
      const expD = new Date(oldExp + 'T00:00:00');
      if (isNaN(payD.getTime()) || isNaN(expD.getTime())) return null;
      const diffDays = Math.round((payD.getTime() - expD.getTime()) / 86400000);
      return { oldExp, diffDays, inGraceWindow: diffDays >= -15 && diffDays <= 21 };
    };

    const blkWarrantyWarn = document.getElementById('blkWarrantyWarn');
    const refreshWarrantyWarning = () => {
      if (!blkWarrantyWarn) return;
      fEmail.classList.remove('input-alert-danger');
      const katLow = String(fKat.value || '').toLowerCase();
      const prodLow = String(fProd.value || '').trim().toLowerCase();
      if (katLow !== 'replace') {
        blkWarrantyWarn.className = 'hidden';
        blkWarrantyWarn.innerHTML = '';
        return;
      }

      const curEmail = String(fEmail.value || '').trim().toLowerCase();
      const srcEmail = String((prefill && prefill.sourceEmail) || '').trim().toLowerCase();

      if (prodLow.includes('youtube')) {
        const ytInfo = KookieApp.getYoutubeEmailFamilyInfo(curEmail, isEdit ? editTx.id : null);
        const srcInfo = srcEmail ? KookieApp.getYoutubeEmailFamilyInfo(srcEmail, isEdit ? editTx.id : null) : ytInfo;
        const limitHit = ytInfo.limitReached || (Boolean(prefill && prefill.ytLimitReached) && (!curEmail || curEmail === srcEmail));

        if (limitHit) {
          blkWarrantyWarn.className = 'warranty-warn-box danger';
          blkWarrantyWarn.innerHTML = `
            <i data-lucide="alert-triangle"></i>
            <div>
              <strong>PERINGATAN LIMIT FAMILY YOUTUBE (2/2 MENTOK)!</strong><br/>
              Email <code>${esc(curEmail || srcEmail || '-')}</code> sudah pernah pindah family (${ytInfo.familyUsed}/2 dalam 12 bulan).
              Aturan Google melarang pindah family ke-3 di email yang sama — <b>wajib ganti ke Email Google BARU!</b>
            </div>
          `;
          fEmail.classList.add('input-alert-danger');
        } else if (srcEmail && curEmail && curEmail !== srcEmail && (srcInfo.limitReached || (prefill && prefill.ytLimitReached))) {
          blkWarrantyWarn.className = 'warranty-warn-box ok';
          blkWarrantyWarn.innerHTML = `
            <i data-lucide="check-circle-2"></i>
            <div>
              <strong>Email Google Baru Terdeteksi!</strong><br/>
              Akun baru <code>${esc(curEmail)}</code> siap digunakan (limit family reset 1/2).
            </div>
          `;
        } else if (curEmail) {
          blkWarrantyWarn.className = 'warranty-warn-box warn';
          blkWarrantyWarn.innerHTML = `
            <i data-lucide="info"></i>
            <div>
              <strong>Info YouTube Family (1/2 &rarr; 2/2):</strong> Email <code>${esc(curEmail)}</code> masih bisa re-invite 1&times; ini. Jika suatu saat bermasalah lagi setelah ini, wajib ganti akun Google baru.
            </div>
          `;
        } else {
          blkWarrantyWarn.className = 'hidden';
          blkWarrantyWarn.innerHTML = '';
        }
        if (window.lucide) lucide.createIcons();
        return;
      }

      if (prodLow.includes('canva')) {
        const custLow = String(fNama.value || '').trim().toLowerCase();
        const curExp = String(fExp.value || '').trim();
        const priorReps = (KookieApp.store.transaksi || []).filter(t => {
          if (isEdit && Number(t.id) === Number(editTx.id)) return false;
          if (String(t.kategori_transaksi || '').toLowerCase() !== 'replace') return false;
          if (!String(t.nama_produk || '').toLowerCase().includes('canva')) return false;
          const matchCust = custLow && String(t.nama_pihak || '').trim().toLowerCase() === custLow;
          const matchEm = curEmail && String(t.email_akun || '').trim().toLowerCase() === curEmail;
          if (!matchCust && !matchEm) return false;
          if (curExp && t.tgl_expired && String(t.tgl_expired) !== curExp) return false;
          return true;
        }).length;
        const nextNum = priorReps + 1;
        blkWarrantyWarn.className = nextNum >= 3 ? 'warranty-warn-box danger' : 'warranty-warn-box warn';
        blkWarrantyWarn.innerHTML = `
          <i data-lucide="${nextNum >= 3 ? 'alert-triangle' : 'repeat'}"></i>
          <div>
            <strong>Pelacak Garansi Canva (Re-invite ke-${nextNum}):</strong>
            ${nextNum >= 3
              ? `Akun Canva ini sudah <b>${priorReps}&times; back free</b> sebelumnya. Pertimbangkan evaluasi/ganti supplier!`
              : 'Pastikan Tgl Expired tetap mengikuti order awal dan nominal Rp 0 (kecuali beli stok baru ke supplier lain).'}
          </div>
        `;
        if (window.lucide) lucide.createIcons();
        return;
      }

      blkWarrantyWarn.className = 'hidden';
      blkWarrantyWarn.innerHTML = '';
    };

    const refreshGraceAndPinUI = () => {
      const katLow = fKat.value.toLowerCase();
      const prodUp = String(fProd.value || '').toUpperCase();

      // 1. Cek Mode Masa Tenggang pada Stock Akun Induk
      const grace = getGraceAnchorDate();
      if (katLow === 'stock' && grace && !isEdit) {
        blkGraceAnchor.classList.remove('hidden');
        if (!chkUseGraceAnchor.dataset.userToggled) {
          chkUseGraceAnchor.checked = grace.inGraceWindow;
        }
        const previewExp = KookieApp.calcExpiredDate(grace.oldExp, fDurasi.value || '1 Bulan');
        const infoTelat = grace.diffDays > 0 ? ` (bayar telat ${grace.diffDays}h masa tenggang)` : '';
        lblGraceAnchor.textContent = `Lanjutkan siklus dari jatuh tempo lama: ${KookieApp.formatDateID(grace.oldExp)} → ${KookieApp.formatDateID(previewExp)}${infoTelat}`;
      } else {
        blkGraceAnchor.classList.add('hidden');
      }

      // 2. Cek apakah PIN berbeda dari Master Netflix saat Order/Renewal/Replace BARU (aman: tidak timpa PIN saat Edit transaksi lama)
      const isSubNf = !isEdit && (katLow === 'order' || katLow === 'renewal' || katLow === 'replace') && prodUp === 'NETFLIX';
      if (isSubNf && fEmail.value.trim() && fProfile.value.trim() && fPin.value.trim()) {
        const found = KookieApp.findOwnedMaster('NETFLIX', fEmail.value);
        if (found && found.item) {
          let matchedIdx = 0;
          for (let i = 1; i <= 5; i++) {
            if (String(found.item['profil_' + i] || '').trim().toLowerCase() === fProfile.value.trim().toLowerCase()) {
              matchedIdx = i;
              break;
            }
          }
          const curMasterPin = matchedIdx ? String(found.item['pin_' + matchedIdx] || '').trim() : '';
          if (matchedIdx && fPin.value.trim() !== curMasterPin) {
            wrapSyncPin.classList.remove('hidden');
            lblSyncPinMaster.textContent = `Update PIN profil "${found.item['profil_' + matchedIdx]}" di Master Netflix (${curMasterPin || '-'} → ${fPin.value.trim()})`;
          } else {
            wrapSyncPin.classList.add('hidden');
          }
        } else {
          wrapSyncPin.classList.add('hidden');
        }
      } else {
        wrapSyncPin.classList.add('hidden');
      }
    };

    const recalculateExpired = () => {
      const katLow = fKat.value.toLowerCase();
      const needExp = !KookieApp.isOneTimeProduct(fProd.value) && (katLow === 'order' || katLow === 'renewal' || katLow === 'replace' || katLow === 'stock');
      if (!needExp) {
        fExp.value = '';
        refreshGraceAndPinUI();
        return;
      }
      refreshGraceAndPinUI();
      if (fExp.dataset.userEdited) return;

      // Mode PO / Menunggu Akun membiarkan Tgl Expired kosong dulu sampai akun diserahkan
      const chkPo = document.getElementById('chkPoMode');
      if (chkPo && chkPo.checked) {
        fExp.value = '';
        KookieApp.refreshDatePreviews(root);
        return;
      }
      // Replace mempertahankan expired lama
      if (katLow === 'replace' && prefill && prefill.tgl_expired) {
        fExp.value = prefill.tgl_expired;
        return;
      }
      // Stock Akun Induk (Mode Masa Tenggang) menghitung dari jatuh tempo lama, bukan tanggal bayar!
      const grace = getGraceAnchorDate();
      if (katLow === 'stock' && grace && chkUseGraceAnchor.checked) {
        fExp.value = KookieApp.calcExpiredDate(grace.oldExp, fDurasi.value || '1 Bulan');
        return;
      }
      fExp.value = KookieApp.calcExpiredDate(fTgl.value, fDurasi.value);
      KookieApp.refreshDatePreviews(root);
    };
    const fNomHint = document.getElementById('fNomHint');
    if (isEdit || (prefill.nominal !== undefined && prefill.nominal !== '' && prefill.nominal !== null)) {
      fNom.dataset.userEdited = '1';
    }
    const autoSuggestPrice = () => {
      if (isEdit || fNom.dataset.userEdited) return;
      const katLow = fKat.value.toLowerCase();
      if (katLow !== 'order' && katLow !== 'renewal') {
        if (fNomHint) fNomHint.classList.add('hidden');
        return;
      }
      if (typeof KookieApp.suggestNominal !== 'function') return;
      const sug = KookieApp.suggestNominal(fProd.value, fJenis.value, fDurasi.value);
      if (sug > 0) {
        fNom.value = sug;
        if (fNomHint) {
          fNomHint.textContent = `Saran otomatis: ${KookieApp.formatRupiah(sug)} (bisa diubah)`;
          fNomHint.classList.remove('hidden');
        }
      } else if (fNomHint) {
        fNomHint.classList.add('hidden');
      }
    };

    const chkPpobAuto = document.getElementById('chkPpobAutoStock');
    const ppobFieldsWrap = document.getElementById('ppobStockFields');
    const inpPpobModal = document.getElementById('fPpobModal');
    const inpPpobAdmin = document.getElementById('fPpobAdmin');
    const selPpobBank = document.getElementById('fPpobBank');
    const inpPpobWallet = document.getElementById('fPpobWallet');
    const ppobProfitEl = document.getElementById('ppobProfitPrev');

    const updatePpobProfitPreview = () => {
      if (!ppobProfitEl) return;
      const jual = Number(fNom.value) || 0;
      const modal = Number(inpPpobModal && inpPpobModal.value) || 0;
      const admin = Number(inpPpobAdmin && inpPpobAdmin.value) || 0;
      if (jual === 0 && modal === 0) {
        ppobProfitEl.textContent = 'Isi Harga Jual & Harga Modal untuk melihat estimasi laba bersih.';
        ppobProfitEl.style.color = '#36522C';
        return;
      }
      const laba = jual - modal - admin;
      const bankTxt = selPpobBank ? selPpobBank.value : 'Bank';
      const walTxt = (inpPpobWallet && inpPpobWallet.value.trim()) || 'E-Wallet';
      ppobProfitEl.style.color = laba >= 0 ? '#2E4823' : '#993D25';
      ppobProfitEl.innerHTML = `Laba Bersih: <b>${KookieApp.formatRupiah(laba)}</b> (Jual ${KookieApp.formatRupiah(jual)} &minus; Modal ${KookieApp.formatRupiah(modal)}${admin > 0 ? ' &minus; Admin ' + KookieApp.formatRupiah(admin) : ' • Admin Gratis'}) &bull; Dana keluar dari <b>${esc(bankTxt)}</b> via <b>${esc(walTxt)}</b>`;
    };

    if (chkPpobAuto && ppobFieldsWrap) {
      chkPpobAuto.addEventListener('change', () => {
        ppobFieldsWrap.classList.toggle('hidden', !chkPpobAuto.checked);
      });
    }
    [inpPpobModal, inpPpobAdmin, selPpobBank, inpPpobWallet].forEach(el => {
      if (el) el.addEventListener('input', updatePpobProfitPreview);
      if (el) el.addEventListener('change', updatePpobProfitPreview);
    });

    fNom.addEventListener('input', () => {
      fNom.dataset.userEdited = '1';
      if (fNomHint) fNomHint.classList.add('hidden');
      refreshMetodeHint();
      updatePpobProfitPreview();
    });
    fExp.addEventListener('input', () => { fExp.dataset.userEdited = '1'; });
    chkUseGraceAnchor.addEventListener('change', () => {
      chkUseGraceAnchor.dataset.userToggled = '1';
      delete fExp.dataset.userEdited;
      recalculateExpired();
    });

    fKat.addEventListener('change', () => applyDynamicMode(true));
    const refreshMetodeHint = () => {
      const mh = document.getElementById('fMetodeHint');
      if (!mh) return;
      if (KookieApp.isArchiveMethod(fMetode.value)) {
        mh.style.color = 'var(--maroon)';
        mh.textContent = 'Arsip Lama: Akun masuk Monitor Akun tanpa mengubah saldo BCA / Jago saat ini.';
        mh.classList.remove('hidden');
      } else if (KookieApp.isDepositCustomerMethod(fMetode.value)) {
        const bal = KookieApp.getPartyDepositBalance('customer', fNama.value, fWa.value);
        const nom = Number(fNom.value) || 0;
        mh.style.color = nom > bal ? 'var(--terracotta)' : 'var(--sage)';
        mh.textContent = `Saldo Deposit Customer ini: ${KookieApp.formatRupiah(bal)}` + (nom > bal ? ' (Kurang!)' : ' (Cukup ✓ — Bank tidak berubah)');
        mh.classList.remove('hidden');
      } else if (KookieApp.isDepositSupplierMethod(fMetode.value)) {
        const bal = KookieApp.getPartyDepositBalance('supplier', fNama.value, fWa.value);
        const nom = Number(fNom.value) || 0;
        mh.style.color = nom > bal ? 'var(--terracotta)' : 'var(--sage)';
        mh.textContent = `Sisa Deposit di Supplier ini: ${KookieApp.formatRupiah(bal)}` + (nom > bal ? ' (Melebihi sisa!)' : ' (Cukup ✓ — Bank tidak berubah)');
        mh.classList.remove('hidden');
      } else {
        mh.classList.add('hidden');
      }
    };

    const chkPoEl = document.getElementById('chkPoMode');
    if (chkPoEl) {
      chkPoEl.addEventListener('change', () => {
        if (chkPoEl.checked) {
          selectedProfiles.length = 0;
          fEmail.value = '';
          fPass.value = '';
          fProfile.value = '';
          fPin.value = '';
          fExp.value = '';
          renderNfCart();
          if (typeof renderVisualSlotPicker === 'function') renderVisualSlotPicker();
          if (!fCatatan.value.trim()) fCatatan.value = 'Menunggu kirim akun (PO)';
          KookieApp.refreshDatePreviews(root);
        } else {
          delete fExp.dataset.userEdited;
          recalculateExpired();
        }
      });
    }
    const btnCalcToday = document.getElementById('btnCalcExpToday');
    if (btnCalcToday) {
      btnCalcToday.addEventListener('click', () => {
        const nextExp = KookieApp.calcExpiredDate(KookieApp.todayISO(), getEffectiveDurasi() !== '-' ? getEffectiveDurasi() : '1 Bulan');
        if (nextExp) {
          fExp.value = nextExp;
          fExp.dataset.userEdited = '1';
          const oldC = fCatatan.value.trim();
          const sentNote = `Akun dikirim ${KookieApp.todayID()}`;
          if (!oldC.includes(sentNote)) {
            fCatatan.value = oldC ? `${oldC} | ${sentNote}` : sentNote;
          }
          KookieApp.refreshDatePreviews(root);
          KookieApp.showToast(`Expired dihitung dari hari ini: ${KookieApp.formatDateID(nextExp)}`);
        }
      });
    }
    fMetode.addEventListener('change', refreshMetodeHint);
    fProd.addEventListener('change', () => applyDynamicMode(false));
    fJenis.addEventListener('change', () => { autoSuggestPrice(); syncNfMultiProfileUI(true); });
    fTgl.addEventListener('change', () => { recalculateExpired(); syncCustomDurasiUI(); });
    fDurasi.addEventListener('change', () => {
      syncCustomDurasiUI();
      if (fDurasi.value === '__CUSTOM__' && fDurasiCustom) fDurasiCustom.focus();
      recalculateExpired();
      autoSuggestPrice();
    });
    if (fDurasiCustom) {
      fDurasiCustom.addEventListener('input', () => {
        syncCustomDurasiUI();
        recalculateExpired();
      });
    }
    if (nfCartItems) {
      nfCartItems.addEventListener('click', (e) => {
        const rmBtn = e.target.closest('button[data-cart-rm]');
        if (!rmBtn) return;
        const idx = Number(rmBtn.dataset.cartRm);
        if (!isNaN(idx) && idx >= 0 && idx < selectedProfiles.length) {
          const removed = selectedProfiles.splice(idx, 1)[0];
          renderNfCart();
          refreshGraceAndPinUI();
          renderVisualSlotPicker();
          if (removed && removed.profile) {
            KookieApp.showToast(`Profil "${removed.profile}" dikeluarkan dari daftar.`, { duration: 1800 });
          }
        }
      });
      nfCartItems.addEventListener('input', (e) => {
        const inp = e.target.closest('input[data-cart-field]');
        if (!inp) return;
        const idx = Number(inp.dataset.cartIdx);
        const fld = inp.dataset.cartField;
        if (!selectedProfiles[idx]) return;
        selectedProfiles[idx][fld] = inp.value;
        const card = inp.closest('.nf-cart-item');
        if (card) {
          const sumEl = card.querySelector('.nf-cart-summary');
          if (sumEl) {
            sumEl.innerHTML = `${esc(selectedProfiles[idx].email || 'Ketik email...')} &rarr; <b>${esc(selectedProfiles[idx].profile || 'Ketik profil...')}</b>`;
          }
        }
        syncCartToHiddenPrimary();
        refreshGraceAndPinUI();
      });
    }
    const btnAddManualSlot = document.getElementById('btnNfAddManualSlot');
    if (btnAddManualSlot) {
      btnAddManualSlot.addEventListener('click', () => {
        const lastEm = selectedProfiles.length ? selectedProfiles[selectedProfiles.length - 1].email : '';
        selectedProfiles.push({ email: lastEm, profile: '', pin: '', existingId: null });
        renderNfCart();
        renderVisualSlotPicker();
        const lastProfInp = nfCartItems.querySelector(`input[data-cart-idx="${selectedProfiles.length - 1}"][data-cart-field="profile"]`);
        if (lastProfInp) lastProfInp.focus();
      });
    }
    if (fNfPassSync) {
      fNfPassSync.addEventListener('input', () => {
        fPass.value = fNfPassSync.value;
      });
    }
    fEmail.addEventListener('input', () => { refreshGraceAndPinUI(); refreshWarrantyWarning(); if (!isEdit && fKat.value.toLowerCase() === 'stock') recalculateExpired(); });
    fProfile.addEventListener('input', refreshGraceAndPinUI);
    fPin.addEventListener('input', refreshGraceAndPinUI);

    // ---- PILIHAN 1A: CONTROLLER VISUAL SLOT PICKER NETFLIX (GRID 2 TAHAP) ----
    const vpState = {
      filter: 'ALL',
      search: '',
      targetSlot: 1,
      selectedEmail: (fEmail.value || '').trim().toLowerCase() || (nfAccounts[0] ? nfAccounts[0].ek : ''),
      selectedProfName: (fProfile.value || '').trim().toLowerCase()
    };

    function renderVisualSlotPicker() {
      const accWrap = document.getElementById('nfVpAccounts');
      const profWrap = document.getElementById('nfVpProfiles');
      const step2Title = document.getElementById('nfVpStep2Title');
      const selBar = document.getElementById('nfVpSelectedBar');
      if (!accWrap || !profWrap) return;

      const q = vpState.search.trim().toLowerCase();
      const filteredAccs = nfAccounts.filter(a => {
        if (vpState.filter === 'EMPTY' && a.emptyCount === 0) return false;
        if (vpState.filter === 'BEP' && a.isBep) return false;
        if (vpState.filter === 'NONPRIV' && a.hasPrivate) return false;
        if (q) {
          const hay = (a.email + ' ' + a.caraBayar + ' ' + a.profiles.map(p => p.name + ' ' + p.pin).join(' ')).toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      if (filteredAccs.length > 0 && !filteredAccs.some(a => a.ek === vpState.selectedEmail)) {
        vpState.selectedEmail = filteredAccs[0].ek;
      }

      if (!filteredAccs.length) {
        accWrap.innerHTML = '<div class="muted" style="padding:10px;font-size:0.78rem;">Tidak ada akun induk yang cocok dengan filter ini.</div>';
        profWrap.innerHTML = '';
        return;
      }

      accWrap.innerHTML = filteredAccs.map(a => {
        const isSel = a.ek === vpState.selectedEmail;
        const pickedHere = selectedProfiles.filter(sp => String(sp.email || '').trim().toLowerCase() === a.ek).length;
        const barW = Math.min(100, Math.max(4, a.bepPct));
        const bepCls = a.isBep ? 'is-bep' : 'not-bep';
        return `
          <button type="button" class="vp-acc-card acc-c-${a.colorIdx} ${isSel ? 'selected' : ''}" data-vp-acc="${esc(a.ek)}">
            <div class="vp-acc-top">
              <strong class="vp-acc-email sensitive-value">${esc(a.email)}</strong>
              ${pickedHere > 0 ? `<span class="badge-pill maroon" style="font-size:0.64rem;padding:1px 6px;">${pickedHere} dipilih</span>` : (isSel ? '<span class="vp-check">&check;</span>' : '')}
            </div>
            <div class="vp-acc-badges">
              <span class="badge-pill ${a.isOverCap ? 'terracotta' : (a.hasPrivate ? 'maroon' : 'sage')}">
                ${a.hasPrivate ? '🔒 Private' : 'Normal'} ${a.bebanEfektif}/${a.maxCap}
              </span>
              <span class="badge-pill ${a.emptyCount > 0 ? 'sage' : 'butter'}">${a.emptyCount} Kosong</span>
            </div>
            <div class="vp-bep-track">
              <div class="vp-bep-fill ${bepCls}" style="width:${barW}%;"></div>
            </div>
            <div class="vp-bep-meta">
              <span>BEP ${a.bepPct}%</span>
              <span class="${a.isBep ? 'text-sage' : 'text-terracotta'}">
                ${a.isBep ? 'Untung ✓' : `Kurang ${Math.round(a.kurangBep / 1000)}rb`}
              </span>
            </div>
          </button>
        `;
      }).join('');

      const activeAcc = filteredAccs.find(a => a.ek === vpState.selectedEmail) || filteredAccs[0];
      if (step2Title) {
        step2Title.innerHTML = `Klik Profil di <b class="sensitive-value">${esc(activeAcc.email)}</b> (klik lagi untuk batal / ganti akun di atas untuk profil ke-2):`;
      }

      profWrap.innerHTML = activeAcc.profiles.map(p => {
        const pickedIdx = selectedProfiles.findIndex(sp =>
          String(sp.email || '').trim().toLowerCase() === activeAcc.ek &&
          String(sp.profile || '').trim().toLowerCase() === p.name.toLowerCase()
        );
        const isPicked = pickedIdx !== -1;
        const stCls = p.isPrivateLocked ? 'locked' : (p.isEmpty ? 'empty' : (p.count >= 3 ? 'crowded' : 'used'));
        const stBadge = p.isPrivateLocked
          ? '<span class="badge-pill terracotta">🔒 PRIVATE</span>'
          : (p.isEmpty
              ? '<span class="badge-pill sage">✓ KOSONG</span>'
              : `<span class="badge-pill ${p.count >= 3 ? 'terracotta' : 'butter'}">${p.count} user</span>`);

        return `
          <button type="button" class="vp-prof-card ${stCls} ${isPicked ? 'picked' : ''}"
            data-vp-email="${esc(activeAcc.email)}"
            data-vp-prof="${esc(p.name)}"
            data-vp-pin="${esc(p.pin)}"
            data-vp-locked="${p.isPrivateLocked ? '1' : '0'}">
            <div class="vp-prof-head">
              <span class="prof-pill p-${p.idx}">P${p.idx}</span>
              <div class="vp-prof-name">
                <b>${esc(p.name)}</b>
                <small class="muted">PIN: ${esc(p.pin)}</small>
              </div>
              ${isPicked ? `<span class="vp-picked-num">&check; #${pickedIdx + 1}</span>` : ''}
            </div>
            <div class="vp-prof-foot">
              ${stBadge}
              ${p.users.length ? `<small class="muted vp-prof-users">${esc(p.users.slice(0, 2).join(', '))}${p.users.length > 2 ? ' +' + (p.users.length - 2) : ''}</small>` : '<small class="text-sage">Siap diisi</small>'}
            </div>
          </button>
        `;
      }).join('');
      if (window.lucide) lucide.createIcons();
    }

    const nfVpFilters = document.getElementById('nfVpFilters');
    if (nfVpFilters) {
      nfVpFilters.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-vp-f]');
        if (!b) return;
        vpState.filter = b.dataset.vpF;
        nfVpFilters.querySelectorAll('.vp-fbtn').forEach(x => x.classList.toggle('active', x === b));
        renderVisualSlotPicker();
      });
    }

    const nfVpSearch = document.getElementById('nfVpSearch');
    if (nfVpSearch) {
      nfVpSearch.addEventListener('input', (e) => {
        vpState.search = e.target.value;
        renderVisualSlotPicker();
      });
    }

    const nfVpAccounts = document.getElementById('nfVpAccounts');
    if (nfVpAccounts) {
      nfVpAccounts.addEventListener('click', (e) => {
        const card = e.target.closest('button[data-vp-acc]');
        if (!card) return;
        vpState.selectedEmail = card.dataset.vpAcc;
        renderVisualSlotPicker();
      });
    }

    const nfVpProfiles = document.getElementById('nfVpProfiles');
    if (nfVpProfiles) {
      nfVpProfiles.addEventListener('click', (e) => {
        const card = e.target.closest('button[data-vp-prof]');
        if (!card) return;
        const em = card.dataset.vpEmail;
        const pr = card.dataset.vpProf;
        const pn = card.dataset.vpPin;

        // Cek apakah sudah ada di Daftar Profil Terpilih -> jika ya, klik lagi untuk keluarkan
        const existIdx = selectedProfiles.findIndex(sp =>
          String(sp.email || '').trim().toLowerCase() === em.toLowerCase() &&
          String(sp.profile || '').trim().toLowerCase() === pr.toLowerCase()
        );
        if (existIdx !== -1) {
          selectedProfiles.splice(existIdx, 1);
          renderNfCart();
          refreshGraceAndPinUI();
          renderVisualSlotPicker();
          KookieApp.showToast(`Profil "${pr}" dikeluarkan dari daftar.`, { duration: 1800 });
          return;
        }

        if (card.dataset.vpLocked === '1') {
          if (!confirm(`Profil "${pr}" sedang terisi user PRIVATE. Tetap pilih profil ini?`)) return;
        }

        if (isEditingSecondProf) {
          // Sedang edit baris -P2 tunggal -> ganti item #1 saja
          selectedProfiles[0] = { email: em, profile: pr, pin: pn, existingId: editTx.id };
        } else {
          // Masuk ke Daftar Profil Terpilih (#1, lalu #2, dst.)
          selectedProfiles.push({ email: em, profile: pr, pin: pn, existingId: null });
        }

        if (fNfPassSync && !fNfPassSync.value.trim()) fNfPassSync.value = 'OTP (Send Code)';
        renderNfCart();
        refreshGraceAndPinUI();
        renderVisualSlotPicker();

        const totalNow = selectedProfiles.length;
        const jenisLow = String(fJenis.value || '').trim().toLowerCase();
        if (!isEditingSecondProf && totalNow === 1 && jenisLow === 'private') {
          KookieApp.showToast(`Profil #1 (${pr}) masuk daftar — pilih Profil #2 sekarang (akun sama atau akun lain)!`, { duration: 2800 });
        } else {
          KookieApp.showToast(`Profil #${totalNow} (${pr}) masuk ke daftar!`, { duration: 1900 });
        }
      });
    }

    // Pemilih Akun Sendiri (Non-Netflix)
    fSlotPicker.addEventListener('change', () => {
      const rawVal = fSlotPicker.value;
      if (!rawVal) return;
      if (rawVal.startsWith('oth:')) {
        const list = fSlotPicker._otherSuggs || [];
        const acc = list[Number(rawVal.slice(4))];
        if (!acc) return;
        fEmail.value = acc.email;
        fPass.value = acc.password || '';
      }
    });

    // ---- Searchable Combobox db_kontak + Auto-fill WA ----
    const renderKontakDropdown = () => {
      const q = fNama.value.trim().toLowerCase();
      const katLow = fKat.value.toLowerCase();
      const targetTipe = (katLow === 'stock' || katLow === 'refund supplier' || katLow === 'deposit supplier') ? 'Supplier' : ((katLow === 'order' || katLow === 'renewal' || katLow === 'replace' || katLow === 'refund customer' || katLow === 'deposit customer') ? 'Customer' : 'ALL');

      let list = (KookieApp.store.kontak || []).filter(k => {
        if (targetTipe !== 'ALL' && k.tipe !== targetTipe) return false;
        if (!q) return true;
        return (k.nama + ' ' + (k.no_wa || '')).toLowerCase().includes(q);
      }).slice(0, 25);

      if (list.length === 0) {
        fKontakList.innerHTML = q
          ? `<div class="combo-empty">+ "${esc(fNama.value.trim())}" akan otomatis disimpan ke database <b>db_kontak</b></div>`
          : `<div class="combo-empty">Belum ada kontak tersimpan. Ketik nama baru untuk auto-simpan.</div>`;
      } else {
        fKontakList.innerHTML = list.map(k => `
          <div class="combo-item" data-k-nama="${esc(k.nama)}" data-k-wa="${esc(k.no_wa || '')}">
            <div>
              <b>${esc(k.nama)}</b>
              <span class="badge-pill" style="margin-left:4px;">${esc(k.tipe)}</span>
            </div>
            <small>${esc(k.no_wa || 'Tanpa WA')}</small>
          </div>
        `).join('');
      }
      fKontakList.classList.remove('hidden');
    };

    fNama.addEventListener('focus', renderKontakDropdown);
    fNama.addEventListener('input', () => { renderKontakDropdown(); refreshMetodeHint(); });
    fKontakList.addEventListener('mousedown', (e) => {
      const item = e.target.closest('.combo-item');
      if (!item) return;
      fNama.value = item.dataset.kNama;
      if (item.dataset.kWa) fWa.value = item.dataset.kWa;
      fKontakList.classList.add('hidden');
      refreshMetodeHint();
    });
    fNama.addEventListener('blur', () => {
      setTimeout(() => fKontakList.classList.add('hidden'), 180);
    });

    applyDynamicMode(false);

    // ---- SUBMIT SIMPAN KE SUPABASE ----
    document.getElementById('formTx').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('btnSaveTx');
      btn.disabled = true;
      btn.textContent = 'Menyimpan...';

      try {
        const kat = fKat.value;
        const katLow = kat.toLowerCase();
        const isSub = katLow === 'order' || katLow === 'renewal' || katLow === 'replace';
        const isStock = katLow === 'stock';
        const isRefundCust = katLow === 'refund customer';
        const isRefundSupp = katLow === 'refund supplier';
        const isRefund = isRefundCust || isRefundSupp;
        const isIbu = katLow.includes('ibu');
        const isPribadiTx = katLow === 'arus luar bisnis';
        const preservedProd = isEdit ? (editTx.nama_produk || '-') : (prefill.nama_produk || '-');
        const preservedJenis = isEdit ? (editTx.jenis_akun || '-') : (prefill.jenis_akun || '-');
        const prod = (isSub || isStock || isRefund) ? fProd.value : (isIbu ? 'Naskun' : (isPribadiTx ? preservedProd : '-'));
        const isNetflix = String(prod).toUpperCase() === 'NETFLIX';
        const isOneTime = KookieApp.isOneTimeProduct(prod);

        const payload = {
          kode: fKode.value.trim() || KookieApp.generateNextKode(kat),
          tanggal: fTgl.value,
          kategori_transaksi: kat,
          nama_pihak: fNama.value.trim(),
          no_wa: KookieApp.cleanPhone(fWa.value),
          nama_produk: prod,
          jenis_akun: (isSub && !isOneTime) ? (fJenis.value || '-') : (isPribadiTx ? preservedJenis : '-'),
          durasi: ((isSub || isStock) && !isOneTime) ? getEffectiveDurasi() : '-',
          email_akun: (isSub || isStock || isRefund) ? fEmail.value.trim() : '',
          password: (isSub || isStock) ? fPass.value.trim() : '',
          profile: (isSub && isNetflix) ? (fProfile.value.trim() || '-') : '-',
          pin: (isSub && isNetflix) ? (fPin.value.trim() || '-') : '-',
          nominal: Math.round(Number(fNom.value) || 0),
          arus_kas: fArus.value,
          metode_bayar: fMetode.value,
          tgl_expired: ((isSub || isStock) && !isOneTime && fExp.value) ? fExp.value : null,
          catatan: fCatatan.value.trim()
        };

        let ppobAutoStockCreated = false;
        let extraSlotPayloads = [];
        const rowsToInsert = [payload];

        // Daftar Profil Netflix Terpilih (1, 2, atau lebih — bekerja identik untuk Buat Baru & Edit!)
        if (isSub && isNetflix) {
          const cleanedProfiles = selectedProfiles
            .map(sp => ({
              email: String(sp.email || '').trim(),
              profile: String(sp.profile || '').trim(),
              pin: String(sp.pin || '').trim() || '-',
              existingId: sp.existingId || null
            }))
            .filter(sp => sp.email || sp.profile);

          // Validasi duplikat persis (email + profil)
          const seenKeys = new Set();
          for (let i = 0; i < cleanedProfiles.length; i++) {
            const sp = cleanedProfiles[i];
            if (!sp.email || !sp.profile) {
              KookieApp.showToast(`Profil #${i + 1}: lengkapi Email dan Nama Profil terlebih dahulu (atau klik × untuk menghapus).`);
              btn.disabled = false;
              btn.textContent = isEdit ? 'Simpan Perubahan' : 'Simpan Transaksi';
              return;
            }
            const dk = `${sp.email.toLowerCase()}|${sp.profile.toLowerCase()}`;
            if (seenKeys.has(dk)) {
              KookieApp.showToast(`Profil "${sp.profile}" di akun ${sp.email} terpilih ganda. Hapus salah satunya.`);
              btn.disabled = false;
              btn.textContent = isEdit ? 'Simpan Perubahan' : 'Simpan Transaksi';
              return;
            }
            seenKeys.add(dk);
          }

          // Pengingat ramah untuk Private jika baru memilih 1 profil (tetap boleh lanjut jika memang disengaja)
          const isPoChecked = Boolean(document.getElementById('chkPoMode') && document.getElementById('chkPoMode').checked);
          if (!isEditingSecondProf && !isPoChecked && katLow !== 'replace' &&
              String(payload.jenis_akun || '').toLowerCase() === 'private' && cleanedProfiles.length === 1) {
            if (!confirm('Paket Private biasanya mendapat 2 profil. Kamu baru memilih 1 profil — tetap simpan 1 profil saja?')) {
              btn.disabled = false;
              btn.textContent = isEdit ? 'Simpan Perubahan' : 'Simpan Transaksi';
              return;
            }
          }

          const nfPassVal = (fNfPassSync ? fNfPassSync.value.trim() : '') || payload.password || 'OTP (Send Code)';
          payload.password = nfPassVal;

          if (cleanedProfiles.length > 0) {
            payload.email_akun = cleanedProfiles[0].email;
            payload.profile = cleanedProfiles[0].profile;
            payload.pin = cleanedProfiles[0].pin;
          } else {
            payload.email_akun = '';
            payload.profile = '-';
            payload.pin = '-';
          }

          // Bersihkan tag lama "Paket X Profil (...)" dari catatan utama agar tidak dobel saat Edit
          let cleanNote = String(payload.catatan || '').replace(/\s*\|\s*Paket\s+\d+\s+Profil\s*\([^)]*\)/gi, '').replace(/^Paket\s+\d+\s+Profil\s*\([^)]*\)\s*(\|\s*)?/i, '').trim();

          if (!isEditingSecondProf && cleanedProfiles.length > 1) {
            const baseCode = payload.kode;
            const extraDescs = [];
            cleanedProfiles.slice(1).forEach((sp, i) => {
              const num = i + 2;
              extraDescs.push(sp.profile + (sp.email.toLowerCase() !== payload.email_akun.toLowerCase() ? ` @ ${sp.email}` : ''));
              extraSlotPayloads.push({
                kode: `${baseCode}-P${num}`,
                tanggal: payload.tanggal,
                kategori_transaksi: payload.kategori_transaksi,
                nama_pihak: payload.nama_pihak,
                no_wa: payload.no_wa,
                nama_produk: 'NETFLIX',
                jenis_akun: payload.jenis_akun,
                durasi: payload.durasi,
                email_akun: sp.email,
                password: nfPassVal,
                profile: sp.profile,
                pin: sp.pin,
                nominal: 0,
                arus_kas: payload.arus_kas,
                metode_bayar: '-',
                tgl_expired: payload.tgl_expired,
                catatan: `Profil ${num} (Paket ${cleanedProfiles.length} Profil) [Ref: ${baseCode}]`
              });
            });
            cleanNote = (cleanNote ? cleanNote + ' | ' : '') + `Paket ${cleanedProfiles.length} Profil (+ ${extraDescs.join(', ')})`;
            if (!isEdit) extraSlotPayloads.forEach(r => rowsToInsert.push(r));
            payload._extraSlots = extraSlotPayloads;
          }
          payload.catatan = cleanNote;
        }
        if (!isEdit && katLow === 'order' && isOneTime && chkPpobAuto && chkPpobAuto.checked) {
          const ppobModal = Math.round(Number(inpPpobModal && inpPpobModal.value) || 0);
          const ppobAdmin = Math.round(Number(inpPpobAdmin && inpPpobAdmin.value) || 0);
          const ppobBank = (selPpobBank && selPpobBank.value) || 'Jago - Kantong Kookies Store';
          const ppobWallet = (inpPpobWallet && inpPpobWallet.value.trim()) || 'E-Wallet';

          if (ppobModal > 0) {
            ppobAutoStockCreated = true;
            rowsToInsert.push({
              kode: KookieApp.generateNextKode('Stock'),
              tanggal: payload.tanggal,
              kategori_transaksi: 'Stock',
              nama_pihak: `E-Wallet: ${ppobWallet}`,
              no_wa: '',
              nama_produk: prod,
              jenis_akun: '-',
              durasi: '-',
              email_akun: payload.email_akun,
              password: payload.password,
              profile: '-',
              pin: '-',
              nominal: ppobModal,
              arus_kas: 'Keluar',
              metode_bayar: ppobBank,
              tgl_expired: null,
              catatan: `Modal ${prod} via ${ppobWallet} untuk ${payload.nama_pihak} [Ref: ${payload.kode}]`
            });
          }
          if (ppobAdmin > 0) {
            rowsToInsert.push({
              kode: KookieApp.generateNextKode('Operasional'),
              tanggal: payload.tanggal,
              kategori_transaksi: 'Operasional',
              nama_pihak: `Admin Top-Up ${ppobWallet}`,
              no_wa: '',
              nama_produk: prod,
              jenis_akun: '-',
              durasi: '-',
              email_akun: '',
              password: '',
              profile: '-',
              pin: '-',
              nominal: ppobAdmin,
              arus_kas: 'Keluar',
              metode_bayar: ppobBank,
              tgl_expired: null,
              catatan: `Biaya admin top-up ${ppobWallet} (${prod}) [Ref: ${payload.kode}]`
            });
          }
        }

        KookieApp.state.pauseRealtime = true;

        const cleanRows = rowsToInsert.map(r => {
          const c = Object.assign({}, r);
          delete c._extraSlots;
          return c;
        });
        const cleanEditPayload = Object.assign({}, payload);
        delete cleanEditPayload._extraSlots;

        if (isEdit) {
          const { error } = await KookieApp.sb.from('transaksi').update(cleanEditPayload).eq('id', editTx.id);
          if (error) throw error;

          if (!isEditingSecondProf && isSub && isNetflix) {
            // Reconcile sibling rows (-P2, -P3, ...): update yang ada, insert baru, hapus yang dikeluarkan
            for (let i = 0; i < extraSlotPayloads.length; i++) {
              const slPayload = extraSlotPayloads[i];
              const existingSib = existingSiblings[i];
              if (existingSib) {
                const { error: eUpd } = await KookieApp.sb.from('transaksi').update(slPayload).eq('id', existingSib.id);
                if (eUpd) throw eUpd;
              } else {
                const { error: eIns } = await KookieApp.sb.from('transaksi').insert([slPayload]);
                if (eIns) throw eIns;
              }
            }
            if (existingSiblings.length > extraSlotPayloads.length) {
              const toDeleteIds = existingSiblings.slice(extraSlotPayloads.length).map(x => x.id);
              if (toDeleteIds.length) {
                const { error: eDelSib } = await KookieApp.sb.from('transaksi').delete().in('id', toDeleteIds);
                if (eDelSib) throw eDelSib;
              }
            }
          }
        } else {
          const { error } = await KookieApp.sb.from('transaksi').insert(cleanRows);
          if (error) throw error;
        }

        // Jika memakai Durasi Custom dan centang Simpan Permanen aktif, simpan ke dropdowns.durasi
        if (fDurasi.value === '__CUSTOM__' && chkSaveCustomDur && chkSaveCustomDur.checked) {
          const customD = getEffectiveDurasi();
          if (customD && customD !== '-') {
            const nextDd = JSON.parse(JSON.stringify(KookieApp.store.pengaturan.dropdowns || {}));
            if (!Array.isArray(nextDd.durasi)) nextDd.durasi = [];
            if (!nextDd.durasi.some(x => String(x || '').trim().toLowerCase() === customD.toLowerCase())) {
              nextDd.durasi.push(customD);
              await KookieApp.savePengaturanKey('dropdowns', nextDd);
            }
          }
        }

        // Auto-simpan kontak baru ke db_kontak jika Customer atau Supplier
        const isDepositParty = katLow === 'deposit customer' || katLow === 'deposit supplier';
        if ((isSub || isStock || isRefund || isDepositParty) && payload.nama_pihak) {
          await KookieApp.upsertContactIfNew({
            nama: payload.nama_pihak,
            no_wa: payload.no_wa,
            tipe: (isStock || isRefundSupp || katLow === 'deposit supplier') ? 'Supplier' : 'Customer'
          });
        }

        // Auto-sync siklus Akun Induk HANYA untuk transaksi baru (!isEdit) agar edit transaksi lama tidak menimpa siklus aktif
        // Menghormati Mode Masa Tenggang: tgl_mulai_siklus mengikuti jatuh tempo lama bila dicentang!
        if (!isEdit && isStock && payload.email_akun) {
          const grace = getGraceAnchorDate();
          const useGraceAnchor = Boolean(!isEdit && grace && !blkGraceAnchor.classList.contains('hidden') && chkUseGraceAnchor.checked);
          const siklusMulai = useGraceAnchor ? grace.oldExp : payload.tanggal;

          if (isNetflix) {
            const existingMaster = (KookieApp.store.masterNetflix || []).find(
              m => String(m.email_akun || '').trim().toLowerCase() === payload.email_akun.toLowerCase()
            );
            if (existingMaster) {
              const patch = {
                tgl_mulai_siklus: siklusMulai,
                tgl_exp_induk: payload.tgl_expired,
                modal_siklus: payload.nominal || existingMaster.modal_siklus || 186000,
                status_induk: 'Aktif'
              };
              if (payload.password) patch.password = payload.password;
              await KookieApp.sb.from('master_netflix').update(patch).eq('id', existingMaster.id);
            } else {
              await KookieApp.sb.from('master_netflix').insert([{
                email_akun: payload.email_akun,
                password: payload.password || '',
                tgl_mulai_siklus: siklusMulai,
                tgl_exp_induk: payload.tgl_expired,
                modal_siklus: payload.nominal || 186000,
                status_induk: 'Aktif'
              }]);
            }
          } else {
            // Cek apakah ini perpanjangan Akun Sendiri (VIDIO, WE TV, MAXSTREAM, VISION+, dll.)
            const listLain = JSON.parse(JSON.stringify(KookieApp.store.masterLain || []));
            const idxLain = listLain.findIndex(
              m => String(m.produk || '').trim().toUpperCase() === String(prod).toUpperCase() &&
                   String(m.email_akun || '').trim().toLowerCase() === payload.email_akun.toLowerCase()
            );
            if (idxLain !== -1) {
              listLain[idxLain].tgl_mulai_siklus = siklusMulai;
              listLain[idxLain].tgl_exp_induk = payload.tgl_expired || listLain[idxLain].tgl_exp_induk;
              listLain[idxLain].modal_siklus = payload.nominal || listLain[idxLain].modal_siklus || 0;
              listLain[idxLain].status_induk = 'Aktif';
              if (payload.password) listLain[idxLain].password = payload.password;
              await KookieApp.savePengaturanKey('master_lain', listLain);
            }
          }
        }

        // Auto-sync PIN baru ke Master Netflix HANYA untuk transaksi baru (!isEdit)
        if (!isEdit && isSub && isNetflix && payload.email_akun && payload.profile && payload.pin &&
            !wrapSyncPin.classList.contains('hidden') && chkSyncPinMaster.checked) {
          const found = KookieApp.findOwnedMaster('NETFLIX', payload.email_akun);
          if (found && found.item) {
            for (let i = 1; i <= 5; i++) {
              if (String(found.item['profil_' + i] || '').trim().toLowerCase() === payload.profile.toLowerCase()) {
                const pinPatch = {};
                pinPatch['pin_' + i] = payload.pin;
                await KookieApp.sb.from('master_netflix').update(pinPatch).eq('id', found.item.id);
                break;
              }
            }
          }
        }
        if (extraSlotPayloads.length > 0) {
          for (let sIdx = 0; sIdx < extraSlotPayloads.length; sIdx++) {
            const sl = extraSlotPayloads[sIdx];
            if (!sl.email_akun || !sl.profile || !sl.pin || sl.pin === '-') continue;
            const foundSl = KookieApp.findOwnedMaster('NETFLIX', sl.email_akun);
            if (foundSl && foundSl.item) {
              for (let i = 1; i <= 5; i++) {
                if (String(foundSl.item['profil_' + i] || '').trim().toLowerCase() === sl.profile.toLowerCase()) {
                  const curPinSl = String(foundSl.item['pin_' + i] || '').trim();
                  if (curPinSl !== sl.pin) {
                    const pinPatchSl = {};
                    pinPatchSl['pin_' + i] = sl.pin;
                    await KookieApp.sb.from('master_netflix').update(pinPatchSl).eq('id', foundSl.item.id);
                  }
                  break;
                }
              }
            }
          }
        }

        close();
        await KookieApp.syncAllData(true);

        if (isSub && !isEdit) {
          const waText = buildFormatWAText(payload);
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(waText).catch(() => {});
          }
          const toastActions = [];
          if (payload.no_wa) {
            toastActions.push({
              label: 'Kirim ke WA',
              href: `https://wa.me/${payload.no_wa}?text=${encodeURIComponent(waText)}`,
              variant: 'sage'
            });
          }
          const isSupplierOrder = (katLow === 'order' || katLow === 'renewal') && !isNetflix && !ppobAutoStockCreated && !KookieApp.findOwnedMaster(prod, payload.email_akun);
          if (isSupplierOrder) {
            toastActions.push({
              label: '+ Catat Stok Supplier',
              variant: 'butter',
              onClick: () => openTxModal(null, {
                kategori_transaksi: 'Stock',
                nama_produk: prod,
                durasi: (payload.durasi && payload.durasi !== '-') ? payload.durasi : '1 Bulan',
                email_akun: payload.email_akun || '',
                password: payload.password || '',
                metode_bayar: 'Jago - Kantong Kookies Store',
                catatan: `Stok untuk ${payload.nama_pihak || ''} [Ref: ${payload.kode}]`
              })
            });
          }
          if ((katLow === 'order' || katLow === 'renewal') && typeof KookieApp.celebratePetals === 'function') {
            KookieApp.celebratePetals();
          }
          KookieApp.showToast(
            isOneTime
              ? `Transaksi PPOB ${payload.kode}${ppobAutoStockCreated ? ' (+ Modal' + (rowsToInsert.length > 2 ? ' & Admin' : '') + ')' : ''} tersimpan & Struk WA disalin!`
              : `Transaksi ${payload.kode} tersimpan & Format WA disalin!`,
            toastActions.length ? { actions: toastActions, duration: 10000 } : null
          );
        } else {
          KookieApp.showToast(`Transaksi ${payload.kode} berhasil disimpan!`);
        }
      } catch (err) {
        KookieApp.showToast('Gagal menyimpan transaksi: ' + err.message);
        btn.disabled = false;
        btn.textContent = isEdit ? 'Simpan Perubahan' : 'Simpan Transaksi';
      } finally {
        KookieApp.state.pauseRealtime = false;
      }
    });

    KookieApp.bindDatePreviews(root);
    refreshWarrantyWarning();
    refreshMetodeHint();
    if (window.lucide) lucide.createIcons();
  }

  async function deleteTx(tx) {
    if (!tx) return false;
    const sibs = (tx.kode && !/-P[2-9]\d*$/i.test(String(tx.kode)))
      ? (KookieApp.store.transaksi || []).filter(x => {
          const baseUp = String(tx.kode).trim().toUpperCase();
          const reSib = new RegExp('^' + baseUp.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '-P(\\d+)$', 'i');
          return reSib.test(String(x.kode || '').trim().toUpperCase());
        })
      : [];
    const sibCodes = sibs.map(x => x.kode).join(', ');
    const msg = sibs.length
      ? `Hapus transaksi ${tx.kode} (${tx.nama_pihak} — ${KookieApp.formatRupiah(tx.nominal)}) beserta pasangan profil (${sibCodes})?`
      : `Hapus transaksi ${tx.kode} (${tx.nama_pihak} — ${KookieApp.formatRupiah(tx.nominal)})?`;
    if (!confirm(msg)) return false;
    try {
      KookieApp.state.pauseRealtime = true;
      const idsToDel = [tx.id, ...sibs.map(x => x.id)];
      const { error } = await KookieApp.sb.from('transaksi').delete().in('id', idsToDel);
      if (error) throw error;
      KookieApp.showToast(sibs.length ? `Transaksi ${tx.kode} & ${sibCodes} dihapus.` : `Transaksi ${tx.kode} dihapus.`);
      await KookieApp.syncAllData(true);
      return true;
    } catch (err) {
      KookieApp.showToast('Gagal menghapus: ' + err.message);
      return false;
    } finally {
      KookieApp.state.pauseRealtime = false;
    }
  }

  function openLunasiPiutangModal(tx) {
    const esc = KookieApp.escapeHtml;
    const dd = KookieApp.store.pengaturan.dropdowns || {};
    const validMethods = (dd.metode_bayar || []).filter(m => !KookieApp.isPiutangMethod(m) && !KookieApp.isArchiveMethod(m) && !KookieApp.isDepositSupplierMethod(m));
    const defMetode = validMethods.includes('QRIS Kookies Store (Transit)') ? 'QRIS Kookies Store (Transit)' : (validMethods[0] || 'Bank Jago');

    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="lunasBackdrop">
        <div class="modal-card sm">
          <div class="modal-head">
            <h3>Lunasi Piutang (${esc(tx.kode)})</h3>
            <button type="button" class="icon-btn" id="btnCloseLunas"><i data-lucide="x"></i></button>
          </div>

          <div class="mode-banner">
            Customer: <strong>${esc(tx.nama_pihak || '-')}</strong> (${esc(tx.nama_produk || '-')})<br/>
            Nominal: <strong>${KookieApp.formatRupiah(tx.nominal)}</strong><br/>
            Pilih metode bayar yang diterima agar saldo kas rekening/QRIS langsung bertambah tanpa dobel omzet.
          </div>

          <form id="formLunasi">
            <div class="field-group" style="margin-bottom:10px;">
              <label for="lnMetode">Masuk ke Rekening / QRIS</label>
              <select id="lnMetode" required>
                ${validMethods.map(m => `<option value="${esc(m)}" ${m === defMetode ? 'selected' : ''}>${esc(m)}</option>`).join('')}
              </select>
            </div>
            <div class="field-group" style="margin-bottom:10px;">
              <label for="lnTgl">Tanggal Pelunasan</label>
              <input id="lnTgl" type="date" value="${KookieApp.todayISO()}" required />
            </div>
            <div class="modal-foot">
              <button type="button" class="btn-pill" id="btnCancelLunas">Batal</button>
              <button type="submit" id="btnSubmitLunas" class="btn-primary sage">
                <i data-lucide="check-circle-2"></i><span>Tandai Lunas Sekarang</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    `;

    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnCloseLunas').addEventListener('click', close);
    document.getElementById('btnCancelLunas').addEventListener('click', close);
    document.getElementById('lunasBackdrop').addEventListener('click', (e) => { if (e.target.id === 'lunasBackdrop') KookieApp.nudgeModal('lunasBackdrop'); });

    document.getElementById('formLunasi').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('btnSubmitLunas');
      btn.disabled = true;
      btn.textContent = 'Memproses...';

      const metodeBaru = document.getElementById('lnMetode').value;
      const tglLunas = document.getElementById('lnTgl').value;
      const oldCat = String(tx.catatan || '').trim();
      const newCat = oldCat ? `${oldCat} | Lunas ${KookieApp.formatDateID(tglLunas)}` : `Lunas ${KookieApp.formatDateID(tglLunas)}`;

      try {
        KookieApp.state.pauseRealtime = true;
        const { error } = await KookieApp.sb
          .from('transaksi')
          .update({ metode_bayar: metodeBaru, catatan: newCat })
          .eq('id', tx.id);
        if (error) throw error;
        close();
        if (typeof KookieApp.celebratePetals === 'function') KookieApp.celebratePetals();
        KookieApp.showToast(`Piutang ${tx.kode} lunas & masuk ke ${metodeBaru}!`);
        await KookieApp.syncAllData(true);
      } catch (err) {
        KookieApp.showToast('Gagal melunasi: ' + err.message);
        btn.disabled = false;
        btn.textContent = 'Tandai Lunas Sekarang';
      } finally {
        KookieApp.state.pauseRealtime = false;
      }
    });

    KookieApp.bindDatePreviews(root);
    if (window.lucide) lucide.createIcons();
  }

  window.KookieTx = {
    openCreate: (prefill = {}) => openTxModal(null, prefill),
    openEdit: (txObj, prefill = {}) => openTxModal(txObj, prefill),
    deleteTx: (txObj) => deleteTx(txObj),
    openLunasi: (txObj) => openLunasiPiutangModal(txObj),
    copyFormatWA: (txObj) => copyFormatWA(txObj),
    openFiltered: (opts = {}) => {
      txState.viewMode = 'table';
      txState.unit = opts.unit !== undefined ? opts.unit : 'ALL';
      txState.tahun = opts.tahun !== undefined ? opts.tahun : 'ALL';
      txState.bulan = opts.bulan !== undefined ? opts.bulan : 'ALL';
      txState.kategori = opts.kategori !== undefined ? opts.kategori : 'ALL';
      txState.produk = opts.produk !== undefined ? opts.produk : 'ALL';
      txState.jenis = opts.jenis !== undefined ? opts.jenis : 'ALL';
      txState.durasi = opts.durasi !== undefined ? opts.durasi : 'ALL';
      txState.metode = opts.metode !== undefined ? opts.metode : 'ALL';
      txState.arus = opts.arus !== undefined ? opts.arus : 'ALL';
      txState.statusExp = opts.statusExp !== undefined ? opts.statusExp : 'ALL';
      txState.search = opts.search !== undefined ? opts.search : '';
      txState.page = 1;
      KookieApp.switchTab('transaksi');
    },
    openAlurView: (filter = 'CHAINED') => {
      txState.viewMode = 'alur';
      if (window.KookieFlow && typeof window.KookieFlow.setFilter === 'function') {
        window.KookieFlow.setFilter(filter);
      }
      KookieApp.switchTab('transaksi');
    },
    openPiutangList: () => {
      txState.viewMode = 'table';
      txState.metode = 'Piutang (Belum Bayar)';
      txState.page = 1;
      KookieApp.switchTab('transaksi');
    },
    openPrefilled: (prefill = {}) => openTxModal(null, {
      kategori_transaksi: prefill.kategori || prefill.kategori_transaksi || 'Order',
      nama_pihak: prefill.namaPihak || prefill.nama_pihak || '',
      no_wa: prefill.noWa || prefill.no_wa || '',
      nama_produk: prefill.produk || prefill.nama_produk || 'NETFLIX',
      jenis_akun: prefill.jenisAkun || prefill.jenis_akun || 'Sharing',
      durasi: prefill.durasi || '1 Bulan',
      email_akun: prefill.emailAkun || prefill.email_akun || '',
      password: prefill.password || '',
      profile: prefill.profile || '',
      pin: prefill.pin || '',
      catatan: prefill.catatan || ''
    })
  };

  KookieApp.registerModule('transaksi', renderTransaksi);
})();
