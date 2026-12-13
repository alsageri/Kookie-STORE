/**
 * KOOKIE STORE HUB v4.3 — PENGATURAN, MIGRASI CSV, BACKUP FULL JSON & RESTORE AMAN
 */

(function () {
  const setUiState = {
    ddTab: 'metode_bayar' // 'metode_bayar' | 'jenis_akun' | 'durasi'
  };

  function renderPengaturan() {
    const container = document.getElementById('view-pengaturan');
    if (!container) return;

    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;
    const s = KookieApp.store.pengaturan;
    const saldoObj = s.saldo_awal || {};
    const param = s.parameter || {};
    const dd = s.dropdowns || {};

    const totalPct = (Number(param.alokasi_charity) || 0) + (Number(param.alokasi_owner) || 0) + (Number(param.alokasi_saving) || 0);
    const totalBca = (Number(param.titipan_bca_kakung) || 0) + (Number(param.titipan_bca_ibu) || 0);

    container.innerHTML = `
      <div class="section-bar">
        <div>
          <div class="dash-greeting">Pengaturan, Migrasi CSV &amp; Backup</div>
          <p class="dash-meta">Seluruh perubahan langsung tersimpan di tabel <code>pengaturan</code> Supabase &amp; sinkron ke semua perangkat.</p>
        </div>
        <div class="controls-row">
          <button type="button" id="btnBackupAllCsv" class="btn-pill sage">
            <i data-lucide="download"></i><span>Backup Transaksi CSV</span>
          </button>
          <button type="button" id="btnBackupAllJson" class="btn-pill">
            <i data-lucide="file-json"></i><span>Backup Full JSON</span>
          </button>
        </div>
      </div>

      <div class="global-grid-2" style="align-items:start;">
        <!-- KOLOM KIRI: SALDO AWAL + PARAMETER + DROPDOWN -->
        <div class="global-stack">
        <form id="formSetSupabase" class="global-stack">
          <div class="clay-card">
            <div class="section-head">
              <div>
                <h3 class="section-title">1. Saldo Awal Rekening &amp; Dompet Transit</h3>
                <p class="section-sub">Titik awal perhitungan saldo real-time di Dashboard, Kas Kookie &amp; Kas Ibu</p>
              </div>
            </div>
            <div class="form-grid-2" id="setSaldoList">
              ${Object.keys(saldoObj).map((rek, i) => `
                <div class="field-group">
                  <label for="sa_${i}">${esc(rek)}</label>
                  <input id="sa_${i}" type="number" step="1" data-rek="${esc(rek)}" value="${Number(saldoObj[rek]) || 0}" />
                </div>
              `).join('')}
            </div>
          </div>

          <div class="clay-card">
            <div class="section-head">
              <div>
                <h3 class="section-title">2. Titipan BCA, Kas Ibu &amp; Alokasi Profit</h3>
                <p class="section-sub">Menjaga dana titipan BCA tidak terpakai dan menghitung hak bersih Ibu</p>
              </div>
              <span id="setPctBadge" class="badge-pill ${totalPct === 100 ? 'sage' : 'terracotta'}">Alokasi: ${totalPct}%</span>
            </div>

            <div class="form-grid-2" style="margin-bottom:10px;">
              <div class="field-group">
                <label for="spKakung">Titipan BCA — Kakung (Rp)</label>
                <input id="spKakung" type="number" step="1" value="${Number(param.titipan_bca_kakung) || 0}" />
              </div>
              <div class="field-group">
                <label for="spIbuKakung">Titipan BCA — Ibu dari Kakung (Rp)</label>
                <input id="spIbuKakung" type="number" step="1" value="${Number(param.titipan_bca_ibu) || 0}" />
              </div>
            </div>
            <div class="bca-lock-bar" style="margin-bottom:10px;margin-top:0;">
              <span>Estimasi Wajib Mengendap BCA:</span>
              <strong id="spTotalBca" class="text-maroon sensitive-value">${fmt(totalBca)}</strong>
            </div>

            <div class="form-grid-2" style="margin-bottom:10px;">
              <div class="field-group">
                <label for="spSaldoIbu">Saldo Awal Kas Ibu Intan (Rp)</label>
                <input id="spSaldoIbu" type="number" step="1" value="${Number(param.saldo_awal_ibu) || 0}" />
              </div>
              <div class="field-group">
                <label for="spModalPutar">Target Modal Putar (Rp)</label>
                <input id="spModalPutar" type="number" step="1" value="${Number(param.modal_putar) || 0}" />
              </div>
            </div>

            <div class="form-grid-3" style="margin-bottom:12px;">
              <div class="field-group">
                <label for="spCharity">Charity (%)</label>
                <input id="spCharity" type="number" min="0" max="100" value="${Number(param.alokasi_charity ?? 10)}" />
              </div>
              <div class="field-group">
                <label for="spOwner">Owner (%)</label>
                <input id="spOwner" type="number" min="0" max="100" value="${Number(param.alokasi_owner ?? 30)}" />
              </div>
              <div class="field-group">
                <label for="spSaving">Saving (%)</label>
                <input id="spSaving" type="number" min="0" max="100" value="${Number(param.alokasi_saving ?? 60)}" />
              </div>
            </div>

            <button type="submit" id="btnSaveSetSupa" class="btn-primary full-width">
              <i data-lucide="save"></i><span>Simpan Saldo Awal &amp; Parameter</span>
            </button>
          </div>
        </form>

          <div class="clay-card">
            <div class="section-head">
              <div>
                <h3 class="section-title">3. Kelola Master Produk</h3>
                <p class="section-sub">Klik nama produk untuk filter transaksi, ikon <b>&#9998;</b> untuk ganti istilah, atau <b>&times;</b> untuk hapus</p>
              </div>
            </div>
            <div class="controls-row" style="margin-bottom:10px;">
              <input id="inpNewProduk" type="text" placeholder="Ketik nama produk baru (mis. DISNEY+)" style="flex:1;padding:7px 10px;border:1px solid var(--border-strong);border-radius:8px;" />
              <button type="button" id="btnAddProduk" class="btn-primary sm">Tambah</button>
            </div>
            <div id="prodTagsList" class="tags-wrap">
              ${(dd.produk || []).map(p => `
                <span class="tag-chip">
                  <button type="button" class="tag-chip-link" data-jump-prod="${esc(p)}" title="Lihat semua transaksi ${esc(p)}">${esc(p)}</button>
                  <button type="button" class="tag-chip-edit" data-ren-field="produk" data-ren-val="${esc(p)}" title="Ganti istilah ${esc(p)}">&#9998;</button>
                  <button type="button" data-del-prod="${esc(p)}" title="Hapus">&times;</button>
                </span>
              `).join('')}
            </div>
          </div>

          <div class="clay-card">
            <div class="section-head">
              <div>
                <h3 class="section-title">4. Kelola Metode Pembayaran &amp; Istilah</h3>
                <p class="section-sub">Tambah rekening/e-wallet baru atau ganti istilah Metode Bayar, Jenis Akun &amp; Durasi</p>
              </div>
              <span class="badge-pill maroon">Edit Istilah</span>
            </div>

            <div class="subtab-pills" style="margin-bottom:10px;flex-wrap:wrap;">
              <button type="button" class="subtab-btn ${setUiState.ddTab === 'metode_bayar' ? 'active' : ''}" data-dd-tab="metode_bayar">
                <span>Metode Bayar (${(dd.metode_bayar || []).length})</span>
              </button>
              <button type="button" class="subtab-btn ${setUiState.ddTab === 'jenis_akun' ? 'active' : ''}" data-dd-tab="jenis_akun">
                <span>Jenis Akun (${(dd.jenis_akun || []).length})</span>
              </button>
              <button type="button" class="subtab-btn ${setUiState.ddTab === 'durasi' ? 'active' : ''}" data-dd-tab="durasi">
                <span>Durasi (${(dd.durasi || []).length})</span>
              </button>
            </div>

            <div class="controls-row" style="margin-bottom:10px;">
              <input id="inpNewDdItem" type="text" placeholder="${setUiState.ddTab === 'metode_bayar' ? 'Tambah metode baru (mis. DANA / GoPay / BRI)' : (setUiState.ddTab === 'jenis_akun' ? 'Tambah jenis akun baru (mis. Sharing Gold)' : 'Tambah durasi baru (mis. 5 Hari / 2 Tahun)')}" style="flex:1;padding:7px 10px;border:1px solid var(--border-strong);border-radius:8px;" />
              <button type="button" id="btnAddDdItem" class="btn-primary sm">Tambah</button>
            </div>

            <div id="ddItemsList" class="tags-wrap" style="margin-bottom:8px;">
              ${(dd[setUiState.ddTab] || []).map(item => `
                <span class="tag-chip">
                  <span>${esc(item)}</span>
                  <button type="button" class="tag-chip-edit" data-ren-field="${esc(setUiState.ddTab)}" data-ren-val="${esc(item)}" title="Ganti istilah">${'&#9998;'}</button>
                  <button type="button" data-del-dd="${esc(item)}" title="Hapus dari dropdown">&times;</button>
                </span>
              `).join('')}
            </div>

            ${setUiState.ddTab === 'metode_bayar' ? `
              <div class="field-hint">
                <b>Info:</b> Menambah Metode Bayar baru otomatis memunculkannya di <b>Saldo Awal</b> (kartu 1). Pengelompokan unit kas mengenali kata kunci <code>Jago/Kookie</code> (Kookie Store), <code>BSI Intan/Nasi Kuning/Tunai Ibu</code> (Kas Ibu), dan lainnya ke <b>Kas Pribadi</b>.
              </div>
            ` : ''}
          </div>

          <div class="clay-card">
            <div class="section-head">
              <div>
                <h3 class="section-title">5. Tier Pelanggan (Member / Silver / Gold / Platinum)</h3>
                <p class="section-sub">Atur syarat transaksi &amp; minimal belanja bersih untuk kenaikan tier otomatis di CRM Kontak</p>
              </div>
              <span class="badge-pill tier-platinum">4 Tier</span>
            </div>
            ${(() => {
              const ct = KookieApp.store.crmTiers || KookieApp.getDefaultCrmTiers();
              const rowTier = (key, badgeCls) => {
                const r = ct[key] || {};
                return `
                  <div class="form-grid-4" style="margin-bottom:8px;align-items:end;">
                    <div class="field-group">
                      <label><span class="badge-pill ${badgeCls}">${esc(r.label || key)}</span></label>
                      <input id="ctLbl_${key}" type="text" value="${esc(r.label || key)}" required />
                    </div>
                    <div class="field-group">
                      <label for="ctTrx_${key}">Min. Transaksi</label>
                      <input id="ctTrx_${key}" type="number" min="0" step="1" value="${Number(r.minTrx) || 0}" />
                    </div>
                    <div class="field-group">
                      <label for="ctSpend_${key}">Min. Belanja (Rp)</label>
                      <input id="ctSpend_${key}" type="number" min="0" step="1000" value="${Number(r.minSpend) || 0}" />
                    </div>
                    <div class="field-group">
                      <label for="ctMode_${key}">Aturan</label>
                      <select id="ctMode_${key}">
                        <option value="OR" ${r.mode === 'OR' ? 'selected' : ''}>ATAU (Salah satu)</option>
                        <option value="SPEND" ${r.mode === 'SPEND' ? 'selected' : ''}>Nominal Wajib</option>
                        <option value="AND" ${r.mode === 'AND' ? 'selected' : ''}>DAN (Keduanya)</option>
                      </select>
                    </div>
                  </div>
                `;
              };
              return `
                <form id="formCrmTiers">
                  <div class="field-group" style="margin-bottom:10px;">
                    <label for="ctLbl_member">Label Tier Dasar (Default semua customer baru)</label>
                    <input id="ctLbl_member" type="text" value="${esc((ct.member && ct.member.label) || 'Member')}" required />
                  </div>
                  ${rowTier('silver', 'tier-silver')}
                  ${rowTier('gold', 'tier-gold')}
                  ${rowTier('platinum', 'tier-platinum')}
                  <button type="submit" id="btnSaveCrmTiers" class="btn-primary sm full-width">
                    <i data-lucide="save"></i><span>Simpan Pengaturan Tier Pelanggan</span>
                  </button>
                </form>
              `;
            })()}
          </div>
        </div>

        <!-- KOLOM KANAN: MIGRASI CSV DATA LAMA + KONEKSI SUPABASE -->
        <div class="global-stack">
          <div class="clay-card">
            <div class="section-head">
              <div>
                <h3 class="section-title">Impor CSV Data Lama (Migrasi dari Google Sheets)</h3>
                <p class="section-sub">Unduh tab <code>TRANSAKSI</code> dari Google Sheets (File &rarr; Download &rarr; CSV), lalu unggah di sini</p>
              </div>
              <span class="badge-pill maroon">1-Klik</span>
            </div>

            <div class="field-group" style="margin-bottom:10px;">
              <label for="csvFileInput">Pilih File CSV (TRANSAKSI.csv)</label>
              <input id="csvFileInput" type="file" accept=".csv,text/csv" />
            </div>

            <div class="field-group" style="margin-bottom:10px;">
              <label for="csvGopayMap">Pemetaan "Gopay Merchant" pada Data Lama</label>
              <select id="csvGopayMap">
                <option value="settled" selected>Data lama sudah cair → Kookie ke Bank Jago, Ibu ke BSI Intan (Disarankan)</option>
                <option value="transit">Masukkan ke Dompet Transit QRIS masing-masing</option>
                <option value="keep">Biarkan nama metode bayar apa adanya</option>
              </select>
            </div>

            <label style="display:flex;align-items:center;gap:8px;font-size:0.8rem;margin-bottom:6px;cursor:pointer;">
              <input id="csvSkipDup" type="checkbox" checked />
              <span>Lewati baris yang kodenya sudah ada di Supabase (anti-dobel)</span>
            </label>
            <label style="display:flex;align-items:center;gap:8px;font-size:0.8rem;margin-bottom:12px;cursor:pointer;">
              <input id="csvAutoKontak" type="checkbox" checked />
              <span>Otomatis ekstrak Customer &amp; Supplier unik ke tabel <code>db_kontak</code></span>
            </label>

            <button type="button" id="btnStartImportCsv" class="btn-primary sage full-width" disabled>
              <i data-lucide="upload-cloud"></i><span>Mulai Impor ke Supabase</span>
            </button>

            <div id="csvProgressWrap" class="hidden" style="margin-top:10px;">
              <div class="progress-track"><div id="csvProgressFill" class="progress-fill"></div></div>
              <div id="csvStatusText" class="field-hint">Memproses...</div>
            </div>
          </div>

          <div class="clay-card">
            <div class="section-head">
              <div>
                <h3 class="section-title">Restore dari Backup Full JSON</h3>
                <p class="section-sub">Pulihkan pengaturan, akun induk, kontak, atau transaksi dari file <code>KookieStore_FullBackup_*.json</code></p>
              </div>
              <span class="badge-pill sage">Pemulihan</span>
            </div>

            <div class="field-group" style="margin-bottom:10px;">
              <label for="jsonRestoreInput">Pilih File Backup JSON</label>
              <input id="jsonRestoreInput" type="file" accept=".json,application/json" />
            </div>

            <div id="jsonRestorePreview" class="mode-banner hidden" style="margin-bottom:10px;"></div>

            <div id="jsonRestoreOptions" class="hidden" style="display:flex;flex-direction:column;gap:6px;margin-bottom:12px;font-size:0.8rem;">
              <label class="checkbox-row">
                <input id="rstPengaturan" type="checkbox" checked />
                <span>Pulihkan <b>Pengaturan</b> (Saldo Awal, Parameter, Produk, Cara Bayar &amp; PIN Cleared)</span>
              </label>
              <label class="checkbox-row">
                <input id="rstMasterNf" type="checkbox" checked />
                <span>Pulihkan <b>Master Netflix</b> (upsert berdasarkan Email Akun)</span>
              </label>
              <label class="checkbox-row">
                <input id="rstMasterLain" type="checkbox" checked />
                <span>Pulihkan <b>Akun Induk Sendiri</b> (Vidio, WeTV, Maxstream, Vision+)</span>
              </label>
              <label class="checkbox-row">
                <input id="rstKontak" type="checkbox" checked />
                <span>Pulihkan <b>Database Kontak</b> (hanya tambah kontak baru, anti-duplikat)</span>
              </label>
              <label class="checkbox-row">
                <input id="rstTransaksi" type="checkbox" />
                <span>Pulihkan <b>Transaksi</b> (hanya tambah kode yang belum ada di Supabase — opsional)</span>
              </label>
            </div>

            <button type="button" id="btnStartRestoreJson" class="btn-primary full-width" disabled>
              <i data-lucide="rotate-ccw"></i><span>Mulai Restore Backup JSON</span>
            </button>

            <div id="jsonProgressWrap" class="hidden" style="margin-top:10px;">
              <div class="progress-track"><div id="jsonProgressFill" class="progress-fill"></div></div>
              <div id="jsonStatusText" class="field-hint">Menyiapkan restore...</div>
            </div>
          </div>

          <div class="clay-card">
            <div class="section-head">
              <div>
                <h3 class="section-title">Koneksi Database Supabase</h3>
                <p class="section-sub">Tersimpan aman di browser perangkat ini</p>
              </div>
              <span class="badge-pill sage">Terhubung</span>
            </div>
            <div class="field-group" style="margin-bottom:8px;">
              <label>Project URL Aktif</label>
              <input type="text" value="${esc(KookieApp.getSupaUrl())}" readonly />
            </div>
            <div class="field-group" style="margin-bottom:12px;">
              <label>Email Login Aktif</label>
              <input type="text" value="${esc(KookieApp.state.userEmail)}" readonly />
            </div>
            <div class="controls-row">
              <button type="button" id="btnBackupKontakCsv" class="btn-pill"><i data-lucide="users"></i> Backup Kontak CSV</button>
              <button type="button" id="btnResetSupaConn" class="btn-pill"><i data-lucide="log-out"></i> Ganti Akun / URL</button>
            </div>
          </div>
        </div>
      </div>
    `;

    // Live BCA & Pct previews
    const updPreview = () => {
      const b = (Number(document.getElementById('spKakung').value) || 0) + (Number(document.getElementById('spIbuKakung').value) || 0);
      document.getElementById('spTotalBca').textContent = fmt(b);
      const p = (Number(document.getElementById('spCharity').value) || 0) + (Number(document.getElementById('spOwner').value) || 0) + (Number(document.getElementById('spSaving').value) || 0);
      const badge = document.getElementById('setPctBadge');
      badge.textContent = `Alokasi: ${p}%`;
      badge.className = `badge-pill ${p === 100 ? 'sage' : 'terracotta'}`;
    };
    ['spKakung', 'spIbuKakung', 'spCharity', 'spOwner', 'spSaving'].forEach(id => {
      document.getElementById(id).addEventListener('input', updPreview);
    });

    // Save Saldo Awal & Parameter
    document.getElementById('formSetSupabase').addEventListener('submit', async (e) => {
      e.preventDefault();
      const c = Number(document.getElementById('spCharity').value) || 0;
      const o = Number(document.getElementById('spOwner').value) || 0;
      const sv = Number(document.getElementById('spSaving').value) || 0;
      if (c + o + sv !== 100) {
        KookieApp.showToast('Total persentase alokasi harus tepat 100%!');
        return;
      }

      const newSaldo = {};
      document.querySelectorAll('#setSaldoList input[data-rek]').forEach(inp => {
        newSaldo[inp.dataset.rek] = Number(inp.value) || 0;
      });

      const newParam = {
        titipan_bca_kakung: Number(document.getElementById('spKakung').value) || 0,
        titipan_bca_ibu: Number(document.getElementById('spIbuKakung').value) || 0,
        saldo_awal_ibu: Number(document.getElementById('spSaldoIbu').value) || 0,
        modal_putar: Number(document.getElementById('spModalPutar').value) || 0,
        alokasi_charity: c,
        alokasi_owner: o,
        alokasi_saving: sv
      };

      const btn = document.getElementById('btnSaveSetSupa');
      btn.disabled = true;
      btn.textContent = 'Menyimpan ke Supabase...';
      try {
        KookieApp.state.pauseRealtime = true;
        const { error } = await KookieApp.sb.from('pengaturan').upsert([
          { kunci: 'saldo_awal', nilai: newSaldo },
          { kunci: 'parameter', nilai: newParam }
        ], { onConflict: 'kunci' });
        if (error) throw error;
        KookieApp.showToast('Saldo awal & parameter berhasil disimpan!');
        await KookieApp.syncAllData(true);
      } catch (err) {
        KookieApp.showToast('Gagal menyimpan: ' + err.message);
        btn.disabled = false;
        btn.innerHTML = '<i data-lucide="save"></i><span>Simpan Saldo Awal &amp; Parameter</span>';
        if (window.lucide) lucide.createIcons();
      } finally {
        KookieApp.state.pauseRealtime = false;
      }
    });

    // Tambah / Hapus Produk (anti-dobel kapital)
    const handleAddProduk = async () => {
      const inp = document.getElementById('inpNewProduk');
      const val = inp ? inp.value.trim() : '';
      if (!val) return;
      const nextDd = JSON.parse(JSON.stringify(KookieApp.store.pengaturan.dropdowns));
      const exists = (nextDd.produk || []).some(p => String(p || '').trim().toLowerCase() === val.toLowerCase());
      if (exists) {
        KookieApp.showToast(`Produk "${val}" sudah ada di Master Produk.`);
        if (inp) inp.value = '';
        return;
      }
      nextDd.produk.push(val);
      await saveDropdowns(nextDd);
    };
    document.getElementById('btnAddProduk').addEventListener('click', handleAddProduk);
    document.getElementById('inpNewProduk').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleAddProduk();
      }
    });

    document.getElementById('prodTagsList').addEventListener('click', async (e) => {
      const renBtn = e.target.closest('button[data-ren-field]');
      if (renBtn) {
        openRenameTermModal(renBtn.dataset.renField, renBtn.dataset.renVal);
        return;
      }
      const jumpBtn = e.target.closest('button[data-jump-prod]');
      if (jumpBtn) {
        window.KookieTx && window.KookieTx.openFiltered({ produk: jumpBtn.dataset.jumpProd });
        return;
      }
      const btn = e.target.closest('button[data-del-prod]');
      if (!btn) return;
      const target = btn.dataset.delProd;
      if (!confirm(`Hapus produk "${target}" dari pilihan dropdown? (Riwayat transaksi lama tetap aman)`)) return;
      const nextDd = JSON.parse(JSON.stringify(KookieApp.store.pengaturan.dropdowns));
      nextDd.produk = (nextDd.produk || []).filter(p => p !== target);
      if (!Array.isArray(nextDd._hidden_produk)) nextDd._hidden_produk = [];
      if (!nextDd._hidden_produk.includes(target)) nextDd._hidden_produk.push(target);
      await saveDropdowns(nextDd);
    });

    // Kelola Metode Bayar, Jenis Akun & Durasi (Card 4)
    container.querySelectorAll('[data-dd-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        setUiState.ddTab = btn.dataset.ddTab;
        renderPengaturan();
      });
    });

    const handleAddDdItem = async () => {
      const inp = document.getElementById('inpNewDdItem');
      const val = inp ? inp.value.trim() : '';
      if (!val) return;
      const field = setUiState.ddTab;
      const nextDd = JSON.parse(JSON.stringify(KookieApp.store.pengaturan.dropdowns));
      if (!Array.isArray(nextDd[field])) nextDd[field] = [];
      const exists = nextDd[field].some(x => String(x || '').trim().toLowerCase() === val.toLowerCase());
      if (exists) {
        KookieApp.showToast(`"${val}" sudah ada di daftar.`);
        if (inp) inp.value = '';
        return;
      }
      nextDd[field].push(val);

      if (field === 'metode_bayar') {
        if (Array.isArray(nextDd._hidden_metode)) {
          nextDd._hidden_metode = nextDd._hidden_metode.filter(x => String(x).toLowerCase() !== val.toLowerCase());
        }
        const nextSaldo = Object.assign({}, KookieApp.store.pengaturan.saldo_awal || {});
        if (!KookieApp.isNonCashMethod(val) && nextSaldo[val] === undefined) {
          nextSaldo[val] = 0;
        }
        await saveDropdownsAndSaldo(nextDd, nextSaldo, `Metode pembayaran "${val}" ditambahkan!`);
      } else {
        await saveDropdowns(nextDd, `"${val}" berhasil ditambahkan!`);
      }
    };

    const btnAddDd = document.getElementById('btnAddDdItem');
    const inpAddDd = document.getElementById('inpNewDdItem');
    if (btnAddDd) btnAddDd.addEventListener('click', handleAddDdItem);
    if (inpAddDd) {
      inpAddDd.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleAddDdItem();
        }
      });
    }

    const ddListEl = document.getElementById('ddItemsList');
    if (ddListEl) {
      ddListEl.addEventListener('click', async (e) => {
        const renBtn = e.target.closest('button[data-ren-field]');
        if (renBtn) {
          openRenameTermModal(renBtn.dataset.renField, renBtn.dataset.renVal);
          return;
        }
        const delBtn = e.target.closest('button[data-del-dd]');
        if (!delBtn) return;
        const target = delBtn.dataset.delDd;
        const field = setUiState.ddTab;
        if (!confirm(`Hapus "${target}" dari dropdown? (Transaksi lama yang sudah tersimpan tidak ikut terhapus)`)) return;
        const nextDd = JSON.parse(JSON.stringify(KookieApp.store.pengaturan.dropdowns));
        nextDd[field] = (nextDd[field] || []).filter(x => x !== target);

        if (field === 'metode_bayar') {
          if (!Array.isArray(nextDd._hidden_metode)) nextDd._hidden_metode = [];
          if (!nextDd._hidden_metode.includes(target)) nextDd._hidden_metode.push(target);
          const nextSaldo = Object.assign({}, KookieApp.store.pengaturan.saldo_awal || {});
          if (Number(nextSaldo[target] || 0) === 0) delete nextSaldo[target];
          await saveDropdownsAndSaldo(nextDd, nextSaldo, `Metode "${target}" dihapus dari dropdown.`);
        } else {
          await saveDropdowns(nextDd, `"${target}" dihapus dari dropdown.`);
        }
      });
    }

    const formCrmTiers = document.getElementById('formCrmTiers');
    if (formCrmTiers) {
      formCrmTiers.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('btnSaveCrmTiers');
        btn.disabled = true;
        const readRow = (k, defLbl) => ({
          label: (document.getElementById('ctLbl_' + k).value || '').trim() || defLbl,
          minTrx: Math.max(0, Math.round(Number(document.getElementById('ctTrx_' + k).value) || 0)),
          minSpend: Math.max(0, Math.round(Number(document.getElementById('ctSpend_' + k).value) || 0)),
          mode: document.getElementById('ctMode_' + k).value || 'OR'
        });
        const nextTiers = {
          member: { label: (document.getElementById('ctLbl_member').value || '').trim() || 'Member' },
          silver: readRow('silver', 'Silver'),
          gold: readRow('gold', 'Gold'),
          platinum: readRow('platinum', 'Platinum')
        };
        try {
          KookieApp.state.pauseRealtime = true;
          await KookieApp.savePengaturanKey('crm_tiers', nextTiers);
          KookieApp.showToast('Pengaturan Tier Pelanggan berhasil disimpan!');
          await KookieApp.syncAllData(true);
        } catch (err) {
          KookieApp.showToast('Gagal menyimpan tier: ' + err.message);
          btn.disabled = false;
        } finally {
          KookieApp.state.pauseRealtime = false;
        }
      });
    }

    // Backup tombol
    document.getElementById('btnBackupAllCsv').addEventListener('click', () => {
      const txs = KookieApp.store.transaksi || [];
      KookieApp.downloadCsv(
        `Backup_Transaksi_${KookieApp.todayISO()}.csv`,
        ['Kode', 'Tanggal', 'Kategori_Transaksi', 'Nama_Pihak', 'No_WA', 'Nama_Produk', 'Jenis_Akun', 'Durasi', 'Email_Akun', 'Password', 'Profile', 'PIN', 'Nominal', 'Arus_Kas', 'Metode_Bayar', 'Tgl_Expired', 'Catatan'],
        txs.map(t => [
          t.kode, t.tanggal, t.kategori_transaksi, t.nama_pihak, t.no_wa,
          t.nama_produk, t.jenis_akun, t.durasi, t.email_akun, t.password,
          t.profile, t.pin, t.nominal, t.arus_kas, t.metode_bayar, t.tgl_expired || '', t.catatan
        ])
      );
    });

    document.getElementById('btnBackupKontakCsv').addEventListener('click', () => {
      const ks = KookieApp.store.kontak || [];
      KookieApp.downloadCsv(
        `Backup_Kontak_${KookieApp.todayISO()}.csv`,
        ['Tipe', 'Nama', 'No_WA', 'Catatan'],
        ks.map(k => [k.tipe, k.nama, k.no_wa, k.catatan])
      );
    });

    document.getElementById('btnBackupAllJson').addEventListener('click', () => {
      KookieApp.downloadJson(`KookieStore_FullBackup_${KookieApp.todayISO()}.json`, {
        version: '4.3',
        exportedAt: new Date().toISOString(),
        transaksi: KookieApp.store.transaksi,
        db_kontak: KookieApp.store.kontak,
        master_netflix: KookieApp.store.masterNetflix,
        master_lain: KookieApp.store.masterLain || [],
        master_meta: KookieApp.store.masterMeta || {},
        pin_cleared: KookieApp.store.pinCleared || {},
        personal_planner: KookieApp.store.personalPlanner || {},
        crm_tiers: KookieApp.store.crmTiers || {},
        pengaturan: KookieApp.store.pengaturan
      });
      KookieApp.showToast('Backup Full JSON lengkap (termasuk Akun Sendiri & Cara Bayar) diunduh!');
    });

    document.getElementById('btnResetSupaConn').addEventListener('click', () => {
      if (confirm('Keluar dari sesi saat ini untuk mengganti akun atau koneksi Supabase?')) {
        KookieApp.logout();
      }
    });

    // CSV Importer binding
    let parsedCsvRows = null;
    const fileInput = document.getElementById('csvFileInput');
    const btnImport = document.getElementById('btnStartImportCsv');
    const progWrap = document.getElementById('csvProgressWrap');
    const progFill = document.getElementById('csvProgressFill');
    const statusTxt = document.getElementById('csvStatusText');

    fileInput.addEventListener('change', () => {
      const file = fileInput.files[0];
      if (!file) { btnImport.disabled = true; return; }
      const reader = new FileReader();
      reader.onload = (ev) => {
        parsedCsvRows = parseCsvText(ev.target.result);
        const count = Math.max(0, parsedCsvRows.length - 1);
        progWrap.classList.remove('hidden');
        progFill.style.width = '0%';
        statusTxt.textContent = `File terbaca: ${count.toLocaleString('id-ID')} baris data siap diimpor.`;
        btnImport.disabled = count === 0;
      };
      reader.readAsText(file);
    });

    btnImport.addEventListener('click', async () => {
      if (!parsedCsvRows || parsedCsvRows.length < 2) return;
      await runCsvImport(parsedCsvRows, {
        gopayMode: document.getElementById('csvGopayMap').value,
        skipDup: document.getElementById('csvSkipDup').checked,
        autoKontak: document.getElementById('csvAutoKontak').checked,
        progFill,
        statusTxt,
        btnImport
      });
    });

    // JSON Restore binding
    let parsedBackupJson = null;
    const jsonInput = document.getElementById('jsonRestoreInput');
    const jsonPreview = document.getElementById('jsonRestorePreview');
    const jsonOptions = document.getElementById('jsonRestoreOptions');
    const btnRestore = document.getElementById('btnStartRestoreJson');
    const jsonProgWrap = document.getElementById('jsonProgressWrap');
    const jsonProgFill = document.getElementById('jsonProgressFill');
    const jsonStatusTxt = document.getElementById('jsonStatusText');

    jsonInput.addEventListener('change', () => {
      const file = jsonInput.files[0];
      if (!file) {
        parsedBackupJson = null;
        btnRestore.disabled = true;
        jsonPreview.classList.add('hidden');
        jsonOptions.classList.add('hidden');
        return;
      }
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const obj = JSON.parse(ev.target.result);
          if (!obj || typeof obj !== 'object') throw new Error('Format JSON tidak valid.');
          const hasAny = obj.pengaturan || obj.master_netflix || obj.master_lain || obj.db_kontak || obj.transaksi;
          if (!hasAny) throw new Error('File JSON ini bukan file backup Kookie Store.');

          parsedBackupJson = obj;
          const tglExp = obj.exportedAt ? new Date(obj.exportedAt).toLocaleString('id-ID') : '-';
          const cTx = Array.isArray(obj.transaksi) ? obj.transaksi.length : 0;
          const cKn = Array.isArray(obj.db_kontak) ? obj.db_kontak.length : 0;
          const cNf = Array.isArray(obj.master_netflix) ? obj.master_netflix.length : 0;
          const cLain = Array.isArray(obj.master_lain) ? obj.master_lain.length : 0;
          const hasSet = Boolean(obj.pengaturan && typeof obj.pengaturan === 'object');

          jsonPreview.innerHTML = `
            <strong>Pratinjau Backup${obj.version ? ' (v' + esc(obj.version) + ')' : ''}:</strong> Dibuat ${esc(tglExp)}<br/>
            Pengaturan: <b>${hasSet ? 'Ada' : 'Tidak ada'}</b> &bull;
            Master Netflix: <b>${cNf}</b> &bull;
            Akun Sendiri: <b>${cLain}</b> &bull;
            Kontak: <b>${cKn}</b> &bull;
            Transaksi: <b>${cTx.toLocaleString('id-ID')}</b>
          `;
          jsonPreview.classList.remove('hidden');
          jsonOptions.classList.remove('hidden');
          btnRestore.disabled = false;
        } catch (err) {
          parsedBackupJson = null;
          btnRestore.disabled = true;
          jsonOptions.classList.add('hidden');
          jsonPreview.innerHTML = `<span class="text-terracotta"><b>Gagal membaca file JSON:</b> ${esc(err.message)}</span>`;
          jsonPreview.classList.remove('hidden');
        }
      };
      reader.readAsText(file);
    });

    btnRestore.addEventListener('click', async () => {
      if (!parsedBackupJson) return;
      await runJsonRestore(parsedBackupJson, {
        restorePengaturan: document.getElementById('rstPengaturan').checked,
        restoreMasterNf: document.getElementById('rstMasterNf').checked,
        restoreMasterLain: document.getElementById('rstMasterLain').checked,
        restoreKontak: document.getElementById('rstKontak').checked,
        restoreTransaksi: document.getElementById('rstTransaksi').checked,
        progWrap: jsonProgWrap,
        progFill: jsonProgFill,
        statusTxt: jsonStatusTxt,
        btnRestore
      });
    });

    if (window.lucide) lucide.createIcons();
  }

  async function saveDropdowns(nextDd, okMsg = 'Master dropdown diperbarui!') {
    try {
      KookieApp.state.pauseRealtime = true;
      const { error } = await KookieApp.sb.from('pengaturan').upsert([{ kunci: 'dropdowns', nilai: nextDd }], { onConflict: 'kunci' });
      if (error) throw error;
      KookieApp.showToast(okMsg);
      await KookieApp.syncAllData(true);
    } catch (err) {
      KookieApp.showToast('Gagal memperbarui dropdown: ' + err.message);
    } finally {
      KookieApp.state.pauseRealtime = false;
    }
  }

  async function saveDropdownsAndSaldo(nextDd, nextSaldo, okMsg = 'Metode pembayaran diperbarui!') {
    try {
      KookieApp.state.pauseRealtime = true;
      const { error } = await KookieApp.sb.from('pengaturan').upsert([
        { kunci: 'dropdowns', nilai: nextDd },
        { kunci: 'saldo_awal', nilai: nextSaldo }
      ], { onConflict: 'kunci' });
      if (error) throw error;
      KookieApp.showToast(okMsg);
      await KookieApp.syncAllData(true);
    } catch (err) {
      KookieApp.showToast('Gagal menyimpan metode: ' + err.message);
    } finally {
      KookieApp.state.pauseRealtime = false;
    }
  }

  function openRenameTermModal(field, oldVal) {
    const esc = KookieApp.escapeHtml;
    const fieldMap = {
      metode_bayar: { label: 'Metode Pembayaran', txCol: 'metode_bayar' },
      produk: { label: 'Master Produk', txCol: 'nama_produk' },
      jenis_akun: { label: 'Jenis Akun', txCol: 'jenis_akun' },
      durasi: { label: 'Durasi', txCol: 'durasi' }
    };
    const meta = fieldMap[field];
    if (!meta) return;

    const affectedCount = (KookieApp.store.transaksi || []).filter(
      t => String(t[meta.txCol] || '').trim() === String(oldVal).trim()
    ).length;

    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="renTermBackdrop">
        <div class="modal-card sm">
          <div class="modal-head">
            <h3>Ganti Istilah — ${esc(meta.label)}</h3>
            <button type="button" class="icon-btn" id="btnCloseRenTerm"><i data-lucide="x"></i></button>
          </div>

          <div class="mode-banner">
            Istilah lama: <strong>${esc(oldVal)}</strong><br/>
            Ditemukan di <b>${affectedCount.toLocaleString('id-ID')}</b> transaksi tersimpan.
            ${field === 'metode_bayar' ? '<br/><small>Saldo awal rekening ini juga akan otomatis dipindahkan ke nama baru.</small>' : ''}
          </div>

          <form id="formRenameTerm">
            <div class="field-group" style="margin-bottom:10px;">
              <label for="inpRenNewVal">Istilah Baru</label>
              <input id="inpRenNewVal" type="text" value="${esc(oldVal)}" required />
            </div>

            ${affectedCount > 0 ? `
              <label class="checkbox-row" style="margin-bottom:10px;padding:8px 10px;border-radius:10px;background:var(--sage-soft);font-size:0.78rem;">
                <input id="chkRenUpdateTx" type="checkbox" checked />
                <span>Sekalian perbarui <b>${affectedCount.toLocaleString('id-ID')} transaksi lama</b> di Supabase agar mengikuti istilah baru</span>
              </label>
            ` : ''}

            <div class="modal-foot">
              <button type="button" class="btn-pill" id="btnCancelRenTerm">Batal</button>
              <button type="submit" id="btnSaveRenTerm" class="btn-primary">
                <i data-lucide="save"></i><span>Simpan Istilah Baru</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    `;

    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnCloseRenTerm').addEventListener('click', close);
    document.getElementById('btnCancelRenTerm').addEventListener('click', close);
    document.getElementById('renTermBackdrop').addEventListener('click', (e) => {
      if (e.target.id === 'renTermBackdrop') KookieApp.nudgeModal('renTermBackdrop');
    });

    const inpNew = document.getElementById('inpRenNewVal');
    document.getElementById('formRenameTerm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const newVal = inpNew.value.trim();
      if (!newVal || newVal === oldVal) {
        close();
        return;
      }

      const btn = document.getElementById('btnSaveRenTerm');
      btn.disabled = true;
      btn.textContent = 'Memperbarui...';

      const nextDd = JSON.parse(JSON.stringify(KookieApp.store.pengaturan.dropdowns));
      const arr = Array.isArray(nextDd[field]) ? nextDd[field] : [];
      const dupOther = arr.some(x => x !== oldVal && String(x || '').trim().toLowerCase() === newVal.toLowerCase());
      if (dupOther) {
        KookieApp.showToast(`Istilah "${newVal}" sudah ada di daftar.`);
        btn.disabled = false;
        btn.textContent = 'Simpan Istilah Baru';
        return;
      }

      nextDd[field] = arr.map(x => (x === oldVal ? newVal : x));

      const upserts = [{ kunci: 'dropdowns', nilai: nextDd }];
      if (field === 'metode_bayar') {
        if (!Array.isArray(nextDd._hidden_metode)) nextDd._hidden_metode = [];
        if (!nextDd._hidden_metode.includes(oldVal)) nextDd._hidden_metode.push(oldVal);
        nextDd._hidden_metode = nextDd._hidden_metode.filter(x => String(x).toLowerCase() !== newVal.toLowerCase());

        const nextSaldo = Object.assign({}, KookieApp.store.pengaturan.saldo_awal || {});
        const oldBal = Number(nextSaldo[oldVal] || 0);
        delete nextSaldo[oldVal];
        if (!KookieApp.isNonCashMethod(newVal)) {
          nextSaldo[newVal] = oldBal;
        }
        upserts.push({ kunci: 'saldo_awal', nilai: nextSaldo });
      } else if (field === 'produk') {
        if (!Array.isArray(nextDd._hidden_produk)) nextDd._hidden_produk = [];
        if (!nextDd._hidden_produk.includes(oldVal)) nextDd._hidden_produk.push(oldVal);
        nextDd._hidden_produk = nextDd._hidden_produk.filter(x => String(x).toLowerCase() !== newVal.toLowerCase());
      }

      const chkTx = document.getElementById('chkRenUpdateTx');
      const shouldUpdateTx = Boolean(chkTx && chkTx.checked && affectedCount > 0);

      try {
        KookieApp.state.pauseRealtime = true;
        const { error: errSet } = await KookieApp.sb.from('pengaturan').upsert(upserts, { onConflict: 'kunci' });
        if (errSet) throw errSet;

        if (shouldUpdateTx) {
          const patch = {};
          patch[meta.txCol] = newVal;
          const { error: errTx } = await KookieApp.sb.from('transaksi').update(patch).eq(meta.txCol, oldVal);
          if (errTx) throw errTx;
        }

        close();
        KookieApp.showToast(`Istilah "${oldVal}" diganti menjadi "${newVal}"` + (shouldUpdateTx ? ` (+ ${affectedCount} transaksi diperbarui)!` : '!'));
        await KookieApp.syncAllData(true);
      } catch (err) {
        KookieApp.showToast('Gagal mengganti istilah: ' + err.message);
        btn.disabled = false;
        btn.textContent = 'Simpan Istilah Baru';
      } finally {
        KookieApp.state.pauseRealtime = false;
      }
    });

    if (window.lucide) lucide.createIcons();
    inpNew.select();
  }

  // ==================== PARSER CSV RFC-4180 + MIGRASI BATCH ====================

  function parseCsvText(text) {
    const rows = [];
    let row = [];
    let cur = '';
    let inQuotes = false;

    const clean = text.replace(/^\uFEFF/, '');
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      const next = clean[i + 1];
      if (inQuotes) {
        if (ch === '"' && next === '"') { cur += '"'; i++; }
        else if (ch === '"') inQuotes = false;
        else cur += ch;
      } else {
        if (ch === '"') inQuotes = true;
        else if (ch === ',') { row.push(cur); cur = ''; }
        else if (ch === '\r' && next === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; i++; }
        else if (ch === '\n' || ch === '\r') { row.push(cur); rows.push(row); row = []; cur = ''; }
        else cur += ch;
      }
    }
    if (cur.length > 0 || row.length > 0) {
      row.push(cur);
      rows.push(row);
    }
    return rows.filter(r => r.some(cell => String(cell).trim() !== ''));
  }

  async function runCsvImport(csvRows, opts) {
    const { gopayMode, skipDup, autoKontak, progFill, statusTxt, btnImport } = opts;
    btnImport.disabled = true;

    const existingCodes = new Set((KookieApp.store.transaksi || []).map(t => String(t.kode || '').trim().toLowerCase()));
    const toInsert = [];
    let skipped = 0;

    for (let i = 1; i < csvRows.length; i++) {
      const r = csvRows[i];
      const kode = String(r[0] || '').trim() || `IMP-${String(i).padStart(4, '0')}`;
      const tanggal = KookieApp.parseDateSafe(r[1]);
      if (!tanggal) { skipped++; continue; }

      if (skipDup && existingCodes.has(kode.toLowerCase())) { skipped++; continue; }

      const kat = String(r[2] || 'Order').trim();
      const katLow = kat.toLowerCase();
      let arus = String(r[13] || '').trim();
      if (arus.toLowerCase() === 'masuk') arus = 'Masuk';
      else if (arus.toLowerCase() === 'keluar') arus = 'Keluar';
      else arus = (katLow === 'order' || katLow === 'renewal' || katLow === 'jualan ibu intan' || katLow === 'refund supplier' || katLow === 'titipan bca') ? 'Masuk' : 'Keluar';

      let metode = String(r[14] || '').trim() || (katLow.includes('ibu') ? 'BSI Intan' : 'Bank Jago');
      const mLow = metode.toLowerCase();
      if (mLow === 'jago') metode = 'Bank Jago';
      else if (mLow === 'bsi i' || mLow === 'bsi intan') metode = 'BSI Intan';
      else if (mLow.includes('gopay')) {
        if (gopayMode === 'settled') {
          metode = katLow.includes('ibu') ? 'BSI Intan' : 'Bank Jago';
        } else if (gopayMode === 'transit') {
          metode = katLow.includes('ibu') ? 'QRIS Nasi Kuning (Transit)' : 'QRIS Kookies Store (Transit)';
        }
      }

      toInsert.push({
        kode,
        tanggal,
        kategori_transaksi: kat,
        nama_pihak: String(r[3] || '').trim(),
        no_wa: KookieApp.cleanPhone(r[4]),
        nama_produk: String(r[5] || '').trim(),
        jenis_akun: String(r[6] || '-').trim() || '-',
        durasi: String(r[7] || '-').trim() || '-',
        email_akun: String(r[8] || '').trim(),
        password: String(r[9] || '').trim(),
        profile: String(r[10] || '-').trim() || '-',
        pin: String(r[11] || '-').trim() || '-',
        nominal: Math.round(KookieApp.parseNum(r[12])),
        arus_kas: arus,
        metode_bayar: metode,
        tgl_expired: KookieApp.parseDateSafe(r[15]),
        catatan: String(r[16] || '').trim()
      });
      existingCodes.add(kode.toLowerCase());
    }

    if (toInsert.length === 0) {
      statusTxt.textContent = `Tidak ada baris baru untuk diimpor (Dilewati: ${skipped}).`;
      btnImport.disabled = false;
      return;
    }

    try {
      KookieApp.state.pauseRealtime = true;
      const batchSize = 200;
      let uploaded = 0;

      for (let i = 0; i < toInsert.length; i += batchSize) {
        const chunk = toInsert.slice(i, i + batchSize);
        const { error } = await KookieApp.sb.from('transaksi').insert(chunk);
        if (error) throw error;
        uploaded += chunk.length;
        const pct = Math.round((uploaded / toInsert.length) * 100);
        progFill.style.width = pct + '%';
        statusTxt.textContent = `Mengunggah transaksi: ${uploaded.toLocaleString('id-ID')} / ${toInsert.length.toLocaleString('id-ID')} (${pct}%)...`;
      }

      // Auto-ekstrak db_kontak jika dicentang
      let kontakAdded = 0;
      if (autoKontak) {
        statusTxt.textContent = 'Mengekstrak kontak Customer & Supplier unik ke db_kontak...';
        const existingK = KookieApp.store.kontak || [];
        const seenWa = new Set(existingK.map(k => KookieApp.cleanPhone(k.no_wa)).filter(Boolean));
        const seenNT = new Set(existingK.map(k => `${k.nama.trim().toLowerCase()}|${k.tipe}`));
        const newKontaks = [];

        toInsert.forEach(t => {
          const kl = t.kategori_transaksi.toLowerCase();
          const tipe = (kl === 'order' || kl === 'renewal' || kl === 'replace') ? 'Customer' : (kl === 'stock' ? 'Supplier' : null);
          if (!tipe || !t.nama_pihak || t.nama_pihak === '-') return;
          if (t.no_wa && seenWa.has(t.no_wa)) return;
          const nt = `${t.nama_pihak.toLowerCase()}|${tipe}`;
          if (seenNT.has(nt)) return;
          if (t.no_wa) seenWa.add(t.no_wa);
          seenNT.add(nt);
          newKontaks.push({ tipe, nama: t.nama_pihak, no_wa: t.no_wa || '', catatan: 'Impor CSV' });
        });

        for (let i = 0; i < newKontaks.length; i += 200) {
          const { error } = await KookieApp.sb.from('db_kontak').insert(newKontaks.slice(i, i + 200));
          if (!error) kontakAdded += Math.min(200, newKontaks.length - i);
        }
      }

      statusTxt.textContent = `Selesai! ${uploaded.toLocaleString('id-ID')} transaksi berhasil diimpor (dilewati: ${skipped})` + (autoKontak ? ` + ${kontakAdded} kontak baru masuk db_kontak.` : '.');
      KookieApp.showToast(`Migrasi sukses: ${uploaded} transaksi masuk ke Supabase!`);
      await KookieApp.syncAllData(true);
    } catch (err) {
      statusTxt.textContent = 'Error saat impor: ' + err.message;
      KookieApp.showToast('Impor terhenti: ' + err.message);
    } finally {
      KookieApp.state.pauseRealtime = false;
      btnImport.disabled = false;
    }
  }

  // ==================== RESTORE AMAN DARI BACKUP FULL JSON ====================

  async function runJsonRestore(backup, opts) {
    const {
      restorePengaturan, restoreMasterNf, restoreMasterLain,
      restoreKontak, restoreTransaksi, progWrap, progFill, statusTxt, btnRestore
    } = opts;

    if (!restorePengaturan && !restoreMasterNf && !restoreMasterLain && !restoreKontak && !restoreTransaksi) {
      KookieApp.showToast('Pilih minimal satu jenis data untuk dipulihkan.');
      return;
    }

    const targets = [];
    if (restorePengaturan) targets.push('Pengaturan');
    if (restoreMasterNf) targets.push('Master Netflix');
    if (restoreMasterLain) targets.push('Akun Induk Sendiri');
    if (restoreKontak) targets.push('Database Kontak');
    if (restoreTransaksi) targets.push('Transaksi (anti-dobel kode)');

    if (!confirm(`Pulihkan data berikut ke Supabase?
• ${targets.join('\n• ')}

Data transaksi yang sudah ada tidak akan dihapus.`)) {
      return;
    }

    btnRestore.disabled = true;
    progWrap.classList.remove('hidden');
    progFill.style.width = '5%';
    const summary = [];

    try {
      KookieApp.state.pauseRealtime = true;

      // 1. Pengaturan + master_meta + pin_cleared
      if (restorePengaturan) {
        statusTxt.textContent = 'Memulihkan Pengaturan, Cara Bayar & status PIN...';
        const upserts = [];
        if (backup.pengaturan && typeof backup.pengaturan === 'object') {
          if (backup.pengaturan.saldo_awal) upserts.push({ kunci: 'saldo_awal', nilai: backup.pengaturan.saldo_awal });
          if (backup.pengaturan.parameter) upserts.push({ kunci: 'parameter', nilai: backup.pengaturan.parameter });
          if (backup.pengaturan.dropdowns) upserts.push({ kunci: 'dropdowns', nilai: backup.pengaturan.dropdowns });
        }
        if (backup.master_meta && typeof backup.master_meta === 'object' && !Array.isArray(backup.master_meta)) {
          upserts.push({ kunci: 'master_meta', nilai: backup.master_meta });
        }
        if (backup.pin_cleared && typeof backup.pin_cleared === 'object' && !Array.isArray(backup.pin_cleared)) {
          upserts.push({ kunci: 'pin_cleared', nilai: backup.pin_cleared });
        }
        if (backup.personal_planner && typeof backup.personal_planner === 'object' && !Array.isArray(backup.personal_planner)) {
          upserts.push({ kunci: 'personal_planner', nilai: backup.personal_planner });
        }
        if (backup.crm_tiers && typeof backup.crm_tiers === 'object' && !Array.isArray(backup.crm_tiers)) {
          upserts.push({ kunci: 'crm_tiers', nilai: backup.crm_tiers });
        }
        if (upserts.length) {
          const { error } = await KookieApp.sb.from('pengaturan').upsert(upserts, { onConflict: 'kunci' });
          if (error) throw error;
          summary.push(`${upserts.length} kunci pengaturan`);
        }
      }
      progFill.style.width = '25%';

      // 2. Akun Induk Sendiri (master_lain)
      if (restoreMasterLain && Array.isArray(backup.master_lain)) {
        statusTxt.textContent = `Memulihkan ${backup.master_lain.length} Akun Induk Sendiri...`;
        await KookieApp.savePengaturanKey('master_lain', backup.master_lain);
        summary.push(`${backup.master_lain.length} akun sendiri`);
      }
      progFill.style.width = '40%';

      // 3. Master Netflix (upsert by email_akun)
      if (restoreMasterNf && Array.isArray(backup.master_netflix) && backup.master_netflix.length) {
        statusTxt.textContent = `Memulihkan ${backup.master_netflix.length} Master Netflix...`;
        const cleanNf = backup.master_netflix
          .filter(m => m && m.email_akun)
          .map(m => ({
            email_akun: String(m.email_akun).trim(),
            password: m.password || '',
            tgl_mulai_siklus: m.tgl_mulai_siklus || null,
            tgl_exp_induk: m.tgl_exp_induk || null,
            modal_siklus: Number(m.modal_siklus) || 186000,
            status_induk: m.status_induk || 'Aktif',
            profil_1: m.profil_1 || '', pin_1: m.pin_1 || '',
            profil_2: m.profil_2 || '', pin_2: m.pin_2 || '',
            profil_3: m.profil_3 || '', pin_3: m.pin_3 || '',
            profil_4: m.profil_4 || '', pin_4: m.pin_4 || '',
            profil_5: m.profil_5 || '', pin_5: m.pin_5 || '',
            catatan: m.catatan || ''
          }));
        if (cleanNf.length) {
          const { error } = await KookieApp.sb.from('master_netflix').upsert(cleanNf, { onConflict: 'email_akun' });
          if (error) throw error;
          summary.push(`${cleanNf.length} Master Netflix`);
        }
      }
      progFill.style.width = '60%';

      // 4. Database Kontak (anti-duplikat)
      if (restoreKontak && Array.isArray(backup.db_kontak) && backup.db_kontak.length) {
        statusTxt.textContent = 'Memeriksa & memulihkan Database Kontak...';
        const existingK = KookieApp.store.kontak || [];
        const seenWa = new Set(existingK.map(k => KookieApp.cleanPhone(k.no_wa)).filter(Boolean));
        const seenNT = new Set(existingK.map(k => `${String(k.nama || '').trim().toLowerCase()}|${k.tipe}`));
        const toInsertK = [];

        backup.db_kontak.forEach(k => {
          const nama = String((k && k.nama) || '').trim();
          if (!nama) return;
          const tipe = ['Customer', 'Supplier', 'Internal'].includes(k.tipe) ? k.tipe : 'Customer';
          const wa = KookieApp.cleanPhone(k.no_wa);
          if (wa && seenWa.has(wa)) return;
          const nt = `${nama.toLowerCase()}|${tipe}`;
          if (seenNT.has(nt)) return;
          if (wa) seenWa.add(wa);
          seenNT.add(nt);
          toInsertK.push({ tipe, nama, no_wa: wa || '', catatan: k.catatan || '' });
        });

        for (let i = 0; i < toInsertK.length; i += 200) {
          const { error } = await KookieApp.sb.from('db_kontak').insert(toInsertK.slice(i, i + 200));
          if (error) throw error;
        }
        summary.push(`${toInsertK.length} kontak baru`);
      }
      progFill.style.width = '80%';

      // 5. Transaksi (opsional, hanya tambah kode yang belum ada)
      if (restoreTransaksi && Array.isArray(backup.transaksi) && backup.transaksi.length) {
        statusTxt.textContent = 'Memeriksa & memulihkan Transaksi (anti-dobel)...';
        const existingCodes = new Set((KookieApp.store.transaksi || []).map(t => String(t.kode || '').trim().toLowerCase()));
        const toInsertTx = [];
        backup.transaksi.forEach(t => {
          if (!t || !t.tanggal) return;
          const kode = String(t.kode || '').trim();
          if (kode && existingCodes.has(kode.toLowerCase())) return;
          if (kode) existingCodes.add(kode.toLowerCase());
          toInsertTx.push({
            kode: kode || KookieApp.generateNextKode(t.kategori_transaksi),
            tanggal: t.tanggal,
            kategori_transaksi: t.kategori_transaksi || 'Order',
            nama_pihak: t.nama_pihak || '',
            no_wa: KookieApp.cleanPhone(t.no_wa),
            nama_produk: t.nama_produk || '-',
            jenis_akun: t.jenis_akun || '-',
            durasi: t.durasi || '-',
            email_akun: t.email_akun || '',
            password: t.password || '',
            profile: t.profile || '-',
            pin: t.pin || '-',
            nominal: Math.round(Number(t.nominal) || 0),
            arus_kas: t.arus_kas || 'Masuk',
            metode_bayar: t.metode_bayar || 'Bank Jago',
            tgl_expired: t.tgl_expired || null,
            catatan: t.catatan || ''
          });
        });

        for (let i = 0; i < toInsertTx.length; i += 200) {
          const { error } = await KookieApp.sb.from('transaksi').insert(toInsertTx.slice(i, i + 200));
          if (error) throw error;
          const pct = 80 + Math.round(((i + Math.min(200, toInsertTx.length - i)) / Math.max(1, toInsertTx.length)) * 20);
          progFill.style.width = pct + '%';
        }
        summary.push(`${toInsertTx.length.toLocaleString('id-ID')} transaksi baru`);
      }

      progFill.style.width = '100%';
      const sumText = summary.length ? summary.join(', ') : 'Tidak ada data baru yang perlu ditambahkan';
      statusTxt.textContent = `Restore selesai! (${sumText}).`;
      KookieApp.showToast(`Restore Backup JSON berhasil: ${sumText}`);
      await KookieApp.syncAllData(true);
    } catch (err) {
      statusTxt.textContent = 'Gagal restore: ' + err.message;
      KookieApp.showToast('Restore terhenti: ' + err.message);
    } finally {
      KookieApp.state.pauseRealtime = false;
      btnRestore.disabled = false;
    }
  }

  KookieApp.registerModule('pengaturan', renderPengaturan);
})();
