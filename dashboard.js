/**
 * KOOKIE STORE HUB v4.1 — DASHBOARD GLOBAL (3 PILAR KAS + DD-MM-YYYY) (SORTABLE + FULL CROSS-LINKED COMMAND CENTER)
 * 0ms rendering dari memori lokal; menyimpan tampilan Visual lama lewat View Switcher.
 */

(function () {
  const NAMA_BULAN = [
    '', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  const dashState = {
    tahun: new Date().getFullYear(),
    bulan: new Date().getMonth() + 1,
    viewMode: localStorage.getItem(STORAGE_KEYS.DASH_VIEW) || (window.innerWidth <= 900 ? 'visual' : 'table'),
    memoCollapsed: false,
    prodSortCol: 'omzet',
    prodSortDir: 'desc',
    chartHarian: null,
    chartProduk: null
  };

  function getBilingualGreeting() {
    const hr = new Date().getHours();
    const rawName = (KookieApp.state.userEmail || 'Admin').split('@')[0] || 'Admin';
    const name = rawName.charAt(0).toUpperCase() + rawName.slice(1);
    if (hr >= 4 && hr < 11) {
      return { title: `Annyeong / Ohayou, ${name}`, sub: 'Semangat pagi — cek slot kosong & order masuk hari ini 🌼', tag: '안녕 • おはよう' };
    }
    if (hr >= 11 && hr < 15) {
      return { title: `Annyeong / Konnichiwa, ${name}`, sub: 'Selamat siang — pantau stok supplier & antrean PIN 🌼', tag: '안녕 • こんにちは' };
    }
    if (hr >= 15 && hr < 18) {
      return { title: `Konnichiwa / Hwaiting, ${name}`, sub: 'Selamat sore — waktunya cek QRIS transit & follow-up 🌷', tag: '화이팅 • こんにちは' };
    }
    return { title: `Sugohaesseoyo / Konbanwa, ${name}`, sub: 'Kerja hebat hari ini — cek rekap kas & laba bersih 🌙', tag: '수고했어요 • こんばんは' };
  }

  function renderDashboard() {
    const container = document.getElementById('view-dashboard');
    if (!container) return;

    const d = KookieApp.computeAnalytics({ tahun: dashState.tahun, bulan: dashState.bulan });
    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;

    const bulanOpts = `<option value="ALL" ${dashState.bulan === 'ALL' ? 'selected' : ''}>Semua Bulan (Tahunan)</option>` +
      NAMA_BULAN.slice(1).map((nama, i) =>
        `<option value="${i + 1}" ${Number(dashState.bulan) === i + 1 ? 'selected' : ''}>${nama}</option>`
      ).join('');

    const tahunOpts = `<option value="ALL" ${dashState.tahun === 'ALL' ? 'selected' : ''}>Semua Tahun</option>` +
      d.periode.daftarTahun.map(y =>
        `<option value="${y}" ${Number(dashState.tahun) === y ? 'selected' : ''}>${y}</option>`
      ).join('');

    const periodeLabel = dashState.tahun === 'ALL'
      ? 'Seluruh Waktu'
      : (dashState.bulan === 'ALL' ? `Tahun ${dashState.tahun}` : `${NAMA_BULAN[Number(dashState.bulan)]} ${dashState.tahun}`);

    const induk = d.ringkasanInduk || { totalPerluPerhatian: 0, jatuhTempoSegera: 0, masaTenggang: 0, lewatTenggang: 0, items: [] };
    const alertParts = [];
    if (induk.totalPerluPerhatian > 0) {
      const dueDetails = [];
      if (induk.lewatTenggang > 0) dueDetails.push(`${induk.lewatTenggang} lewat tenggang`);
      if (induk.masaTenggang > 0) dueDetails.push(`${induk.masaTenggang} masa tenggang`);
      if (induk.jatuhTempoSegera > 0) dueDetails.push(`${induk.jatuhTempoSegera} jatuh tempo &le;3h`);
      const clsInduk = induk.lewatTenggang > 0 ? 'text-terracotta' : 'text-maroon';
      alertParts.push(`<b class="${clsInduk}">${induk.totalPerluPerhatian} Akun Induk</b> (${dueDetails.join(', ')})`);
    }
    if (d.ringkasanAkun.akanKedaluwarsa > 0) {
      alertParts.push(`<b>${d.ringkasanAkun.akanKedaluwarsa} slot customer</b> berakhir &le; 3 hari`);
    }
    if (d.ringkasanAkun.expiredBelumBeres > 0) {
      alertParts.push(`<b class="text-terracotta">${d.ringkasanAkun.expiredBelumBeres} customer kedaluwarsa</b> belum ganti PIN / kick`);
    }
    if (d.ringkasanAkun.wajibReorderSupplier > 0) {
      alertParts.push(`<b class="text-terracotta">${d.ringkasanAkun.wajibReorderSupplier} akun Supplier</b> wajib re-order stok`);
    }
    if (d.pendingPo && d.pendingPo.count > 0) {
      alertParts.push(`<b class="text-terracotta">${d.pendingPo.count} order PO menunggu kirim akun</b>`);
    }
    if (d.piutang && d.piutang.jumlahTrx > 0) {
      alertParts.push(`<b class="text-maroon">${d.piutang.jumlahTrx} transaksi belum dibayar</b> (<span class="sensitive-value">${fmt(d.piutang.totalNominal)}</span>)`);
    }

    const greet = getBilingualGreeting();
    const alertHtml = alertParts.length > 0 ? `
      <div class="memo-sticky ${dashState.memoCollapsed ? 'collapsed' : ''}" id="dashMemoCard">
        <div class="memo-head">
          <div class="memo-title-wrap">
            <span class="memo-pin">🌼</span>
            <strong>Memo Harian Kookie</strong>
            <span class="badge-pill butter">${alertParts.length} hal perlu dicek</span>
          </div>
          <button type="button" class="btn-chip" id="btnToggleMemo">
            <i data-lucide="${dashState.memoCollapsed ? 'chevron-down' : 'chevron-up'}"></i>
            <span>${dashState.memoCollapsed ? 'Buka Memo' : 'Lipat'}</span>
          </button>
        </div>
        ${!dashState.memoCollapsed ? `
          <div class="memo-body">
            <div class="memo-text">Ada ${alertParts.join(' &bull; ')}.</div>
            <div class="controls-row">
              ${induk.totalPerluPerhatian > 0 ? `
                <button type="button" class="btn-chip ${induk.lewatTenggang > 0 ? 'terracotta' : 'maroon'}" id="btnJumpIndukDue">
                  <i data-lucide="calendar-clock"></i>
                  <span>Cek Induk (${induk.totalPerluPerhatian})</span>
                </button>
              ` : ''}
              ${d.ringkasanAkun.expiredBelumBeres > 0 ? `
                <button type="button" class="btn-chip terracotta" id="btnJumpExpiredPin">
                  <i data-lucide="key-round"></i>
                  <span>Cek Belum Ganti PIN (${d.ringkasanAkun.expiredBelumBeres})</span>
                </button>
              ` : ''}
              ${d.pendingPo && d.pendingPo.count > 0 ? `
                <button type="button" class="btn-chip terracotta" id="btnJumpPendingPo">
                  <i data-lucide="hourglass"></i>
                  <span>Menunggu Akun (${d.pendingPo.count})</span>
                </button>
              ` : ''}
              ${d.piutang && d.piutang.jumlahTrx > 0 ? `
                <button type="button" class="btn-chip maroon" id="btnJumpPiutang">
                  <i data-lucide="clock"></i>
                  <span>Cek Piutang (${d.piutang.jumlahTrx})</span>
                </button>
              ` : ''}
              ${d.ringkasanAkun.wajibReorderSupplier > 0 ? `
                <button type="button" class="btn-chip terracotta" id="btnJumpReorder">
                  <i data-lucide="package-plus"></i>
                  <span>Cek Re-order Supplier</span>
                </button>
              ` : ''}
              <button type="button" class="btn-chip butter" id="btnJumpAkunSoon">
                <i data-lucide="bell-ring"></i>
                <span>Monitor Akun</span>
              </button>
              <button type="button" class="btn-chip sage" id="btnJumpAlurFlow">
                <i data-lucide="git-branch"></i>
                <span>Alur Replace/Renew</span>
              </button>
            </div>
          </div>
        ` : ''}
      </div>
    ` : '';

    container.innerHTML = `
      <div class="section-bar">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <div class="dash-greeting">${esc(greet.title)}</div>
            <span class="seoul-chip">${esc(greet.tag)}</span>
          </div>
          <p class="dash-meta">${esc(greet.sub)} &bull; Periode: <b>${esc(periodeLabel)}</b> (${d.totalTransaksi.toLocaleString('id-ID')} trx)</p>
        </div>

        <div class="controls-row">
          <select id="dashBulan" class="clay-select" aria-label="Filter Bulan">${bulanOpts}</select>
          <select id="dashTahun" class="clay-select" aria-label="Filter Tahun">${tahunOpts}</select>
          <div class="view-switcher" role="group" aria-label="Mode Tampilan Dashboard">
            <button type="button" class="vs-btn ${dashState.viewMode === 'table' ? 'active' : ''}" data-mode="table">
              <i data-lucide="table-2"></i>
              <span>Tabel Global</span>
            </button>
            <button type="button" class="vs-btn ${dashState.viewMode === 'visual' ? 'active' : ''}" data-mode="visual">
              <i data-lucide="bar-chart-3"></i>
              <span>Visual Kartu</span>
            </button>
          </div>
        </div>
      </div>

      ${alertHtml}

      <div id="dashContentArea">
        ${dashState.viewMode === 'table' ? buildGlobalTableHtml(d, fmt, esc, periodeLabel) : buildVisualCardHtml(d, fmt, esc, periodeLabel)}
      </div>
    `;

    bindDashboardEvents(d);
    if (dashState.viewMode === 'visual') {
      renderCharts(d);
    } else {
      destroyCharts();
    }
    if (window.lucide) lucide.createIcons();
  }

  // ==================== MODE 1: TABEL GLOBAL (SPREADSHEET VIEW) ====================

  function buildGlobalTableHtml(d, fmt, esc, periodeLabel) {
    const kpi = d.kpi;
    const al = d.alokasi;
    const bca = d.titipanBca;
    const ibu = d.ibuIntan;

    const totalKookieSaldo = d.kasKookie.reduce((s, r) => s + r.saldoAkhir, 0);
    const totalIbuSaldo = d.kasIbu.reduce((s, r) => s + r.saldoAkhir, 0);
    const totalPribadiSaldo = (d.kasPribadi || []).reduce((s, r) => s + r.saldoAkhir, 0);
    const totalSemuaKas = totalKookieSaldo + totalIbuSaldo + totalPribadiSaldo;

    const jagoPocketBadge = (rek) => {
      const low = String(rek || '').toLowerCase();
      if (low === 'bank jago') return ' <span class="badge-pill maroon">Kantong Utama</span>';
      if (low === 'jago - kantong kookies store') return ' <span class="badge-pill sage">Modal Putar</span>';
      if (low === 'jago - kantong tabungan') return ' <span class="badge-pill butter">Tabungan</span>';
      return '';
    };

    const renderKasRows = (list, unitKey) => list.map(r => `
      <tr class="tx-clickable ${r.rekening.toLowerCase() === 'bca' ? 'highlight-bca' : ''}" data-dash-rek-unit="${unitKey}" data-dash-rek="${esc(r.rekening)}" title="Klik untuk langsung lihat mutasi ${esc(r.rekening)}">
        <td class="font-bold">
          ${esc(r.rekening)}
          ${r.isTransit ? ' <span class="badge-pill butter">Transit QRIS</span>' : ''}
          ${jagoPocketBadge(r.rekening)}
        </td>
        <td class="num sensitive-value">${fmt(r.saldoAwal)}</td>
        <td class="num text-sage sensitive-value">${r.masukPeriode ? '+' + fmt(r.masukPeriode) : '-'}</td>
        <td class="num text-terracotta sensitive-value">${r.keluarPeriode ? '-' + fmt(r.keluarPeriode) : '-'}</td>
        <td class="num font-bold sensitive-value">${fmt(r.saldoAkhir)}</td>
      </tr>
    `).join('');

    const sortedTopProduk = [...d.topProduk].sort((a, b) => {
      const m = dashState.prodSortDir === 'asc' ? 1 : -1;
      if (dashState.prodSortCol === 'produk') return String(a.produk || '').localeCompare(String(b.produk || ''), 'id') * m;
      return ((Number(a[dashState.prodSortCol]) || 0) - (Number(b[dashState.prodSortCol]) || 0)) * m;
    });

    const prodRows = sortedTopProduk.length
      ? sortedTopProduk.map(p => `
          <tr class="tx-clickable" data-dash-prod="${esc(p.produk)}" title="Klik untuk lihat semua transaksi ${esc(p.produk)}">
            <td class="font-bold">${esc(p.produk)}</td>
            <td class="num">${p.qty.toLocaleString('id-ID')}</td>
            <td class="num sensitive-value">${fmt(p.omzet)}</td>
            <td class="num text-terracotta sensitive-value">${fmt(p.modal)}</td>
            <td class="num font-bold ${p.laba >= 0 ? 'text-sage' : 'text-terracotta'} sensitive-value">${fmt(p.laba)}</td>
            <td class="num">${p.margin}%</td>
          </tr>
        `).join('')
      : '<tr><td colspan="6" class="empty-cell">Belum ada transaksi produk pada periode ini.</td></tr>';

    return `
      <div class="global-stack">
        <!-- TABEL 1: POSISI KAS GLOBAL (TERPISAH KOOKIE STORE VS IBU INTAN) -->
        <div class="clay-card">
          <div class="section-head">
            <div>
              <h3 class="section-title">1. Posisi Kas Global (Semua Rekening &amp; Dompet Transit QRIS)</h3>
              <p class="section-sub">Saldo akhir dihitung kumulatif; kolom Masuk/Keluar mengikuti filter ${esc(periodeLabel)}</p>
            </div>
            <div class="controls-row">
              ${d.highlights.saldoTransitKookie > 0 ? `<button type="button" class="btn-chip butter" id="btnDashSettleKookie"><i data-lucide="arrow-right-left"></i><span>Cairkan QRIS Kookie</span></button>` : ''}
              ${d.highlights.saldoTransitIbu > 0 ? `<button type="button" class="btn-chip sage" id="btnDashSettleIbu"><i data-lucide="arrow-right-left"></i><span>Cairkan QRIS Ibu</span></button>` : ''}
              <button type="button" class="btn-chip butter" id="btnDashTutupBukuJago"><i data-lucide="wallet"></i><span>Bagi Kantong Jago</span></button>
              ${ibu.selisihUangKookieDiBsi > 0 ? `<button type="button" class="btn-chip maroon" id="btnDashMoveBsi"><i data-lucide="repeat"></i><span>Pindah BSI &rarr; Jago</span></button>` : ''}
            </div>
          </div>

          <div class="table-scroll">
            <table class="clay-table dense">
              <thead>
                <tr>
                  <th>Rekening / Dompet</th>
                  <th class="num">Saldo Awal</th>
                  <th class="num">Masuk (${esc(periodeLabel)})</th>
                  <th class="num">Keluar (${esc(periodeLabel)})</th>
                  <th class="num">Saldo Akhir Real-time</th>
                </tr>
              </thead>
              <tbody>
                <tr class="subhead-row"><td colspan="5">1. UNIT KOOKIE STORE (3 Kantong Bank Jago &bull; QRIS Kookies Store)</td></tr>
                ${renderKasRows(d.kasKookie, 'kookie')}
                <tr class="total-row">
                  <td>Subtotal Kas Kookie Store</td>
                  <td colspan="3" class="muted">
                    Total 3 Kantong Bank Jago: <b class="text-maroon sensitive-value">${fmt(d.jagoPockets ? d.jagoPockets.total : d.highlights.saldoBankJago)}</b>
                    &bull; Transit QRIS: <b class="sensitive-value">${fmt(d.highlights.saldoTransitKookie)}</b>
                  </td>
                  <td class="num sensitive-value">${fmt(totalKookieSaldo)}</td>
                </tr>

                <tr class="subhead-row"><td colspan="5">2. UNIT KULINER IBU INTAN / NASI KUNING (BSI Intan &bull; QRIS Nasi Kuning &bull; Tunai Ibu)</td></tr>
                ${renderKasRows(d.kasIbu, 'ibu')}
                <tr class="total-row">
                  <td>Subtotal Kantong Ibu (BSI Intan + Transit + Tunai)</td>
                  <td colspan="3" class="muted">Hak Bersih Ibu Intan: <b class="text-sage sensitive-value">${fmt(ibu.hakBersihIbu)}</b></td>
                  <td class="num sensitive-value">${fmt(totalIbuSaldo)}</td>
                </tr>

                <tr class="subhead-row"><td colspan="5">3. UNIT ARUS KAS PRIBADI, GAJI &amp; TITIPAN (BCA &bull; Seabank Intan &bull; BPR &bull; Seabank &bull; BSI Geri &bull; Bank Jatim)</td></tr>
                ${renderKasRows(d.kasPribadi || [], 'pribadi')}
                <tr class="highlight-bca tx-clickable" data-dash-rek-unit="pribadi" data-dash-rek="BCA" title="Buka Titipan BCA">
                  <td class="font-bold">Pelindung Dana Wajib Mengendap BCA</td>
                  <td colspan="2" class="muted">Kakung (${fmt(bca.kakung)}) + Ibu (${fmt(bca.ibuDariKakung)}) + Mutasi (${fmt(bca.mutasiTransaksi)})</td>
                  <td class="num muted">Dana Bebas BCA: <b class="sensitive-value">${fmt(bca.danaBebasBca)}</b></td>
                  <td class="num font-bold text-maroon sensitive-value">${fmt(bca.wajibMengendap)}</td>
                </tr>
                <tr class="total-row">
                  <td>Subtotal Kas Pribadi, Gaji &amp; Titipan</td>
                  <td colspan="3" class="muted">Darurat/Lebaran: <b class="text-sage sensitive-value">${fmt((d.pribadi && d.pribadi.totalDarurat) || 0)}</b> &bull; Operasional Pribadi: <b class="sensitive-value">${fmt((d.pribadi && d.pribadi.totalOperasionalPribadi) || 0)}</b></td>
                  <td class="num sensitive-value">${fmt(totalPribadiSaldo)}</td>
                </tr>

                <tr class="total-row">
                  <td>TOTAL SEMUA REKENING &amp; DOMPET</td>
                  <td colspan="3" class="muted">Gabungan seluruh saldo tercatat di database</td>
                  <td class="num text-maroon sensitive-value">${fmt(totalSemuaKas)}</td>
                </tr>
                ${d.piutang && d.piutang.jumlahTrx > 0 ? `
                  <tr class="tx-clickable" data-dash-piutang="1" title="Klik untuk lihat daftar Piutang Belum Bayar" style="background:#FFF6F3;">
                    <td class="font-bold text-terracotta">Piutang Pelanggan (Belum Bayar &bull; Di Luar Kas)</td>
                    <td colspan="3" class="muted">${d.piutang.jumlahTrx} transaksi aktif belum dibayar customer — tidak masuk saldo bank</td>
                    <td class="num font-bold text-terracotta sensitive-value">${fmt(d.piutang.totalNominal)}</td>
                  </tr>
                ` : ''}
                ${d.deposits && d.deposits.totalCustomerSaldo > 0 ? `
                  <tr class="tx-clickable" data-dash-dep="cust" title="Klik untuk buka menu Deposit Customer" style="background:#FDF6F7;">
                    <td class="font-bold text-maroon">Deposit Customer Aktif (Titipan Belanja di Kas Kookie)</td>
                    <td colspan="3" class="muted">Sudah masuk saldo bank, belum jadi Omzet sampai dipakai order</td>
                    <td class="num font-bold text-maroon sensitive-value">${fmt(d.deposits.totalCustomerSaldo)}</td>
                  </tr>
                ` : ''}
                ${d.deposits && d.deposits.totalSupplierSaldo > 0 ? `
                  <tr class="tx-clickable" data-dash-dep="supp" title="Klik untuk buka menu Deposit Supplier" style="background:#F4F9F2;">
                    <td class="font-bold text-sage">Saldo Deposit Mengendap di Supplier (Aset Stok)</td>
                    <td colspan="3" class="muted">Sisa transfer ke supplier yang siap dipakai beli stok (Potong Deposit Supplier)</td>
                    <td class="num font-bold text-sage sensitive-value">${fmt(d.deposits.totalSupplierSaldo)}</td>
                  </tr>
                ` : ''}
              </tbody>
            </table>
          </div>
        </div>

        <!-- TABEL 2 & 3 BERDAMPINGAN: KINERJA + ALOKASI & REKAP PRODUK -->
        <div class="global-grid-2">
          <div class="clay-card">
            <div class="section-head">
              <div>
                <h3 class="section-title">2. Kinerja &amp; Alokasi Profit Kookie Store</h3>
                <p class="section-sub">Murni bisnis Kookie Store (tidak tercampur Jualan Ibu &amp; Settlement QRIS)</p>
              </div>
              <span class="badge-pill ${kpi.marginPct >= 25 ? 'sage' : 'butter'}">Margin ${kpi.marginPct}%</span>
            </div>
            <div class="table-scroll">
              <table class="clay-table dense">
                <thead>
                  <tr>
                    <th>Komponen Keuangan</th>
                    <th class="num">Keterangan</th>
                    <th class="num">Nominal</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td class="font-bold">Omzet Bersih Kookie Store</td>
                    <td class="num muted">${kpi.jumlahOrder} trx &bull; AOV ${fmt(kpi.aov)}${kpi.refundCustomer > 0 ? ` &bull; Refund -${fmt(kpi.refundCustomer)}` : ''}</td>
                    <td class="num font-bold text-sage sensitive-value">${fmt(kpi.omzetKookie)}</td>
                  </tr>
                  <tr>
                    <td>Belanja Stok Bersih (Modal)</td>
                    <td class="num muted">Stock${kpi.refundSupplier > 0 ? ` &minus; Refund Supp ${fmt(kpi.refundSupplier)}` : ''}</td>
                    <td class="num text-terracotta sensitive-value">-${fmt(kpi.modalStock)}</td>
                  </tr>
                  <tr>
                    <td>Operasional &amp; Biaya Admin MDR</td>
                    <td class="num muted">Kategori Operasional</td>
                    <td class="num text-terracotta sensitive-value">-${fmt(kpi.operasional)}</td>
                  </tr>
                  <tr class="total-row">
                    <td>Laba Bersih Kookie Store</td>
                    <td class="num muted">Margin ${kpi.marginPct}%</td>
                    <td class="num ${kpi.labaBersih >= 0 ? 'text-sage' : 'text-terracotta'} sensitive-value">${fmt(kpi.labaBersih)}</td>
                  </tr>
                  <tr>
                    <td>Dikurangi Target Modal Putar</td>
                    <td class="num muted">Dari Pengaturan</td>
                    <td class="num muted sensitive-value">-${fmt(al.modalPutar)}</td>
                  </tr>
                  <tr class="total-row">
                    <td>Saldo Keuntungan Siap Alokasi</td>
                    <td class="num muted">Laba - Modal Putar</td>
                    <td class="num text-maroon sensitive-value">${fmt(al.saldoKeuntunganAkhir)}</td>
                  </tr>
                  <tr>
                    <td>&nbsp;&nbsp;&bull; Alokasi Charity</td>
                    <td class="num muted">${al.charityPct}%</td>
                    <td class="num sensitive-value">${fmt(al.charityNominal)}</td>
                  </tr>
                  <tr>
                    <td>&nbsp;&nbsp;&bull; Alokasi Owner</td>
                    <td class="num muted">${al.ownerPct}%</td>
                    <td class="num sensitive-value">${fmt(al.ownerNominal)}</td>
                  </tr>
                  <tr>
                    <td>&nbsp;&nbsp;&bull; Alokasi Saving</td>
                    <td class="num muted">${al.savingPct}%</td>
                    <td class="num sensitive-value">${fmt(al.savingNominal)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="clay-card">
            <div class="section-head">
              <div>
                <h3 class="section-title">3. Rekap Performa per Produk</h3>
                <p class="section-sub">Omzet vs Modal Stok pada periode ${esc(periodeLabel)}</p>
              </div>
              <span class="badge-pill">${d.topProduk.length} Produk</span>
            </div>
            <div class="table-scroll">
              <table class="clay-table dense" id="dashTopProdukTable">
                <thead>
                  <tr>
                    ${KookieApp.sortTh('Produk', 'produk', dashState.prodSortCol, dashState.prodSortDir)}
                    ${KookieApp.sortTh('Qty', 'qty', dashState.prodSortCol, dashState.prodSortDir, 'num')}
                    ${KookieApp.sortTh('Omzet', 'omzet', dashState.prodSortCol, dashState.prodSortDir, 'num')}
                    ${KookieApp.sortTh('Modal', 'modal', dashState.prodSortCol, dashState.prodSortDir, 'num')}
                    ${KookieApp.sortTh('Laba', 'laba', dashState.prodSortCol, dashState.prodSortDir, 'num')}
                    ${KookieApp.sortTh('Margin', 'margin', dashState.prodSortCol, dashState.prodSortDir, 'num')}
                  </tr>
                </thead>
                <tbody>${prodRows}</tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- TABEL 4: RINGKASAN MONITOR AKUN & STATUS KULINER IBU -->
        <div class="global-grid-2">
          <div class="clay-card">
            <div class="section-head">
              <div>
                <h3 class="section-title">4. Status Monitor Akun Digital</h3>
                <p class="section-sub">Otomatis dibaca dari transaksi langganan terakhir</p>
              </div>
              <button type="button" class="btn-chip outline" data-jump-tab="akun">Buka Monitor Akun</button>
            </div>
            <div class="table-scroll">
              <table class="clay-table dense">
                <thead>
                  <tr>
                    <th>Status Langganan</th>
                    <th class="num">Jumlah Slot</th>
                    <th class="num">Indikator</th>
                  </tr>
                </thead>
                <tbody>
                  ${(() => {
                    const ind = d.ringkasanInduk || { totalPerluPerhatian: 0, lewatTenggang: 0, masaTenggang: 0, jatuhTempoSegera: 0, items: [] };
                    const previewEmails = ind.items.slice(0, 3).map(x =>
                      `<button type="button" class="entity-link sensitive-value" data-dash-master-prod="${esc(x.produk)}" data-dash-master-email="${esc(x.email_akun)}">${esc(x.produk)}: ${esc(x.email_akun)}</button> (${esc(x.due.badgeText)})`
                    ).join(' &bull; ');
                    const badgeCls = ind.lewatTenggang > 0 ? 'terracotta' : (ind.totalPerluPerhatian > 0 ? 'butter' : 'sage');
                    const badgeTxt = ind.lewatTenggang > 0 ? 'Lewat Tenggang!' : (ind.masaTenggang > 0 ? 'Masa Tenggang' : (ind.jatuhTempoSegera > 0 ? 'Jatuh Tempo' : 'Aman'));
                    return `
                      <tr class="tx-clickable" data-dash-akun-jump="induk" style="${ind.totalPerluPerhatian > 0 ? 'background:#FFF8F2;' : ''}">
                        <td class="font-bold">
                          Akun Induk Jatuh Tempo / Tenggang
                          ${previewEmails ? `<div class="muted" style="font-size:0.71rem;font-weight:500;">${previewEmails}${ind.items.length > 3 ? ` +${ind.items.length - 3} lainnya` : ''}</div>` : ''}
                        </td>
                        <td class="num font-bold ${ind.lewatTenggang > 0 ? 'text-terracotta' : ''}">${ind.totalPerluPerhatian}</td>
                        <td class="num"><span class="badge-pill ${badgeCls}">${badgeTxt}</span></td>
                      </tr>
                    `;
                  })()}
                  <tr class="tx-clickable" data-dash-akun-jump="aktif" title="Klik untuk lihat slot Aktif">
                    <td class="font-bold">Aktif (&gt; 3 Hari)</td>
                    <td class="num font-bold">${d.ringkasanAkun.aktif}</td>
                    <td class="num"><span class="badge-pill sage">Aman</span></td>
                  </tr>
                  <tr class="tx-clickable" data-dash-akun-jump="soon" title="Klik untuk lihat slot Akan Kedaluwarsa">
                    <td class="font-bold">Akan Kedaluwarsa (&le; 3 Hari)</td>
                    <td class="num font-bold">${d.ringkasanAkun.akanKedaluwarsa}</td>
                    <td class="num"><span class="badge-pill butter">Perlu Follow-up</span></td>
                  </tr>
                  <tr class="tx-clickable" data-dash-akun-jump="pin" title="Klik untuk fokus Belum Ganti PIN">
                    <td class="font-bold">Expired Belum Ganti PIN (&le; 14 Hari)</td>
                    <td class="num font-bold ${d.ringkasanAkun.expiredBelumBeres > 0 ? 'text-terracotta' : ''}">${d.ringkasanAkun.expiredBelumBeres || 0}</td>
                    <td class="num"><span class="badge-pill ${d.ringkasanAkun.expiredBelumBeres > 0 ? 'terracotta' : 'sage'}">${d.ringkasanAkun.expiredBelumBeres > 0 ? 'Wajib Ganti PIN' : 'Aman'}</span></td>
                  </tr>
                  <tr class="tx-clickable" data-dash-akun-jump="reorder" title="Klik untuk fokus Wajib Re-order Supplier">
                    <td class="font-bold">Wajib Re-order Supplier (Non-Netflix)</td>
                    <td class="num font-bold ${d.ringkasanAkun.wajibReorderSupplier > 0 ? 'text-terracotta' : ''}">${d.ringkasanAkun.wajibReorderSupplier}</td>
                    <td class="num"><span class="badge-pill ${d.ringkasanAkun.wajibReorderSupplier > 0 ? 'terracotta' : 'sage'}">${d.ringkasanAkun.wajibReorderSupplier > 0 ? 'Beli Stok' : 'Aman'}</span></td>
                  </tr>
                  <tr class="tx-clickable" data-dash-akun-jump="expired" title="Klik untuk lihat Kedaluwarsa">
                    <td>Kedaluwarsa</td>
                    <td class="num">${d.ringkasanAkun.kedaluwarsa}</td>
                    <td class="num"><span class="badge-pill terracotta">Habis</span></td>
                  </tr>
                  <tr class="total-row">
                    <td>Total Slot Termonitor</td>
                    <td class="num">${d.ringkasanAkun.total}</td>
                    <td class="num muted">${KookieApp.store.masterNetflix.length} NF &bull; ${(KookieApp.store.masterLain || []).length} Induk Lain</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="clay-card">
            <div class="section-head">
              <div>
                <h3 class="section-title">5. Ringkasan Kas Kuliner Ibu Intan</h3>
                <p class="section-sub">Arus kas Nasi Kuning &amp; BSI Intan terpisah</p>
              </div>
              <button type="button" class="btn-chip sage" data-jump-tab="kas-ibu">Kelola Kas Ibu</button>
            </div>
            <div class="table-scroll">
              <table class="clay-table dense">
                <thead>
                  <tr>
                    <th>Uraian Kas Ibu Intan</th>
                    <th class="num">Nominal</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Saldo Awal Kas Ibu</td>
                    <td class="num sensitive-value">${fmt(ibu.saldoAwal)}</td>
                  </tr>
                  <tr>
                    <td>Jualan Ibu Intan (${esc(periodeLabel)})</td>
                    <td class="num text-sage sensitive-value">+${fmt(ibu.masukPeriode)}</td>
                  </tr>
                  <tr>
                    <td>Pengeluaran / Hutang / MDR Ibu (${esc(periodeLabel)})</td>
                    <td class="num text-terracotta sensitive-value">-${fmt(ibu.keluarPeriode)}</td>
                  </tr>
                  <tr class="total-row">
                    <td>Hak Bersih Ibu Intan (Kumulatif)</td>
                    <td class="num text-sage sensitive-value">${fmt(ibu.hakBersihIbu)}</td>
                  </tr>
                  <tr>
                    <td>Transit QRIS Nasi Kuning (Belum Cair)</td>
                    <td class="num text-butter font-bold sensitive-value">${fmt(d.highlights.saldoTransitIbu)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ==================== MODE 2: VISUAL KARTU & GRAFIK (TAMPILAN LAMA TERSIMPAN) ====================

  function buildVisualCardHtml(d, fmt, esc, periodeLabel) {
    const kpi = d.kpi;
    const al = d.alokasi;
    const bca = d.titipanBca;
    const ibu = d.ibuIntan;

    return `
      <div class="kpi-grid-4">
        <div class="kpi-card sage">
          <div class="kpi-top"><span class="kpi-label">Omzet Kookie Store</span><span class="badge-pill sage">${kpi.jumlahOrder} trx</span></div>
          <div class="kpi-num sensitive-value">${fmt(kpi.omzetKookie)}</div>
          <div class="kpi-sub">Rata-rata / order: <span class="sensitive-value">${fmt(kpi.aov)}</span></div>
        </div>
        <div class="kpi-card terracotta">
          <div class="kpi-top"><span class="kpi-label">Modal Stok &amp; Operasional</span><span class="badge-pill terracotta">Keluar</span></div>
          <div class="kpi-num sensitive-value">${fmt(kpi.modalStock + kpi.operasional)}</div>
          <div class="kpi-sub">Stok: ${fmt(kpi.modalStock)} &bull; Ops: ${fmt(kpi.operasional)}</div>
        </div>
        <div class="kpi-card maroon">
          <div class="kpi-top"><span class="kpi-label">Laba Bersih</span><span class="badge-pill maroon">${kpi.marginPct}%</span></div>
          <div class="kpi-num sensitive-value">${fmt(kpi.labaBersih)}</div>
          <div class="kpi-sub">Periode ${esc(periodeLabel)}</div>
        </div>
        <div class="kpi-card butter">
          <div class="kpi-top"><span class="kpi-label">Status Akun Digital</span><span class="badge-pill butter">${d.ringkasanAkun.akanKedaluwarsa} segera habis</span></div>
          <div class="kpi-num">${d.ringkasanAkun.aktif} Aktif</div>
          <div class="kpi-sub">
            ${d.ringkasanAkun.kedaluwarsa} kedaluwarsa &bull; ${d.ringkasanAkun.total} total
            ${(d.ringkasanInduk && d.ringkasanInduk.totalPerluPerhatian > 0) ? ` &bull; <b class="text-terracotta">${d.ringkasanInduk.totalPerluPerhatian} Induk jatuh tempo</b>` : ''}
          </div>
        </div>
      </div>

      <div class="global-grid-2">
        <div class="clay-card">
          <div class="section-head">
            <div>
              <h3 class="section-title">Tren Harian Order vs Belanja Stok</h3>
              <p class="section-sub">${esc(periodeLabel)}</p>
            </div>
          </div>
          <div class="chart-box"><canvas id="chartTrenHarian"></canvas></div>
        </div>

        <div class="clay-card">
          <div class="section-head">
            <div>
              <h3 class="section-title">Top Produk Berdasarkan Omzet</h3>
              <p class="section-sub">Perbandingan Omzet &amp; Laba per produk</p>
            </div>
          </div>
          <div class="chart-box"><canvas id="chartTopProduk"></canvas></div>
        </div>
      </div>

      <div class="global-grid-2">
        <div class="clay-card">
          <div class="section-head">
            <div>
              <h3 class="section-title">Ringkasan Kas Utama (3 Kantong Jago &amp; Ibu)</h3>
              <p class="section-sub">Kookie Store (Bank Jago) vs Ibu (BSI Intan)</p>
            </div>
            <button type="button" class="btn-chip butter" id="btnDashTutupBukuJagoVisual"><i data-lucide="wallet"></i><span>Bagi Jago</span></button>
          </div>
          <div class="table-scroll">
            <table class="clay-table dense">
              <tbody>
                <tr>
                  <td class="font-bold">Bank Jago <span class="badge-pill maroon">Utama</span></td>
                  <td class="num font-bold sensitive-value">${fmt(d.jagoPockets ? d.jagoPockets.utama : d.highlights.saldoBankJago)}</td>
                </tr>
                <tr>
                  <td>Jago — Kookies Store <span class="badge-pill sage">Modal</span></td>
                  <td class="num font-bold text-sage sensitive-value">${fmt(d.jagoPockets ? d.jagoPockets.modal : 0)}</td>
                </tr>
                <tr>
                  <td>Jago — Tabungan <span class="badge-pill butter">Saving</span></td>
                  <td class="num font-bold sensitive-value">${fmt(d.jagoPockets ? d.jagoPockets.tabungan : 0)}</td>
                </tr>
                <tr class="total-row">
                  <td>Total 3 Kantong Bank Jago</td>
                  <td class="num text-maroon sensitive-value">${fmt(d.jagoPockets ? d.jagoPockets.total : d.highlights.saldoBankJago)}</td>
                </tr>
                <tr class="tx-clickable" data-dash-rek-unit="kookie" data-dash-rek="QRIS Kookies Store (Transit)"><td>QRIS Kookies Store (Transit)</td><td class="num text-butter font-bold sensitive-value">${fmt(d.highlights.saldoTransitKookie)}</td></tr>
                <tr class="tx-clickable" data-dash-rek-unit="ibu" data-dash-rek="BSI Intan"><td class="font-bold">BSI Intan (Kas Ibu)</td><td class="num font-bold sensitive-value">${fmt(d.highlights.saldoBsiIntan)}</td></tr>
                <tr class="tx-clickable" data-dash-rek-unit="ibu" data-dash-rek="QRIS Nasi Kuning (Transit)"><td>QRIS Nasi Kuning (Transit)</td><td class="num text-butter font-bold sensitive-value">${fmt(d.highlights.saldoTransitIbu)}</td></tr>
                <tr><td class="font-bold">Hak Bersih Kuliner Ibu Intan</td><td class="num text-sage font-bold sensitive-value">${fmt(ibu.hakBersihIbu)}</td></tr>
                ${d.piutang && d.piutang.jumlahTrx > 0 ? `
                  <tr style="background:#FFF6F3;">
                    <td class="font-bold text-terracotta">Piutang Belum Bayar (${d.piutang.jumlahTrx} trx)</td>
                    <td class="num font-bold text-terracotta sensitive-value">${fmt(d.piutang.totalNominal)}</td>
                  </tr>
                ` : ''}
              </tbody>
            </table>
          </div>
          <div class="bca-lock-bar">
            <span><strong>Kas Pribadi &amp; Titipan:</strong> Endap BCA <b class="text-maroon sensitive-value">${fmt(bca.wajibMengendap)}</b> &bull; Darurat <b class="text-sage sensitive-value">${fmt((d.pribadi && d.pribadi.totalDarurat) || 0)}</b></span>
            <button type="button" class="btn-chip maroon" data-jump-tab="kas-pribadi">Buka Kas Pribadi</button>
          </div>
        </div>

        <div class="clay-card">
          <div class="section-head">
            <div>
              <h3 class="section-title">Kalkulator Alokasi Keuntungan</h3>
              <p class="section-sub">Setelah dikurangi Modal Putar (${fmt(al.modalPutar)})</p>
            </div>
            <span class="badge-pill maroon sensitive-value">${fmt(al.saldoKeuntunganAkhir)}</span>
          </div>
          <div class="kpi-grid-3" style="margin-bottom:0;">
            <div class="kpi-card sage">
              <span class="kpi-label">Charity (${al.charityPct}%)</span>
              <strong class="sensitive-value">${fmt(al.charityNominal)}</strong>
            </div>
            <div class="kpi-card butter">
              <span class="kpi-label">Owner (${al.ownerPct}%)</span>
              <strong class="sensitive-value">${fmt(al.ownerNominal)}</strong>
            </div>
            <div class="kpi-card maroon">
              <span class="kpi-label">Saving (${al.savingPct}%)</span>
              <strong class="sensitive-value">${fmt(al.savingNominal)}</strong>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function bindDashboardEvents(d) {
    const selB = document.getElementById('dashBulan');
    const selT = document.getElementById('dashTahun');
    if (selB) {
      selB.addEventListener('change', (e) => {
        dashState.bulan = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value);
        renderDashboard();
      });
    }
    if (selT) {
      selT.addEventListener('change', (e) => {
        dashState.tahun = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value);
        renderDashboard();
      });
    }

    document.querySelectorAll('#view-dashboard .vs-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        dashState.viewMode = btn.dataset.mode;
        localStorage.setItem(STORAGE_KEYS.DASH_VIEW, dashState.viewMode);
        renderDashboard();
      });
    });

    const btnMemo = document.getElementById('btnToggleMemo');
    if (btnMemo) {
      btnMemo.addEventListener('click', () => {
        dashState.memoCollapsed = !dashState.memoCollapsed;
        renderDashboard();
      });
    }

    const btnAlur = document.getElementById('btnJumpAlurFlow');
    if (btnAlur) {
      btnAlur.addEventListener('click', () => {
        if (window.KookieTx && typeof window.KookieTx.openAlurView === 'function') {
          window.KookieTx.openAlurView('CHAINED');
        } else {
          KookieApp.switchTab('transaksi');
        }
      });
    }

    const btnSoon = document.getElementById('btnJumpAkunSoon');
    if (btnSoon) btnSoon.addEventListener('click', () => KookieApp.switchTab('akun'));

    const btnExpPin = document.getElementById('btnJumpExpiredPin');
    if (btnExpPin) {
      btnExpPin.addEventListener('click', () => {
        if (window.KookieMonitor && typeof window.KookieMonitor.openExpiredPinQueue === 'function') {
          window.KookieMonitor.openExpiredPinQueue();
        } else {
          KookieApp.switchTab('akun');
        }
      });
    }

    const btnPo = document.getElementById('btnJumpPendingPo');
    if (btnPo) {
      btnPo.addEventListener('click', () => {
        if (window.KookieDepositPo) window.KookieDepositPo.open('po');
        else KookieApp.switchTab('deposit-po');
      });
    }

    const btnPiutang = document.getElementById('btnJumpPiutang');
    if (btnPiutang) {
      btnPiutang.addEventListener('click', () => {
        if (window.KookieTx && typeof window.KookieTx.openPiutangList === 'function') {
          window.KookieTx.openPiutangList();
        } else {
          KookieApp.switchTab('transaksi');
        }
      });
    }

    const btnReord = document.getElementById('btnJumpReorder');
    if (btnReord) {
      btnReord.addEventListener('click', () => {
        if (window.KookieMonitor && typeof window.KookieMonitor.openNonNetflixReorder === 'function') {
          window.KookieMonitor.openNonNetflixReorder();
        } else {
          KookieApp.switchTab('akun');
        }
      });
    }

    const btnIndukDue = document.getElementById('btnJumpIndukDue');
    if (btnIndukDue) {
      btnIndukDue.addEventListener('click', () => {
        const firstDue = d && d.ringkasanInduk && d.ringkasanInduk.items && d.ringkasanInduk.items[0];
        if (firstDue && firstDue.type === 'lain' && window.KookieMonitor && typeof window.KookieMonitor.openAkunSendiri === 'function') {
          window.KookieMonitor.openAkunSendiri();
        } else {
          KookieApp.switchTab('akun');
        }
      });
    }

    ['btnDashTutupBukuJago', 'btnDashTutupBukuJagoVisual'].forEach(id => {
      const btnDashJago = document.getElementById(id);
      if (btnDashJago) {
        btnDashJago.addEventListener('click', () => {
          if (window.KookieJago && typeof window.KookieJago.openTutupBukuModal === 'function') {
            window.KookieJago.openTutupBukuModal();
          } else {
            KookieApp.switchTab('kas-kookie');
          }
        });
      }
    });

    const btnSettleKk = document.getElementById('btnDashSettleKookie');
    if (btnSettleKk) {
      btnSettleKk.addEventListener('click', () => window.KookieKas && window.KookieKas.openSettlementModal('kookie', d.highlights.saldoTransitKookie));
    }
    const btnSettleIb = document.getElementById('btnDashSettleIbu');
    if (btnSettleIb) {
      btnSettleIb.addEventListener('click', () => window.KookieKas && window.KookieKas.openSettlementModal('ibu', d.highlights.saldoTransitIbu));
    }
    const btnMoveBsi = document.getElementById('btnDashMoveBsi');
    if (btnMoveBsi) {
      btnMoveBsi.addEventListener('click', () => window.KookieKas && window.KookieKas.openTransferBsiToJagoModal(d.ibuIntan, d.highlights.saldoBsiIntan));
    }

    const topProdTbl = document.getElementById('dashTopProdukTable');
    if (topProdTbl) {
      topProdTbl.querySelector('thead').addEventListener('click', (e) => {
        const th = e.target.closest('th[data-sort-col]');
        if (!th) return;
        const col = th.dataset.sortCol;
        if (dashState.prodSortCol === col) {
          dashState.prodSortDir = dashState.prodSortDir === 'asc' ? 'desc' : 'asc';
        } else {
          dashState.prodSortCol = col;
          dashState.prodSortDir = col === 'produk' ? 'asc' : 'desc';
        }
        renderDashboard();
      });
    }

    const contentArea = document.getElementById('dashContentArea');
    if (contentArea) {
      contentArea.addEventListener('click', (e) => {
        const mBtn = e.target.closest('[data-dash-master-email]');
        if (mBtn) {
          e.stopPropagation();
          window.KookieFlow && window.KookieFlow.openMasterDrawer(mBtn.dataset.dashMasterProd, mBtn.dataset.dashMasterEmail);
          return;
        }
        if (e.target.closest('button, a')) return;

        const rekTr = e.target.closest('tr[data-dash-rek]');
        if (rekTr) {
          const unit = rekTr.dataset.dashRekUnit;
          const rek = rekTr.dataset.dashRek;
          if (unit === 'pribadi' && window.KookiePribadi) {
            window.KookiePribadi.openFiltered({ rekening: rek, tahun: dashState.tahun, bulan: dashState.bulan });
          } else if (unit === 'ibu' && window.KookieKas) {
            window.KookieKas.openIbuFiltered({ rekening: rek, tahun: dashState.tahun, bulan: dashState.bulan });
          } else if (window.KookieKas) {
            window.KookieKas.openKookieFiltered({ rekening: rek, tahun: dashState.tahun, bulan: dashState.bulan });
          }
          return;
        }

        const piutangTr = e.target.closest('tr[data-dash-piutang]');
        if (piutangTr && window.KookieTx) {
          window.KookieTx.openPiutangList();
          return;
        }
        const depTr = e.target.closest('tr[data-dash-dep]');
        if (depTr && window.KookieDepositPo) {
          window.KookieDepositPo.open(depTr.dataset.dashDep);
          return;
        }

        const prodTr = e.target.closest('tr[data-dash-prod]');
        if (prodTr && window.KookieTx) {
          window.KookieTx.openFiltered({ produk: prodTr.dataset.dashProd, tahun: dashState.tahun, bulan: dashState.bulan });
          return;
        }

        const akTr = e.target.closest('tr[data-dash-akun-jump]');
        if (akTr && window.KookieMonitor) {
          const mode = akTr.dataset.dashAkunJump;
          if (mode === 'pin') window.KookieMonitor.openExpiredPinQueue();
          else if (mode === 'reorder') window.KookieMonitor.openNonNetflixReorder();
          else if (mode === 'induk') {
            const firstDue = d && d.ringkasanInduk && d.ringkasanInduk.items && d.ringkasanInduk.items[0];
            if (firstDue && firstDue.type === 'lain') window.KookieMonitor.openAkunSendiri();
            else window.KookieMonitor.openWithFilter({ subTab: 'netflix' });
          } else if (mode === 'soon') window.KookieMonitor.openWithFilter({ subTab: 'non-netflix', statusFilter: 'Akan Kedaluwarsa' });
          else if (mode === 'expired') window.KookieMonitor.openWithFilter({ subTab: 'non-netflix', statusFilter: 'Kedaluwarsa' });
          else window.KookieMonitor.openWithFilter({ subTab: 'netflix' });
        }
      });
    }

    document.querySelectorAll('#view-dashboard [data-jump-tab]').forEach(btn => {
      btn.addEventListener('click', () => KookieApp.switchTab(btn.dataset.jumpTab));
    });
  }

  function destroyCharts() {
    if (dashState.chartHarian) { dashState.chartHarian.destroy(); dashState.chartHarian = null; }
    if (dashState.chartProduk) { dashState.chartProduk.destroy(); dashState.chartProduk = null; }
  }

  function renderCharts(d) {
    destroyCharts();
    if (!window.Chart) return;

    const ctx1 = document.getElementById('chartTrenHarian');
    if (ctx1) {
      dashState.chartHarian = new Chart(ctx1, {
        type: 'line',
        data: {
          labels: d.trenHarian.map(x => KookieApp.formatDateID(x.tanggal).slice(0, 5)),
          datasets: [
            {
              label: 'Order',
              data: d.trenHarian.map(x => x.order),
              borderColor: '#5E7852',
              backgroundColor: 'rgba(94, 120, 82, 0.14)',
              fill: true,
              tension: 0.3
            },
            {
              label: 'Stock',
              data: d.trenHarian.map(x => x.stock),
              borderColor: '#C2654A',
              backgroundColor: 'rgba(194, 101, 74, 0.08)',
              fill: false,
              tension: 0.3
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom' } }
        }
      });
    }

    const ctx2 = document.getElementById('chartTopProduk');
    if (ctx2) {
      const top = d.topProduk.slice(0, 7);
      dashState.chartProduk = new Chart(ctx2, {
        type: 'bar',
        data: {
          labels: top.map(x => x.produk),
          datasets: [
            { label: 'Omzet', data: top.map(x => x.omzet), backgroundColor: '#6E353B', borderRadius: 6 },
            { label: 'Laba', data: top.map(x => x.laba), backgroundColor: '#7D9471', borderRadius: 6 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom' } }
        }
      });
    }
  }

  KookieApp.registerModule('dashboard', renderDashboard);
})();
