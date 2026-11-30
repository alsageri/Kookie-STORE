/**
 * KOOKIE STORE HUB - MODUL TAHAP 5: BUKU TRANSAKSI & FORM INPUT CERDAS
 * Terhubung ke endpoint getTransactions, addTransaction, updateTransaction, deleteTransaction.
 */

(function () {
  const NAMA_BULAN = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  const txState = {
    initialized: false,
    loading: false,
    page: 1,
    pageSize: 30,
    totalPages: 1,
    total: 0,
    items: [],
    editingRow: null,
    lastSavedTx: null,
    searchTimer: null,
    filters: {
      search: '',
      bulan: 'ALL',
      tahun: 'ALL',
      kategori: 'ALL',
      produk: 'ALL',
      metode: 'ALL'
    }
  };

  function getTodayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function calcExpiredDate(startISO, durasi) {
    if (!startISO || !durasi || durasi === '-') return '';
    const parts = startISO.split('-').map(Number);
    if (parts.length !== 3) return '';
    const dt = new Date(parts[0], parts[1] - 1, parts[2]);
    if (isNaN(dt.getTime())) return '';

    const match = String(durasi).trim().match(/^(\d+)\s*(hari|bulan|tahun)/i);
    if (!match) return '';

    const amount = parseInt(match[1], 10);
    const unit = match[2].toLowerCase();

    if (unit === 'hari') dt.setDate(dt.getDate() + amount);
    else if (unit === 'bulan') dt.setMonth(dt.getMonth() + amount);
    else if (unit === 'tahun') dt.setFullYear(dt.getFullYear() + amount);

    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const day = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getDefaultArusKas(kategori) {
    const k = String(kategori || '').toLowerCase();
    if (k === 'order' || k === 'renewal' || k === 'jualan ibu intan') return 'Masuk';
    return 'Keluar';
  }

  function buildTransaksiShell() {
    const container = document.getElementById('view-transaksi');
    if (!container || container.dataset.stage === '5') return;

    container.dataset.stage = '5';
    const currentYear = new Date().getFullYear();
    const years = [currentYear + 1, currentYear, currentYear - 1, currentYear - 2];

    container.innerHTML = `
      <!-- Header Aksi Transaksi -->
      <div class="tx-header">
        <div>
          <div class="dash-greeting">Buku Transaksi Utama</div>
          <p class="dash-meta" id="txMetaInfo">Memuat daftar transaksi dari database...</p>
        </div>
        <div class="tx-header-actions">
          <button type="button" id="btnExportCsv" class="btn-pill">
            <i data-lucide="download"></i>
            <span>Ekspor CSV</span>
          </button>
          <button type="button" id="btnAddTx" class="btn-primary">
            <i data-lucide="plus"></i>
            <span>Tambah Transaksi</span>
          </button>
        </div>
      </div>

      <!-- Banner Salin Cepat Setelah Order Baru -->
      <div id="txQuickCopyBanner" class="tx-quick-banner hidden">
        <div class="tx-quick-text">
          <i data-lucide="check-circle-2"></i>
          <span id="txQuickMsg">Transaksi berhasil disimpan.</span>
        </div>
        <div class="tx-quick-btns">
          <button type="button" id="btnQuickCopyWA" class="btn-alert-action">Salin Format Kirim WA</button>
          <button type="button" id="btnCloseQuickBanner" class="btn-icon-ghost" aria-label="Tutup">
            <i data-lucide="x"></i>
          </button>
        </div>
      </div>

      <!-- Filter Bar -->
      <div class="clay-card tx-filter-card">
        <div class="tx-search-wrap">
          <i data-lucide="search"></i>
          <input
            type="text"
            id="txSearch"
            placeholder="Cari kode, nama customer/supplier, no WA, email akun, profil, atau catatan..."
          />
        </div>

        <div class="tx-filter-grid">
          <select id="txFilterBulan" class="clay-select" aria-label="Filter Bulan">
            <option value="ALL">Semua Bulan</option>
            ${NAMA_BULAN.map((b, i) => `<option value="${i + 1}">${b}</option>`).join('')}
          </select>

          <select id="txFilterTahun" class="clay-select" aria-label="Filter Tahun">
            <option value="ALL">Semua Tahun</option>
            ${years.map(y => `<option value="${y}">${y}</option>`).join('')}
          </select>

          <select id="txFilterKategori" class="clay-select" aria-label="Filter Kategori">
            <option value="ALL">Semua Kategori</option>
          </select>

          <select id="txFilterProduk" class="clay-select" aria-label="Filter Produk">
            <option value="ALL">Semua Produk</option>
          </select>

          <select id="txFilterMetode" class="clay-select" aria-label="Filter Metode">
            <option value="ALL">Semua Metode</option>
          </select>

          <button type="button" id="btnResetTxFilter" class="btn-pill">
            <i data-lucide="rotate-ccw"></i>
            <span>Reset</span>
          </button>
        </div>
      </div>

      <!-- Tabel Transaksi -->
      <div class="clay-card tx-table-card">
        <div id="txLoading" class="dash-loading hidden">
          <div class="spinner"></div>
          <span>Mengambil data transaksi...</span>
        </div>

        <div class="table-scroll" id="txTableWrap">
          <table class="clay-table tx-table">
            <thead>
              <tr>
                <th>Kode &amp; Tanggal</th>
                <th>Kategori</th>
                <th>Pihak / Customer</th>
                <th>Produk &amp; Akun</th>
                <th>Detail Login</th>
                <th class="num">Nominal</th>
                <th>Metode</th>
                <th>Expired</th>
                <th class="num">Aksi</th>
              </tr>
            </thead>
            <tbody id="tbodyTransaksi"></tbody>
          </table>
        </div>

        <!-- Pagination -->
        <div class="tx-pagination">
          <div class="tx-page-info" id="txPageInfo">Menampilkan 0 data</div>
          <div class="tx-page-controls">
            <button type="button" id="btnPrevPage" class="btn-pill" disabled>
              <i data-lucide="chevron-left"></i>
              <span>Sebelumnya</span>
            </button>
            <span class="tx-page-num" id="txPageNum">1 / 1</span>
            <button type="button" id="btnNextPage" class="btn-pill" disabled>
              <span>Berikutnya</span>
              <i data-lucide="chevron-right"></i>
            </button>
          </div>
        </div>
      </div>

      <!-- Modal Tambah / Edit Transaksi -->
      <div id="txModalBackdrop" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="txModalTitle">
        <div class="modal-card">
          <div class="modal-head">
            <div>
              <h3 id="txModalTitle" class="modal-title">Tambah Transaksi Baru</h3>
              <p class="modal-sub">Data tersimpan langsung ke tab <code>TRANSAKSI</code> di Google Sheets</p>
            </div>
            <button type="button" id="btnCloseModal" class="btn-icon-ghost" aria-label="Tutup modal">
              <i data-lucide="x"></i>
            </button>
          </div>

          <form id="txForm" class="modal-body">
            <div class="form-grid-3">
              <div class="field-group">
                <label for="fKode">Kode Transaksi</label>
                <input id="fKode" type="text" placeholder="Otomatis (ORD/STK/...)" />
              </div>
              <div class="field-group">
                <label for="fTanggal">Tanggal *</label>
                <input id="fTanggal" type="date" required />
              </div>
              <div class="field-group">
                <label for="fKategori">Kategori Transaksi *</label>
                <select id="fKategori" required></select>
              </div>
            </div>

            <div class="form-grid-2">
              <div class="field-group">
                <label for="fNamaPihak">Nama Customer / Supplier / Pihak *</label>
                <input id="fNamaPihak" type="text" required placeholder="Contoh: Rina Cust / Mei Sup / Ibu Intan" />
              </div>
              <div class="field-group">
                <label for="fNoWa">Nomor WhatsApp</label>
                <input id="fNoWa" type="text" inputmode="tel" placeholder="Contoh: 081234567890 atau 628..." />
              </div>
            </div>

            <div class="form-divider">Detail Produk &amp; Akun Digital (Opsional untuk Operasional/Kas)</div>

            <div class="form-grid-3">
              <div class="field-group">
                <label for="fProduk">Nama Produk</label>
                <select id="fProduk"></select>
              </div>
              <div class="field-group">
                <label for="fJenisAkun">Jenis Akun</label>
                <select id="fJenisAkun"></select>
              </div>
              <div class="field-group">
                <label for="fDurasi">Durasi (Auto-Hitung Exp)</label>
                <select id="fDurasi"></select>
              </div>
            </div>

            <div class="form-grid-2">
              <div class="field-group">
                <label for="fEmailAkun">Email / ID Akun</label>
                <input id="fEmailAkun" type="text" placeholder="email@gmail.com atau nomor akun" />
              </div>
              <div class="field-group">
                <label for="fPassword">Password Akun</label>
                <input id="fPassword" type="text" placeholder="Password login" />
              </div>
            </div>

            <div class="form-grid-3">
              <div class="field-group">
                <label for="fProfile">Nama Profil</label>
                <input id="fProfile" type="text" placeholder="Contoh: CORALINE / Paus" />
              </div>
              <div class="field-group">
                <label for="fPin">PIN Profil</label>
                <input id="fPin" type="text" inputmode="numeric" placeholder="4 digit PIN" />
              </div>
              <div class="field-group">
                <label for="fTglExpired">Tanggal Expired</label>
                <input id="fTglExpired" type="date" />
              </div>
            </div>

            <div class="form-divider">Pembayaran &amp; Arus Kas</div>

            <div class="form-grid-3">
              <div class="field-group">
                <label for="fNominal">Nominal (Rp) *</label>
                <input id="fNominal" type="number" min="0" step="1" required placeholder="0" />
              </div>
              <div class="field-group">
                <label for="fArusKas">Arus Kas *</label>
                <select id="fArusKas" required></select>
              </div>
              <div class="field-group">
                <label for="fMetode">Metode Pembayaran *</label>
                <select id="fMetode" required></select>
              </div>
            </div>

            <div class="field-group">
              <label for="fCatatan">Catatan Tambahan</label>
              <input id="fCatatan" type="text" placeholder="Contoh: Perpanjang 1 bulan / Belanja listrik / Alasan replace..." />
            </div>

            <div class="modal-foot">
              <button type="button" id="btnCancelModal" class="btn-pill">Batal</button>
              <button type="submit" id="btnSaveTx" class="btn-primary">
                <i data-lucide="save"></i>
                <span>Simpan Transaksi</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    `;

    bindTransaksiEvents();
    lucide.createIcons();
  }

  function bindTransaksiEvents() {
    document.getElementById('btnAddTx').addEventListener('click', () => openTxModal(null));
    document.getElementById('btnCloseModal').addEventListener('click', closeTxModal);
    document.getElementById('btnCancelModal').addEventListener('click', closeTxModal);
    document.getElementById('txModalBackdrop').addEventListener('click', (e) => {
      if (e.target.id === 'txModalBackdrop') closeTxModal();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeTxModal();
    });

    document.getElementById('txForm').addEventListener('submit', handleTxSubmit);

    // Auto Arus Kas saat Kategori diubah (khusus mode Tambah Baru)
    document.getElementById('fKategori').addEventListener('change', (e) => {
      if (!txState.editingRow) {
        document.getElementById('fArusKas').value = getDefaultArusKas(e.target.value);
      }
    });

    // Auto-Hitung Tanggal Expired saat Tanggal atau Durasi diubah
    const recalcExp = () => {
      const start = document.getElementById('fTanggal').value;
      const durasi = document.getElementById('fDurasi').value;
      const exp = calcExpiredDate(start, durasi);
      if (exp) document.getElementById('fTglExpired').value = exp;
    };
    document.getElementById('fTanggal').addEventListener('change', recalcExp);
    document.getElementById('fDurasi').addEventListener('change', recalcExp);

    // Pencarian (debounce 400ms agar tidak spam API)
    document.getElementById('txSearch').addEventListener('input', (e) => {
      clearTimeout(txState.searchTimer);
      txState.searchTimer = setTimeout(() => {
        txState.filters.search = e.target.value.trim();
        txState.page = 1;
        loadTransactions();
      }, 400);
    });

    // Filter dropdowns
    const bindFilter = (elId, key) => {
      document.getElementById(elId).addEventListener('change', (e) => {
        txState.filters[key] = e.target.value;
        txState.page = 1;
        loadTransactions();
      });
    };
    bindFilter('txFilterBulan', 'bulan');
    bindFilter('txFilterTahun', 'tahun');
    bindFilter('txFilterKategori', 'kategori');
    bindFilter('txFilterProduk', 'produk');
    bindFilter('txFilterMetode', 'metode');

    document.getElementById('btnResetTxFilter').addEventListener('click', () => {
      txState.filters = { search: '', bulan: 'ALL', tahun: 'ALL', kategori: 'ALL', produk: 'ALL', metode: 'ALL' };
      document.getElementById('txSearch').value = '';
      document.getElementById('txFilterBulan').value = 'ALL';
      document.getElementById('txFilterTahun').value = 'ALL';
      document.getElementById('txFilterKategori').value = 'ALL';
      document.getElementById('txFilterProduk').value = 'ALL';
      document.getElementById('txFilterMetode').value = 'ALL';
      txState.page = 1;
      loadTransactions();
    });

    // Pagination
    document.getElementById('btnPrevPage').addEventListener('click', () => {
      if (txState.page > 1) {
        txState.page--;
        loadTransactions();
      }
    });
    document.getElementById('btnNextPage').addEventListener('click', () => {
      if (txState.page < txState.totalPages) {
        txState.page++;
        loadTransactions();
      }
    });

    // Banner Quick Copy & Export CSV
    document.getElementById('btnQuickCopyWA').addEventListener('click', () => {
      if (txState.lastSavedTx) copyAccountWA(txState.lastSavedTx);
    });
    document.getElementById('btnCloseQuickBanner').addEventListener('click', () => {
      document.getElementById('txQuickCopyBanner').classList.add('hidden');
    });
    document.getElementById('btnExportCsv').addEventListener('click', exportCurrentCsv);

    // Delegasi tombol aksi di dalam tabel
    document.getElementById('tbodyTransaksi').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const idx = Number(btn.dataset.idx);
      const item = txState.items[idx];
      if (!item) return;

      const act = btn.dataset.action;
      if (act === 'copy') copyAccountWA(item);
      else if (act === 'edit') openTxModal(item);
      else if (act === 'delete') handleDeleteTx(item);
    });
  }

  async function ensureDropdownsPopulated() {
    if (!KookieApp.state.settings) {
      const res = await KookieApp.apiCall('getSettings');
      if (res.ok && res.data) KookieApp.state.settings = res.data;
    }
    const dd = (KookieApp.state.settings && KookieApp.state.settings.dropdowns) || {
      kategori: ['Order', 'Stock', 'Replace', 'Renewal', 'Jualan Ibu Intan', 'Hutang Ibu Intan', 'Operasional', 'Titipan BCA'],
      produk: ['NETFLIX', 'VIDIO', 'CAPCUT', 'CANVA PRO', 'YOUTUBE', 'Lainnya'],
      jenisAkun: ['Private', 'Semi Private', 'Sharing Silver', 'Sharing Copper', 'Sharing', '-'],
      durasi: ['1 Hari', '3 Hari', '7 Hari', '14 Hari', '1 Bulan', '2 Bulan', '3 Bulan', '6 Bulan', '1 Tahun', '-'],
      arusKas: ['Masuk', 'Keluar'],
      metodeBayar: ['Gopay Merchant', 'BCA', 'BSI Geri', 'BSI Intan', 'Seabank', 'Tunai']
    };

    const fillSelect = (id, list, includeAllLabel) => {
      const el = document.getElementById(id);
      if (!el) return;
      const prev = el.value;
      const opts = [];
      if (includeAllLabel) opts.push(`<option value="ALL">${includeAllLabel}</option>`);
      list.forEach(item => {
        const safe = KookieApp.escapeHtml(item);
        opts.push(`<option value="${safe}">${safe}</option>`);
      });
      el.innerHTML = opts.join('');
      if (prev && [...el.options].some(o => o.value === prev)) el.value = prev;
    };

    fillSelect('txFilterKategori', dd.kategori, 'Semua Kategori');
    fillSelect('txFilterProduk', dd.produk, 'Semua Produk');
    fillSelect('txFilterMetode', dd.metodeBayar, 'Semua Metode');

    fillSelect('fKategori', dd.kategori);
    fillSelect('fProduk', ['-', ...dd.produk]);
    fillSelect('fJenisAkun', dd.jenisAkun);
    fillSelect('fDurasi', dd.durasi);
    fillSelect('fArusKas', dd.arusKas);
    fillSelect('fMetode', dd.metodeBayar);
  }

  async function loadTransactions() {
    if (txState.loading) return;
    txState.loading = true;

    const loadEl = document.getElementById('txLoading');
    const wrapEl = document.getElementById('txTableWrap');
    if (loadEl) loadEl.classList.remove('hidden');
    if (wrapEl) wrapEl.classList.add('opacity-50');

    try {
      const res = await KookieApp.apiCall('getTransactions', {
        ...txState.filters,
        page: txState.page,
        pageSize: txState.pageSize
      });

      if (!res.ok || !res.data) throw new Error(res.message || 'Gagal mengambil transaksi.');

      txState.items = res.data.items || [];
      txState.total = res.data.total || 0;
      txState.page = res.data.page || 1;
      txState.totalPages = res.data.totalPages || 1;

      renderTable();
    } catch (err) {
      KookieApp.showToast('Gagal memuat transaksi: ' + err.message);
    } finally {
      txState.loading = false;
      if (loadEl) loadEl.classList.add('hidden');
      if (wrapEl) wrapEl.classList.remove('opacity-50');
    }
  }

  function badgeClass(kat) {
    const k = String(kat || '').toLowerCase();
    if (k === 'order' || k === 'renewal') return 'badge-pill sage';
    if (k === 'stock' || k === 'operasional') return 'badge-pill terracotta';
    if (k === 'replace') return 'badge-pill butter';
    if (k.includes('ibu')) return 'badge-pill blush';
    return 'badge-pill maroon';
  }

  function renderTable() {
    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;
    const tbody = document.getElementById('tbodyTransaksi');

    document.getElementById('txMetaInfo').textContent =
      `Total ${txState.total.toLocaleString('id-ID')} transaksi cocok dengan filter aktif`;

    if (!txState.items.length) {
      tbody.innerHTML = '<tr><td colspan="9" class="empty-cell">Tidak ada transaksi yang sesuai filter.</td></tr>';
    } else {
      tbody.innerHTML = txState.items.map((t, idx) => {
        const isMasuk = String(t.arusKas || '').toLowerCase() === 'masuk';
        const hasAccount = Boolean(t.emailAkun || t.profile || t.pin);
        const loginLine = [
          t.emailAkun ? esc(t.emailAkun) : '',
          t.profile ? `Profil: <b>${esc(t.profile)}</b>` : '',
          t.pin ? `PIN: <b>${esc(t.pin)}</b>` : ''
        ].filter(Boolean).join('<br/>') || '<span class="muted-dash">-</span>';

        return `
          <tr>
            <td>
              <div class="cell-main">${esc(t.kode || '-')}</div>
              <div class="cell-sub">${esc(t.tanggal || '-')}</div>
            </td>
            <td><span class="${badgeClass(t.kategori)}">${esc(t.kategori || '-')}</span></td>
            <td>
              <div class="cell-main">${esc(t.namaPihak || '-')}</div>
              <div class="cell-sub">${t.noWa ? esc(t.noWa) : (t.catatan ? esc(t.catatan).slice(0, 28) : '-')}</div>
            </td>
            <td>
              <div class="cell-main">${esc(t.produk || '-')}</div>
              <div class="cell-sub">${esc(t.jenisAkun || '-')} &bull; ${esc(t.durasi || '-')}</div>
            </td>
            <td class="cell-login">${loginLine}</td>
            <td class="num">
              <div class="font-bold sensitive-value ${isMasuk ? 'text-sage' : 'text-terracotta'}">
                ${isMasuk ? '+' : '-'}${fmt(t.nominal)}
              </div>
              <div class="cell-sub">${esc(t.arusKas || '-')}</div>
            </td>
            <td><span class="method-chip">${esc(t.metodeBayar || '-')}</span></td>
            <td>${esc(t.tglExpired || '-')}</td>
            <td class="num">
              <div class="row-actions">
                ${hasAccount ? `<button type="button" class="act-btn sage" data-action="copy" data-idx="${idx}" title="Salin Format WA"><i data-lucide="copy"></i></button>` : ''}
                <button type="button" class="act-btn" data-action="edit" data-idx="${idx}" title="Edit"><i data-lucide="pencil"></i></button>
                <button type="button" class="act-btn danger" data-action="delete" data-idx="${idx}" title="Hapus"><i data-lucide="trash-2"></i></button>
              </div>
            </td>
          </tr>
        `;
      }).join('');
    }

    const startIdx = txState.total === 0 ? 0 : ((txState.page - 1) * txState.pageSize) + 1;
    const endIdx = Math.min(txState.page * txState.pageSize, txState.total);
    document.getElementById('txPageInfo').textContent =
      `Menampilkan ${startIdx}–${endIdx} dari ${txState.total.toLocaleString('id-ID')} transaksi`;
    document.getElementById('txPageNum').textContent = `${txState.page} / ${txState.totalPages}`;
    document.getElementById('btnPrevPage').disabled = txState.page <= 1;
    document.getElementById('btnNextPage').disabled = txState.page >= txState.totalPages;

    lucide.createIcons();
  }

  function openTxModal(item) {
    txState.editingRow = item;
    const modal = document.getElementById('txModalBackdrop');
    const title = document.getElementById('txModalTitle');
    const kodeInp = document.getElementById('fKode');

    if (item) {
      title.textContent = `Edit Transaksi (${item.kode})`;
      kodeInp.value = item.kode || '';
      kodeInp.readOnly = true;
      document.getElementById('fTanggal').value = item.tanggal || getTodayISO();
      setSelectSafe('fKategori', item.kategori);
      document.getElementById('fNamaPihak').value = item.namaPihak || '';
      document.getElementById('fNoWa').value = item.noWa || '';
      setSelectSafe('fProduk', item.produk || '-');
      setSelectSafe('fJenisAkun', item.jenisAkun || '-');
      setSelectSafe('fDurasi', item.durasi || '-');
      document.getElementById('fEmailAkun').value = item.emailAkun || '';
      document.getElementById('fPassword').value = item.password || '';
      document.getElementById('fProfile').value = item.profile || '';
      document.getElementById('fPin').value = item.pin || '';
      document.getElementById('fNominal').value = item.nominal || 0;
      setSelectSafe('fArusKas', item.arusKas || 'Masuk');
      setSelectSafe('fMetode', item.metodeBayar || 'Gopay Merchant');
      document.getElementById('fTglExpired').value = item.tglExpired || '';
      document.getElementById('fCatatan').value = item.catatan || '';
    } else {
      title.textContent = 'Tambah Transaksi Baru';
      document.getElementById('txForm').reset();
      kodeInp.value = '';
      kodeInp.readOnly = false;
      const today = getTodayISO();
      document.getElementById('fTanggal').value = today;
      setSelectSafe('fKategori', 'Order');
      setSelectSafe('fProduk', 'NETFLIX');
      setSelectSafe('fJenisAkun', 'Sharing Silver');
      setSelectSafe('fDurasi', '1 Bulan');
      setSelectSafe('fArusKas', 'Masuk');
      setSelectSafe('fMetode', 'Gopay Merchant');
      document.getElementById('fTglExpired').value = calcExpiredDate(today, '1 Bulan');
    }

    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    lucide.createIcons();
  }

  function setSelectSafe(id, value) {
    const el = document.getElementById(id);
    if (!el || value === undefined || value === null) return;
    const exists = [...el.options].some(o => o.value === value);
    if (!exists && value) {
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = value;
      el.appendChild(opt);
    }
    el.value = value;
  }

  function closeTxModal() {
    const modal = document.getElementById('txModalBackdrop');
    if (modal) modal.classList.add('hidden');
    document.body.style.overflow = '';
  }

  async function handleTxSubmit(e) {
    e.preventDefault();
    const btn = document.getElementById('btnSaveTx');
    btn.disabled = true;
    btn.innerHTML = '<span>Menyimpan...</span>';

    const payload = {
      kode: document.getElementById('fKode').value.trim(),
      tanggal: document.getElementById('fTanggal').value,
      kategori: document.getElementById('fKategori').value,
      namaPihak: document.getElementById('fNamaPihak').value.trim(),
      noWa: document.getElementById('fNoWa').value.trim(),
      produk: document.getElementById('fProduk').value === '-' ? '' : document.getElementById('fProduk').value,
      jenisAkun: document.getElementById('fJenisAkun').value,
      durasi: document.getElementById('fDurasi').value,
      emailAkun: document.getElementById('fEmailAkun').value.trim(),
      password: document.getElementById('fPassword').value.trim(),
      profile: document.getElementById('fProfile').value.trim(),
      pin: document.getElementById('fPin').value.trim(),
      nominal: Number(document.getElementById('fNominal').value) || 0,
      arusKas: document.getElementById('fArusKas').value,
      metodeBayar: document.getElementById('fMetode').value,
      tglExpired: document.getElementById('fTglExpired').value,
      catatan: document.getElementById('fCatatan').value.trim()
    };

    try {
      const isEdit = Boolean(txState.editingRow);
      if (isEdit) payload.rowNumber = txState.editingRow.rowNumber;

      const action = isEdit ? 'updateTransaction' : 'addTransaction';
      const res = await KookieApp.apiCall(action, payload);
      if (!res.ok) throw new Error(res.message || 'Gagal menyimpan transaksi.');

      closeTxModal();
      KookieApp.showToast(isEdit ? 'Transaksi berhasil diperbarui!' : `Transaksi ${res.kode} tersimpan!`);

      // Tampilkan banner salin format WA jika transaksi punya detail akun
      if (!isEdit && (payload.emailAkun || payload.profile)) {
        txState.lastSavedTx = { ...payload, kode: res.kode };
        document.getElementById('txQuickMsg').textContent =
          `Order ${res.kode} (${payload.namaPihak}) berhasil disimpan!`;
        document.getElementById('txQuickCopyBanner').classList.remove('hidden');
      }

      await loadTransactions();

      // Segarkan dashboard di latar belakang agar KPI selalu mutakhir
      if (typeof KookieApp.modules.dashboard === 'function') {
        KookieApp.modules.dashboard(true);
      }
    } catch (err) {
      KookieApp.showToast('Error: ' + err.message);
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<i data-lucide="save"></i><span>Simpan Transaksi</span>';
      lucide.createIcons();
    }
  }

  async function handleDeleteTx(item) {
    const ok = confirm(`Hapus transaksi ${item.kode} (${item.namaPihak} - ${KookieApp.formatRupiah(item.nominal)})?\n\nData akan dihapus permanen dari Google Sheets.`);
    if (!ok) return;

    try {
      KookieApp.showToast('Menghapus transaksi...');
      const res = await KookieApp.apiCall('deleteTransaction', {
        kode: item.kode,
        rowNumber: item.rowNumber
      });
      if (!res.ok) throw new Error(res.message || 'Gagal menghapus transaksi.');

      KookieApp.showToast(`Transaksi ${item.kode} dihapus.`);
      await loadTransactions();
      if (typeof KookieApp.modules.dashboard === 'function') {
        KookieApp.modules.dashboard(true);
      }
    } catch (err) {
      KookieApp.showToast('Gagal menghapus: ' + err.message);
    }
  }

  function copyAccountWA(t) {
    const lines = [
      '*KOOKIE STORE — DETAIL AKUN*',
      '────────────────────',
      `Customer : ${t.namaPihak || '-'}`,
      `Produk   : ${t.produk || '-'}${t.jenisAkun && t.jenisAkun !== '-' ? ' (' + t.jenisAkun + ')' : ''}`,
      `Durasi   : ${t.durasi || '-'}`,
      t.emailAkun ? `Email    : ${t.emailAkun}` : '',
      t.password ? `Password : ${t.password}` : '',
      t.profile ? `Profil   : ${t.profile}` : '',
      t.pin ? `PIN      : ${t.pin}` : '',
      t.tglExpired ? `Expired  : ${t.tglExpired}` : '',
      '────────────────────',
      'Mohon gunakan sesuai aturan & tidak mengubah password/PIN ya kak. Terima kasih sudah order di Kookie Store!'
    ].filter(Boolean);

    navigator.clipboard.writeText(lines.join('\n'))
      .then(() => KookieApp.showToast('Format kirim akun WA disalin!'))
      .catch(() => KookieApp.showToast('Gagal menyalin ke clipboard.'));
  }

  function exportCurrentCsv() {
    if (!txState.items.length) {
      KookieApp.showToast('Tidak ada data untuk diekspor.');
      return;
    }
    const headers = [
      'Kode', 'Tanggal', 'Kategori', 'Nama_Pihak', 'No_WA', 'Produk', 'Jenis_Akun',
      'Durasi', 'Email_Akun', 'Password', 'Profile', 'PIN', 'Nominal', 'Arus_Kas',
      'Metode_Bayar', 'Tgl_Expired', 'Catatan'
    ];
    const csvEscape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = txState.items.map(t => [
      t.kode, t.tanggal, t.kategori, t.namaPihak, t.noWa, t.produk, t.jenisAkun,
      t.durasi, t.emailAkun, t.password, t.profile, t.pin, t.nominal, t.arusKas,
      t.metodeBayar, t.tglExpired, t.catatan
    ].map(csvEscape).join(','));

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `KookieStore_Transaksi_Hal${txState.page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    KookieApp.showToast('File CSV halaman aktif berhasil diunduh.');
  }

  // Ekspos fungsi buka modal transaksi agar bisa dipanggil tombol "Renewal Cepat" di Tahap 6
  window.KookieTx = {
    openPrefilled(prefill) {
      KookieApp.switchTab('transaksi');
      setTimeout(() => {
        openTxModal(null);
        if (prefill.kategori) setSelectSafe('fKategori', prefill.kategori);
        if (prefill.namaPihak) document.getElementById('fNamaPihak').value = prefill.namaPihak;
        if (prefill.noWa) document.getElementById('fNoWa').value = prefill.noWa;
        if (prefill.produk) setSelectSafe('fProduk', prefill.produk);
        if (prefill.jenisAkun) setSelectSafe('fJenisAkun', prefill.jenisAkun);
        if (prefill.durasi) setSelectSafe('fDurasi', prefill.durasi);
        if (prefill.emailAkun) document.getElementById('fEmailAkun').value = prefill.emailAkun;
        if (prefill.password) document.getElementById('fPassword').value = prefill.password;
        if (prefill.profile) document.getElementById('fProfile').value = prefill.profile;
        if (prefill.pin) document.getElementById('fPin').value = prefill.pin;
        if (prefill.catatan) document.getElementById('fCatatan').value = prefill.catatan;
        const exp = calcExpiredDate(document.getElementById('fTanggal').value, document.getElementById('fDurasi').value);
        if (exp) document.getElementById('fTglExpired').value = exp;
      }, 250);
    }
  };

  KookieApp.registerModule('transaksi', async (force) => {
    buildTransaksiShell();
    await ensureDropdownsPopulated();
    if (!txState.initialized || force) {
      txState.initialized = true;
      await loadTransactions();
    }
  });
})();
