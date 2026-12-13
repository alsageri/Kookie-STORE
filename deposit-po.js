/**
 * KOOKIE STORE HUB v4.4 — MENU DEPOSIT (CUSTOMER & SUPPLIER) & MENUNGGU AKUN (PO)
 * - Sub-Tab 1: Menunggu Akun / PO (Order & Renewal yang sudah bayar/DP tapi Email atau Tgl Expired belum diisi)
 *   + Tombol 1-klik "Kirim / Isi Akun" (otomatis hitung Expired dari Tgl Kirim hari ini tanpa ubah Tgl Transfer!)
 *   + Tombol 1-klik "+ Pelunasan DP" untuk Skenario B (DP sebagian)
 *   + Tombol 1-klik "+ Catat PO / DP Masuk"
 * - Sub-Tab 2: Deposit Customer (Titip Saldo Belanja di Kookie Store)
 *   + Rekap saldo per customer, + Top-Up Deposit, + Pakai Order (Potong Deposit Customer), + Refund/Tarik Deposit
 * - Sub-Tab 3: Deposit Supplier (Sisa Uang Transfer / Saldo Mengendap di Supplier)
 *   + Rekap saldo per supplier, + Transfer Stok + Sisa Deposit (1-Klik!), + Pakai Beli Stok (Potong Deposit Supplier), + Setor / Tarik Kembali
 */

(function () {
  const dpState = {
    subTab: 'po', // 'po' | 'cust' | 'supp'
    search: '',
    onlyPositive: true
  };

  function daysSince(iso) {
    if (!iso) return 0;
    const d = new Date(iso + 'T00:00:00');
    if (isNaN(d.getTime())) return 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.max(0, Math.round((today.getTime() - d.getTime()) / 86400000));
  }

  function renderDepositPo() {
    const container = document.getElementById('view-deposit-po');
    if (!container) return;

    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;
    const fDate = (v) => KookieApp.formatDateID(v);
    const poSum = KookieApp.computePendingPoSummary();
    const depSum = KookieApp.computeDepositSummary();

    const poCount = poSum.count;
    const custPosCount = depSum.customerList.filter(x => x.saldo > 0).length;
    const suppPosCount = depSum.supplierList.filter(x => x.saldo > 0).length;

    let bodyHtml = '';
    if (dpState.subTab === 'po') bodyHtml = buildPoTabHtml(poSum, esc, fmt, fDate);
    else if (dpState.subTab === 'cust') bodyHtml = buildCustDepositTabHtml(depSum, esc, fmt, fDate);
    else bodyHtml = buildSuppDepositTabHtml(depSum, esc, fmt, fDate);

    container.innerHTML = `
      <div class="section-bar">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <div class="dash-greeting">Deposit &amp; Menunggu Akun (PO)</div>
            <span class="seoul-chip">📦 v4.4 Deposit &amp; PO</span>
          </div>
          <p class="dash-meta">
            Menunggu Kirim Akun: <b class="${poCount > 0 ? 'text-terracotta' : 'text-sage'}">${poCount} order</b> &bull;
            Deposit Customer: <b class="text-maroon sensitive-value">${fmt(depSum.totalCustomerSaldo)}</b> (${custPosCount} cust) &bull;
            Deposit di Supplier: <b class="text-sage sensitive-value">${fmt(depSum.totalSupplierSaldo)}</b> (${suppPosCount} supp)
          </p>
        </div>
        <div class="controls-row">
          <button type="button" id="btnDpAddPo" class="btn-primary sm">
            <i data-lucide="clock"></i><span>+ Catat PO / DP</span>
          </button>
          <button type="button" id="btnDpAddCust" class="btn-pill sage">
            <i data-lucide="wallet"></i><span>+ Deposit Customer</span>
          </button>
          <button type="button" id="btnDpAddSuppCombo" class="btn-pill butter">
            <i data-lucide="package-plus"></i><span>+ Stok &amp; Sisa Deposit Supp</span>
          </button>
        </div>
      </div>

      <div class="planner-tabs-wrap">
        <div class="subtab-pills" style="flex-wrap:wrap;">
          <button type="button" class="subtab-btn ${dpState.subTab === 'po' ? 'active' : ''}" data-dp-tab="po">
            <i data-lucide="hourglass"></i><span>Menunggu Akun / PO (${poCount})</span>
          </button>
          <button type="button" class="subtab-btn ${dpState.subTab === 'cust' ? 'active' : ''}" data-dp-tab="cust">
            <i data-lucide="user-check"></i><span>Deposit Customer (${custPosCount})</span>
          </button>
          <button type="button" class="subtab-btn ${dpState.subTab === 'supp' ? 'active' : ''}" data-dp-tab="supp">
            <i data-lucide="truck"></i><span>Deposit Supplier (${suppPosCount})</span>
          </button>
        </div>
      </div>

      <div id="dpTabHost">${bodyHtml}</div>
    `;

    bindDepositPoEvents(container, poSum, depSum);
    if (window.lucide) lucide.createIcons();
    if (typeof KookieApp.scheduleTableScrollSync === 'function') KookieApp.scheduleTableScrollSync();
  }

  // ==================== SUB-TAB 1: MENUNGGU AKUN / PO ====================

  function buildPoTabHtml(poSum, esc, fmt, fDate) {
    const q = String(dpState.search || '').trim().toLowerCase();
    const list = (poSum.items || []).filter(t => {
      if (!q) return true;
      return `${t.kode} ${t.nama_pihak} ${t.no_wa} ${t.nama_produk} ${t.durasi} ${t.catatan}`.toLowerCase().includes(q);
    });

    return `
      <div class="kpi-grid-3">
        <div class="kpi-card ${poSum.count > 0 ? 'terracotta' : 'sage'}">
          <div class="kpi-top"><span class="kpi-label">Order Menunggu Kirim Akun</span><span class="badge-pill ${poSum.count > 0 ? 'terracotta' : 'sage'}">${poSum.count > 0 ? 'Perlu Kirim' : 'Beres'}</span></div>
          <div class="kpi-num">${poSum.count} Order</div>
          <div class="kpi-sub">Order/Renewal dengan Email atau Tgl Expired masih kosong</div>
        </div>
        <div class="kpi-card maroon">
          <div class="kpi-top"><span class="kpi-label">Total Uang PO / DP Masuk</span><span class="badge-pill maroon">Kas Aman</span></div>
          <div class="kpi-num sensitive-value">${fmt(poSum.totalNominal)}</div>
          <div class="kpi-sub">Tanggal kas tetap terkunci di tanggal transfer asli customer</div>
        </div>
        <div class="kpi-card butter">
          <div class="kpi-top"><span class="kpi-label">Alur Beda Tanggal Transfer</span><span class="badge-pill butter">Anti Salah Saldo</span></div>
          <div class="kpi-num" style="font-size:1rem;">Transfer &rarr; Kirim Akun</div>
          <div class="kpi-sub">Klik <b>Kirim / Isi Akun</b> saat ready: Expired otomatis mulai dari hari kirim!</div>
        </div>
      </div>

      <div class="clay-card">
        <div class="section-head">
          <div>
            <h3 class="section-title">Antrean Order Menunggu Akun / Pre-Order (${list.length})</h3>
            <p class="section-sub">Mendukung Skenario A (Bayar Penuh PO) &amp; Skenario B (DP Sebagian &rarr; Pelunasan beda tanggal)</p>
          </div>
          <button type="button" class="btn-chip maroon" id="btnPoCreateInside"><i data-lucide="plus"></i> Catat PO / DP Baru</button>
        </div>

        <div class="filter-bar">
          <div class="search-wrap">
            <i data-lucide="search"></i>
            <input id="dpSearchInp" type="text" value="${esc(dpState.search)}" placeholder="Cari kode, nama customer, WA, produk, atau catatan DP/PO..." />
          </div>
        </div>

        <div class="table-scroll">
          <table class="clay-table dense sticky-actions">
            <thead>
              <tr>
                <th>Kode &amp; Tgl Bayar</th>
                <th>Customer &amp; WA</th>
                <th>Produk &amp; Durasi</th>
                <th>Metode &amp; Nominal</th>
                <th>Catatan</th>
                <th class="num">Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${list.map(t => {
                const waitDays = daysSince(t.tanggal);
                const isPiutang = KookieApp.isPiutangMethod(t.metode_bayar);
                const isDp = /dp\b|kurang/i.test(String(t.catatan || ''));
                const waClean = KookieApp.cleanPhone(t.no_wa);
                return `
                  <tr style="${waitDays >= 2 ? 'background:#FFF7F4;' : ''}">
                    <td>
                      <div class="font-bold">${esc(t.kode)}</div>
                      <div class="muted" style="font-size:0.72rem;">Bayar: <b>${esc(fDate(t.tanggal))}</b> (${waitDays === 0 ? 'Hari ini' : waitDays + 'h lalu'})</div>
                    </td>
                    <td>
                      <div class="font-bold">
                        <button type="button" class="entity-link" data-dp-contact="${esc(t.nama_pihak || '')}" data-dp-wa="${esc(t.no_wa || '')}">${esc(t.nama_pihak || '-')}</button>
                        ${isDp ? ' <span class="badge-pill butter">DP</span>' : ''}
                      </div>
                      <small class="muted">${esc(waClean || '-')}</small>
                    </td>
                    <td>
                      <div class="font-bold">${esc(t.nama_produk || '-')}</div>
                      <small class="muted">${esc(t.jenis_akun || '-')} &bull; ${esc(t.durasi || '-')}</small>
                    </td>
                    <td>
                      <div class="font-bold text-sage sensitive-value">${fmt(t.nominal)}</div>
                      ${isPiutang ? '<span class="badge-pill terracotta">Belum Bayar</span>' : `<small class="muted">${esc(t.metode_bayar || '-')}</small>`}
                    </td>
                    <td>
                      <div class="muted" style="font-size:0.76rem;max-width:240px;">${esc(t.catatan || 'Menunggu kirim akun')}</div>
                    </td>
                    <td class="num" style="white-space:nowrap;">
                      <button type="button" class="btn-chip maroon" data-dp-fulfill="${t.id}" title="Isi Email/Profil/PIN & hitung Expired dari tanggal kirim hari ini"><i data-lucide="send"></i> Kirim / Isi Akun</button>
                      <button type="button" class="btn-chip sage" data-dp-pelunasan="${t.id}" title="Catat tambahan pelunasan DP di tanggal berbeda">+ Pelunasan DP</button>
                      ${waClean ? `<a href="https://wa.me/${esc(waClean)}" target="_blank" rel="noopener" class="btn-chip" title="Chat WA"><i data-lucide="message-circle"></i></a>` : ''}
                      <button type="button" class="btn-chip" data-dp-rd="${t.id}" title="Lihat Rundown"><i data-lucide="git-branch"></i></button>
                      <button type="button" class="btn-chip" data-dp-edit="${t.id}" title="Edit Transaksi"><i data-lucide="pencil"></i></button>
                      <button type="button" class="btn-chip terracotta" data-dp-del="${t.id}" title="Hapus Transaksi"><i data-lucide="trash-2"></i></button>
                    </td>
                  </tr>
                `;
              }).join('') || '<tr><td colspan="6" class="empty-cell">Mantap! Tidak ada order PO yang sedang menunggu pengiriman akun. 🌼</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // ==================== SUB-TAB 2: DEPOSIT CUSTOMER ====================

  function buildCustDepositTabHtml(depSum, esc, fmt, fDate) {
    const q = String(dpState.search || '').trim().toLowerCase();
    const list = (depSum.customerList || []).filter(c => {
      if (dpState.onlyPositive && c.saldo <= 0) return false;
      if (q && !(c.nama + ' ' + c.no_wa).toLowerCase().includes(q)) return false;
      return true;
    });
    const hist = (depSum.customerHistory || []).filter(t => {
      if (!q) return true;
      return `${t.kode} ${t.nama_pihak} ${t.nama_produk} ${t.metode_bayar} ${t.catatan}`.toLowerCase().includes(q);
    });

    return `
      <div class="kpi-grid-3">
        <div class="kpi-card maroon">
          <div class="kpi-top"><span class="kpi-label">Total Saldo Deposit Customer</span><span class="badge-pill maroon">Titipan Belanja</span></div>
          <div class="kpi-num sensitive-value">${fmt(depSum.totalCustomerSaldo)}</div>
          <div class="kpi-sub">Uang customer di kas Kookie yang belum dibelanjakan (belum jadi Omzet)</div>
        </div>
        <div class="kpi-card sage">
          <div class="kpi-top"><span class="kpi-label">Total Sudah Dipakai Belanja</span><span class="badge-pill sage">Jadi Omzet</span></div>
          <div class="kpi-num sensitive-value">${fmt(depSum.totalCustomerUsed)}</div>
          <div class="kpi-sub">Via metode <code>Potong Deposit Customer</code> (otomatis masuk Omzet &amp; BEP)</div>
        </div>
        <div class="kpi-card butter">
          <div class="kpi-top"><span class="kpi-label">Total Top-Up Deposit Masuk</span><span class="badge-pill butter">${depSum.customerList.length} cust</span></div>
          <div class="kpi-num sensitive-value">${fmt(depSum.totalCustomerIn)}</div>
          <div class="kpi-sub">Dikembalikan / ditarik customer: <b class="sensitive-value">${fmt(depSum.totalCustomerOut)}</b></div>
        </div>
      </div>

      <div class="clay-card" style="margin-bottom:14px;">
        <div class="section-head">
          <div>
            <h3 class="section-title">Saldo Deposit per Customer (${list.length})</h3>
            <p class="section-sub">Klik <b>+ Pakai Order</b> untuk memotong saldo deposit customer secara otomatis tanpa dobel kas bank</p>
          </div>
          <button type="button" class="btn-chip maroon" id="btnDpCustTopup"><i data-lucide="plus"></i> Setor Deposit Customer</button>
        </div>

        <div class="filter-bar">
          <div class="search-wrap">
            <i data-lucide="search"></i>
            <input id="dpSearchInp" type="text" value="${esc(dpState.search)}" placeholder="Cari nama customer atau nomor WA..." />
          </div>
          <label class="checkbox-row" style="font-size:0.78rem;white-space:nowrap;">
            <input id="chkDpPositive" type="checkbox" ${dpState.onlyPositive ? 'checked' : ''} />
            <span>Hanya yang masih punya saldo (&gt; Rp 0)</span>
          </label>
        </div>

        <div class="table-scroll">
          <table class="clay-table dense sticky-actions">
            <thead>
              <tr>
                <th>Customer &amp; WA</th>
                <th class="num">Total Setor</th>
                <th class="num">Dipakai Belanja</th>
                <th class="num">Tarik / Refund</th>
                <th class="num">Sisa Deposit</th>
                <th class="num">Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${list.map(c => `
                <tr>
                  <td>
                    <div class="font-bold">
                      <button type="button" class="entity-link" data-dp-contact="${esc(c.nama)}" data-dp-wa="${esc(c.no_wa)}">${esc(c.nama)}</button>
                    </div>
                    <small class="muted">${esc(c.no_wa || '-')}</small>
                  </td>
                  <td class="num text-sage sensitive-value">+${fmt(c.totalIn)}</td>
                  <td class="num text-maroon sensitive-value">-${fmt(c.totalUsed)}</td>
                  <td class="num text-terracotta sensitive-value">${c.totalOut ? '-' + fmt(c.totalOut) : '-'}</td>
                  <td class="num font-bold ${c.saldo > 0 ? 'text-sage' : (c.saldo < 0 ? 'text-terracotta' : 'muted')} sensitive-value" style="font-size:0.92rem;">${fmt(c.saldo)}</td>
                  <td class="num" style="white-space:nowrap;">
                    <button type="button" class="btn-chip maroon" data-dp-use-cust="${esc(c.nama)}" data-dp-wa="${esc(c.no_wa)}"><i data-lucide="shopping-bag"></i> + Pakai Order</button>
                    <button type="button" class="btn-chip sage" data-dp-topup-cust="${esc(c.nama)}" data-dp-wa="${esc(c.no_wa)}">+ Top-Up</button>
                    ${c.saldo > 0 ? `<button type="button" class="btn-chip terracotta" data-dp-refund-cust="${esc(c.nama)}" data-dp-wa="${esc(c.no_wa)}" data-dp-amt="${c.saldo}">Tarik</button>` : ''}
                  </td>
                </tr>
              `).join('') || '<tr><td colspan="6" class="empty-cell">Belum ada customer yang memiliki saldo deposit. Klik <b>+ Setor Deposit Customer</b> saat pembeli titip saldo.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>

      <div class="clay-card">
        <div class="section-head">
          <div>
            <h3 class="section-title">Riwayat Mutasi Deposit Customer (${hist.length} baris)</h3>
            <p class="section-sub">Menampilkan seluruh setor deposit, pemakaian (Potong Deposit Customer), dan penarikan kembali</p>
          </div>
        </div>
        <div class="table-scroll">
          <table class="clay-table dense">
            <thead>
              <tr><th>Tanggal</th><th>Kode</th><th>Jenis</th><th>Customer</th><th>Produk / Metode</th><th class="num">Nominal</th><th>Catatan</th><th class="num">Aksi</th></tr>
            </thead>
            <tbody>
              ${hist.slice(0, 100).map(t => {
                const isDep = String(t.kategori_transaksi || '').toLowerCase() === 'deposit customer';
                const isTopup = isDep && t.arus_kas === 'Masuk';
                const isRefund = isDep && t.arus_kas === 'Keluar';
                const lbl = isTopup ? 'Top-Up Deposit' : (isRefund ? 'Tarik Deposit' : `Pakai (${t.kategori_transaksi})`);
                const cls = isTopup ? 'sage' : (isRefund ? 'terracotta' : 'butter');
                return `
                  <tr class="tx-clickable" data-dp-rd="${t.id}">
                    <td>${esc(fDate(t.tanggal))}</td>
                    <td class="font-bold">${esc(t.kode)}</td>
                    <td><span class="badge-pill ${cls}">${esc(lbl)}</span></td>
                    <td class="font-bold">${esc(t.nama_pihak || '-')}</td>
                    <td><small>${isDep ? esc(t.metode_bayar || '-') : `${esc(t.nama_produk || '-')} &bull; Potong Deposit`}</small></td>
                    <td class="num font-bold ${isTopup ? 'text-sage' : 'text-terracotta'} sensitive-value">${isTopup ? '+' : '-'}${fmt(t.nominal)}</td>
                    <td class="muted">${esc(t.catatan || '-')}</td>
                    <td class="num" style="white-space:nowrap;">
                      <button type="button" class="btn-chip" data-dp-edit="${t.id}" title="Edit"><i data-lucide="pencil"></i></button>
                      <button type="button" class="btn-chip terracotta" data-dp-del="${t.id}" title="Hapus"><i data-lucide="trash-2"></i></button>
                    </td>
                  </tr>
                `;
              }).join('') || '<tr><td colspan="8" class="empty-cell">Belum ada riwayat mutasi deposit customer.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // ==================== SUB-TAB 3: DEPOSIT SUPPLIER ====================

  function buildSuppDepositTabHtml(depSum, esc, fmt, fDate) {
    const q = String(dpState.search || '').trim().toLowerCase();
    const list = (depSum.supplierList || []).filter(s => {
      if (dpState.onlyPositive && s.saldo <= 0) return false;
      if (q && !(s.nama + ' ' + s.no_wa).toLowerCase().includes(q)) return false;
      return true;
    });
    const hist = (depSum.supplierHistory || []).filter(t => {
      if (!q) return true;
      return `${t.kode} ${t.nama_pihak} ${t.nama_produk} ${t.metode_bayar} ${t.catatan}`.toLowerCase().includes(q);
    });

    return `
      <div class="kpi-grid-3">
        <div class="kpi-card sage">
          <div class="kpi-top"><span class="kpi-label">Total Saldo Mengendap di Supplier</span><span class="badge-pill sage">Aset Stok</span></div>
          <div class="kpi-num sensitive-value">${fmt(depSum.totalSupplierSaldo)}</div>
          <div class="kpi-sub">Sisa uang transfer kita di supplier yang bisa dipakai beli stok berikutnya</div>
        </div>
        <div class="kpi-card maroon">
          <div class="kpi-top"><span class="kpi-label">Total Sudah Dipakai Beli Stok</span><span class="badge-pill maroon">Jadi Modal</span></div>
          <div class="kpi-num sensitive-value">${fmt(depSum.totalSupplierUsed)}</div>
          <div class="kpi-sub">Via metode <code>Potong Deposit Supplier</code> (otomatis masuk Modal &amp; Dual-Expiry)</div>
        </div>
        <div class="kpi-card butter">
          <div class="kpi-top"><span class="kpi-label">Total Deposit ke Supplier</span><span class="badge-pill butter">${depSum.supplierList.length} supp</span></div>
          <div class="kpi-num sensitive-value">${fmt(depSum.totalSupplierIn)}</div>
          <div class="kpi-sub">Sudah ditransfer balik ke bank: <b class="sensitive-value">${fmt(depSum.totalSupplierOut)}</b></div>
        </div>
      </div>

      <div class="clay-card" style="margin-bottom:14px;">
        <div class="section-head">
          <div>
            <h3 class="section-title">Saldo Deposit di Masing-Masing Supplier (${list.length})</h3>
            <p class="section-sub">Cocok untuk kasus transfer stok lebih panjang tapi hanya tersedia durasi pendek sehingga masih ada sisa uang di supplier</p>
          </div>
          <div class="controls-row">
            <button type="button" class="btn-chip butter" id="btnDpSuppComboInside"><i data-lucide="split"></i> Transfer Stok + Sisa Deposit (1-Klik)</button>
            <button type="button" class="btn-chip maroon" id="btnDpSuppTopup"><i data-lucide="plus"></i> Setor Deposit Supplier</button>
          </div>
        </div>

        <div class="filter-bar">
          <div class="search-wrap">
            <i data-lucide="search"></i>
            <input id="dpSearchInp" type="text" value="${esc(dpState.search)}" placeholder="Cari nama supplier atau nomor WA..." />
          </div>
          <label class="checkbox-row" style="font-size:0.78rem;white-space:nowrap;">
            <input id="chkDpPositive" type="checkbox" ${dpState.onlyPositive ? 'checked' : ''} />
            <span>Hanya yang masih ada sisa saldo (&gt; Rp 0)</span>
          </label>
        </div>

        <div class="table-scroll">
          <table class="clay-table dense sticky-actions">
            <thead>
              <tr>
                <th>Supplier &amp; WA</th>
                <th class="num">Total Deposit</th>
                <th class="num">Dipakai Beli Stok</th>
                <th class="num">Kembali ke Bank</th>
                <th class="num">Sisa di Supplier</th>
                <th class="num">Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${list.map(s => `
                <tr>
                  <td>
                    <div class="font-bold">
                      <button type="button" class="entity-link" data-dp-contact="${esc(s.nama)}" data-dp-wa="${esc(s.no_wa)}">${esc(s.nama)}</button>
                    </div>
                    <small class="muted">${esc(s.no_wa || '-')}</small>
                  </td>
                  <td class="num text-sage sensitive-value">+${fmt(s.totalIn)}</td>
                  <td class="num text-maroon sensitive-value">-${fmt(s.totalUsed)}</td>
                  <td class="num text-terracotta sensitive-value">${s.totalOut ? '-' + fmt(s.totalOut) : '-'}</td>
                  <td class="num font-bold ${s.saldo > 0 ? 'text-sage' : (s.saldo < 0 ? 'text-terracotta' : 'muted')} sensitive-value" style="font-size:0.92rem;">${fmt(s.saldo)}</td>
                  <td class="num" style="white-space:nowrap;">
                    <button type="button" class="btn-chip maroon" data-dp-use-supp="${esc(s.nama)}" data-dp-wa="${esc(s.no_wa)}"><i data-lucide="package"></i> + Pakai Beli Stok</button>
                    <button type="button" class="btn-chip sage" data-dp-topup-supp="${esc(s.nama)}" data-dp-wa="${esc(s.no_wa)}">+ Setor</button>
                    ${s.saldo > 0 ? `<button type="button" class="btn-chip butter" data-dp-refund-supp="${esc(s.nama)}" data-dp-wa="${esc(s.no_wa)}" data-dp-amt="${s.saldo}">Tarik Balik</button>` : ''}
                  </td>
                </tr>
              `).join('') || '<tr><td colspan="6" class="empty-cell">Belum ada saldo mengendap di supplier. Gunakan tombol <b>Transfer Stok + Sisa Deposit</b> saat uang transfermu bersisa di supplier.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>

      <div class="clay-card">
        <div class="section-head">
          <div>
            <h3 class="section-title">Riwayat Mutasi Deposit Supplier (${hist.length} baris)</h3>
            <p class="section-sub">Menampilkan seluruh deposit ke supplier, pemakaian beli stok (Potong Deposit Supplier), dan pengembalian ke bank</p>
          </div>
        </div>
        <div class="table-scroll">
          <table class="clay-table dense">
            <thead>
              <tr><th>Tanggal</th><th>Kode</th><th>Jenis</th><th>Supplier</th><th>Produk / Metode</th><th class="num">Nominal</th><th>Catatan</th><th class="num">Aksi</th></tr>
            </thead>
            <tbody>
              ${hist.slice(0, 100).map(t => {
                const isDep = String(t.kategori_transaksi || '').toLowerCase() === 'deposit supplier';
                const isSetor = isDep && t.arus_kas === 'Keluar';
                const isBack = isDep && t.arus_kas === 'Masuk';
                const lbl = isSetor ? 'Setor Deposit Supp' : (isBack ? 'Tarik ke Bank' : 'Pakai Beli Stok');
                const cls = isSetor ? 'sage' : (isBack ? 'butter' : 'maroon');
                return `
                  <tr class="tx-clickable" data-dp-rd="${t.id}">
                    <td>${esc(fDate(t.tanggal))}</td>
                    <td class="font-bold">${esc(t.kode)}</td>
                    <td><span class="badge-pill ${cls}">${esc(lbl)}</span></td>
                    <td class="font-bold">${esc(t.nama_pihak || '-')}</td>
                    <td><small>${isDep ? esc(t.metode_bayar || '-') : `${esc(t.nama_produk || '-')} (${esc(t.email_akun || '-')})`}</small></td>
                    <td class="num font-bold ${isSetor ? 'text-sage' : 'text-terracotta'} sensitive-value">${isSetor ? '+' : '-'}${fmt(t.nominal)}</td>
                    <td class="muted">${esc(t.catatan || '-')}</td>
                    <td class="num" style="white-space:nowrap;">
                      <button type="button" class="btn-chip" data-dp-edit="${t.id}" title="Edit"><i data-lucide="pencil"></i></button>
                      <button type="button" class="btn-chip terracotta" data-dp-del="${t.id}" title="Hapus"><i data-lucide="trash-2"></i></button>
                    </td>
                  </tr>
                `;
              }).join('') || '<tr><td colspan="8" class="empty-cell">Belum ada riwayat mutasi deposit supplier.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // ==================== EVENT BINDING ====================

  function bindDepositPoEvents(container, poSum, depSum) {
    container.querySelectorAll('[data-dp-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        dpState.subTab = btn.dataset.dpTab;
        renderDepositPo();
      });
    });

    const openPoForm = () => window.KookieTx && window.KookieTx.openCreate({
      kategori_transaksi: 'Order',
      isPoMode: true,
      tgl_expired: '',
      catatan: 'Menunggu kirim akun (PO)'
    });
    const openCustDepositForm = (nama = '', wa = '') => window.KookieTx && window.KookieTx.openCreate({
      kategori_transaksi: 'Deposit Customer',
      nama_pihak: nama,
      no_wa: wa,
      arus_kas: 'Masuk',
      metode_bayar: 'QRIS Kookies Store (Transit)',
      catatan: 'Deposit saldo belanja customer'
    });
    const openSuppDepositForm = (nama = '', wa = '') => window.KookieTx && window.KookieTx.openCreate({
      kategori_transaksi: 'Deposit Supplier',
      nama_pihak: nama,
      no_wa: wa,
      arus_kas: 'Keluar',
      metode_bayar: 'Jago - Kantong Kookies Store',
      catatan: 'Deposit / sisa transfer di supplier'
    });

    document.getElementById('btnDpAddPo').addEventListener('click', openPoForm);
    document.getElementById('btnDpAddCust').addEventListener('click', () => openCustDepositForm());
    document.getElementById('btnDpAddSuppCombo').addEventListener('click', () => openStockPlusDepositModal());

    const host = document.getElementById('dpTabHost');
    if (!host) return;

    const searchInp = document.getElementById('dpSearchInp');
    if (searchInp) {
      let tmr;
      searchInp.addEventListener('input', (e) => {
        clearTimeout(tmr);
        const v = e.target.value;
        tmr = setTimeout(() => {
          dpState.search = v;
          KookieApp.preserveFocusRender('dpSearchInp', renderDepositPo);
        }, 200);
      });
    }

    const chkPos = document.getElementById('chkDpPositive');
    if (chkPos) {
      chkPos.addEventListener('change', (e) => {
        dpState.onlyPositive = e.target.checked;
        renderDepositPo();
      });
    }

    host.addEventListener('click', async (e) => {
      if (e.target.closest('#btnPoCreateInside')) { openPoForm(); return; }
      if (e.target.closest('#btnDpCustTopup')) { openCustDepositForm(); return; }
      if (e.target.closest('#btnDpSuppTopup')) { openSuppDepositForm(); return; }
      if (e.target.closest('#btnDpSuppComboInside')) { openStockPlusDepositModal(); return; }

      const cBtn = e.target.closest('[data-dp-contact]');
      if (cBtn) {
        window.KookieFlow && window.KookieFlow.openContactDrawer({ nama: cBtn.dataset.dpContact, no_wa: cBtn.dataset.dpWa || '' });
        return;
      }

      const fulfillBtn = e.target.closest('[data-dp-fulfill]');
      if (fulfillBtn) {
        const tx = (KookieApp.store.transaksi || []).find(x => Number(x.id) === Number(fulfillBtn.dataset.dpFulfill));
        if (tx && window.KookieTx) {
          window.KookieTx.openEdit(tx, { fulfillPo: true });
        }
        return;
      }

      const pelBtn = e.target.closest('[data-dp-pelunasan]');
      if (pelBtn) {
        const tx = (KookieApp.store.transaksi || []).find(x => Number(x.id) === Number(pelBtn.dataset.dpPelunasan));
        if (tx) openPelunasanDpModal(tx);
        return;
      }

      const useCust = e.target.closest('[data-dp-use-cust]');
      if (useCust) {
        window.KookieTx && window.KookieTx.openCreate({
          kategori_transaksi: 'Order',
          nama_pihak: useCust.dataset.dpUseCust,
          no_wa: useCust.dataset.dpWa || '',
          metode_bayar: 'Potong Deposit Customer',
          catatan: 'Bayar potong saldo deposit customer'
        });
        return;
      }
      const topCust = e.target.closest('[data-dp-topup-cust]');
      if (topCust) { openCustDepositForm(topCust.dataset.dpTopupCust, topCust.dataset.dpWa || ''); return; }

      const refCust = e.target.closest('[data-dp-refund-cust]');
      if (refCust) {
        window.KookieTx && window.KookieTx.openCreate({
          kategori_transaksi: 'Deposit Customer',
          nama_pihak: refCust.dataset.dpRefundCust,
          no_wa: refCust.dataset.dpWa || '',
          nominal: Number(refCust.dataset.dpAmt) || 0,
          arus_kas: 'Keluar',
          metode_bayar: 'Bank Jago',
          catatan: 'Pengembalian sisa saldo deposit customer'
        });
        return;
      }

      const useSupp = e.target.closest('[data-dp-use-supp]');
      if (useSupp) {
        window.KookieTx && window.KookieTx.openCreate({
          kategori_transaksi: 'Stock',
          nama_pihak: useSupp.dataset.dpUseSupp,
          no_wa: useSupp.dataset.dpWa || '',
          metode_bayar: 'Potong Deposit Supplier',
          catatan: 'Beli stok potong sisa deposit di supplier'
        });
        return;
      }
      const topSupp = e.target.closest('[data-dp-topup-supp]');
      if (topSupp) { openSuppDepositForm(topSupp.dataset.dpTopupSupp, topSupp.dataset.dpWa || ''); return; }

      const refSupp = e.target.closest('[data-dp-refund-supp]');
      if (refSupp) {
        window.KookieTx && window.KookieTx.openCreate({
          kategori_transaksi: 'Deposit Supplier',
          nama_pihak: refSupp.dataset.dpRefundSupp,
          no_wa: refSupp.dataset.dpWa || '',
          nominal: Number(refSupp.dataset.dpAmt) || 0,
          arus_kas: 'Masuk',
          metode_bayar: 'Jago - Kantong Kookies Store',
          catatan: 'Pengembalian sisa deposit dari supplier ke bank'
        });
        return;
      }

      const edBtn = e.target.closest('[data-dp-edit]');
      if (edBtn) {
        const tx = (KookieApp.store.transaksi || []).find(x => Number(x.id) === Number(edBtn.dataset.dpEdit));
        if (tx && window.KookieTx) window.KookieTx.openEdit(tx);
        return;
      }
      const dlBtn = e.target.closest('[data-dp-del]');
      if (dlBtn) {
        const tx = (KookieApp.store.transaksi || []).find(x => Number(x.id) === Number(dlBtn.dataset.dpDel));
        if (tx && window.KookieTx) await window.KookieTx.deleteTx(tx);
        return;
      }
      const rdBtn = e.target.closest('[data-dp-rd]');
      if (rdBtn && !e.target.closest('button, a')) {
        window.KookieFlow && window.KookieFlow.openRundownDrawer(Number(rdBtn.dataset.dpRd));
      }
    });
  }

  // ==================== MODAL 1-KLIK: TRANSFER STOK + SISA DEPOSIT SUPPLIER ====================

  function openStockPlusDepositModal(prefill = {}) {
    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;
    const dd = KookieApp.store.pengaturan.dropdowns || {};
    const validReks = (dd.metode_bayar || []).filter(m => !KookieApp.isNonCashMethod(m) && !KookieApp.isTransitAccount(m));
    const suppliers = (KookieApp.store.kontak || []).filter(k => k.tipe === 'Supplier');

    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="spdBackdrop">
        <div class="modal-card">
          <div class="modal-head">
            <h3>Transfer Stok + Sisa Deposit ke Supplier (1-Klik)</h3>
            <button type="button" class="icon-btn" id="btnCloseSpd"><i data-lucide="x"></i></button>
          </div>

          <div class="mode-banner">
            Cocok saat kamu sudah transfer untuk durasi panjang (mis. 1 Tahun), tapi supplier hanya punya durasi pendek (mis. 6 Bulan) sehingga <b>uang transfermu masih bersisa di supplier</b>.<br/>
            Sistem otomatis mencatat <b>2 baris rapi</b>: <code>Stock</code> (modal stok yg didapat + Dual-Expiry) &amp; <code>Deposit Supplier</code> (sisa uang mengendap di supplier).
          </div>

          <form id="formSpd">
            <div class="form-grid-3" style="margin-bottom:10px;">
              <div class="field-group">
                <label for="spdTgl">Tanggal Transfer</label>
                <input id="spdTgl" type="date" value="${KookieApp.todayISO()}" required />
              </div>
              <div class="field-group">
                <label for="spdSupp">Nama Supplier</label>
                <input id="spdSupp" type="text" list="dlSpdSupp" value="${esc(prefill.nama_pihak || '')}" placeholder="Ketik / pilih supplier..." required />
                <datalist id="dlSpdSupp">${suppliers.map(s => `<option value="${esc(s.nama)}"></option>`).join('')}</datalist>
              </div>
              <div class="field-group">
                <label for="spdWa">No. WA Supplier (Auto-simpan)</label>
                <input id="spdWa" type="text" value="${esc(prefill.no_wa || '')}" placeholder="08xxx / 628xxx (opsional)" />
              </div>
            </div>

            <div class="form-grid-3" style="margin-bottom:10px;">
              <div class="field-group">
                <label for="spdRek">Keluar dari Rekening</label>
                <select id="spdRek">
                  ${validReks.map(r => `<option value="${esc(r)}" ${r === 'Jago - Kantong Kookies Store' ? 'selected' : ''}>${esc(r)}</option>`).join('')}
                </select>
              </div>
              <div class="field-group">
                <label for="spdTotalTf">Total Uang Ditransfer (Rp)</label>
                <input id="spdTotalTf" type="number" min="1" step="1" placeholder="Mis. 50000" required />
              </div>
              <div class="field-group">
                <label for="spdHargaStok">Harga Stok yang Didapat (Rp)</label>
                <input id="spdHargaStok" type="number" min="0" step="1" placeholder="Mis. 20000" required />
              </div>
            </div>
            <div class="field-group" style="margin-bottom:10px;">
              <label>Sisa Uang yang Masuk Deposit Supplier (Otomatis)</label>
              <input id="spdSisaPrev" type="text" value="Rp 0" readonly style="font-weight:700;color:var(--sage);" />
            </div>

            <div class="form-grid-3" style="margin-bottom:10px;">
              <div class="field-group">
                <label for="spdProd">Produk Stok</label>
                <select id="spdProd">
                  ${(dd.produk || []).map(p => `<option value="${esc(p)}" ${p === (prefill.nama_produk || 'CANVA PRO') ? 'selected' : ''}>${esc(p)}</option>`).join('')}
                </select>
              </div>
              <div class="field-group">
                <label for="spdDurasi">Durasi Stok Didapat</label>
                <select id="spdDurasi">
                  ${(dd.durasi || []).map(dr => `<option value="${esc(dr)}" ${dr === '6 Bulan' ? 'selected' : ''}>${esc(dr)}</option>`).join('')}
                </select>
              </div>
              <div class="field-group">
                <label for="spdExp">Exp Stok Supplier</label>
                <input id="spdExp" type="date" value="${KookieApp.calcExpiredDate(KookieApp.todayISO(), '6 Bulan')}" />
              </div>
            </div>

            <div class="form-grid-2" style="margin-bottom:10px;">
              <div class="field-group">
                <label for="spdEmail">Email Akun Customer (Kunci Dual-Expiry)</label>
                <input id="spdEmail" type="text" value="${esc(prefill.email_akun || '')}" placeholder="emailcustomer@gmail.com" />
              </div>
              <div class="field-group">
                <label for="spdCat">Catatan</label>
                <input id="spdCat" type="text" value="Stok durasi pendek tidak ready penuh, sisa jadi deposit supplier" />
              </div>
            </div>

            <div class="modal-foot">
              <button type="button" class="btn-pill" id="btnCancelSpd">Batal</button>
              <button type="submit" id="btnSaveSpd" class="btn-primary">
                <i data-lucide="save"></i><span>Simpan Stok &amp; Sisa Deposit</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    `;

    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnCloseSpd').addEventListener('click', close);
    document.getElementById('btnCancelSpd').addEventListener('click', close);
    document.getElementById('spdBackdrop').addEventListener('click', (e) => { if (e.target.id === 'spdBackdrop') KookieApp.nudgeModal('spdBackdrop'); });

    const inpTot = document.getElementById('spdTotalTf');
    const inpStok = document.getElementById('spdHargaStok');
    const inpSisa = document.getElementById('spdSisaPrev');
    const inpTgl = document.getElementById('spdTgl');
    const selDur = document.getElementById('spdDurasi');
    const inpExp = document.getElementById('spdExp');

    const updSisa = () => {
      const sisa = (Number(inpTot.value) || 0) - (Number(inpStok.value) || 0);
      inpSisa.value = fmt(sisa);
      inpSisa.style.color = sisa < 0 ? 'var(--terracotta)' : 'var(--sage)';
    };
    const updExp = () => {
      inpExp.value = KookieApp.calcExpiredDate(inpTgl.value, selDur.value);
      KookieApp.refreshDatePreviews(root);
    };
    const inpSpdSupp = document.getElementById('spdSupp');
    const inpSpdWa = document.getElementById('spdWa');
    if (inpSpdSupp && inpSpdWa) {
      inpSpdSupp.addEventListener('change', () => {
        const nm = inpSpdSupp.value.trim().toLowerCase();
        const f = suppliers.find(k => k.nama.trim().toLowerCase() === nm);
        if (f && f.no_wa && !inpSpdWa.value.trim()) inpSpdWa.value = f.no_wa;
      });
    }
    inpTot.addEventListener('input', updSisa);
    inpStok.addEventListener('input', updSisa);
    inpTgl.addEventListener('change', updExp);
    selDur.addEventListener('change', updExp);

    document.getElementById('formSpd').addEventListener('submit', async (e) => {
      e.preventDefault();
      const totalTf = Math.round(Number(inpTot.value) || 0);
      const hargaStok = Math.round(Number(inpStok.value) || 0);
      const sisaDep = totalTf - hargaStok;
      if (sisaDep < 0) {
        KookieApp.showToast('Harga stok tidak boleh lebih besar dari total uang yang ditransfer.');
        return;
      }

      const btn = document.getElementById('btnSaveSpd');
      btn.disabled = true;
      btn.textContent = 'Menyimpan...';

      const suppName = document.getElementById('spdSupp').value.trim();
      const foundK = suppliers.find(k => k.nama.trim().toLowerCase() === suppName.toLowerCase());
      const typedWa = KookieApp.cleanPhone(document.getElementById('spdWa') ? document.getElementById('spdWa').value : '');
      const suppWa = typedWa || (foundK ? KookieApp.cleanPhone(foundK.no_wa) : '');
      const rek = document.getElementById('spdRek').value;
      const tgl = inpTgl.value;
      const prod = document.getElementById('spdProd').value;
      const dur = selDur.value;
      const exp = inpExp.value || null;
      const email = document.getElementById('spdEmail').value.trim();
      const cat = document.getElementById('spdCat').value.trim();

      const rows = [];
      const kodeStk = KookieApp.generateNextKode('Stock');
      if (hargaStok > 0) {
        rows.push({
          kode: kodeStk, tanggal: tgl, kategori_transaksi: 'Stock',
          nama_pihak: suppName, no_wa: suppWa, nama_produk: prod,
          jenis_akun: '-', durasi: dur, email_akun: email, password: '', profile: '-', pin: '-',
          nominal: hargaStok, arus_kas: 'Keluar', metode_bayar: rek, tgl_expired: exp,
          catatan: cat
        });
      }
      if (sisaDep > 0) {
        const kodeDep = KookieApp.generateNextKode('Deposit Supplier');
        rows.push({
          kode: kodeDep, tanggal: tgl, kategori_transaksi: 'Deposit Supplier',
          nama_pihak: suppName, no_wa: suppWa, nama_produk: prod,
          jenis_akun: '-', durasi: '-', email_akun: '', password: '', profile: '-', pin: '-',
          nominal: sisaDep, arus_kas: 'Keluar', metode_bayar: rek, tgl_expired: null,
          catatan: `Sisa transfer ${fmt(totalTf)} (stok ${fmt(hargaStok)})` + (hargaStok > 0 ? ` [Ref: ${kodeStk}]` : '')
        });
      }

      try {
        KookieApp.state.pauseRealtime = true;
        const { error } = await KookieApp.sb.from('transaksi').insert(rows);
        if (error) throw error;
        await KookieApp.upsertContactIfNew({ nama: suppName, no_wa: suppWa, tipe: 'Supplier' });
        close();
        KookieApp.showToast(`Tersimpan! Stok ${fmt(hargaStok)} + Sisa Deposit di ${suppName} sebesar ${fmt(sisaDep)}.`);
        await KookieApp.syncAllData(true);
      } catch (err) {
        KookieApp.showToast('Gagal menyimpan: ' + err.message);
        btn.disabled = false;
        btn.textContent = 'Simpan Stok & Sisa Deposit';
      } finally {
        KookieApp.state.pauseRealtime = false;
      }
    });

    KookieApp.bindDatePreviews(root);
    if (window.lucide) lucide.createIcons();
  }

  // ==================== MODAL 1-KLIK: PELUNASAN DP (SKENARIO B) ====================

  function openPelunasanDpModal(tx) {
    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;
    const dd = KookieApp.store.pengaturan.dropdowns || {};
    const validMethods = (dd.metode_bayar || []).filter(m => !KookieApp.isPiutangMethod(m) && !KookieApp.isArchiveMethod(m) && !KookieApp.isDepositSupplierMethod(m));
    const defMetode = validMethods.includes('QRIS Kookies Store (Transit)') ? 'QRIS Kookies Store (Transit)' : (validMethods[0] || 'Bank Jago');

    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="dpPelBackdrop">
        <div class="modal-card sm">
          <div class="modal-head">
            <h3>Catat Pelunasan DP (${esc(tx.kode)})</h3>
            <button type="button" class="icon-btn" id="btnCloseDpPel"><i data-lucide="x"></i></button>
          </div>
          <div class="mode-banner">
            Customer: <strong>${esc(tx.nama_pihak || '-')}</strong> (${esc(tx.nama_produk || '-')})<br/>
            DP Awal (${esc(KookieApp.formatDateID(tx.tanggal))}): <strong>${fmt(tx.nominal)}</strong><br/>
            <small>Jika pelunasan di tanggal/bank berbeda, transaksi pelunasan dicatat sebagai baris terhubung <code>[Ref: ${esc(tx.kode)}]</code> agar mutasi kedua tanggal tetap 100% cocok m-banking.</small>
          </div>
          <form id="formDpPel">
            <div class="form-grid-2" style="margin-bottom:10px;">
              <div class="field-group">
                <label for="pdpDate">Tanggal Pelunasan</label>
                <input id="pdpDate" type="date" value="${KookieApp.todayISO()}" required />
              </div>
              <div class="field-group">
                <label for="pdpAmt">Nominal Sisa Pelunasan (Rp)</label>
                <input id="pdpAmt" type="number" min="1" step="1" placeholder="Mis. 20000" required />
              </div>
            </div>
            <div class="field-group" style="margin-bottom:10px;">
              <label for="pdpMet">Masuk ke Rekening / Metode</label>
              <select id="pdpMet">
                ${validMethods.map(m => `<option value="${esc(m)}" ${m === defMetode ? 'selected' : ''}>${esc(m)}</option>`).join('')}
              </select>
            </div>
            <div class="modal-foot">
              <button type="button" class="btn-pill" id="btnCancelDpPel">Batal</button>
              <button type="submit" id="btnSaveDpPel" class="btn-primary sage"><i data-lucide="check-circle-2"></i><span>Simpan Pelunasan DP</span></button>
            </div>
          </form>
        </div>
      </div>
    `;

    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnCloseDpPel').addEventListener('click', close);
    document.getElementById('btnCancelDpPel').addEventListener('click', close);
    document.getElementById('dpPelBackdrop').addEventListener('click', (e) => { if (e.target.id === 'dpPelBackdrop') KookieApp.nudgeModal('dpPelBackdrop'); });

    document.getElementById('formDpPel').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('btnSaveDpPel');
      btn.disabled = true;
      btn.textContent = 'Menyimpan...';

      const tgl = document.getElementById('pdpDate').value;
      const nom = Math.round(Number(document.getElementById('pdpAmt').value) || 0);
      const met = document.getElementById('pdpMet').value;

      const payload = {
        kode: KookieApp.generateNextKode(tx.kategori_transaksi || 'Order'),
        tanggal: tgl,
        kategori_transaksi: tx.kategori_transaksi || 'Order',
        nama_pihak: tx.nama_pihak,
        no_wa: tx.no_wa || '',
        nama_produk: tx.nama_produk || '-',
        jenis_akun: tx.jenis_akun || '-',
        durasi: tx.durasi || '-',
        email_akun: tx.email_akun || '',
        password: tx.password || '',
        profile: tx.profile || '-',
        pin: tx.pin || '-',
        nominal: nom,
        arus_kas: 'Masuk',
        metode_bayar: met,
        tgl_expired: tx.tgl_expired || null,
        catatan: `Pelunasan DP [Ref: ${tx.kode}]`
      };

      try {
        KookieApp.state.pauseRealtime = true;
        const { error } = await KookieApp.sb.from('transaksi').insert([payload]);
        if (error) throw error;
        // Tandai catatan transaksi DP awal bahwa sudah lunas
        const oldCat = String(tx.catatan || '').trim();
        const nextCat = oldCat ? `${oldCat} | Lunas ${KookieApp.formatDateID(tgl)} (${payload.kode})` : `Lunas ${KookieApp.formatDateID(tgl)} (${payload.kode})`;
        await KookieApp.sb.from('transaksi').update({ catatan: nextCat }).eq('id', tx.id);
        close();
        if (typeof KookieApp.celebratePetals === 'function') KookieApp.celebratePetals();
        KookieApp.showToast(`Pelunasan DP ${fmt(nom)} tersimpan (${payload.kode})!`);
        await KookieApp.syncAllData(true);
      } catch (err) {
        KookieApp.showToast('Gagal mencatat pelunasan: ' + err.message);
        btn.disabled = false;
        btn.textContent = 'Simpan Pelunasan DP';
      } finally {
        KookieApp.state.pauseRealtime = false;
      }
    });

    KookieApp.bindDatePreviews(root);
    if (window.lucide) lucide.createIcons();
  }

  window.KookieDepositPo = {
    open(subTab = 'po') {
      dpState.subTab = subTab;
      KookieApp.switchTab('deposit-po');
    },
    openStockPlusDepositModal
  };

  KookieApp.registerModule('deposit-po', renderDepositPo);
})();
