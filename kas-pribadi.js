/**
 * KOOKIE STORE HUB v3.9.3 — MANAJEMEN KAS PRIBADI, GAJI, USAHA LAIN & TITIPAN BCA
 * Terpisah total dari Omzet/Laba Kookie Store dan Hak Bersih Kuliner Ibu Intan.
 */

(function () {
  const NAMA_BULAN = [
    '', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  const pribadiState = {
    subTab: 'gaji', // 'gaji' | 'titipan'
    tahun: new Date().getFullYear(),
    bulan: new Date().getMonth() + 1,
    rekening: 'ALL',
    search: '',
    sortCol: 'tanggal',
    sortDir: 'desc',
    page: 1,
    pageSize: 50,
    showAll: false
  };

  function rekBadgeForPribadi(rek) {
    const low = String(rek || '').toLowerCase();
    if (low === 'bca') return ' <span class="badge-pill maroon">Titipan &amp; Bebas</span>';
    if (low.includes('seabank intan')) return ' <span class="badge-pill sage">Dana Darurat</span>';
    if (low.includes('tabungan lebaran')) return ' <span class="badge-pill butter">Setoran BPR</span>';
    if (low.includes('bank bpr')) return ' <span class="badge-pill maroon">Gaji (Endap 30rb)</span>';
    if (low === 'seabank') return ' <span class="badge-pill sage">Tagihan &amp; Bulanan</span>';
    if (low.includes('bsi geri')) return ' <span class="badge-pill butter">Tarik Tunai</span>';
    if (low.includes('bank jatim')) return ' <span class="badge-pill maroon">Honor &amp; Usaha Lain</span>';
    if (low === 'tunai') return ' <span class="badge-pill">Dompet Fisik</span>';
    return '';
  }

  function sortList(list, col, dir) {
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
        case 'pihak': return (cmpStr(a.nama_pihak, b.nama_pihak) * mult) || -cmpDate(a, b);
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

  function renderKasPribadi() {
    const container = document.getElementById('view-kas-pribadi');
    if (!container) return;

    const d = KookieApp.computeAnalytics({ tahun: pribadiState.tahun, bulan: pribadiState.bulan });
    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;
    const fDate = (v) => KookieApp.formatDateID(v);
    const hl = d.highlights || {};
    const bca = d.titipanBca || {};
    const prb = d.pribadi || { masukPeriode: 0, keluarPeriode: 0, seabankBills: { listrik: 0, paylater: 0, wifi: 0 } };
    const bills = prb.seabankBills || { listrik: 0, paylater: 0, wifi: 0 };

    const allPribadiReks = d.kasPribadi || [];
    const lockedReks = allPribadiReks.filter(r => KookieApp.isPribadiLockedAccount(r.rekening));
    const opsReks = allPribadiReks.filter(r => !KookieApp.isPribadiLockedAccount(r.rekening));

    const isTitipanTab = pribadiState.subTab === 'titipan';
    const activeRekList = isTitipanTab ? lockedReks : opsReks;
    const activeRekNames = new Set(activeRekList.map(r => r.rekening.toLowerCase()));

    const qSearch = String(pribadiState.search || '').trim().toLowerCase();
    const mutasiList = (KookieApp.store.transaksi || []).filter(t => {
      if (KookieApp.isPiutangMethod(t.metode_bayar) || KookieApp.isArchiveMethod(t.metode_bayar)) return false;
      const katLow = String(t.kategori_transaksi || '').toLowerCase();
      const rekLow = String(t.metode_bayar || '').trim().toLowerCase();
      if (!rekLow || rekLow === '-') return false;

      const belongsToSubTab = isTitipanTab
        ? (katLow === 'titipan bca' || activeRekNames.has(rekLow))
        : (activeRekNames.has(rekLow) || (katLow === 'arus luar bisnis' && !KookieApp.isPribadiLockedAccount(rekLow)));

      if (!belongsToSubTab) return false;

      const tgl = String(t.tanggal || '');
      const y = tgl.length >= 4 ? Number(tgl.slice(0, 4)) : 0;
      const m = tgl.length >= 7 ? Number(tgl.slice(5, 7)) : 0;
      if (pribadiState.tahun !== 'ALL' && y !== Number(pribadiState.tahun)) return false;
      if (pribadiState.bulan !== 'ALL' && m !== Number(pribadiState.bulan)) return false;
      if (pribadiState.rekening !== 'ALL' && rekLow !== pribadiState.rekening.toLowerCase()) return false;
      if (qSearch) {
        const hay = `${t.kode} ${t.nama_pihak} ${t.kategori_transaksi} ${t.metode_bayar} ${t.catatan}`.toLowerCase();
        if (!hay.includes(qSearch)) return false;
      }
      return true;
    });

    sortList(mutasiList, pribadiState.sortCol, pribadiState.sortDir);
    const totalPages = Math.max(1, Math.ceil(mutasiList.length / pribadiState.pageSize));
    if (pribadiState.page > totalPages) pribadiState.page = totalPages;
    const startIdx = pribadiState.showAll ? 0 : (pribadiState.page - 1) * pribadiState.pageSize;
    const visibleTxs = pribadiState.showAll ? mutasiList : mutasiList.slice(startIdx, startIdx + pribadiState.pageSize);

    const bulanOpts = `<option value="ALL" ${pribadiState.bulan === 'ALL' ? 'selected' : ''}>Semua Bulan</option>` +
      NAMA_BULAN.slice(1).map((n, i) => `<option value="${i + 1}" ${Number(pribadiState.bulan) === i + 1 ? 'selected' : ''}>${n}</option>`).join('');
    const tahunOpts = `<option value="ALL" ${pribadiState.tahun === 'ALL' ? 'selected' : ''}>Semua Tahun</option>` +
      d.periode.daftarTahun.map(y => `<option value="${y}" ${Number(pribadiState.tahun) === y ? 'selected' : ''}>${y}</option>`).join('');
    const rekOpts = `<option value="ALL">Semua Rekening Bagian Ini</option>` +
      activeRekList.map(r => `<option value="${esc(r.rekening)}" ${pribadiState.rekening.toLowerCase() === r.rekening.toLowerCase() ? 'selected' : ''}>${esc(r.rekening)}</option>`).join('');

    const periodeLabel = pribadiState.tahun === 'ALL'
      ? 'Seluruh Waktu'
      : (pribadiState.bulan === 'ALL' ? `Tahun ${pribadiState.tahun}` : `${NAMA_BULAN[Number(pribadiState.bulan)]} ${pribadiState.tahun}`);

    const billCard = (key, title, amount, icon) => {
      const paid = amount > 0;
      return `
        <div class="bill-card ${paid ? 'paid' : 'unpaid'}">
          <div class="bill-card-top">
            <span style="display:inline-flex;align-items:center;gap:6px;font-weight:700;font-size:0.83rem;">
              <i data-lucide="${icon}" style="width:15px;height:15px;color:${paid ? 'var(--sage)' : 'var(--maroon)'};"></i>
              ${esc(title)}
            </span>
            <span class="badge-pill ${paid ? 'sage' : 'butter'}">${paid ? 'Sudah Bayar' : 'Belum Tercatat'}</span>
          </div>
          <div class="font-bold sensitive-value" style="font-size:1.05rem;color:${paid ? 'var(--sage)' : 'var(--text-muted)'};">
            ${paid ? fmt(amount) : 'Rp 0'}
          </div>
          <div>
            <button type="button" class="btn-chip ${paid ? 'sage' : 'maroon'}" data-prb-bill="${key}">
              <i data-lucide="plus"></i><span>${paid ? 'Tambah Bayar' : 'Catat Bayar ' + title}</span>
            </button>
          </div>
        </div>
      `;
    };

    const topSectionHtml = isTitipanTab ? `
      <div class="kpi-grid-3">
        <div class="kpi-card maroon">
          <div class="kpi-top"><span class="kpi-label">Wajib Mengendap BCA (Titipan)</span><span class="badge-pill maroon">Terkunci</span></div>
          <div class="kpi-num sensitive-value">${fmt(bca.wajibMengendap)}</div>
          <div class="kpi-sub">Kakung ${fmt(bca.kakung)} + Ibu ${fmt(bca.ibuDariKakung)} + Mutasi ${fmt(bca.mutasiTransaksi)}</div>
        </div>
        <div class="kpi-card sage">
          <div class="kpi-top"><span class="kpi-label">Seabank Intan (Dana Darurat)</span><span class="badge-pill sage">Mengendap</span></div>
          <div class="kpi-num sensitive-value">${fmt(hl.saldoSeabankIntan)}</div>
          <div class="kpi-sub">Tabungan mengendap / dana darurat terpisah</div>
        </div>
        <div class="kpi-card butter">
          <div class="kpi-top"><span class="kpi-label">Tabungan Lebaran (Rek. Lain BPR)</span><span class="badge-pill butter">2&times;250rb/bln</span></div>
          <div class="kpi-num sensitive-value">${fmt(hl.saldoTabunganLebaran)}</div>
          <div class="kpi-sub">Akumulasi setoran tabungan lebaran dari gaji BPR</div>
        </div>
      </div>

      <div class="clay-card" style="margin-bottom:14px;">
        <div class="section-head">
          <div>
            <h3 class="section-title">Rincian Rekening BCA (Titipan vs Dana Bebas)</h3>
            <p class="section-sub">Setiap penarikan atau biaya admin/transfer uang titipan dicatat di kategori <code>Titipan BCA</code></p>
          </div>
          <div class="controls-row">
            <button type="button" id="btnTitipanIn" class="btn-chip sage"><i data-lucide="plus"></i> Titipan BCA Masuk</button>
            <button type="button" id="btnTitipanOut" class="btn-chip terracotta"><i data-lucide="minus"></i> Ambil / Biaya Titipan BCA</button>
            <button type="button" id="btnDaruratIn" class="btn-chip maroon"><i data-lucide="piggy-bank"></i> + Nabung Darurat</button>
          </div>
        </div>
        <div class="bca-lock-bar" style="margin-top:0;">
          <span>Saldo BCA Real: <strong class="sensitive-value">${fmt(bca.saldoBcaTotal)}</strong> &bull; Wajib Mengendap: <strong class="text-maroon sensitive-value">${fmt(bca.wajibMengendap)}</strong></span>
          <span>Dana Bebas di BCA: <strong class="${bca.danaBebasBca >= 0 ? 'text-sage' : 'text-terracotta'} sensitive-value">${fmt(bca.danaBebasBca)}</strong></span>
        </div>
      </div>
    ` : `
      <div class="transit-banner" style="background:linear-gradient(135deg, #475D6E 0%, #2F404E 100%);">
        <div class="transit-info">
          <h3>Alur Gaji Bulanan (Bank BPR &rarr; Tabungan Lebaran &rarr; Seabank)</h3>
          <p>Gaji bersih Rp 2.388.323 (pot. JKK/JKM) &rarr; Admin BPR Rp 2.000 &rarr; Setor Tab. Lebaran 2&times;250rb &rarr; Kirim ke Seabank Rp 1.886.356 (Endap Rp 30.000).</p>
        </div>
        <div class="controls-row">
          <button type="button" id="btnCatatGajiPaket" class="btn-pill butter">
            <i data-lucide="banknote"></i>
            <span>Catat Gaji Bulanan (1-Klik)</span>
          </button>
          <button type="button" id="btnTransferPribadi" class="btn-pill">
            <i data-lucide="arrow-right-left"></i>
            <span>Pindah / Tarik Tunai</span>
          </button>
        </div>
      </div>

      <div class="kpi-grid-4">
        <div class="kpi-card maroon">
          <div class="kpi-top"><span class="kpi-label">Bank BPR (Gaji)</span><span class="badge-pill maroon">Endap 30rb</span></div>
          <div class="kpi-num sensitive-value">${fmt(hl.saldoBankBpr)}</div>
          <div class="kpi-sub">Pintu masuk gaji &amp; potongan lebaran</div>
        </div>
        <div class="kpi-card sage">
          <div class="kpi-top"><span class="kpi-label">Seabank (Bulanan)</span><span class="badge-pill sage">Aktif</span></div>
          <div class="kpi-num sensitive-value">${fmt(hl.saldoSeabank)}</div>
          <div class="kpi-sub">Sisa untuk listrik, paylater, wifi &amp; bulanan</div>
        </div>
        <div class="kpi-card butter">
          <div class="kpi-top"><span class="kpi-label">BSI Geri &amp; Tunai</span><span class="badge-pill butter">Cash</span></div>
          <div class="kpi-num sensitive-value">${fmt((hl.saldoBsiGeri || 0) + (hl.saldoTunai || 0))}</div>
          <div class="kpi-sub">BSI Geri ${fmt(hl.saldoBsiGeri)} &bull; Tunai ${fmt(hl.saldoTunai)}</div>
        </div>
        <div class="kpi-card terracotta">
          <div class="kpi-top"><span class="kpi-label">Bank Jatim</span><span class="badge-pill terracotta">Honor/Usaha</span></div>
          <div class="kpi-num sensitive-value">${fmt(hl.saldoBankJatim)}</div>
          <div class="kpi-sub">Honor &amp; usaha fleksibel luar Kookie</div>
        </div>
      </div>

      <div class="clay-card" style="margin-bottom:14px;">
        <div class="section-head">
          <div>
            <h3 class="section-title">Tagihan Wajib Bulanan (${esc(periodeLabel)})</h3>
            <p class="section-sub">Otomatis mendeteksi catatan Listrik, PayLater &amp; WiFi pada kategori <code>Arus Luar Bisnis</code></p>
          </div>
          <div class="controls-row">
            <button type="button" id="btnAddHonorJatim" class="btn-chip sage"><i data-lucide="plus"></i> Honor / Usaha Lain (Jatim)</button>
            <button type="button" id="btnAddKeluarPribadi" class="btn-chip terracotta"><i data-lucide="minus-circle"></i> Belanja / Keperluan Bulanan</button>
          </div>
        </div>
        <div class="bill-grid-3">
          ${billCard('listrik', 'Listrik / PLN', bills.listrik, 'zap')}
          ${billCard('paylater', 'PayLater', bills.paylater, 'credit-card')}
          ${billCard('wifi', 'WiFi / Internet', bills.wifi, 'wifi')}
        </div>
      </div>
    `;

    container.innerHTML = `
      <div class="section-bar">
        <div>
          <div class="dash-greeting">Kas Pribadi, Gaji &amp; Titipan</div>
          <p class="dash-meta">Terisolasi 100% dari Omzet &amp; Laba Kookie Store maupun Hak Bersih Ibu Intan &bull; Periode: <b>${esc(periodeLabel)}</b></p>
        </div>
        <div class="controls-row">
          <div class="subtab-pills">
            <button type="button" class="subtab-btn ${!isTitipanTab ? 'active' : ''}" data-prb-tab="gaji">
              <i data-lucide="wallet"></i><span>Gaji, Bulanan &amp; Usaha Lain</span>
            </button>
            <button type="button" class="subtab-btn ${isTitipanTab ? 'active' : ''}" data-prb-tab="titipan">
              <i data-lucide="shield-check"></i><span>Titipan BCA &amp; Dana Darurat</span>
            </button>
          </div>
          <button type="button" id="btnPrbExport" class="btn-pill">
            <i data-lucide="download"></i><span>CSV</span>
          </button>
        </div>
      </div>

      ${topSectionHtml}

      <div class="clay-card" style="margin-bottom:14px;">
        <div class="section-head">
          <div>
            <h3 class="section-title">${isTitipanTab ? 'Posisi Saldo Brankas Titipan &amp; Tabungan' : 'Posisi Saldo Rekening Pribadi &amp; Usaha Lain'}</h3>
            <p class="section-sub">Klik baris rekening untuk langsung menyaring mutasi di bawah</p>
          </div>
          <button type="button" class="btn-chip" id="btnPrbSaldoSettings"><i data-lucide="sliders-horizontal"></i> Atur Saldo Awal</button>
        </div>
        <div class="table-scroll">
          <table class="clay-table dense">
            <thead>
              <tr>
                <th>Rekening</th>
                <th class="num">Saldo Awal</th>
                <th class="num">Masuk (${esc(periodeLabel)})</th>
                <th class="num">Keluar (${esc(periodeLabel)})</th>
                <th class="num">Saldo Akhir Real</th>
              </tr>
            </thead>
            <tbody id="prbSaldoBody">
              ${activeRekList.map(r => `
                <tr class="tx-clickable ${r.rekening.toLowerCase() === 'bca' ? 'highlight-bca' : ''} ${pribadiState.rekening.toLowerCase() === r.rekening.toLowerCase() ? 'row-selected' : ''}" data-prb-pick-rek="${esc(r.rekening)}">
                  <td class="font-bold">${esc(r.rekening)}${rekBadgeForPribadi(r.rekening)}</td>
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

      <div class="clay-card">
        <div class="section-head">
          <div>
            <h3 class="section-title">Mutasi ${isTitipanTab ? 'Titipan BCA &amp; Dana Darurat' : 'Kas Pribadi, Gaji &amp; Usaha Lain'} (${mutasiList.length.toLocaleString('id-ID')} baris)</h3>
            <p class="section-sub">Format tanggal DD-MM-YYYY &bull; Klik baris untuk lihat Rundown / Edit</p>
          </div>
        </div>
        <div class="filter-bar">
          <div class="search-wrap">
            <i data-lucide="search"></i>
            <input id="prbSearch" type="text" value="${esc(pribadiState.search)}" placeholder="Cari kode, keterangan, gaji, listrik, paylater, wifi, honor..." />
          </div>
          <select id="prbBulan" class="clay-select">${bulanOpts}</select>
          <select id="prbTahun" class="clay-select">${tahunOpts}</select>
          <select id="prbRek" class="clay-select">${rekOpts}</select>
          ${(pribadiState.rekening !== 'ALL' || qSearch || pribadiState.sortCol !== 'tanggal' || pribadiState.sortDir !== 'desc')
            ? `<button type="button" id="prbReset" class="btn-chip terracotta"><i data-lucide="rotate-ccw"></i> Reset</button>`
            : ''}
        </div>
        <div class="table-scroll">
          <table class="clay-table dense" id="prbMutasiTable">
            <thead>
              <tr>
                ${KookieApp.sortTh('Tanggal', 'tanggal', pribadiState.sortCol, pribadiState.sortDir)}
                ${KookieApp.sortTh('Kode', 'kode', pribadiState.sortCol, pribadiState.sortDir)}
                ${KookieApp.sortTh('Kategori', 'kategori', pribadiState.sortCol, pribadiState.sortDir)}
                ${KookieApp.sortTh('Uraian / Pihak', 'pihak', pribadiState.sortCol, pribadiState.sortDir)}
                ${KookieApp.sortTh('Rekening', 'rekening', pribadiState.sortCol, pribadiState.sortDir)}
                ${KookieApp.sortTh('Masuk', 'masuk', pribadiState.sortCol, pribadiState.sortDir, 'num')}
                ${KookieApp.sortTh('Keluar', 'keluar', pribadiState.sortCol, pribadiState.sortDir, 'num')}
                <th>Catatan</th>
              </tr>
            </thead>
            <tbody id="prbMutasiBody">
              ${visibleTxs.map(t => {
                const kl = String(t.kategori_transaksi || '').toLowerCase();
                const bCls = kl === 'titipan bca' ? 'maroon' : (kl === 'transfer antar kas' ? 'butter' : (t.arus_kas === 'Masuk' ? 'sage' : 'terracotta'));
                return `
                  <tr class="tx-clickable" data-open-rd="${t.id}" title="Klik untuk lihat Rundown">
                    <td>${esc(fDate(t.tanggal))}</td>
                    <td class="font-bold">${esc(t.kode)}</td>
                    <td><span class="badge-pill ${bCls}">${esc(t.kategori_transaksi)}</span></td>
                    <td class="font-bold">${esc(t.nama_pihak || '-')}</td>
                    <td>${esc(t.metode_bayar)}</td>
                    <td class="num text-sage font-bold sensitive-value">${t.arus_kas === 'Masuk' ? fmt(t.nominal) : '-'}</td>
                    <td class="num text-terracotta font-bold sensitive-value">${t.arus_kas === 'Keluar' ? fmt(t.nominal) : '-'}</td>
                    <td class="muted">${esc(t.catatan || '-')}</td>
                  </tr>
                `;
              }).join('') || '<tr><td colspan="8" class="empty-cell">Belum ada mutasi pada periode dan filter ini.</td></tr>'}
            </tbody>
          </table>
        </div>

        ${mutasiList.length > pribadiState.pageSize ? `
          <div class="pagination-bar">
            <span class="muted">
              ${pribadiState.showAll
                ? `Menampilkan seluruh <b>${mutasiList.length.toLocaleString('id-ID')}</b> baris`
                : `Halaman <b>${pribadiState.page}</b> dari <b>${totalPages}</b>`}
            </span>
            <div class="controls-row">
              ${!pribadiState.showAll ? `
                <button type="button" class="btn-pill" id="prbPrev" ${pribadiState.page <= 1 ? 'disabled' : ''}>&larr; Sebelumnya</button>
                <button type="button" class="btn-pill" id="prbNext" ${pribadiState.page >= totalPages ? 'disabled' : ''}>Berikutnya &rarr;</button>
              ` : ''}
              <button type="button" class="btn-pill" id="prbToggleAll">
                ${pribadiState.showAll ? 'Mode Per Halaman (50)' : `Tampilkan Semua (${mutasiList.length})`}
              </button>
            </div>
          </div>
        ` : ''}
      </div>
    `;

    container.querySelectorAll('[data-prb-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        pribadiState.subTab = btn.dataset.prbTab;
        pribadiState.rekening = 'ALL';
        pribadiState.page = 1;
        renderKasPribadi();
      });
    });

    const btnGaji = document.getElementById('btnCatatGajiPaket');
    if (btnGaji) btnGaji.addEventListener('click', openGajiBulananModal);

    const btnTrf = document.getElementById('btnTransferPribadi');
    if (btnTrf) btnTrf.addEventListener('click', openTransferPribadiModal);

    const btnTitIn = document.getElementById('btnTitipanIn');
    if (btnTitIn) btnTitIn.addEventListener('click', () => window.KookieTx && window.KookieTx.openCreate({
      kategori_transaksi: 'Titipan BCA', arus_kas: 'Masuk', metode_bayar: 'BCA', nama_pihak: 'Titipan BCA Masuk'
    }));

    const btnTitOut = document.getElementById('btnTitipanOut');
    if (btnTitOut) btnTitOut.addEventListener('click', () => window.KookieTx && window.KookieTx.openCreate({
      kategori_transaksi: 'Titipan BCA', arus_kas: 'Keluar', metode_bayar: 'BCA', nama_pihak: 'Ambil / Biaya Titipan BCA'
    }));

    const btnDarIn = document.getElementById('btnDaruratIn');
    if (btnDarIn) btnDarIn.addEventListener('click', () => openTransferPribadiModal({ ke: 'Seabank Intan', catatan: 'Setor Tabungan Darurat ke Seabank Intan' }));

    const btnHonor = document.getElementById('btnAddHonorJatim');
    if (btnHonor) btnHonor.addEventListener('click', () => window.KookieTx && window.KookieTx.openCreate({
      kategori_transaksi: 'Arus Luar Bisnis', arus_kas: 'Masuk', metode_bayar: 'Bank Jatim', nama_pihak: 'Honor / Usaha Luar Kookie'
    }));

    const btnKeluar = document.getElementById('btnAddKeluarPribadi');
    if (btnKeluar) btnKeluar.addEventListener('click', () => window.KookieTx && window.KookieTx.openCreate({
      kategori_transaksi: 'Arus Luar Bisnis', arus_kas: 'Keluar', metode_bayar: 'Seabank', nama_pihak: 'Keperluan Bulanan'
    }));

    container.querySelectorAll('[data-prb-bill]').forEach(btn => {
      btn.addEventListener('click', () => {
        const mapBill = {
          listrik: { nama: 'Bayar Listrik Bulanan', cat: 'Tagihan wajib bulanan (Listrik)' },
          paylater: { nama: 'Bayar PayLater Bulanan', cat: 'Tagihan wajib bulanan (PayLater)' },
          wifi: { nama: 'Bayar WiFi Bulanan', cat: 'Tagihan wajib bulanan (WiFi)' }
        };
        const b = mapBill[btn.dataset.prbBill] || { nama: 'Tagihan Wajib', cat: '' };
        window.KookieTx && window.KookieTx.openCreate({
          kategori_transaksi: 'Arus Luar Bisnis',
          arus_kas: 'Keluar',
          metode_bayar: 'Seabank',
          nama_pihak: b.nama,
          catatan: b.cat
        });
      });
    });

    const btnSet = document.getElementById('btnPrbSaldoSettings');
    if (btnSet) btnSet.addEventListener('click', () => KookieApp.switchTab('pengaturan'));

    document.getElementById('btnPrbExport').addEventListener('click', () => {
      KookieApp.downloadCsv(
        `Kas_Pribadi_${pribadiState.subTab}_${KookieApp.todayISO()}.csv`,
        ['Tanggal', 'Kode', 'Kategori', 'Uraian', 'Rekening', 'Arus', 'Nominal', 'Catatan'],
        mutasiList.map(t => [fDate(t.tanggal), t.kode, t.kategori_transaksi, t.nama_pihak, t.metode_bayar, t.arus_kas, t.nominal, t.catatan])
      );
    });

    document.getElementById('prbBulan').addEventListener('change', (e) => { pribadiState.bulan = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value); pribadiState.page = 1; renderKasPribadi(); });
    document.getElementById('prbTahun').addEventListener('change', (e) => { pribadiState.tahun = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value); pribadiState.page = 1; renderKasPribadi(); });
    document.getElementById('prbRek').addEventListener('change', (e) => { pribadiState.rekening = e.target.value; pribadiState.page = 1; renderKasPribadi(); });

    let tmr;
    document.getElementById('prbSearch').addEventListener('input', (e) => {
      clearTimeout(tmr);
      const val = e.target.value;
      tmr = setTimeout(() => {
        pribadiState.search = val;
        pribadiState.page = 1;
        KookieApp.preserveFocusRender('prbSearch', renderKasPribadi);
      }, 220);
    });

    const prbReset = document.getElementById('prbReset');
    if (prbReset) {
      prbReset.addEventListener('click', () => {
        pribadiState.rekening = 'ALL';
        pribadiState.search = '';
        pribadiState.sortCol = 'tanggal';
        pribadiState.sortDir = 'desc';
        pribadiState.page = 1;
        renderKasPribadi();
      });
    }

    const prbPrev = document.getElementById('prbPrev');
    const prbNext = document.getElementById('prbNext');
    const prbToggleAll = document.getElementById('prbToggleAll');
    if (prbPrev) prbPrev.addEventListener('click', () => { if (pribadiState.page > 1) { pribadiState.page--; renderKasPribadi(); } });
    if (prbNext) prbNext.addEventListener('click', () => { if (pribadiState.page < totalPages) { pribadiState.page++; renderKasPribadi(); } });
    if (prbToggleAll) prbToggleAll.addEventListener('click', () => { pribadiState.showAll = !pribadiState.showAll; pribadiState.page = 1; renderKasPribadi(); });

    const saldoBody = document.getElementById('prbSaldoBody');
    if (saldoBody) {
      saldoBody.addEventListener('click', (e) => {
        const tr = e.target.closest('tr[data-prb-pick-rek]');
        if (!tr) return;
        const picked = tr.dataset.prbPickRek;
        pribadiState.rekening = pribadiState.rekening.toLowerCase() === picked.toLowerCase() ? 'ALL' : picked;
        pribadiState.page = 1;
        renderKasPribadi();
      });
    }

    const tbl = document.getElementById('prbMutasiTable');
    if (tbl) {
      tbl.querySelector('thead').addEventListener('click', (e) => {
        const th = e.target.closest('th[data-sort-col]');
        if (!th) return;
        const col = th.dataset.sortCol;
        KookieApp.toggleSort(pribadiState, col, (col === 'tanggal' || col === 'masuk' || col === 'keluar') ? 'desc' : 'asc');
        pribadiState.page = 1;
        renderKasPribadi();
      });
    }

    const body = document.getElementById('prbMutasiBody');
    if (body) {
      body.addEventListener('click', (e) => {
        if (e.target.closest('button, a')) return;
        const tr = e.target.closest('tr[data-open-rd]');
        if (tr && window.KookieFlow) window.KookieFlow.openRundownDrawer(Number(tr.dataset.openRd));
      });
    }

    if (window.lucide) lucide.createIcons();
  }

  function openGajiBulananModal() {
    const fmt = KookieApp.formatRupiah;
    const d = KookieApp.computeAnalytics({ tahun: 'ALL', bulan: 'ALL' });
    const saldoBprNow = (d.highlights && d.highlights.saldoBankBpr) || 0;
    const today = KookieApp.todayISO();

    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="gajiBackdrop">
        <div class="modal-card">
          <div class="modal-head">
            <h3>Catat Paket Gaji Bulanan (Bank BPR &rarr; Seabank)</h3>
            <button type="button" class="icon-btn" id="btnCloseGaji"><i data-lucide="x"></i></button>
          </div>

          <div class="mode-banner">
            Saldo <b>Bank BPR</b> saat ini: <strong class="sensitive-value">${fmt(saldoBprNow)}</strong>.<br/>
            Seluruh baris dicatat sebagai <code>Arus Luar Bisnis</code> &amp; <code>Transfer Antar Kas</code> sehingga <b>tidak menyentuh Omzet/Laba Kookie Store maupun Kas Ibu</b>.
          </div>

          <form id="formGajiPaket">
            <div class="form-grid-2" style="margin-bottom:10px;">
              <div class="field-group">
                <label for="gjTgl">Tanggal Gajian</label>
                <input id="gjTgl" type="date" value="${today}" required />
              </div>
              <div class="field-group">
                <label for="gjNet">1. Gaji Bersih Masuk Bank BPR (Pot. JKK/JKM)</label>
                <input id="gjNet" type="number" min="0" step="1" value="2388323" required />
              </div>
            </div>

            <div class="form-grid-3" style="margin-bottom:10px;">
              <div class="field-group">
                <label for="gjBunga">Penyesuaian / Bunga BPR (Rp)</label>
                <input id="gjBunga" type="number" min="0" step="1" value="33" />
              </div>
              <div class="field-group">
                <label for="gjAdmin">2. Biaya Admin Bank BPR (Rp)</label>
                <input id="gjAdmin" type="number" min="0" step="1" value="2000" />
              </div>
              <div class="field-group">
                <label for="gjLebaran">3. Tabungan Lebaran (2&times;250rb)</label>
                <input id="gjLebaran" type="number" min="0" step="1" value="500000" />
              </div>
            </div>

            <div class="form-grid-2" style="margin-bottom:10px;">
              <div class="field-group">
                <label for="gjKeSeabank">4. Kirim Gaji ke Seabank (Rp)</label>
                <input id="gjKeSeabank" type="number" min="0" step="1" value="1886356" />
              </div>
              <div class="field-group">
                <label for="gjCatatan">Catatan Periode</label>
                <input id="gjCatatan" type="text" value="Gaji kantoran (kotor 2.414.000 pot. JKK/JKM)" />
              </div>
            </div>

            <label class="checkbox-row" style="margin-bottom:10px;padding:8px 10px;border-radius:10px;background:var(--bg-soft);font-size:0.78rem;">
              <input id="gjTrackLebaran" type="checkbox" checked />
              <span>Lacak akumulasi setoran Tabungan Lebaran ke rekening terpisah <b>Tabungan Lebaran (BPR)</b></span>
            </label>

            <div id="gjPreview" class="bca-lock-bar" style="margin-top:0;margin-bottom:10px;"></div>

            <div class="modal-foot">
              <button type="button" class="btn-pill" id="btnCancelGaji">Batal</button>
              <button type="submit" id="btnSaveGaji" class="btn-primary">
                <i data-lucide="banknote"></i><span>Simpan Paket Gaji Sekarang</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    `;

    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnCloseGaji').addEventListener('click', close);
    document.getElementById('btnCancelGaji').addEventListener('click', close);
    document.getElementById('gajiBackdrop').addEventListener('click', (e) => { if (e.target.id === 'gajiBackdrop') KookieApp.nudgeModal('gajiBackdrop'); });

    const inpNet = document.getElementById('gjNet');
    const inpBunga = document.getElementById('gjBunga');
    const inpAdmin = document.getElementById('gjAdmin');
    const inpLeb = document.getElementById('gjLebaran');
    const inpSea = document.getElementById('gjKeSeabank');
    const prevEl = document.getElementById('gjPreview');

    const updatePreview = () => {
      const net = Number(inpNet.value) || 0;
      const bunga = Number(inpBunga.value) || 0;
      const adm = Number(inpAdmin.value) || 0;
      const leb = Number(inpLeb.value) || 0;
      const sea = Number(inpSea.value) || 0;
      const afterGaji = saldoBprNow + net + bunga - adm;
      const sisaBpr = afterGaji - leb - sea;
      prevEl.innerHTML = `
        <span>Saldo BPR setelah gaji &minus; admin: <strong>${fmt(afterGaji)}</strong></span>
        <span>Estimasi sisa mengendap di BPR: <strong class="${sisaBpr < 0 ? 'text-terracotta' : 'text-sage'}">${fmt(sisaBpr)}</strong></span>
      `;
    };
    [inpNet, inpBunga, inpAdmin, inpLeb, inpSea].forEach(el => el.addEventListener('input', updatePreview));
    updatePreview();

    document.getElementById('formGajiPaket').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('btnSaveGaji');
      btn.disabled = true;
      btn.textContent = 'Menyimpan paket gaji...';

      const tgl = document.getElementById('gjTgl').value;
      const net = Math.round(Number(inpNet.value) || 0);
      const bunga = Math.round(Number(inpBunga.value) || 0);
      const adm = Math.round(Number(inpAdmin.value) || 0);
      const leb = Math.round(Number(inpLeb.value) || 0);
      const sea = Math.round(Number(inpSea.value) || 0);
      const cat = document.getElementById('gjCatatan').value.trim();
      const trackLeb = document.getElementById('gjTrackLebaran').checked;

      const baseNon = KookieApp.generateNextKode('Arus Luar Bisnis');
      let nonNum = parseInt(baseNon.split('-')[1], 10) || 1;
      const nextNon = () => 'NON-' + String(nonNum++).padStart(4, '0');

      const baseTrf = KookieApp.generateNextKode('Transfer Antar Kas');
      let trfNum = parseInt(baseTrf.split('-')[1], 10) || 1;
      const nextTrf = () => 'TRF-' + String(trfNum++).padStart(4, '0');

      const mkRow = (kode, kat, pihak, nom, arus, metode, note) => ({
        kode, tanggal: tgl, kategori_transaksi: kat, nama_pihak: pihak, no_wa: '',
        nama_produk: '-', jenis_akun: '-', durasi: '-', email_akun: '', password: '',
        profile: '-', pin: '-', nominal: nom, arus_kas: arus, metode_bayar: metode,
        tgl_expired: null, catatan: note
      });

      const rows = [];
      if (net + bunga > 0) {
        rows.push(mkRow(nextNon(), 'Arus Luar Bisnis', 'Gaji Bersih Bulanan (Bank BPR)', net + bunga, 'Masuk', 'Bank BPR', cat + (bunga > 0 ? ` (+bunga/selisih ${bunga})` : '')));
      }
      if (adm > 0) {
        rows.push(mkRow(nextNon(), 'Arus Luar Bisnis', 'Biaya Admin Bank BPR', adm, 'Keluar', 'Bank BPR', 'Admin bulanan rekening BPR'));
      }
      if (leb > 0) {
        if (trackLeb) {
          const k = nextTrf();
          rows.push(mkRow(k + '-OUT', 'Transfer Antar Kas', 'Setor Tabungan Lebaran (2×250rb)', leb, 'Keluar', 'Bank BPR', 'Setor ke rekening lain di BPR (Tabungan Lebaran)'));
          rows.push(mkRow(k + '-IN', 'Transfer Antar Kas', 'Terima Setoran Tabungan Lebaran', leb, 'Masuk', 'Tabungan Lebaran (BPR)', 'Dari Bank BPR (2×250rb)'));
        } else {
          rows.push(mkRow(nextNon(), 'Arus Luar Bisnis', 'Setor Tabungan Lebaran (2×250rb)', leb, 'Keluar', 'Bank BPR', 'Setor ke rekening lain di BPR'));
        }
      }
      if (sea > 0) {
        const k = nextTrf();
        rows.push(mkRow(k + '-OUT', 'Transfer Antar Kas', 'Kirim Gaji ke Seabank', sea, 'Keluar', 'Bank BPR', 'Transfer gaji bulanan ke Seabank'));
        rows.push(mkRow(k + '-IN', 'Transfer Antar Kas', 'Terima Gaji dari Bank BPR', sea, 'Masuk', 'Seabank', 'Dana operasional bulanan (Listrik, PayLater, WiFi & harian)'));
      }

      if (!rows.length) {
        KookieApp.showToast('Tidak ada nominal untuk disimpan.');
        btn.disabled = false;
        btn.textContent = 'Simpan Paket Gaji Sekarang';
        return;
      }

      try {
        KookieApp.state.pauseRealtime = true;
        const { error } = await KookieApp.sb.from('transaksi').insert(rows);
        if (error) throw error;
        close();
        if (typeof KookieApp.celebratePetals === 'function') KookieApp.celebratePetals();
        KookieApp.showToast(`Paket gaji (${rows.length} baris) tersimpan rapi ke BPR & Seabank!`);
        await KookieApp.syncAllData(true);
      } catch (err) {
        KookieApp.showToast('Gagal menyimpan paket gaji: ' + err.message);
        btn.disabled = false;
        btn.textContent = 'Simpan Paket Gaji Sekarang';
      } finally {
        KookieApp.state.pauseRealtime = false;
      }
    });

    KookieApp.bindDatePreviews(root);
    if (window.lucide) lucide.createIcons();
  }

  function openTransferPribadiModal(prefill = {}) {
    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;
    const d = KookieApp.computeAnalytics({ tahun: 'ALL', bulan: 'ALL' });
    const reks = (d.posisiKas || []).filter(r => !r.isTransit);
    const defDari = prefill.dari || 'Seabank';
    const defKe = prefill.ke || 'BSI Geri';
    const defCat = prefill.catatan || 'Pindah dana / tarik tunai uang bulanan';

    const opts = (sel) => reks.map(r =>
      `<option value="${esc(r.rekening)}" ${r.rekening === sel ? 'selected' : ''}>${esc(r.rekening)} (${fmt(r.saldoAkhir)})</option>`
    ).join('');

    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="trfPrbBackdrop">
        <div class="modal-card sm">
          <div class="modal-head">
            <h3>Transfer Antar Rekening / Tarik Tunai</h3>
            <button type="button" class="icon-btn" id="btnCloseTrfPrb"><i data-lucide="x"></i></button>
          </div>
          <div class="mode-banner">
            Tercatat sebagai <code>Transfer Antar Kas</code> — memindahkan saldo antar bank/tunai tanpa terhitung sebagai pengeluaran ganda.
          </div>
          <form id="formTrfPrb">
            <div class="field-group" style="margin-bottom:10px;">
              <label for="tpTgl">Tanggal</label>
              <input id="tpTgl" type="date" value="${KookieApp.todayISO()}" required />
            </div>
            <div class="field-group" style="margin-bottom:10px;">
              <label for="tpDari">Dari Rekening</label>
              <select id="tpDari" required>${opts(defDari)}</select>
            </div>
            <div class="field-group" style="margin-bottom:10px;">
              <label for="tpKe">Ke Rekening / Tunai</label>
              <select id="tpKe" required>${opts(defKe)}</select>
            </div>
            <div class="field-group" style="margin-bottom:10px;">
              <label for="tpNom">Nominal (Rp)</label>
              <input id="tpNom" type="number" min="1" step="1" placeholder="Mis. 500000" required />
            </div>
            <div class="field-group">
              <label for="tpCat">Catatan</label>
              <input id="tpCat" type="text" value="${esc(defCat)}" />
            </div>
            <div class="modal-foot">
              <button type="button" class="btn-pill" id="btnCancelTrfPrb">Batal</button>
              <button type="submit" id="btnSaveTrfPrb" class="btn-primary">
                <i data-lucide="arrow-right-left"></i><span>Proses Transfer</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    `;

    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnCloseTrfPrb').addEventListener('click', close);
    document.getElementById('btnCancelTrfPrb').addEventListener('click', close);
    document.getElementById('trfPrbBackdrop').addEventListener('click', (e) => { if (e.target.id === 'trfPrbBackdrop') KookieApp.nudgeModal('trfPrbBackdrop'); });

    document.getElementById('formTrfPrb').addEventListener('submit', async (e) => {
      e.preventDefault();
      const tgl = document.getElementById('tpTgl').value;
      const dari = document.getElementById('tpDari').value;
      const ke = document.getElementById('tpKe').value;
      const nom = Math.round(Number(document.getElementById('tpNom').value) || 0);
      const cat = document.getElementById('tpCat').value.trim();

      if (dari === ke) {
        KookieApp.showToast('Rekening asal dan tujuan tidak boleh sama.');
        return;
      }
      const btn = document.getElementById('btnSaveTrfPrb');
      btn.disabled = true;
      btn.textContent = 'Memproses...';

      const baseKode = KookieApp.generateNextKode('Transfer Antar Kas');
      const rows = [
        {
          kode: baseKode + '-OUT', tanggal: tgl, kategori_transaksi: 'Transfer Antar Kas',
          nama_pihak: `Transfer ke ${ke}`, no_wa: '', nama_produk: '-', jenis_akun: '-', durasi: '-',
          email_akun: '', password: '', profile: '-', pin: '-', nominal: nom, arus_kas: 'Keluar',
          metode_bayar: dari, tgl_expired: null, catatan: cat
        },
        {
          kode: baseKode + '-IN', tanggal: tgl, kategori_transaksi: 'Transfer Antar Kas',
          nama_pihak: `Terima dari ${dari}`, no_wa: '', nama_produk: '-', jenis_akun: '-', durasi: '-',
          email_akun: '', password: '', profile: '-', pin: '-', nominal: nom, arus_kas: 'Masuk',
          metode_bayar: ke, tgl_expired: null, catatan: cat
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
        KookieApp.showToast('Gagal transfer: ' + err.message);
        btn.disabled = false;
        btn.textContent = 'Proses Transfer';
      } finally {
        KookieApp.state.pauseRealtime = false;
      }
    });

    KookieApp.bindDatePreviews(root);
    if (window.lucide) lucide.createIcons();
  }

  window.KookiePribadi = {
    openGajiBulananModal,
    openTransferPribadiModal,
    openFiltered(opts = {}) {
      if (opts.subTab) pribadiState.subTab = opts.subTab;
      else if (opts.rekening && KookieApp.isPribadiLockedAccount(opts.rekening)) pribadiState.subTab = 'titipan';
      else if (opts.rekening) pribadiState.subTab = 'gaji';
      if (opts.tahun !== undefined) pribadiState.tahun = opts.tahun;
      if (opts.bulan !== undefined) pribadiState.bulan = opts.bulan;
      pribadiState.rekening = opts.rekening || 'ALL';
      pribadiState.search = opts.search || '';
      pribadiState.page = 1;
      KookieApp.switchTab('kas-pribadi');
    }
  };

  KookieApp.registerModule('kas-pribadi', renderKasPribadi);
})();
