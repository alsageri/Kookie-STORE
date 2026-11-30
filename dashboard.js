/**
 * KOOKIE STORE HUB - MODUL TAHAP 4: EXECUTIVE DASHBOARD & MANAJEMEN KAS
 * Terhubung ke endpoint getDashboard pada Google Apps Script API.
 */

(function () {
  const NAMA_BULAN = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  const dashState = {
    loaded: false,
    loading: false,
    bulan: null,
    tahun: null,
    data: null,
    chartTrend: null,
    chartProduk: null
  };

  function buildDashboardShell() {
    const container = document.getElementById('view-dashboard');
    if (!container || container.dataset.stage === '4') return;

    container.dataset.stage = '4';
    container.innerHTML = `
      <!-- Filter Bar Periode -->
      <div class="dash-toolbar">
        <div>
          <div class="dash-greeting">Ringkasan Bisnis &amp; Arus Kas</div>
          <p class="dash-meta" id="dashMetaInfo">Memuat data periode terbaru...</p>
        </div>
        <div class="dash-filters">
          <select id="dashBulan" class="clay-select" aria-label="Pilih Bulan">
            <option value="ALL">Semua Bulan (Tahunan)</option>
            ${NAMA_BULAN.map((b, i) => `<option value="${i + 1}">${b}</option>`).join('')}
          </select>
          <select id="dashTahun" class="clay-select" aria-label="Pilih Tahun"></select>
        </div>
      </div>

      <!-- Banner Peringatan Akun Hampir Habis -->
      <div id="dashAlertExpiring" class="dash-alert hidden">
        <div class="dash-alert-left">
          <div class="dash-alert-icon"><i data-lucide="alert-triangle"></i></div>
          <div>
            <div class="dash-alert-title"><span id="dashExpCount">0</span> Akun Akan Kedaluwarsa (&le; 3 Hari)</div>
            <div class="dash-alert-sub">Segera kirim pengingat perpanjangan ke pelanggan sebelum masa aktif habis.</div>
          </div>
        </div>
        <button type="button" id="btnGoMonitorAkun" class="btn-alert-action">Cek Monitor Akun</button>
      </div>

      <!-- Info jika database TRANSAKSI masih kosong -->
      <div id="dashEmptyHint" class="dash-info-banner hidden">
        <i data-lucide="info"></i>
        <span>Tab <b>TRANSAKSI</b> saat ini masih kosong. Saldo awal &amp; dana titipan dari tab <b>PENGATURAN</b> sudah tampil; data omzet dan grafik akan terisi otomatis setelah kamu copas data lama atau input transaksi di Tahap 5.</span>
      </div>

      <!-- Loading Skeleton -->
      <div id="dashLoading" class="clay-card dash-loading">
        <div class="spinner"></div>
        <span>Menghitung ringkasan keuangan dari Google Sheets...</span>
      </div>

      <!-- Konten Utama Dashboard -->
      <div id="dashBody" class="dash-body hidden">
        <!-- 4 Kartu KPI -->
        <div class="kpi-grid">
          <div class="kpi-card maroon-accent">
            <div class="kpi-head">
              <span>Omzet Kookie's Store</span>
              <span class="kpi-icon maroon"><i data-lucide="trending-up"></i></span>
            </div>
            <div class="kpi-val sensitive-value" id="kpiOmzet">Rp 0</div>
            <div class="kpi-foot" id="kpiOmzetSub">0 order &bull; AOV Rp 0</div>
          </div>

          <div class="kpi-card terracotta-accent">
            <div class="kpi-head">
              <span>Modal Stok &amp; Operasional</span>
              <span class="kpi-icon terracotta"><i data-lucide="package"></i></span>
            </div>
            <div class="kpi-val sensitive-value" id="kpiPengeluaran">Rp 0</div>
            <div class="kpi-foot" id="kpiPengeluaranSub">Stok Rp 0 &bull; Ops Rp 0</div>
          </div>

          <div class="kpi-card sage-accent">
            <div class="kpi-head">
              <span>Laba Bersih Periode</span>
              <span class="kpi-icon sage"><i data-lucide="wallet"></i></span>
            </div>
            <div class="kpi-val sensitive-value" id="kpiLaba">Rp 0</div>
            <div class="kpi-foot" id="kpiMargin">Margin 0%</div>
          </div>

          <div class="kpi-card butter-accent">
            <div class="kpi-head">
              <span>Status Langganan Akun</span>
              <span class="kpi-icon butter"><i data-lucide="tv-minimal-play"></i></span>
            </div>
            <div class="kpi-val" id="kpiAkunAktif">0 Aktif</div>
            <div class="kpi-foot" id="kpiAkunSub">0 akan habis &bull; 0 kedaluwarsa</div>
          </div>
        </div>

        <!-- 2 Grafik Interaktif -->
        <div class="grid-2-charts">
          <div class="clay-card">
            <div class="section-head">
              <div>
                <h3 class="section-title">Tren Order vs Modal Stok</h3>
                <p class="section-sub">Pergerakan harian pada periode terpilih</p>
              </div>
            </div>
            <div class="chart-wrap">
              <canvas id="chartTrenHarian"></canvas>
            </div>
          </div>

          <div class="clay-card">
            <div class="section-head">
              <div>
                <h3 class="section-title">Top Produk (Omzet)</h3>
                <p class="section-sub">Kontribusi produk terlaris Kookie Store</p>
              </div>
            </div>
            <div class="chart-wrap">
              <canvas id="chartTopProduk"></canvas>
            </div>
          </div>
        </div>

        <!-- Baris Manajemen Kas & Dana Titipan -->
        <div class="grid-kas-layout">
          <!-- Tabel Posisi Kas 6 Rekening -->
          <div class="clay-card">
            <div class="section-head">
              <div>
                <h3 class="section-title">Posisi Kas &amp; Rekening</h3>
                <p class="section-sub">Akumulasi saldo awal + seluruh mutasi transaksi</p>
              </div>
              <div class="total-kas-pill">
                <span>Total Kas:</span>
                <strong class="sensitive-value" id="totalSaldoKas">Rp 0</strong>
              </div>
            </div>
            <div class="table-scroll">
              <table class="clay-table">
                <thead>
                  <tr>
                    <th>Rekening</th>
                    <th class="num">Saldo Awal</th>
                    <th class="num">Masuk (Periode)</th>
                    <th class="num">Keluar (Periode)</th>
                    <th class="num">Saldo Akhir</th>
                  </tr>
                </thead>
                <tbody id="tbodyPosisiKas"></tbody>
              </table>
            </div>
          </div>

          <!-- Kolom Kanan: Pelindung Dana BCA + Kas Ibu Intan -->
          <div class="stack-side">
            <!-- Kotak Dana Titipan Wajib Mengendap BCA -->
            <div class="bca-shield-card">
              <div class="bca-shield-top">
                <span class="badge-butter">Wajib Mengendap di BCA</span>
                <i data-lucide="shield-alert"></i>
              </div>
              <div class="bca-total sensitive-value" id="bcaWajibTotal">Rp 0</div>
              <p class="bca-caption">Dana titipan terpisah dari kas operasional bisnis.</p>
              <div class="bca-breakdown">
                <div class="bca-row">
                  <span>Uang Kakung</span>
                  <strong class="sensitive-value" id="bcaKakung">Rp 0</strong>
                </div>
                <div class="bca-row">
                  <span>Uang Ibu dari Kakung</span>
                  <strong class="sensitive-value" id="bcaIbuKakung">Rp 0</strong>
                </div>
                <div class="bca-row">
                  <span>Mutasi Titipan (Transaksi)</span>
                  <strong class="sensitive-value" id="bcaMutasi">Rp 0</strong>
                </div>
              </div>
            </div>

            <!-- Panel Kas & Jualan Ibu Intan -->
            <div class="clay-card ibu-card">
              <div class="section-head compact">
                <div>
                  <h3 class="section-title">Kas &amp; Jualan Ibu Intan</h3>
                  <p class="section-sub">Pemisahan otomatis kategori Ibu Intan</p>
                </div>
                <span class="kpi-icon blush"><i data-lucide="heart-handshake"></i></span>
              </div>
              <div class="ibu-grid">
                <div class="ibu-stat">
                  <span>Saldo Awal</span>
                  <strong class="sensitive-value" id="ibuSaldoAwal">Rp 0</strong>
                </div>
                <div class="ibu-stat">
                  <span>Masuk Periode</span>
                  <strong class="text-sage sensitive-value" id="ibuMasuk">Rp 0</strong>
                </div>
                <div class="ibu-stat">
                  <span>Hutang/Keluar</span>
                  <strong class="text-terracotta sensitive-value" id="ibuKeluar">Rp 0</strong>
                </div>
                <div class="ibu-stat highlight">
                  <span>Saldo Akhir Kumulatif</span>
                  <strong class="sensitive-value" id="ibuSaldoAkhir">Rp 0</strong>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Baris Bawah: Kalkulator Alokasi Profit + Tabel Performa Produk -->
        <div class="grid-2-bottom">
          <!-- Kalkulator Alokasi Keuntungan -->
          <div class="clay-card">
            <div class="section-head">
              <div>
                <h3 class="section-title">Alokasi Keuntungan Bisnis</h3>
                <p class="section-sub">Laba bersih dikurangi target modal putar bulan berikutnya</p>
              </div>
            </div>

            <div class="alokasi-summary">
              <div class="alok-line">
                <span>Laba Bersih Periode</span>
                <strong class="sensitive-value" id="alokLaba">Rp 0</strong>
              </div>
              <div class="alok-line">
                <span>Modal Putar Bulan Berikutnya</span>
                <strong class="text-terracotta sensitive-value" id="alokModalPutar">-Rp 0</strong>
              </div>
              <div class="alok-line total">
                <span>Saldo Keuntungan Akhir</span>
                <strong class="sensitive-value" id="alokSaldoAkhir">Rp 0</strong>
              </div>
            </div>

            <div class="alokasi-cards">
              <div class="alok-box sage">
                <div class="alok-tag">Charity (<span id="pctCharity">10%</span>)</div>
                <div class="alok-num sensitive-value" id="nomCharity">Rp 0</div>
              </div>
              <div class="alok-box maroon">
                <div class="alok-tag">Owner (<span id="pctOwner">30%</span>)</div>
                <div class="alok-num sensitive-value" id="nomOwner">Rp 0</div>
              </div>
              <div class="alok-box butter">
                <div class="alok-tag">Saving (<span id="pctSaving">60%</span>)</div>
                <div class="alok-num sensitive-value" id="nomSaving">Rp 0</div>
              </div>
            </div>
          </div>

          <!-- Tabel Performa Produk -->
          <div class="clay-card">
            <div class="section-head">
              <div>
                <h3 class="section-title">Rincian Performa Produk</h3>
                <p class="section-sub">Perbandingan omzet, modal stok, dan estimasi laba</p>
              </div>
            </div>
            <div class="table-scroll max-h-table">
              <table class="clay-table">
                <thead>
                  <tr>
                    <th>Produk</th>
                    <th class="num">Qty</th>
                    <th class="num">Omzet</th>
                    <th class="num">Modal</th>
                    <th class="num">Laba</th>
                  </tr>
                </thead>
                <tbody id="tbodyProduk"></tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;

    // Event listener filter & tombol cepat
    document.getElementById('dashBulan').addEventListener('change', (e) => {
      dashState.bulan = e.target.value;
      loadDashboard(true);
    });

    document.getElementById('dashTahun').addEventListener('change', (e) => {
      dashState.tahun = Number(e.target.value);
      loadDashboard(true);
    });

    document.getElementById('btnGoMonitorAkun').addEventListener('click', () => {
      KookieApp.switchTab('akun');
    });

    lucide.createIcons();
  }

  async function loadDashboard(force = false) {
    buildDashboardShell();
    if (dashState.loading) return;
    if (dashState.loaded && !force) return;

    dashState.loading = true;
    const loadingEl = document.getElementById('dashLoading');
    const bodyEl = document.getElementById('dashBody');

    if (!dashState.loaded && loadingEl) loadingEl.classList.remove('hidden');

    try {
      const payload = {};
      if (dashState.bulan) payload.bulan = dashState.bulan;
      if (dashState.tahun) payload.tahun = dashState.tahun;

      const res = await KookieApp.apiCall('getDashboard', payload);
      if (!res.ok || !res.data) {
        throw new Error(res.message || 'Gagal membaca data dashboard.');
      }

      dashState.data = res.data;
      dashState.loaded = true;
      dashState.bulan = String(res.data.periode.bulan);
      dashState.tahun = Number(res.data.periode.tahun);

      renderDashboard(res.data);
      if (loadingEl) loadingEl.classList.add('hidden');
      if (bodyEl) bodyEl.classList.remove('hidden');
    } catch (err) {
      if (loadingEl) {
        loadingEl.innerHTML = `<span style="color:#B44134;font-weight:600;">Gagal memuat dashboard: ${KookieApp.escapeHtml(err.message)}</span>`;
      }
      KookieApp.showToast('Dashboard error: ' + err.message);
    } finally {
      dashState.loading = false;
    }
  }

  function renderDashboard(d) {
    const fmt = KookieApp.formatRupiah;
    const esc = KookieApp.escapeHtml;

    // 1. Sinkronkan dropdown Bulan & Tahun
    const selBulan = document.getElementById('dashBulan');
    const selTahun = document.getElementById('dashTahun');
    if (selBulan) selBulan.value = String(d.periode.bulan);
    if (selTahun) {
      selTahun.innerHTML = (d.periode.daftarTahun || [d.periode.tahun])
        .map(yr => `<option value="${yr}" ${yr === d.periode.tahun ? 'selected' : ''}>${yr}</option>`)
        .join('');
    }

    const labelPeriode = d.periode.bulan === 'ALL'
      ? `Tahun ${d.periode.tahun}`
      : `${NAMA_BULAN[Number(d.periode.bulan) - 1] || ''} ${d.periode.tahun}`;

    document.getElementById('dashMetaInfo').textContent =
      `Periode: ${labelPeriode} • ${d.totalBarisDatabase.toLocaleString('id-ID')} baris transaksi • Sinkron: ${d.updatedAt}`;

    // Banner kosong / peringatan akun
    document.getElementById('dashEmptyHint').classList.toggle('hidden', d.totalBarisDatabase > 0);

    const soonCount = d.ringkasanAkun ? d.ringkasanAkun.akanKedaluwarsa : 0;
    const alertBox = document.getElementById('dashAlertExpiring');
    if (soonCount > 0) {
      document.getElementById('dashExpCount').textContent = soonCount;
      alertBox.classList.remove('hidden');
    } else {
      alertBox.classList.add('hidden');
    }

    // 2. KPI Cards
    const totalKeluar = d.kpi.modalStock + d.kpi.operasional;
    document.getElementById('kpiOmzet').textContent = fmt(d.kpi.omzetKookie);
    document.getElementById('kpiOmzetSub').textContent =
      `${d.kpi.jumlahOrder} order • Rata-rata ${fmt(d.kpi.aov)}`;

    document.getElementById('kpiPengeluaran').textContent = fmt(totalKeluar);
    document.getElementById('kpiPengeluaranSub').textContent =
      `Stok ${fmt(d.kpi.modalStock)} • Ops ${fmt(d.kpi.operasional)}`;

    document.getElementById('kpiLaba').textContent = fmt(d.kpi.labaBersih);
    document.getElementById('kpiMargin').textContent = `Profit Margin: ${d.kpi.marginPct}%`;

    const ak = d.ringkasanAkun || { aktif: 0, akanKedaluwarsa: 0, kedaluwarsa: 0 };
    document.getElementById('kpiAkunAktif').textContent = `${ak.aktif} Aktif`;
    document.getElementById('kpiAkunSub').textContent =
      `${ak.akanKedaluwarsa} akan habis • ${ak.kedaluwarsa} kedaluwarsa`;

    // 3. Posisi Kas 6 Rekening
    let totalKas = 0;
    const tbodyKas = document.getElementById('tbodyPosisiKas');
    tbodyKas.innerHTML = (d.posisiKas || []).map(k => {
      totalKas += k.saldoAkhir;
      return `
        <tr>
          <td class="font-bold">${esc(k.rekening)}</td>
          <td class="num sensitive-value">${fmt(k.saldoAwal)}</td>
          <td class="num text-sage sensitive-value">${k.masukBulanIni ? '+' + fmt(k.masukBulanIni) : '-'}</td>
          <td class="num text-terracotta sensitive-value">${k.keluarBulanIni ? '-' + fmt(k.keluarBulanIni) : '-'}</td>
          <td class="num font-bold sensitive-value">${fmt(k.saldoAkhir)}</td>
        </tr>
      `;
    }).join('') || '<tr><td colspan="5" class="empty-cell">Belum ada data rekening.</td></tr>';
    document.getElementById('totalSaldoKas').textContent = fmt(totalKas);

    // 4. Dana Titipan BCA
    document.getElementById('bcaWajibTotal').textContent = fmt(d.titipanBca.wajibMengendap);
    document.getElementById('bcaKakung').textContent = fmt(d.titipanBca.kakung);
    document.getElementById('bcaIbuKakung').textContent = fmt(d.titipanBca.ibuDariKakung);
    document.getElementById('bcaMutasi').textContent = fmt(d.titipanBca.mutasiTransaksi);

    // 5. Kas Ibu Intan
    document.getElementById('ibuSaldoAwal').textContent = fmt(d.ibuIntan.saldoAwal);
    document.getElementById('ibuMasuk').textContent = fmt(d.ibuIntan.masukBulan);
    document.getElementById('ibuKeluar').textContent = fmt(d.ibuIntan.keluarBulan);
    document.getElementById('ibuSaldoAkhir').textContent = fmt(d.ibuIntan.saldoAkhirKumulatif);

    // 6. Alokasi Keuntungan
    document.getElementById('alokLaba').textContent = fmt(d.kpi.labaBersih);
    document.getElementById('alokModalPutar').textContent = '-' + fmt(d.alokasi.modalPutar);
    document.getElementById('alokSaldoAkhir').textContent = fmt(d.alokasi.saldoKeuntunganAkhir);
    document.getElementById('pctCharity').textContent = Math.round(d.alokasi.charityPct * 100) + '%';
    document.getElementById('pctOwner').textContent = Math.round(d.alokasi.ownerPct * 100) + '%';
    document.getElementById('pctSaving').textContent = Math.round(d.alokasi.savingPct * 100) + '%';
    document.getElementById('nomCharity').textContent = fmt(d.alokasi.charityNominal);
    document.getElementById('nomOwner').textContent = fmt(d.alokasi.ownerNominal);
    document.getElementById('nomSaving').textContent = fmt(d.alokasi.savingNominal);

    // 7. Tabel Performa Produk
    const tbodyProd = document.getElementById('tbodyProduk');
    tbodyProd.innerHTML = (d.topProduk || []).map(p => `
      <tr>
        <td class="font-bold">${esc(p.produk)}</td>
        <td class="num">${p.qty}</td>
        <td class="num sensitive-value">${fmt(p.omzet)}</td>
        <td class="num text-terracotta sensitive-value">${fmt(p.modal)}</td>
        <td class="num font-bold ${p.laba >= 0 ? 'text-sage' : 'text-terracotta'} sensitive-value">${fmt(p.laba)}</td>
      </tr>
    `).join('') || '<tr><td colspan="5" class="empty-cell">Belum ada transaksi produk pada periode ini.</td></tr>';

    // 8. Render Grafik
    renderCharts(d);
    lucide.createIcons();
  }

  function renderCharts(d) {
    if (typeof Chart === 'undefined') return;

    // Grafik 1: Tren Order vs Modal Stok Harian
    const ctx1 = document.getElementById('chartTrenHarian').getContext('2d');
    if (dashState.chartTrend) dashState.chartTrend.destroy();

    const tren = (d.trenHarian || []).slice(-20);
    dashState.chartTrend = new Chart(ctx1, {
      type: 'bar',
      data: {
        labels: tren.length ? tren.map(t => t.tanggal.slice(5)) : ['Belum ada data'],
        datasets: [
          {
            label: 'Order (Omzet)',
            data: tren.length ? tren.map(t => t.order) : [0],
            backgroundColor: '#7D9471',
            borderRadius: 6
          },
          {
            label: 'Modal Stok',
            data: tren.length ? tren.map(t => t.stock) : [0],
            backgroundColor: '#CE7A60',
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } }
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: '#F0E8DC' },
            ticks: { callback: v => 'Rp ' + Number(v).toLocaleString('id-ID') }
          },
          x: { grid: { display: false } }
        }
      }
    });

    // Grafik 2: Top 7 Produk
    const ctx2 = document.getElementById('chartTopProduk').getContext('2d');
    if (dashState.chartProduk) dashState.chartProduk.destroy();

    const top = (d.topProduk || []).slice(0, 7);
    const palette = ['#6E353B', '#7D9471', '#CE7A60', '#E8C164', '#9A5B62', '#A6B79C', '#D99B87'];
    dashState.chartProduk = new Chart(ctx2, {
      type: 'bar',
      data: {
        labels: top.length ? top.map(p => p.produk) : ['Belum ada data'],
        datasets: [{
          label: 'Omzet',
          data: top.length ? top.map(p => p.omzet) : [0],
          backgroundColor: top.length ? top.map((_, i) => palette[i % palette.length]) : ['#E7DDD0'],
          borderRadius: 8
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: {
            beginAtZero: true,
            grid: { color: '#F0E8DC' },
            ticks: { callback: v => 'Rp ' + Number(v).toLocaleString('id-ID') }
          },
          y: { grid: { display: false } }
        }
      }
    });
  }

  // Daftarkan modul ke KookieApp
  KookieApp.registerModule('dashboard', (force) => loadDashboard(Boolean(force)));

  // Otomatis jalankan saat user berhasil login (tanpa perlu edit app.js)
  document.addEventListener('DOMContentLoaded', () => {
    const appView = document.getElementById('appView');
    if (!appView) return;

    const tryAutoLoad = () => {
      if (!appView.classList.contains('hidden')) {
        loadDashboard(true);
      } else {
        dashState.loaded = false;
      }
    };

    const observer = new MutationObserver(tryAutoLoad);
    observer.observe(appView, { attributes: true, attributeFilter: ['class'] });
    tryAutoLoad();
  });
})();
