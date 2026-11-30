/**
 * KOOKIE STORE HUB - MODUL TAHAP 7: PENGATURAN, AUDIT DATA & UTILITAS PWA
 * Terhubung ke endpoint getSettings, updateSettings, dan getTransactions.
 */

(function () {
  const setState = {
    initialized: false,
    loading: false,
    saving: false,
    data: null
  };

  function buildPengaturanShell() {
    const container = document.getElementById('view-pengaturan');
    if (!container || container.dataset.stage === '7') return;

    container.dataset.stage = '7';
    container.innerHTML = `
      <div class="tx-header">
        <div>
          <div class="dash-greeting">Pengaturan Sistem &amp; Parameter</div>
          <p class="dash-meta">Perubahan disimpan langsung ke tab <code>PENGATURAN</code> di Google Sheets Master.</p>
        </div>
        <div class="tx-header-actions">
          <button type="button" id="btnBackupSettings" class="btn-pill">
            <i data-lucide="download"></i>
            <span>Backup JSON</span>
          </button>
        </div>
      </div>

      <div id="setLoading" class="clay-card dash-loading hidden">
        <div class="spinner"></div>
        <span>Memuat konfigurasi dari Google Sheets...</span>
      </div>

      <div id="setBody" class="set-grid-layout">
        <!-- KIRI: Form Saldo Awal 6 Rekening + Parameter Keuangan -->
        <form id="formSettingsMaster" class="set-main-col">
          <!-- Kartu 1: Saldo Awal Rekening -->
          <div class="clay-card">
            <div class="section-head">
              <div>
                <h3 class="section-title">Saldo Awal 6 Rekening</h3>
                <p class="section-sub">Menjadi titik awal perhitungan otomatis Posisi Kas di Dashboard</p>
              </div>
              <span class="kpi-icon maroon"><i data-lucide="landmark"></i></span>
            </div>

            <div id="listSaldoAwal" class="set-rek-grid"></div>
          </div>

          <!-- Kartu 2: Dana Titipan BCA & Kas Ibu Intan -->
          <div class="clay-card">
            <div class="section-head">
              <div>
                <h3 class="section-title">Dana Titipan BCA &amp; Kas Ibu Intan</h3>
                <p class="section-sub">Total Wajib Mengendap BCA dihitung otomatis oleh rumus spreadsheet</p>
              </div>
              <span class="kpi-icon butter"><i data-lucide="shield-check"></i></span>
            </div>

            <div class="form-grid-2">
              <div class="field-group">
                <label for="pTitipanKakung">Titipan BCA — Uang Kakung (Rp)</label>
                <input id="pTitipanKakung" type="number" step="1" class="sensitive-input" />
              </div>
              <div class="field-group">
                <label for="pTitipanIbu">Titipan BCA — Uang Ibu dari Kakung (Rp)</label>
                <input id="pTitipanIbu" type="number" step="1" class="sensitive-input" />
              </div>
            </div>

            <div class="bca-preview-bar">
              <span>Estimasi Total Wajib Mengendap di BCA:</span>
              <strong id="previewTotalBca" class="sensitive-value">Rp 0</strong>
            </div>

            <div class="form-grid-2" style="margin-top:12px;">
              <div class="field-group">
                <label for="pSaldoIbu">Saldo Awal Kas Ibu Intan (Rp)</label>
                <input id="pSaldoIbu" type="number" step="1" class="sensitive-input" />
              </div>
              <div class="field-group">
                <label for="pModalPutar">Target Modal Putar Bulan Berikutnya (Rp)</label>
                <input id="pModalPutar" type="number" step="1" class="sensitive-input" />
              </div>
            </div>
          </div>

          <!-- Kartu 3: Persentase Alokasi Keuntungan -->
          <div class="clay-card">
            <div class="section-head">
              <div>
                <h3 class="section-title">Persentase Alokasi Keuntungan</h3>
                <p class="section-sub">Pembagian saldo keuntungan akhir setelah dikurangi modal putar</p>
              </div>
              <span id="alokPctBadge" class="badge-pill sage">Total: 100%</span>
            </div>

            <div class="form-grid-3">
              <div class="field-group">
                <label for="pPctCharity">Charity (%)</label>
                <input id="pPctCharity" type="number" min="0" max="100" step="1" />
              </div>
              <div class="field-group">
                <label for="pPctOwner">Owner (%)</label>
                <input id="pPctOwner" type="number" min="0" max="100" step="1" />
              </div>
              <div class="field-group">
                <label for="pPctSaving">Saving (%)</label>
                <input id="pPctSaving" type="number" min="0" max="100" step="1" />
              </div>
            </div>

            <div class="set-save-bar">
              <span class="field-hint">Pastikan total persentase = 100% sebelum menyimpan.</span>
              <button type="submit" id="btnSaveSettings" class="btn-primary">
                <i data-lucide="save"></i>
                <span>Simpan Semua Pengaturan</span>
              </button>
            </div>
          </div>
        </form>

        <!-- KANAN: Audit Kesehatan Data + Info Koneksi & Master Dropdown -->
        <div class="set-side-col">
          <!-- Audit Kebersihan Data -->
          <div class="clay-card">
            <div class="section-head compact">
              <div>
                <h3 class="section-title">Cek Kesehatan Data Transaksi</h3>
                <p class="section-sub">Deteksi format tidak rapi pada 200 transaksi terbaru</p>
              </div>
              <span class="kpi-icon sage"><i data-lucide="stethoscope"></i></span>
            </div>

            <button type="button" id="btnRunAudit" class="btn-pill accent" style="width:100%;justify-content:center;margin-bottom:12px;">
              <i data-lucide="scan-search"></i>
              <span>Mulai Pindai Data</span>
            </button>

            <div id="auditResult" class="audit-box">
              <p class="card-note">Klik tombol di atas untuk memeriksa apakah ada baris copas yang tanggal, arus kas, nominal, atau metode bayarnya belum standar.</p>
            </div>
          </div>

          <!-- Koneksi API & Keamanan -->
          <div class="clay-card">
            <div class="section-head compact">
              <div>
                <h3 class="section-title">Koneksi &amp; Keamanan</h3>
                <p class="section-sub">Pengaturan lokal browser perangkat ini</p>
              </div>
              <span class="kpi-icon terracotta"><i data-lucide="lock"></i></span>
            </div>

            <div class="field-group" style="margin-bottom:10px;">
              <label for="setApiUrl">URL API Google Apps Script</label>
              <input id="setApiUrl" type="url" readonly />
            </div>

            <div class="set-util-btns">
              <button type="button" id="btnPingServer" class="btn-pill">
                <i data-lucide="activity"></i>
                <span>Tes Ping</span>
              </button>
              <button type="button" id="btnChangeApi" class="btn-pill">
                <i data-lucide="link-2"></i>
                <span>Ganti URL</span>
              </button>
            </div>

            <div class="security-tip">
              <b>Tips Keamanan:</b> Untuk mengganti username/password login, buka Google Sheets → <b>Ekstensi → Apps Script → Setelan Proyek → Properti Skrip</b> (<code>APP_USERNAME</code> &amp; <code>APP_PASSWORD</code>).
            </div>
          </div>

          <!-- Referensi Master Produk & Dropdown -->
          <div class="clay-card">
            <div class="section-head compact">
              <div>
                <h3 class="section-title">Daftar Master Dropdown</h3>
                <p class="section-sub">Untuk menambah produk baru, cukup tambahkan di kolom B tab <code>PENGATURAN</code></p>
              </div>
            </div>
            <div id="masterTagsWrap" class="master-tags"></div>
          </div>
        </div>
      </div>
    `;

    bindPengaturanEvents();
    lucide.createIcons();
  }

  function bindPengaturanEvents() {
    // Live preview total BCA
    const updateBcaPreview = () => {
      const k = Number(document.getElementById('pTitipanKakung').value) || 0;
      const i = Number(document.getElementById('pTitipanIbu').value) || 0;
      document.getElementById('previewTotalBca').textContent = KookieApp.formatRupiah(k + i);
    };
    document.getElementById('pTitipanKakung').addEventListener('input', updateBcaPreview);
    document.getElementById('pTitipanIbu').addEventListener('input', updateBcaPreview);

    // Live validasi total persentase alokasi
    const updatePctBadge = () => {
      const c = Number(document.getElementById('pPctCharity').value) || 0;
      const o = Number(document.getElementById('pPctOwner').value) || 0;
      const s = Number(document.getElementById('pPctSaving').value) || 0;
      const total = c + o + s;
      const badge = document.getElementById('alokPctBadge');
      badge.textContent = `Total: ${total}%`;
      badge.className = total === 100 ? 'badge-pill sage' : 'badge-pill terracotta';
    };
    ['pPctCharity', 'pPctOwner', 'pPctSaving'].forEach(id => {
      document.getElementById(id).addEventListener('input', updatePctBadge);
    });

    // Simpan Pengaturan
    document.getElementById('formSettingsMaster').addEventListener('submit', handleSaveSettings);

    // Pindai Kesehatan Data
    document.getElementById('btnRunAudit').addEventListener('click', runDataAudit);

    // Backup JSON
    document.getElementById('btnBackupSettings').addEventListener('click', backupSettingsJson);

    // Tes Ping Server
    document.getElementById('btnPingServer').addEventListener('click', async () => {
      try {
        KookieApp.showToast('Menghubungi server...');
        const res = await KookieApp.apiCall('ping', {}, { skipAuth: true });
        if (res.ok) KookieApp.showToast('API ONLINE & merespons lancar!');
        else KookieApp.showToast('Server merespons tidak normal.');
      } catch (err) {
        KookieApp.showToast('Ping gagal: ' + err.message);
      }
    });

    // Ganti URL API
    document.getElementById('btnChangeApi').addEventListener('click', () => {
      const current = KookieApp.getApiUrl();
      const next = prompt('Tempel URL Web App Google Apps Script baru (/exec):', current);
      if (!next || next.trim() === current) return;
      localStorage.setItem('kookie_api_url', next.trim());
      document.getElementById('setApiUrl').value = next.trim();
      KookieApp.showToast('URL API diperbarui. Klik Sinkron untuk memuat ulang.');
    });
  }

  async function loadPengaturan(force = false) {
    buildPengaturanShell();
    if (setState.loading) return;
    if (setState.initialized && !force) return;

    setState.loading = true;
    const loadEl = document.getElementById('setLoading');
    if (loadEl) loadEl.classList.remove('hidden');

    try {
      const res = await KookieApp.apiCall('getSettings');
      if (!res.ok || !res.data) throw new Error(res.message || 'Gagal mengambil pengaturan.');

      setState.data = res.data;
      setState.initialized = true;
      KookieApp.state.settings = res.data;
      renderPengaturan(res.data);
    } catch (err) {
      KookieApp.showToast('Error pengaturan: ' + err.message);
    } finally {
      setState.loading = false;
      if (loadEl) loadEl.classList.add('hidden');
    }
  }

  function renderPengaturan(s) {
    const esc = KookieApp.escapeHtml;

    // 1. Saldo awal rekening
    const rekWrap = document.getElementById('listSaldoAwal');
    rekWrap.innerHTML = (s.saldoAwal || []).map((r, idx) => `
      <div class="field-group">
        <label for="rekSaldo_${idx}">${esc(r.rekening)}</label>
        <input
          id="rekSaldo_${idx}"
          type="number"
          step="1"
          data-rek="${esc(r.rekening)}"
          value="${Number(r.saldoAwal) || 0}"
        />
        <span class="field-hint">${esc(r.keterangan || '-')}</span>
      </div>
    `).join('');

    // 2. Parameter keuangan
    const p = s.parameter || {};
    const val = (k, def = 0) => (p[k] ? Number(p[k].nilai) || 0 : def);
    const toPct = (v) => (v <= 1 ? Math.round(v * 100) : Math.round(v));

    const kakung = val('Titipan_BCA_Kakung');
    const ibuKakung = val('Titipan_BCA_Ibu_Dari_Kakung');

    document.getElementById('pTitipanKakung').value = kakung;
    document.getElementById('pTitipanIbu').value = ibuKakung;
    document.getElementById('previewTotalBca').textContent = KookieApp.formatRupiah(kakung + ibuKakung);
    document.getElementById('pSaldoIbu').value = val('Saldo_Awal_Ibu_Intan');
    document.getElementById('pModalPutar').value = val('Modal_Putar_Bulan_Berikut', 930000);

    const cPct = toPct(val('Alokasi_Charity_Pct', 0.10));
    const oPct = toPct(val('Alokasi_Owner_Pct', 0.30));
    const sPct = toPct(val('Alokasi_Saving_Pct', 0.60));
    document.getElementById('pPctCharity').value = cPct;
    document.getElementById('pPctOwner').value = oPct;
    document.getElementById('pPctSaving').value = sPct;

    const totalPct = cPct + oPct + sPct;
    const badge = document.getElementById('alokPctBadge');
    badge.textContent = `Total: ${totalPct}%`;
    badge.className = totalPct === 100 ? 'badge-pill sage' : 'badge-pill terracotta';

    // 3. URL API
    document.getElementById('setApiUrl').value = KookieApp.getApiUrl();

    // 4. Master Produk tags
    const tagsWrap = document.getElementById('masterTagsWrap');
    const prods = (s.dropdowns && s.dropdowns.produk) || [];
    tagsWrap.innerHTML = prods.map(pr => `<span class="profile-tag">${esc(pr)}</span>`).join('');
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    if (setState.saving) return;

    const cPct = Number(document.getElementById('pPctCharity').value) || 0;
    const oPct = Number(document.getElementById('pPctOwner').value) || 0;
    const sPct = Number(document.getElementById('pPctSaving').value) || 0;

    if (cPct + oPct + sPct !== 100) {
      KookieApp.showToast('Total persentase alokasi harus tepat 100%!');
      return;
    }

    const saldoAwal = [];
    document.querySelectorAll('#listSaldoAwal input[data-rek]').forEach(inp => {
      saldoAwal.push({
        rekening: inp.dataset.rek,
        saldoAwal: Number(inp.value) || 0
      });
    });

    const parameter = {
      Titipan_BCA_Kakung: Number(document.getElementById('pTitipanKakung').value) || 0,
      Titipan_BCA_Ibu_Dari_Kakung: Number(document.getElementById('pTitipanIbu').value) || 0,
      Saldo_Awal_Ibu_Intan: Number(document.getElementById('pSaldoIbu').value) || 0,
      Modal_Putar_Bulan_Berikut: Number(document.getElementById('pModalPutar').value) || 0,
      Alokasi_Charity_Pct: cPct / 100,
      Alokasi_Owner_Pct: oPct / 100,
      Alokasi_Saving_Pct: sPct / 100
    };

    const btn = document.getElementById('btnSaveSettings');
    setState.saving = true;
    btn.disabled = true;
    btn.innerHTML = '<span>Menyimpan ke Sheets...</span>';

    try {
      const res = await KookieApp.apiCall('updateSettings', { saldoAwal, parameter });
      if (!res.ok) throw new Error(res.message || 'Gagal menyimpan pengaturan.');

      KookieApp.showToast('Pengaturan tersimpan ke Google Sheets!');
      await loadPengaturan(true);

      // Segarkan Dashboard agar angka kas & titipan langsung berubah
      if (typeof KookieApp.modules.dashboard === 'function') {
        KookieApp.modules.dashboard(true);
      }
    } catch (err) {
      KookieApp.showToast('Gagal menyimpan: ' + err.message);
    } finally {
      setState.saving = false;
      btn.disabled = false;
      btn.innerHTML = '<i data-lucide="save"></i><span>Simpan Semua Pengaturan</span>';
      lucide.createIcons();
    }
  }

  async function runDataAudit() {
    const box = document.getElementById('auditResult');
    const btn = document.getElementById('btnRunAudit');
    btn.disabled = true;
    box.innerHTML = '<p class="card-note">Memindai 200 transaksi terbaru...</p>';

    try {
      const res = await KookieApp.apiCall('getTransactions', { page: 1, pageSize: 200 });
      if (!res.ok || !res.data) throw new Error(res.message || 'Gagal memindai data.');

      const items = res.data.items || [];
      const dd = (setState.data && setState.data.dropdowns) || {};
      const validMetode = new Set((dd.metodeBayar || []).map(x => x.toLowerCase()));
      const validKat = new Set((dd.kategori || []).map(x => x.toLowerCase()));

      let noDate = 0, noArus = 0, badMetode = 0, badKat = 0, zeroOrder = 0;
      const samples = [];

      items.forEach(t => {
        const issues = [];
        if (!t.tanggal) { noDate++; issues.push('Tanggal kosong'); }
        if (!t.arusKas) { noArus++; issues.push('Arus Kas kosong'); }
        if (t.metodeBayar && validMetode.size && !validMetode.has(t.metodeBayar.toLowerCase())) {
          badMetode++; issues.push(`Metode "${t.metodeBayar}" tidak baku`);
        }
        if (t.kategori && validKat.size && !validKat.has(t.kategori.toLowerCase())) {
          badKat++; issues.push(`Kategori "${t.kategori}" tidak baku`);
        }
        if ((t.kategori.toLowerCase() === 'order' || t.kategori.toLowerCase() === 'renewal') && t.nominal <= 0) {
          zeroOrder++; issues.push('Order nominal Rp 0');
        }
        if (issues.length && samples.length < 6) {
          samples.push(`${t.kode || 'Baris ' + t.rowNumber}: ${issues.join(', ')}`);
        }
      });

      const totalIssues = noDate + noArus + badMetode + badKat + zeroOrder;
      if (totalIssues === 0) {
        box.innerHTML = `
          <div class="audit-ok">
            <b>Bersih 100%!</b> Seluruh ${items.length} transaksi terbaru sudah sesuai standar database.
          </div>
        `;
      } else {
        const esc = KookieApp.escapeHtml;
        box.innerHTML = `
          <div class="audit-warn">
            <b>Ditemukan ${totalIssues} catatan pada ${items.length} transaksi terbaru:</b>
            <ul class="audit-list">
              ${noDate ? `<li>Tanggal kosong/tidak terbaca: <b>${noDate}</b></li>` : ''}
              ${noArus ? `<li>Kolom Arus Kas belum diisi: <b>${noArus}</b></li>` : ''}
              ${badMetode ? `<li>Ejaan Metode Bayar tidak baku: <b>${badMetode}</b></li>` : ''}
              ${badKat ? `<li>Kategori Transaksi tidak baku: <b>${badKat}</b></li>` : ''}
              ${zeroOrder ? `<li>Order/Renewal bernominal Rp 0: <b>${zeroOrder}</b></li>` : ''}
            </ul>
            ${samples.length ? `<div class="audit-samples">Contoh: ${samples.map(esc).join(' • ')}</div>` : ''}
          </div>
        `;
      }
    } catch (err) {
      box.innerHTML = `<p class="field-hint err">Gagal memindai: ${KookieApp.escapeHtml(err.message)}</p>`;
    } finally {
      btn.disabled = false;
    }
  }

  function backupSettingsJson() {
    if (!setState.data) return;
    const blob = new Blob([JSON.stringify(setState.data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `KookieStore_Pengaturan_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    KookieApp.showToast('Backup pengaturan JSON diunduh.');
  }

  KookieApp.registerModule('pengaturan', (force) => loadPengaturan(Boolean(force)));
})();
