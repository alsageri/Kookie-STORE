/**
 * KOOKIE STORE HUB - MODUL TAHAP 6: MONITOR AKUN, SLOT PROFIL & CRM PELANGGAN
 * Terhubung ke endpoint getMonitorAkun dan getPelanggan pada Google Apps Script API.
 */

(function () {
  // ==================== STATE MONITOR AKUN ====================
  const akunState = {
    initialized: false,
    loading: false,
    subTab: 'slots', // 'slots' | 'emails'
    statusFilter: 'ALL',
    produkFilter: 'ALL',
    search: '',
    searchTimer: null,
    summary: { aktif: 0, akanKedaluwarsa: 0, kedaluwarsa: 0, total: 0 },
    emailUsage: [],
    items: []
  };

  // ==================== STATE PELANGGAN (CRM) ====================
  const crmState = {
    initialized: false,
    loading: false,
    search: '',
    sortBy: 'belanja', // 'belanja' | 'transaksi' | 'terbaru'
    searchTimer: null,
    totalPelanggan: 0,
    items: []
  };

  // ==================== 1. MODUL MONITOR AKUN & SLOT ====================

  function buildAkunShell() {
    const container = document.getElementById('view-akun');
    if (!container || container.dataset.stage === '6') return;

    container.dataset.stage = '6';
    container.innerHTML = `
      <div class="tx-header">
        <div>
          <div class="dash-greeting">Monitor Akun &amp; Slot Profil</div>
          <p class="dash-meta" id="akunMetaInfo">Memantau masa aktif akun digital dari riwayat transaksi...</p>
        </div>
        <div class="subtab-pills" role="tablist">
          <button type="button" class="subtab-btn active" data-subtab="slots">
            <i data-lucide="tv-minimal-play"></i>
            <span>Slot Pelanggan</span>
          </button>
          <button type="button" class="subtab-btn" data-subtab="emails">
            <i data-lucide="layers"></i>
            <span>Kapasitas per Email</span>
          </button>
        </div>
      </div>

      <!-- 4 Kartu Filter Status Cepat -->
      <div class="akun-kpi-grid">
        <button type="button" class="akun-stat-card active" data-status-card="ALL">
          <span class="akun-stat-label">Total Termonitor</span>
          <strong class="akun-stat-num" id="stAkunTotal">0</strong>
        </button>
        <button type="button" class="akun-stat-card butter" data-status-card="Akan Kedaluwarsa">
          <span class="akun-stat-label">Akan Habis (&le; 3 Hari)</span>
          <strong class="akun-stat-num" id="stAkunSoon">0</strong>
        </button>
        <button type="button" class="akun-stat-card sage" data-status-card="Aktif">
          <span class="akun-stat-label">Status Aktif</span>
          <strong class="akun-stat-num" id="stAkunAktif">0</strong>
        </button>
        <button type="button" class="akun-stat-card terracotta" data-status-card="Kedaluwarsa">
          <span class="akun-stat-label">Kedaluwarsa</span>
          <strong class="akun-stat-num" id="stAkunExpired">0</strong>
        </button>
      </div>

      <!-- Filter Bar Akun -->
      <div class="clay-card tx-filter-card" id="akunFilterBar">
        <div class="akun-filter-row">
          <div class="tx-search-wrap" style="flex:1;">
            <i data-lucide="search"></i>
            <input
              type="text"
              id="akunSearch"
              placeholder="Cari nama customer, email akun, nama profil, atau produk..."
            />
          </div>
          <select id="akunProdukFilter" class="clay-select" aria-label="Filter Produk">
            <option value="ALL">Semua Produk</option>
          </select>
          <select id="akunStatusFilter" class="clay-select" aria-label="Filter Status">
            <option value="ALL">Semua Status</option>
            <option value="Akan Kedaluwarsa">Akan Kedaluwarsa</option>
            <option value="Aktif">Aktif</option>
            <option value="Kedaluwarsa">Kedaluwarsa</option>
          </select>
        </div>
      </div>

      <!-- Loading -->
      <div id="akunLoading" class="clay-card dash-loading hidden">
        <div class="spinner"></div>
        <span>Memindai status akun dan slot profil...</span>
      </div>

      <!-- Sub-view A: Daftar Kartu Slot Pelanggan -->
      <div id="akunSlotsWrap" class="akun-cards-grid"></div>

      <!-- Sub-view B: Rekap Kapasitas Slot per Email (Pengganti CHECKK) -->
      <div id="akunEmailsWrap" class="clay-card tx-table-card hidden">
        <div class="table-scroll">
          <table class="clay-table">
            <thead>
              <tr>
                <th>Email Akun</th>
                <th>Produk</th>
                <th class="num">User Aktif</th>
                <th>Profil Terpakai</th>
                <th class="num">Aksi</th>
              </tr>
            </thead>
            <tbody id="tbodyEmailUsage"></tbody>
          </table>
        </div>
      </div>
    `;

    bindAkunEvents();
    lucide.createIcons();
  }

  function bindAkunEvents() {
    // Sub-tab switch
    document.querySelectorAll('.subtab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        akunState.subTab = btn.dataset.subtab;
        document.querySelectorAll('.subtab-btn').forEach(b =>
          b.classList.toggle('active', b.dataset.subtab === akunState.subTab)
        );
        const isSlots = akunState.subTab === 'slots';
        document.getElementById('akunSlotsWrap').classList.toggle('hidden', !isSlots);
        document.getElementById('akunEmailsWrap').classList.toggle('hidden', isSlots);
        document.getElementById('akunFilterBar').classList.toggle('hidden', !isSlots);
      });
    });

    // Klik kartu status
    document.querySelectorAll('.akun-stat-card').forEach(card => {
      card.addEventListener('click', () => {
        akunState.statusFilter = card.dataset.statusCard;
        document.getElementById('akunStatusFilter').value = akunState.statusFilter;
        syncStatusCardHighlight();
        loadMonitorAkun();
      });
    });

    // Search input
    document.getElementById('akunSearch').addEventListener('input', (e) => {
      clearTimeout(akunState.searchTimer);
      akunState.searchTimer = setTimeout(() => {
        akunState.search = e.target.value.trim();
        loadMonitorAkun();
      }, 380);
    });

    // Dropdown filters
    document.getElementById('akunProdukFilter').addEventListener('change', (e) => {
      akunState.produkFilter = e.target.value;
      loadMonitorAkun();
    });

    document.getElementById('akunStatusFilter').addEventListener('change', (e) => {
      akunState.statusFilter = e.target.value;
      syncStatusCardHighlight();
      loadMonitorAkun();
    });

    // Delegasi tombol aksi pada kartu akun
    document.getElementById('akunSlotsWrap').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-act]');
      if (!btn) return;
      const item = akunState.items[Number(btn.dataset.idx)];
      if (!item) return;

      const act = btn.dataset.act;
      if (act === 'remind') copyReminderWA(item);
      else if (act === 'detail') copyDetailAkunWA(item);
      else if (act === 'renew') triggerRenewal(item);
    });

    // Delegasi klik filter email dari tabel Kapasitas per Email
    document.getElementById('tbodyEmailUsage').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-email]');
      if (!btn) return;
      const email = btn.dataset.email;
      akunState.subTab = 'slots';
      akunState.statusFilter = 'ALL';
      akunState.search = email;

      document.querySelectorAll('.subtab-btn').forEach(b =>
        b.classList.toggle('active', b.dataset.subtab === 'slots')
      );
      document.getElementById('akunSlotsWrap').classList.remove('hidden');
      document.getElementById('akunEmailsWrap').classList.add('hidden');
      document.getElementById('akunFilterBar').classList.remove('hidden');
      document.getElementById('akunSearch').value = email;
      document.getElementById('akunStatusFilter').value = 'ALL';
      syncStatusCardHighlight();
      loadMonitorAkun();
    });
  }

  function syncStatusCardHighlight() {
    document.querySelectorAll('.akun-stat-card').forEach(card => {
      card.classList.toggle('active', card.dataset.statusCard === akunState.statusFilter);
    });
  }

  async function populateAkunProducts() {
    if (!KookieApp.state.settings) {
      const res = await KookieApp.apiCall('getSettings');
      if (res.ok && res.data) KookieApp.state.settings = res.data;
    }
    const prods = (KookieApp.state.settings && KookieApp.state.settings.dropdowns.produk) || [];
    const sel = document.getElementById('akunProdukFilter');
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = '<option value="ALL">Semua Produk</option>' +
      prods.map(p => `<option value="${KookieApp.escapeHtml(p)}">${KookieApp.escapeHtml(p)}</option>`).join('');
    if (prev && [...sel.options].some(o => o.value === prev)) sel.value = prev;
  }

  async function loadMonitorAkun() {
    if (akunState.loading) return;
    akunState.loading = true;

    const loadEl = document.getElementById('akunLoading');
    const wrapEl = document.getElementById('akunSlotsWrap');
    if (loadEl) loadEl.classList.remove('hidden');
    if (wrapEl) wrapEl.classList.add('opacity-50');

    try {
      const res = await KookieApp.apiCall('getMonitorAkun', {
        status: akunState.statusFilter,
        produk: akunState.produkFilter,
        search: akunState.search,
        limit: 400
      });

      if (!res.ok || !res.data) throw new Error(res.message || 'Gagal memuat monitor akun.');

      akunState.summary = res.data.summary || { aktif: 0, akanKedaluwarsa: 0, kedaluwarsa: 0, total: 0 };
      akunState.emailUsage = res.data.emailUsage || [];
      akunState.items = res.data.items || [];

      renderAkunView();
    } catch (err) {
      KookieApp.showToast('Monitor Akun error: ' + err.message);
    } finally {
      akunState.loading = false;
      if (loadEl) loadEl.classList.add('hidden');
      if (wrapEl) wrapEl.classList.remove('opacity-50');
    }
  }

  function renderAkunView() {
    const esc = KookieApp.escapeHtml;
    const s = akunState.summary;

    document.getElementById('stAkunTotal').textContent = s.total.toLocaleString('id-ID');
    document.getElementById('stAkunSoon').textContent = s.akanKedaluwarsa.toLocaleString('id-ID');
    document.getElementById('stAkunAktif').textContent = s.aktif.toLocaleString('id-ID');
    document.getElementById('stAkunExpired').textContent = s.kedaluwarsa.toLocaleString('id-ID');

    document.getElementById('akunMetaInfo').textContent =
      `Menampilkan ${akunState.items.length} slot akun • ${akunState.emailUsage.length} email aktif digunakan`;

    // Render kartu slot pelanggan
    const grid = document.getElementById('akunSlotsWrap');
    if (!akunState.items.length) {
      grid.innerHTML = `
        <div class="clay-card empty-stage" style="grid-column:1/-1;">
          <h3>Tidak ada akun yang cocok</h3>
          <p>Ubah filter status/produk atau kata kunci pencarian untuk melihat akun lainnya.</p>
        </div>
      `;
    } else {
      grid.innerHTML = akunState.items.map((a, idx) => {
        const stLow = a.status.toLowerCase();
        let stClass = 'terracotta';
        let sisaText = a.sisaHari > -900 ? `Lewat ${Math.abs(a.sisaHari)} hari` : 'Tanpa tanggal exp';

        if (stLow === 'aktif') {
          stClass = 'sage';
          sisaText = `Sisa ${a.sisaHari} hari`;
        } else if (stLow.includes('akan')) {
          stClass = 'butter';
          sisaText = a.sisaHari === 0 ? 'Berakhir HARI INI' : `Sisa ${a.sisaHari} hari`;
        }

        const waMsg = encodeURIComponent(buildReminderText(a));
        const waLink = a.noWa ? `https://wa.me/${esc(a.noWa)}?text=${waMsg}` : '';

        return `
          <article class="akun-card ${stClass}">
            <div class="akun-card-top">
              <div>
                <div class="akun-cust-name">${esc(a.namaCustomer || 'Tanpa Nama')}</div>
                <div class="akun-prod-line">
                  <b>${esc(a.produk || '-')}</b> &bull; ${esc(a.jenisAkun)} &bull; ${esc(a.durasi)}
                </div>
              </div>
              <div class="akun-status-col">
                <span class="badge-pill ${stClass}">${esc(a.status)}</span>
                <span class="akun-days">${esc(sisaText)}</span>
              </div>
            </div>

            <div class="cred-box sensitive-value">
              <div class="cred-row">
                <span>Email</span>
                <strong>${esc(a.emailAkun || '-')}</strong>
              </div>
              <div class="cred-row">
                <span>Password</span>
                <strong>${esc(a.password || '-')}</strong>
              </div>
              <div class="cred-row">
                <span>Profil / PIN</span>
                <strong>${esc(a.profile)} &bull; PIN ${esc(a.pin)}</strong>
              </div>
              <div class="cred-row">
                <span>Masa Aktif</span>
                <strong>${esc(a.tglOrder || '-')} &rarr; ${esc(a.tglExpired || '-')}</strong>
              </div>
            </div>

            <div class="akun-card-actions">
              <button type="button" class="btn-chip sage" data-act="remind" data-idx="${idx}">
                <i data-lucide="bell-ring"></i>
                <span>Salin Pengingat</span>
              </button>
              ${waLink ? `
                <a href="${waLink}" target="_blank" rel="noopener" class="btn-chip outline">
                  <i data-lucide="message-circle"></i>
                  <span>Chat WA</span>
                </a>
              ` : ''}
              <button type="button" class="btn-chip outline" data-act="detail" data-idx="${idx}" title="Salin Login Akun">
                <i data-lucide="copy"></i>
              </button>
              <button type="button" class="btn-chip maroon" data-act="renew" data-idx="${idx}">
                <i data-lucide="rotate-cw"></i>
                <span>Renewal</span>
              </button>
            </div>
          </article>
        `;
      }).join('');
    }

    // Render tabel kapasitas email
    const tbodyEmail = document.getElementById('tbodyEmailUsage');
    tbodyEmail.innerHTML = akunState.emailUsage.map(e => {
      const isNetflix = String(e.produk || '').toUpperCase() === 'NETFLIX';
      const isOver = isNetflix && e.userAktif > 5;
      const profilBadges = (e.profilList || [])
        .map(p => `<span class="profile-tag">${esc(p)}</span>`)
        .join(' ') || '<span class="muted-dash">-</span>';

      return `
        <tr>
          <td class="font-bold sensitive-value">${esc(e.email)}</td>
          <td>${esc(e.produk || '-')}</td>
          <td class="num">
            <span class="badge-pill ${isOver ? 'terracotta' : 'sage'}">
              ${e.userAktif} user${isOver ? ' (Penuh!)' : ''}
            </span>
          </td>
          <td class="wrap-cell">${profilBadges}</td>
          <td class="num">
            <button type="button" class="btn-pill" data-email="${esc(e.email)}">Lihat Slot</button>
          </td>
        </tr>
      `;
    }).join('') || '<tr><td colspan="5" class="empty-cell">Belum ada akun aktif terdeteksi.</td></tr>';

    lucide.createIcons();
  }

  function buildReminderText(a) {
    const nama = a.namaCustomer || 'Kak';
    const prod = a.produk || 'layanan premium';
    const exp = a.tglExpired || 'segera';
    if (a.status.toLowerCase().includes('akan')) {
      return `Halo kak ${nama}, izin menginformasikan masa aktif langganan *${prod}* kakak akan berakhir pada *${exp}* (${a.sisaHari === 0 ? 'hari ini' : a.sisaHari + ' hari lagi'}). Apakah ingin diperpanjang kak? Terima kasih!`;
    }
    return `Halo kak ${nama}, izin menginformasikan langganan *${prod}* kakak telah berakhir pada *${exp}*. Kabari ya kak jika ingin perpanjang kembali. Terima kasih!`;
  }

  function copyReminderWA(a) {
    navigator.clipboard.writeText(buildReminderText(a))
      .then(() => KookieApp.showToast('Pesan pengingat WA disalin!'))
      .catch(() => KookieApp.showToast('Gagal menyalin pesan.'));
  }

  function copyDetailAkunWA(a) {
    const text = [
      '*KOOKIE STORE — DETAIL AKUN*',
      `Customer : ${a.namaCustomer || '-'}`,
      `Produk   : ${a.produk || '-'} (${a.jenisAkun})`,
      `Email    : ${a.emailAkun || '-'}`,
      `Password : ${a.password || '-'}`,
      `Profil   : ${a.profile} | PIN: ${a.pin}`,
      `Expired  : ${a.tglExpired || '-'}`
    ].join('\n');
    navigator.clipboard.writeText(text)
      .then(() => KookieApp.showToast('Detail login akun disalin!'));
  }

  function triggerRenewal(a) {
    if (window.KookieTx && typeof window.KookieTx.openPrefilled === 'function') {
      window.KookieTx.openPrefilled({
        kategori: 'Renewal',
        namaPihak: a.namaCustomer,
        noWa: a.noWa,
        produk: a.produk,
        jenisAkun: a.jenisAkun,
        durasi: a.durasi && a.durasi !== '-' ? a.durasi : '1 Bulan',
        emailAkun: a.emailAkun,
        password: a.password,
        profile: a.profile !== '-' ? a.profile : '',
        pin: a.pin !== '-' ? a.pin : '',
        catatan: `Perpanjangan dari ${a.kode || 'akun sebelumnya'}`
      });
    } else {
      KookieApp.showToast('Pastikan file transaksi.js sudah terpasang.');
    }
  }

  // ==================== 2. MODUL DIREKTORI PELANGGAN (CRM) ====================

  function buildPelangganShell() {
    const container = document.getElementById('view-pelanggan');
    if (!container || container.dataset.stage === '6') return;

    container.dataset.stage = '6';
    container.innerHTML = `
      <div class="tx-header">
        <div>
          <div class="dash-greeting">Direktori Pelanggan (CRM)</div>
          <p class="dash-meta" id="crmMetaInfo">Merangkum data pelanggan otomatis dari riwayat transaksi...</p>
        </div>
      </div>

      <!-- Ringkasan CRM -->
      <div class="grid-3" style="margin-bottom:16px;">
        <div class="clay-card">
          <div class="card-kicker">Total Pelanggan Unik</div>
          <div class="card-big-num" id="crmTotalCust">0</div>
          <p class="card-note">Otomatis dikelompokkan dari tab <code>TRANSAKSI</code></p>
        </div>
        <div class="clay-card">
          <div class="card-kicker">Kontak WhatsApp Aktif</div>
          <div class="card-big-num" id="crmWithWa">0</div>
          <p class="card-note">Siap dihubungi langsung 1 klik ke WhatsApp</p>
        </div>
        <div class="clay-card">
          <div class="card-kicker">Pelanggan Repeat Order (&ge; 2x)</div>
          <div class="card-big-num" id="crmRepeat">0</div>
          <p class="card-note">Pelanggan loyal yang melakukan transaksi berulang</p>
        </div>
      </div>

      <!-- Search & Sort Bar -->
      <div class="clay-card tx-filter-card">
        <div class="akun-filter-row">
          <div class="tx-search-wrap" style="flex:1;">
            <i data-lucide="search"></i>
            <input
              type="text"
              id="crmSearch"
              placeholder="Cari nama pelanggan, nomor WhatsApp, atau produk favorit..."
            />
          </div>
          <select id="crmSort" class="clay-select" aria-label="Urutkan Pelanggan">
            <option value="belanja">Urutkan: Total Belanja Tertinggi</option>
            <option value="transaksi">Urutkan: Transaksi Terbanyak</option>
            <option value="terbaru">Urutkan: Pembelian Terbaru</option>
          </select>
        </div>
      </div>

      <!-- Loading -->
      <div id="crmLoading" class="clay-card dash-loading hidden">
        <div class="spinner"></div>
        <span>Menyusun direktori pelanggan...</span>
      </div>

      <!-- Daftar Pelanggan -->
      <div id="crmGrid" class="crm-grid"></div>
    `;

    document.getElementById('crmSearch').addEventListener('input', (e) => {
      clearTimeout(crmState.searchTimer);
      crmState.searchTimer = setTimeout(() => {
        crmState.search = e.target.value.trim();
        loadPelanggan();
      }, 380);
    });

    document.getElementById('crmSort').addEventListener('change', (e) => {
      crmState.sortBy = e.target.value;
      renderPelanggan();
    });

    document.getElementById('crmGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-crm-act]');
      if (!btn) return;
      const item = crmState.items[Number(btn.dataset.idx)];
      if (!item) return;

      const act = btn.dataset.crmAct;
      if (act === 'copywa') {
        navigator.clipboard.writeText(item.noWa)
          .then(() => KookieApp.showToast(`Nomor WA ${item.nama} disalin!`));
      } else if (act === 'reorder') {
        if (window.KookieTx && typeof window.KookieTx.openPrefilled === 'function') {
          window.KookieTx.openPrefilled({
            kategori: 'Order',
            namaPihak: item.nama,
            noWa: item.noWa,
            produk: item.produkFavorit && item.produkFavorit !== '-' ? item.produkFavorit : 'NETFLIX'
          });
        }
      }
    });

    lucide.createIcons();
  }

  async function loadPelanggan() {
    if (crmState.loading) return;
    crmState.loading = true;

    const loadEl = document.getElementById('crmLoading');
    const gridEl = document.getElementById('crmGrid');
    if (loadEl) loadEl.classList.remove('hidden');
    if (gridEl) gridEl.classList.add('opacity-50');

    try {
      const res = await KookieApp.apiCall('getPelanggan', {
        search: crmState.search,
        limit: 400
      });
      if (!res.ok || !res.data) throw new Error(res.message || 'Gagal memuat pelanggan.');

      crmState.totalPelanggan = res.data.totalPelanggan || 0;
      crmState.items = res.data.items || [];
      renderPelanggan();
    } catch (err) {
      KookieApp.showToast('CRM error: ' + err.message);
    } finally {
      crmState.loading = false;
      if (loadEl) loadEl.classList.add('hidden');
      if (gridEl) gridEl.classList.remove('opacity-50');
    }
  }

  function renderPelanggan() {
    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;

    const sorted = [...crmState.items];
    if (crmState.sortBy === 'transaksi') {
      sorted.sort((a, b) => b.totalTransaksi - a.totalTransaksi);
    } else if (crmState.sortBy === 'terbaru') {
      sorted.sort((a, b) => (b.terakhirBeli || '').localeCompare(a.terakhirBeli || ''));
    } else {
      sorted.sort((a, b) => b.totalBelanja - a.totalBelanja);
    }
    crmState.items = sorted;

    const withWaCount = sorted.filter(c => Boolean(c.noWa)).length;
    const repeatCount = sorted.filter(c => c.totalTransaksi >= 2).length;

    document.getElementById('crmTotalCust').textContent = crmState.totalPelanggan.toLocaleString('id-ID');
    document.getElementById('crmWithWa').textContent = withWaCount.toLocaleString('id-ID');
    document.getElementById('crmRepeat').textContent = repeatCount.toLocaleString('id-ID');
    document.getElementById('crmMetaInfo').textContent =
      `Menampilkan ${sorted.length} dari ${crmState.totalPelanggan.toLocaleString('id-ID')} pelanggan terdaftar`;

    const grid = document.getElementById('crmGrid');
    if (!sorted.length) {
      grid.innerHTML = `
        <div class="clay-card empty-stage" style="grid-column:1/-1;">
          <h3>Belum ada data pelanggan</h3>
          <p>Data pelanggan akan otomatis muncul setelah ada transaksi kategori Order atau Renewal.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = sorted.map((c, idx) => {
      const isVip = c.totalTransaksi >= 3 || c.totalBelanja >= 100000;
      const initial = (c.nama || '?').charAt(0).toUpperCase();
      const greet = encodeURIComponent(`Halo kak ${c.nama}, terima kasih sudah berlangganan di Kookie Store!`);

      return `
        <article class="crm-card">
          <div class="crm-top">
            <div class="crm-avatar ${isVip ? 'vip' : ''}">${esc(initial)}</div>
            <div class="crm-identity">
              <div class="crm-name-row">
                <span class="crm-name">${esc(c.nama)}</span>
                ${isVip ? '<span class="badge-pill butter">VIP</span>' : ''}
              </div>
              <div class="crm-phone">${c.noWa ? esc(c.noWa) : 'Nomor WA belum tercatat'}</div>
            </div>
          </div>

          <div class="crm-metrics">
            <div>
              <span>Total Belanja</span>
              <strong class="sensitive-value">${fmt(c.totalBelanja)}</strong>
            </div>
            <div>
              <span>Order</span>
              <strong>${c.totalTransaksi}x</strong>
            </div>
            <div>
              <span>Favorit</span>
              <strong>${esc(c.produkFavorit || '-')}</strong>
            </div>
          </div>

          <div class="crm-last">
            Terakhir beli: <b>${esc(c.terakhirBeli || '-')}</b> (${esc(c.produkTerakhir || '-')})
          </div>

          <div class="akun-card-actions">
            ${c.noWa ? `
              <a href="https://wa.me/${esc(c.noWa)}?text=${greet}" target="_blank" rel="noopener" class="btn-chip sage">
                <i data-lucide="message-circle"></i>
                <span>Chat WA</span>
              </a>
              <button type="button" class="btn-chip outline" data-crm-act="copywa" data-idx="${idx}" title="Salin Nomor WA">
                <i data-lucide="copy"></i>
              </button>
            ` : ''}
            <button type="button" class="btn-chip maroon" data-crm-act="reorder" data-idx="${idx}">
              <i data-lucide="plus"></i>
              <span>Order Baru</span>
            </button>
          </div>
        </article>
      `;
    }).join('');

    lucide.createIcons();
  }

  // ==================== REGISTRASI MODUL ====================

  KookieApp.registerModule('akun', async (force) => {
    buildAkunShell();
    await populateAkunProducts();
    if (!akunState.initialized || force) {
      akunState.initialized = true;
      await loadMonitorAkun();
    }
  });

  KookieApp.registerModule('pelanggan', async (force) => {
    buildPelangganShell();
    if (!crmState.initialized || force) {
      crmState.initialized = true;
      await loadPelanggan();
    }
  });
})();
