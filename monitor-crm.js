/**
 * KOOKIE STORE HUB v4.6.0 — MONITOR AKUN & CRM KONTAK (DD-MM-YYYY + GARANSI CANVA/YT) (UNIVERSAL SORT + CROSS-LINK HUB + 1-KLIK LUNASI)
 * - Sub-tab 1: Kontrol Netflix (1 Akun = 1 Warna, Numbering Profil 1-5 beda warna, Pivot Email×Jenis×Profil, Cara Bayar tampil, Quick PIN, Masa Tenggang, Antrean Expired)
 * - Sub-tab 2: Akun Induk Sendiri (VIDIO, WE TV, MAXSTREAM, VISION+) + Tracking Asal Usul Nomor HP + Cara Bayar + BEP
 * - Sub-tab 3: Order Supplier (Dual-Expiry + Metode Bayar)
 * - Menu Kontak: CRUD penuh db_kontak (Customer & Supplier) + statistik CRM + Auto-Sync
 */

(function () {
  const OWNED_OTHER_PRODUCTS = ['VIDIO', 'WE TV', 'MAXSTREAM', 'VISION+', 'DISNEY HOTSTAR', 'PRIME VIDIO', 'VIU', 'IQIYI STD', 'HBO GO', 'YOUTUBE', 'SPOTIFY'];
  const PAY_SUGGESTIONS = [
    'Jago - Kantong Kookies Store',
    'Bank Jago',
    'BCA',
    'BSI Geri',
    'Seabank',
    'GoPay',
    'ShopeePay',
    'Auto-debit Kartu Jago',
    'Pulsa / Paket Data'
  ];

  const akunState = {
    subTab: 'netflix', // 'netflix' | 'akun-sendiri' | 'non-netflix'
    nfViewMode: 'detail', // 'detail' | 'pivot'
    statusFilter: 'ALL',
    nfSortBy: 'default', // 'default' | 'exp_asc' | 'bep_asc' | 'load_asc' | 'empty_desc' | 'email_asc'
    ownedProdFilter: 'ALL',
    ownedSortBy: 'default', // 'default' | 'exp_asc' | 'bep_asc' | 'prod_asc' | 'users_desc'
    suppSortCol: 'priority', // 'priority' | 'produk' | 'customer' | 'exp_cust' | 'exp_supp' | 'modal'
    suppSortDir: 'asc',
    onlyNeedPin: false,
    showOldExpired: false,
    collapsedPivotEmails: {},
    collapsedPivotJenis: {},
    search: ''
  };

  const kontakState = {
    tipe: 'ALL',
    tier: 'ALL', // 'ALL' | 'platinum' | 'gold' | 'silver' | 'member'
    sortCol: 'nama', // 'nama' | 'tipe' | 'transaksi' | 'belanja' | 'terakhir'
    sortDir: 'asc',
    search: '',
    page: 1,
    pageSize: 100,
    showAll: false
  };

  // ==================== 1. MODUL MONITOR AKUN (TABEL) ====================

  function buildReminderText(a) {
    const nama = a.nama_pihak || 'Kak';
    const prod = a.nama_produk || 'layanan premium';
    const exp = a.tgl_expired ? KookieApp.formatDateID(a.tgl_expired) : 'segera';
    if (a.status === 'Akan Kedaluwarsa') {
      return `Halo kak ${nama}, izin menginformasikan masa aktif langganan *${prod}* kakak akan berakhir pada *${exp}* (${a.sisaHari === 0 ? 'hari ini' : a.sisaHari + ' hari lagi'}). Apakah ingin diperpanjang kak? Terima kasih!`;
    }
    return `Halo kak ${nama}, izin menginformasikan langganan *${prod}* kakak telah berakhir pada *${exp}*. Kabari ya kak jika ingin perpanjang kembali. Terima kasih!`;
  }

  function buildNewPinBroadcastText(email, profileName, newPin) {
    return [
      '*KOOKIE STORE — INFO UPDATE PIN NETFLIX*',
      `Akun   : ${email}`,
      `Profil : ${profileName}`,
      `PIN Baru: *${newPin}*`,
      'Mohon gunakan PIN baru di atas ya kak. Terima kasih!'
    ].join('\n');
  }

  function getMasterPayInfo(m) {
    const ek = String((m && m.email_akun) || '').trim().toLowerCase();
    const meta = (KookieApp.store.masterMeta && KookieApp.store.masterMeta[ek]) || {};
    const caraBayar = String(meta.cara_bayar || (m && m.cara_bayar) || '').trim();
    const catatan = String((m && m.catatan) || '').trim();
    return {
      caraBayar,
      catatan,
      displayPay: caraBayar || catatan || ''
    };
  }

  function mapPayMethodToDropdown(rawPay) {
    const low = String(rawPay || '').toLowerCase();
    if (low.includes('kookies store') || low.includes('modal')) return 'Jago - Kantong Kookies Store';
    if (low.includes('tabungan')) return 'Jago - Kantong Tabungan';
    if (low.includes('jago')) return 'Bank Jago';
    if (low.includes('bca')) return 'BCA';
    if (low.includes('bsi geri') || low.includes('bsi g')) return 'BSI Geri';
    if (low.includes('bsi intan') || low.includes('bsi i')) return 'BSI Intan';
    if (low.includes('seabank')) return 'Seabank';
    if (low.includes('tunai')) return 'Tunai';
    return 'Jago - Kantong Kookies Store';
  }

  async function markExpiredIdsCleared(ids) {
    const cleanIds = (ids || []).map(x => String(x)).filter(Boolean);
    if (!cleanIds.length) return;
    const today = KookieApp.todayISO();
    const nextMap = Object.assign({}, KookieApp.store.pinCleared || {});
    cleanIds.forEach(id => { nextMap[id] = today; });
    await KookieApp.savePengaturanKey('pin_cleared', nextMap);
  }

  function renderMonitorAkun() {
    const container = document.getElementById('view-akun');
    if (!container) return;

    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;
    const allSlots = KookieApp.getLatestAccountSlots();
    const masters = KookieApp.store.masterNetflix || [];
    const mastersLain = KookieApp.store.masterLain || [];

    const netflixSlots = allSlots.filter(s => String(s.nama_produk || '').toUpperCase() === 'NETFLIX');
    const ownedOtherSlots = allSlots.filter(s => s.isOwnedMasterLain);
    const supplierSlots = allSlots.filter(s => String(s.nama_produk || '').toUpperCase() !== 'NETFLIX' && !s.isOwnedMasterLain);

    const countAktif = allSlots.filter(s => s.status === 'Aktif').length;
    const countSoon = allSlots.filter(s => s.status === 'Akan Kedaluwarsa').length;
    const countExp = allSlots.filter(s => s.status === 'Kedaluwarsa').length;
    const countReorder = supplierSlots.filter(s => s.needsReorder).length;
    const countNeedPinNf = netflixSlots.filter(s => s.needsPinReset).length;
    const countNeedPinLain = ownedOtherSlots.filter(s => s.needsPinReset).length;
    const countNeedPinAll = countNeedPinNf + countNeedPinLain;

    const addBtnHtml = akunState.subTab === 'akun-sendiri'
      ? `<button type="button" id="btnAddMasterLain" class="btn-primary sm"><i data-lucide="plus"></i><span>Akun Induk Lain</span></button>`
      : `<button type="button" id="btnAddMasterNf" class="btn-primary sm"><i data-lucide="plus"></i><span>Akun Induk Netflix</span></button>`;

    container.innerHTML = `
      <div class="section-bar">
        <div>
          <div class="dash-greeting">Monitor Akun &amp; Slot (Model Tabel)</div>
          <p class="dash-meta">
            Aktif: <b>${countAktif}</b> &bull;
            Akan Habis (&le;3h): <b class="text-butter">${countSoon}</b> &bull;
            Expired Belum Ganti PIN: <b class="${countNeedPinAll > 0 ? 'text-terracotta' : 'text-sage'}">${countNeedPinAll}</b> &bull;
            Re-order Supplier: <b class="${countReorder > 0 ? 'text-terracotta' : 'text-sage'}">${countReorder}</b> &bull;
            Kedaluwarsa: <b class="muted">${countExp}</b>
          </p>
        </div>
        <div class="controls-row">
          <div class="subtab-pills">
            <button type="button" class="subtab-btn ${akunState.subTab === 'netflix' ? 'active' : ''}" data-ak-tab="netflix">
              <i data-lucide="tv-minimal-play"></i><span>Netflix (${masters.length})${countNeedPinNf > 0 ? ` &bull; ${countNeedPinNf} PIN!` : ''}</span>
            </button>
            <button type="button" class="subtab-btn ${akunState.subTab === 'akun-sendiri' ? 'active' : ''}" data-ak-tab="akun-sendiri">
              <i data-lucide="monitor-play"></i><span>Akun Sendiri (${mastersLain.length})${countNeedPinLain > 0 ? ` &bull; ${countNeedPinLain}!` : ''}</span>
            </button>
            <button type="button" class="subtab-btn ${akunState.subTab === 'non-netflix' ? 'active' : ''}" data-ak-tab="non-netflix">
              <i data-lucide="layers"></i><span>Supplier (${supplierSlots.length})${countReorder > 0 ? ` &bull; ${countReorder} Re-order` : ''}</span>
            </button>
          </div>
          <button type="button" id="btnMonOpenAlur" class="btn-pill" title="Lihat Alur Replace & Renewal">
            <i data-lucide="git-branch"></i><span>Alur</span>
          </button>
          ${addBtnHtml}
        </div>
      </div>

      <div id="akunSubContent">
        ${akunState.subTab === 'netflix'
          ? buildNetflixBoardHtml(masters, netflixSlots, esc, fmt)
          : (akunState.subTab === 'akun-sendiri'
              ? buildOwnedOtherBoardHtml(mastersLain, allSlots, esc, fmt)
              : buildNonNetflixTableHtml(supplierSlots, esc, fmt))}
      </div>
    `;

    // Bind events
    document.querySelectorAll('[data-ak-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        akunState.subTab = btn.dataset.akTab;
        akunState.onlyNeedPin = false;
        renderMonitorAkun();
      });
    });

    document.querySelectorAll('[data-nf-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        akunState.nfViewMode = btn.dataset.nfMode;
        renderMonitorAkun();
      });
    });

    const btnMonAlur = document.getElementById('btnMonOpenAlur');
    if (btnMonAlur) {
      btnMonAlur.addEventListener('click', () => {
        if (window.KookieTx && typeof window.KookieTx.openAlurView === 'function') {
          window.KookieTx.openAlurView('CHAINED');
        }
      });
    }
    const btnAddNf = document.getElementById('btnAddMasterNf');
    if (btnAddNf) btnAddNf.addEventListener('click', () => openMasterNfModal(null));
    const btnAddLain = document.getElementById('btnAddMasterLain');
    if (btnAddLain) btnAddLain.addEventListener('click', () => openMasterLainModal(null));

    const searchInp = document.getElementById('akunSearchInp');
    if (searchInp) {
      let tmr;
      searchInp.addEventListener('input', (e) => {
        clearTimeout(tmr);
        const val = e.target.value;
        tmr = setTimeout(() => {
          akunState.search = val;
          if (typeof KookieApp.preserveFocusRender === 'function') {
            KookieApp.preserveFocusRender('akunSearchInp', renderMonitorAkun);
          } else {
            renderMonitorAkun();
          }
        }, 220);
      });
    }

    const stSel = document.getElementById('akunStatusSel');
    if (stSel) {
      stSel.addEventListener('change', (e) => { akunState.statusFilter = e.target.value; renderMonitorAkun(); });
    }

    const chkOnlyPin = document.getElementById('chkOnlyNeedPin');
    if (chkOnlyPin) {
      chkOnlyPin.addEventListener('change', (e) => { akunState.onlyNeedPin = e.target.checked; renderMonitorAkun(); });
    }

    const chkOldExp = document.getElementById('chkShowOldExpired');
    if (chkOldExp) {
      chkOldExp.addEventListener('change', (e) => { akunState.showOldExpired = e.target.checked; renderMonitorAkun(); });
    }

    const btnFocusPin = document.getElementById('btnFocusNeedPin');
    if (btnFocusPin) {
      btnFocusPin.addEventListener('click', () => {
        akunState.nfViewMode = 'detail';
        akunState.onlyNeedPin = !akunState.onlyNeedPin;
        renderMonitorAkun();
      });
    }

    const nfSortEl = document.getElementById('nfSortSel');
    if (nfSortEl) {
      nfSortEl.addEventListener('change', (e) => { akunState.nfSortBy = e.target.value; renderMonitorAkun(); });
    }
    const ownedProdEl = document.getElementById('ownedProdSel');
    if (ownedProdEl) {
      ownedProdEl.addEventListener('change', (e) => { akunState.ownedProdFilter = e.target.value; renderMonitorAkun(); });
    }
    const ownedSortEl = document.getElementById('ownedSortSel');
    if (ownedSortEl) {
      ownedSortEl.addEventListener('change', (e) => { akunState.ownedSortBy = e.target.value; renderMonitorAkun(); });
    }
    const suppSortEl = document.getElementById('suppSortSel');
    if (suppSortEl) {
      suppSortEl.addEventListener('change', (e) => {
        const [c, d] = e.target.value.split(':');
        akunState.suppSortCol = c;
        akunState.suppSortDir = d || 'asc';
        renderMonitorAkun();
      });
    }
    const btnAkReset = document.getElementById('btnAkunReset');
    if (btnAkReset) {
      btnAkReset.addEventListener('click', () => {
        akunState.search = '';
        akunState.statusFilter = 'ALL';
        akunState.onlyNeedPin = false;
        akunState.nfSortBy = 'default';
        akunState.ownedProdFilter = 'ALL';
        akunState.ownedSortBy = 'default';
        akunState.suppSortCol = 'priority';
        akunState.suppSortDir = 'asc';
        renderMonitorAkun();
      });
    }

    const suppTbl = document.getElementById('suppMainTable');
    if (suppTbl) {
      suppTbl.querySelector('thead').addEventListener('click', (e) => {
        const th = e.target.closest('th[data-sort-col]');
        if (!th) return;
        const col = th.dataset.sortCol;
        if (akunState.suppSortCol === col) {
          akunState.suppSortDir = akunState.suppSortDir === 'asc' ? 'desc' : 'asc';
        } else {
          akunState.suppSortCol = col;
          akunState.suppSortDir = (col === 'modal') ? 'desc' : 'asc';
        }
        renderMonitorAkun();
      });
    }

    const btnReord = document.getElementById('btnFilterOnlyReorder');
    if (btnReord) {
      btnReord.addEventListener('click', () => {
        akunState.statusFilter = 'REORDER';
        renderMonitorAkun();
      });
    }
    const btnPendSs = document.getElementById('btnFilterPendingSs');
    if (btnPendSs) {
      btnPendSs.addEventListener('click', () => {
        akunState.statusFilter = 'PENDING_SS';
        renderMonitorAkun();
      });
    }

    // Delegasi tombol aksi & cross-link di dalam tabel
    document.getElementById('akunSubContent').addEventListener('click', async (e) => {
      const cLink = e.target.closest('[data-ak-contact]');
      if (cLink) {
        e.stopPropagation();
        window.KookieFlow && window.KookieFlow.openContactDrawer({ nama: cLink.dataset.akContact, no_wa: cLink.dataset.akWa || '' });
        return;
      }
      const mLink = e.target.closest('[data-ak-master-email]');
      if (mLink) {
        e.stopPropagation();
        window.KookieFlow && window.KookieFlow.openMasterDrawer(mLink.dataset.akMasterProd, mLink.dataset.akMasterEmail);
        return;
      }
      const btn = e.target.closest('button[data-ak-act]');
      if (!btn) return;
      const act = btn.dataset.akAct;

      if (act === 'pivot-toggle-email') {
        const key = btn.dataset.pkey;
        if (key) {
          akunState.collapsedPivotEmails[key] = !akunState.collapsedPivotEmails[key];
          renderMonitorAkun();
        }
      } else if (act === 'pivot-toggle-jenis') {
        const key = btn.dataset.pkey;
        if (key) {
          akunState.collapsedPivotJenis[key] = !akunState.collapsedPivotJenis[key];
          renderMonitorAkun();
        }
      } else if (act === 'pivot-jump') {
        akunState.nfViewMode = 'detail';
        akunState.onlyNeedPin = false;
        akunState.search = btn.dataset.q || '';
        renderMonitorAkun();
      } else if (act === 'edit-master') {
        const m = masters.find(x => Number(x.id) === Number(btn.dataset.mid));
        if (m) openMasterNfModal(m);
      } else if (act === 'del-master') {
        const m = masters.find(x => Number(x.id) === Number(btn.dataset.mid));
        if (!m || !confirm(`Hapus akun induk Netflix "${m.email_akun}" dari tabel master_netflix? (Riwayat transaksi tidak ikut terhapus)`)) return;
        try {
          KookieApp.state.pauseRealtime = true;
          const { error } = await KookieApp.sb.from('master_netflix').delete().eq('id', m.id);
          if (error) throw error;
          KookieApp.showToast(`Master Netflix ${m.email_akun} dihapus.`);
          await KookieApp.syncAllData(true);
        } catch (err) {
          KookieApp.showToast('Gagal menghapus Master Netflix: ' + err.message);
        } finally {
          KookieApp.state.pauseRealtime = false;
        }
      } else if (act === 'toggle-ss') {
        await KookieApp.toggleWarrantyQuick(btn.dataset.txid);
      } else if (act === 'record-master-lain-tx') {
        const m = mastersLain.find(x => String(x.id) === String(btn.dataset.mid));
        if (m && window.KookieTx) {
          window.KookieTx.openCreate({
            kategori_transaksi: 'Stock',
            tanggal: m.tgl_mulai_siklus || KookieApp.todayISO(),
            nama_pihak: `${m.produk} Induk`,
            nama_produk: m.produk,
            durasi: '1 Bulan',
            email_akun: m.email_akun,
            password: '',
            nominal: Number(m.modal_siklus) || 0,
            arus_kas: 'Keluar',
            metode_bayar: mapPayMethodToDropdown(m.cara_bayar || m.catatan),
            tgl_expired: m.tgl_exp_induk || '',
            skipCycleShift: true,
            catatan: `Catat stok/perpanjang akun sendiri ${m.produk} ${m.email_akun} (Siklus ${KookieApp.formatDateID(m.tgl_mulai_siklus)} -> ${KookieApp.formatDateID(m.tgl_exp_induk)})`
          });
        }
      } else if (act === 'record-master-nf-tx') {
        const m = masters.find(x => Number(x.id) === Number(btn.dataset.mid));
        if (m && window.KookieTx) {
          const payInfo = getMasterPayInfo(m);
          window.KookieTx.openCreate({
            kategori_transaksi: 'Stock',
            tanggal: m.tgl_mulai_siklus || KookieApp.todayISO(),
            nama_pihak: 'Netflix Induk (Perpanjangan Bulanan)',
            nama_produk: 'NETFLIX',
            durasi: '1 Bulan',
            email_akun: m.email_akun,
            password: '',
            nominal: Number(m.modal_siklus) || 186000,
            arus_kas: 'Keluar',
            metode_bayar: mapPayMethodToDropdown(payInfo.displayPay),
            tgl_expired: m.tgl_exp_induk || '',
            skipCycleShift: true,
            catatan: `Catat stok/perpanjang Netflix ${m.email_akun} (Siklus ${KookieApp.formatDateID(m.tgl_mulai_siklus)} -> ${KookieApp.formatDateID(m.tgl_exp_induk)})`
          });
        }
      } else if (act === 'edit-tx') {
        const tx = (KookieApp.store.transaksi || []).find(x => Number(x.id) === Number(btn.dataset.txid));
        if (tx && window.KookieTx) window.KookieTx.openEdit(tx);
      } else if (act === 'del-tx') {
        const tx = (KookieApp.store.transaksi || []).find(x => Number(x.id) === Number(btn.dataset.txid));
        if (tx && window.KookieTx) await window.KookieTx.deleteTx(tx);
      } else if (act === 'renew-master') {
        const m = masters.find(x => Number(x.id) === Number(btn.dataset.mid));
        if (m && window.KookieTx) {
          const anchor = m.tgl_exp_induk || KookieApp.todayISO();
          const nextExp = KookieApp.calcExpiredDate(anchor, '1 Bulan');
          const payInfo = getMasterPayInfo(m);
          window.KookieTx.openCreate({
            kategori_transaksi: 'Stock',
            nama_pihak: 'Netflix Induk (Perpanjangan Bulanan)',
            nama_produk: 'NETFLIX',
            durasi: '1 Bulan',
            email_akun: m.email_akun,
            password: '',
            nominal: Number(m.modal_siklus) || 186000,
            arus_kas: 'Keluar',
            metode_bayar: mapPayMethodToDropdown(payInfo.displayPay),
            anchorMulai: m.tgl_exp_induk || '',
            tgl_expired: nextExp,
            catatan: `Perpanjang siklus ${m.email_akun} (jatuh tempo ${KookieApp.formatDateID(anchor)} -> ${KookieApp.formatDateID(nextExp)})`
          });
        }
      } else if (act === 'quick-pin') {
        const m = masters.find(x => Number(x.id) === Number(btn.dataset.mid));
        const pIdx = Number(btn.dataset.pidx);
        if (m && pIdx >= 1 && pIdx <= 5) {
          openQuickPinModal(m, pIdx, netflixSlots);
        }
      } else if (act === 'mark-cleared') {
        const txId = btn.dataset.txid;
        if (!txId) return;
        btn.disabled = true;
        try {
          KookieApp.state.pauseRealtime = true;
          await markExpiredIdsCleared([txId]);
          if (typeof KookieApp.updateNavBadges === 'function') KookieApp.updateNavBadges();
          KookieApp.showToast('Ditandai selesai (keluar dari antrean ganti PIN).');
          renderMonitorAkun();
        } catch (err) {
          KookieApp.showToast('Gagal menandai: ' + err.message);
          btn.disabled = false;
        } finally {
          KookieApp.state.pauseRealtime = false;
        }
      } else if (act === 'reg-master') {
        openMasterNfModal({ email_akun: btn.dataset.email, password: btn.dataset.pass || '', status_induk: 'Aktif', modal_siklus: 186000 });
      } else if (act === 'edit-master-lain') {
        const m = mastersLain.find(x => String(x.id) === String(btn.dataset.mid));
        if (m) openMasterLainModal(m);
      } else if (act === 'del-master-lain') {
        const m = mastersLain.find(x => String(x.id) === String(btn.dataset.mid));
        if (!m || !confirm(`Hapus akun induk ${m.produk} (${m.email_akun}) dari daftar Akun Sendiri? (Transaksi historis tetap aman)`)) return;
        try {
          KookieApp.state.pauseRealtime = true;
          const next = mastersLain.filter(x => String(x.id) !== String(m.id));
          await KookieApp.savePengaturanKey('master_lain', next);
          KookieApp.showToast(`Akun induk ${m.produk} dihapus dari daftar.`);
          await KookieApp.syncAllData(true);
        } catch (err) {
          KookieApp.showToast('Gagal menghapus: ' + err.message);
        } finally {
          KookieApp.state.pauseRealtime = false;
        }
      } else if (act === 'reg-master-lain') {
        openMasterLainModal({
          produk: btn.dataset.produk || 'VIDIO',
          email_akun: btn.dataset.email || '',
          password: btn.dataset.pass || '',
          status_induk: 'Aktif'
        });
      } else if (act === 'renew-master-lain') {
        const m = mastersLain.find(x => String(x.id) === String(btn.dataset.mid));
        if (m && window.KookieTx) {
          const anchor = m.tgl_exp_induk || KookieApp.todayISO();
          const nextExp = KookieApp.calcExpiredDate(anchor, '1 Bulan');
          window.KookieTx.openCreate({
            kategori_transaksi: 'Stock',
            nama_pihak: `${m.produk} Induk (Perpanjangan Bulanan)`,
            nama_produk: m.produk,
            durasi: '1 Bulan',
            email_akun: m.email_akun,
            password: '',
            nominal: Number(m.modal_siklus) || 0,
            arus_kas: 'Keluar',
            metode_bayar: mapPayMethodToDropdown(m.cara_bayar || m.catatan),
            anchorMulai: m.tgl_exp_induk || '',
            tgl_expired: nextExp,
            catatan: `Perpanjang akun sendiri ${m.produk} ${m.email_akun}`
          });
        }
      } else if (act === 'fill-other-slot') {
        const m = mastersLain.find(x => String(x.id) === String(btn.dataset.mid));
        if (m && window.KookieTx) {
          window.KookieTx.openCreate({
            kategori_transaksi: 'Order',
            nama_produk: m.produk,
            jenis_akun: 'Sharing',
            email_akun: m.email_akun,
            password: m.password || '',
            metode_bayar: 'QRIS Kookies Store (Transit)'
          });
        }
      } else if (act === 'fill-slot') {
        window.KookieTx && window.KookieTx.openCreate({
          kategori_transaksi: 'Order',
          nama_produk: 'NETFLIX',
          email_akun: btn.dataset.email,
          password: 'OTP (Send Code)',
          profile: btn.dataset.profile,
          pin: btn.dataset.pin,
          metode_bayar: 'QRIS Kookies Store (Transit)'
        });
      } else if (act === 'open-rundown') {
        if (window.KookieFlow) window.KookieFlow.openRundownDrawer(Number(btn.dataset.txid));
      } else if (act === 'lunasi-slot') {
        const tx = allSlots.find(x => Number(x.id) === Number(btn.dataset.txid));
        if (tx && window.KookieTx && window.KookieTx.openLunasi) window.KookieTx.openLunasi(tx);
      } else if (act === 'refund-cust') {
        const tx = allSlots.find(x => Number(x.id) === Number(btn.dataset.txid));
        if (!tx) return;
        window.KookieTx && window.KookieTx.openCreate({
          kategori_transaksi: 'Refund Customer',
          nama_pihak: tx.nama_pihak,
          no_wa: tx.no_wa,
          nama_produk: tx.nama_produk,
          email_akun: tx.email_akun || '',
          nominal: Number(tx.nominal) || 0,
          arus_kas: 'Keluar',
          metode_bayar: 'Bank Jago',
          catatan: `Refund${tx.profile && tx.profile !== '-' ? ' (' + tx.profile + ')' : ''} [Ref: ${tx.kode}]`
        });
      } else if (act === 'buy-stock') {
        const tx = allSlots.find(x => Number(x.id) === Number(btn.dataset.txid));
        if (!tx) return;
        window.KookieTx && window.KookieTx.openCreate({
          kategori_transaksi: 'Stock',
          nama_pihak: tx.supplierLastName || '',
          nama_produk: tx.nama_produk,
          durasi: (tx.supplierLastDurasi && tx.supplierLastDurasi !== '-') ? tx.supplierLastDurasi : '6 Bulan',
          email_akun: tx.email_akun || '',
          password: tx.password || '',
          metode_bayar: 'Jago - Kantong Kookies Store',
          catatan: `Stok lanjutan ${tx.nama_pihak || ''} (Exp Cust: ${KookieApp.formatDateID(tx.tgl_expired)}) [Ref: ${tx.kode}]`
        });
      } else if (act === 'replace-acc') {
        const tx = allSlots.find(x => Number(x.id) === Number(btn.dataset.txid));
        if (!tx) return;
        const isNfTx = String(tx.nama_produk || '').toUpperCase() === 'NETFLIX';
        const oldRef = `${tx.email_akun || '-'}${tx.profile && tx.profile !== '-' ? ' (' + tx.profile + ')' : ''}`;
        const defaultNote = tx.isCanva
          ? `Re-invite Canva #${(tx.reinviteCount || 0) + 1} (back free) [Ref: ${tx.kode}]`
          : (tx.isYoutube
              ? (tx.ytLimitReached
                  ? `Ganti akun Google baru (limit family 2/2 dari ${tx.email_akun || '-'}) [Ref: ${tx.kode}]`
                  : `Re-invite Family YouTube ke-2 (sisa 0x pindah) [Ref: ${tx.kode}]`)
              : `Ganti akun dari ${oldRef} [Ref: ${tx.kode}]`);
        window.KookieTx && window.KookieTx.openCreate({
          kategori_transaksi: 'Replace',
          nama_pihak: tx.nama_pihak,
          no_wa: tx.no_wa,
          nama_produk: tx.nama_produk || 'NETFLIX',
          jenis_akun: tx.jenis_akun || 'Sharing Copper',
          durasi: tx.durasi && tx.durasi !== '-' ? tx.durasi : '1 Bulan',
          email_akun: isNfTx ? '' : (tx.email_akun || ''),
          sourceEmail: tx.email_akun || '',
          ytLimitReached: Boolean(tx.ytLimitReached),
          tgl_expired: tx.tgl_expired || '',
          nominal: 0,
          arus_kas: 'Keluar',
          metode_bayar: 'Bank Jago',
          catatan: defaultNote
        });
      } else if (act === 'remind' || act === 'renew') {
        const tx = allSlots.find(x => Number(x.id) === Number(btn.dataset.txid));
        if (!tx) return;
        if (act === 'remind') {
          navigator.clipboard.writeText(buildReminderText(tx))
            .then(() => KookieApp.showToast('Pesan pengingat WA disalin!'));
        } else if (act === 'renew') {
          window.KookieTx && window.KookieTx.openCreate({
            kategori_transaksi: 'Renewal',
            nama_pihak: tx.nama_pihak,
            no_wa: tx.no_wa,
            nama_produk: tx.nama_produk,
            jenis_akun: tx.jenis_akun,
            durasi: tx.durasi && tx.durasi !== '-' ? tx.durasi : '1 Bulan',
            email_akun: tx.email_akun,
            password: tx.password,
            profile: tx.profile !== '-' ? tx.profile : '',
            pin: tx.pin !== '-' ? tx.pin : '',
            metode_bayar: 'QRIS Kookies Store (Transit)',
            catatan: `Renewal [Ref: ${tx.kode}]`
          });
        }
      }
    });

    if (window.lucide) lucide.createIcons();
  }

  // ==================== SUB-TAB 1B: PIVOT KONTROL PER AKUN & JENIS ====================

  function buildNetflixPivotHtml(masters, netflixSlots, esc) {
    const q = String(akunState.search || '').trim().toLowerCase();
    const activeMasters = masters.filter(m => m.status_induk !== 'Nonaktif');
    const masterByEmail = {};
    const colorByEmail = {};
    activeMasters.forEach((m, idx) => {
      const ek = String(m.email_akun || '').trim().toLowerCase();
      masterByEmail[ek] = m;
      colorByEmail[ek] = (idx % 6) + 1;
    });

    const activeUsers = netflixSlots.filter(s => s.status !== 'Kedaluwarsa' && s.email_akun);
    const filteredUsers = q
      ? activeUsers.filter(s => `${s.email_akun} ${s.jenis_akun} ${s.profile} ${s.nama_pihak}`.toLowerCase().includes(q))
      : activeUsers;

    // Susun hierarki: Email -> Jenis -> Profile -> { count, users, profIdx }
    const emailGroups = {};
    const jenisTotals = {};

    filteredUsers.forEach(u => {
      const ek = String(u.email_akun || '').trim().toLowerCase();
      const emailDisplay = (masterByEmail[ek] && masterByEmail[ek].email_akun) || u.email_akun;
      const jenis = String(u.jenis_akun || '-').trim() || '-';
      const profRaw = String(u.profile || '-').trim() || '-';
      const profKey = profRaw.toLowerCase();

      // Cari nomor profil (1..5) di master_netflix untuk warna pill numbering
      let profIdx = 0;
      let profLabel = profRaw;
      const m = masterByEmail[ek];
      if (m) {
        for (let i = 1; i <= 5; i++) {
          const mp = String(m['profil_' + i] || '').trim();
          if (mp && mp.toLowerCase() === profKey) {
            profIdx = i;
            profLabel = mp;
            break;
          }
        }
      }

      if (!emailGroups[ek]) {
        emailGroups[ek] = {
          ek,
          email: emailDisplay,
          master: m || null,
          colorIdx: colorByEmail[ek] || 6,
          total: 0,
          jenisMap: {}
        };
      }
      const eg = emailGroups[ek];
      eg.total += 1;

      if (!eg.jenisMap[jenis]) {
        eg.jenisMap[jenis] = { jenis, total: 0, profMap: {} };
      }
      const jg = eg.jenisMap[jenis];
      jg.total += 1;

      if (!jg.profMap[profKey]) {
        jg.profMap[profKey] = { profile: profLabel, profIdx, count: 0, users: [] };
      }
      jg.profMap[profKey].count += 1;
      jg.profMap[profKey].users.push(u.nama_pihak || '-');

      jenisTotals[jenis] = (jenisTotals[jenis] || 0) + 1;
    });

    const jenisOrder = ['Private', 'Semi Private', 'Sharing Copper', 'Sharing Silver', 'Sharing'];
    const sortJenis = (a, b) => {
      const ia = jenisOrder.findIndex(x => x.toLowerCase() === a.toLowerCase());
      const ib = jenisOrder.findIndex(x => x.toLowerCase() === b.toLowerCase());
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      return a.localeCompare(b);
    };

    const sortedEmails = Object.values(emailGroups).sort((a, b) => a.email.localeCompare(b.email));
    let grandTotal = 0;
    let bodyHtml = '';

    sortedEmails.forEach(eg => {
      grandTotal += eg.total;
      const emailCollapsed = Boolean(akunState.collapsedPivotEmails[eg.ek]);
      const payInfo = eg.master ? getMasterPayInfo(eg.master) : { displayPay: '' };
      const sortedJenisList = Object.values(eg.jenisMap).sort((a, b) => sortJenis(a.jenis, b.jenis));
      const rowCls = `nf-acc-row-${eg.colorIdx}`;
      const headCls = `nf-acc-head-${eg.colorIdx}`;

      if (emailCollapsed) {
        bodyHtml += `
          <tr class="${headCls} nf-pivot-email-start">
            <td class="font-bold">
              <button type="button" class="pivot-toggle-btn" data-ak-act="pivot-toggle-email" data-pkey="${esc(eg.ek)}" title="Buka rincian">+</button>
              <span class="sensitive-value">${esc(eg.email)}</span>
              ${payInfo.displayPay ? `<span class="badge-pill pay-badge" style="margin-left:6px;"><i data-lucide="credit-card"></i> ${esc(payInfo.displayPay)}</span>` : ''}
            </td>
            <td colspan="2" class="muted"><i>${sortedJenisList.length} jenis disembunyikan</i></td>
            <td class="num font-bold">${eg.total}</td>
            <td class="num"><button type="button" class="btn-chip" data-ak-act="pivot-jump" data-q="${esc(eg.email)}">Detail</button></td>
          </tr>
        `;
        return;
      }

      let emailFirstRow = true;
      sortedJenisList.forEach(jg => {
        const jKey = `${eg.ek}|${jg.jenis}`;
        const jCollapsed = Boolean(akunState.collapsedPivotJenis[jKey]);
        const sortedProfs = Object.values(jg.profMap).sort((a, b) => a.profile.localeCompare(b.profile));

        const jLow = jg.jenis.toLowerCase();
        const jenisBadgeCls = jLow === 'private' ? 'maroon' : (jLow === 'semi private' ? 'butter' : (jLow.includes('silver') ? 'sage' : ''));

        if (jCollapsed) {
          bodyHtml += `
            <tr class="${rowCls}${emailFirstRow ? ' nf-pivot-email-start' : ''}">
              <td class="font-bold">
                ${emailFirstRow ? `
                  <button type="button" class="pivot-toggle-btn" data-ak-act="pivot-toggle-email" data-pkey="${esc(eg.ek)}" title="Lipat akun">&minus;</button>
                  <span class="sensitive-value">${esc(eg.email)}</span>
                  <span class="badge-pill" style="margin-left:4px;">${eg.total}</span>
                  ${payInfo.displayPay ? `<div style="margin-top:3px;"><span class="badge-pill pay-badge"><i data-lucide="credit-card"></i> ${esc(payInfo.displayPay)}</span></div>` : ''}
                ` : ''}
              </td>
              <td>
                <button type="button" class="pivot-toggle-btn" data-ak-act="pivot-toggle-jenis" data-pkey="${esc(jKey)}">+</button>
                <span class="badge-pill ${jenisBadgeCls}">${esc(jg.jenis)}</span>
              </td>
              <td class="muted"><i>${sortedProfs.length} profil disembunyikan</i></td>
              <td class="num font-bold">${jg.total}</td>
              <td class="num"></td>
            </tr>
          `;
          emailFirstRow = false;
          return;
        }

        sortedProfs.forEach((pf, pIdx) => {
          const isJenisFirst = (pIdx === 0);
          const isCrowded = (jLow === 'private' && pf.count > 1) ||
            (jLow === 'semi private' && pf.count > 2) ||
            (jLow.includes('silver') && pf.count > 3) ||
            (jLow.includes('copper') && pf.count > 5);
          const pillHtml = pf.profIdx
            ? `<span class="prof-pill p-${pf.profIdx}">${pf.profIdx}</span>`
            : `<span class="prof-pill p-other">?</span>`;

          bodyHtml += `
            <tr class="${rowCls}${emailFirstRow ? ' nf-pivot-email-start' : ''}">
              <td class="font-bold">
                ${emailFirstRow ? `
                  <button type="button" class="pivot-toggle-btn" data-ak-act="pivot-toggle-email" data-pkey="${esc(eg.ek)}" title="Lipat akun">&minus;</button>
                  <span class="sensitive-value">${esc(eg.email)}</span>
                  <span class="badge-pill" style="margin-left:4px;">${eg.total} user</span>
                  ${payInfo.displayPay ? `<div style="margin-top:3px;"><span class="badge-pill pay-badge"><i data-lucide="credit-card"></i> ${esc(payInfo.displayPay)}</span></div>` : ''}
                ` : ''}
              </td>
              <td>
                ${isJenisFirst ? `
                  <button type="button" class="pivot-toggle-btn" data-ak-act="pivot-toggle-jenis" data-pkey="${esc(jKey)}" title="Lipat jenis">&minus;</button>
                  <span class="badge-pill ${jenisBadgeCls}">${esc(jg.jenis)}</span>
                  <small class="muted" style="margin-left:3px;">(${jg.total})</small>
                ` : ''}
              </td>
              <td>
                ${pillHtml} <b>${esc(pf.profile)}</b>
                <div class="muted" style="font-size:0.7rem;padding-left:26px;">${pf.users.slice(0, 4).map(esc).join(', ')}${pf.users.length > 4 ? ` +${pf.users.length - 4} lainnya` : ''}</div>
              </td>
              <td class="num font-bold ${isCrowded ? 'text-terracotta' : ''}" style="font-size:0.95rem;">
                ${pf.count}${isCrowded ? ' <span class="badge-pill terracotta" title="Melebihi batas wajar profil">Padat</span>' : ''}
              </td>
              <td class="num">
                <button type="button" class="btn-chip" data-ak-act="pivot-jump" data-q="${esc(pf.profile)}" title="Lihat detail profil ini">Detail</button>
              </td>
            </tr>
          `;
          emailFirstRow = false;
        });
      });
    });

    const summaryChips = Object.keys(jenisTotals).sort(sortJenis).map(j =>
      `<span class="tag-chip"><b>${esc(j)}:</b> ${jenisTotals[j]} user</span>`
    ).join(' ');

    return `
      <div class="pivot-summary-strip">
        <span class="badge-pill maroon">Total Aktif: ${grandTotal} user (${sortedEmails.length} akun)</span>
        ${summaryChips || '<span class="muted">Belum ada slot Netflix aktif</span>'}
      </div>
      <div class="table-scroll">
        <table class="clay-table dense nf-pivot-table">
          <thead>
            <tr>
              <th>Email</th>
              <th>Jenis</th>
              <th>Profile</th>
              <th class="num">Jumlah User</th>
              <th class="num">Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${bodyHtml || '<tr><td colspan="5" class="empty-cell">Tidak ada user Netflix aktif yang cocok dengan pencarian.</td></tr>'}
            <tr class="total-row">
              <td colspan="3" class="font-bold">Grand Total</td>
              <td class="num font-bold text-maroon" style="font-size:1rem;">${grandTotal}</td>
              <td></td>
            </tr>
          </tbody>
        </table>
      </div>
    `;
  }

  // ==================== SUB-TAB 1: KONTROL NETFLIX ====================

  function buildNetflixBoardHtml(masters, netflixSlots, esc, fmt) {
    const q = String(akunState.search || '').trim().toLowerCase();
    const allTxs = KookieApp.store.transaksi || [];
    const activeMasters = masters.filter(m => m.status_induk !== 'Nonaktif');
    const masterEmailSet = new Set(masters.map(m => m.email_akun.toLowerCase()));

    const isPendingExpired = (s) => {
      if (s.status !== 'Kedaluwarsa' || s.wasReplaced || s.wasRefunded || s.isCleared) return false;
      if (akunState.showOldExpired) return s.sisaHari < 0 && s.sisaHari > -900;
      return s.needsPinReset;
    };

    const totalNeedPin = netflixSlots.filter(s => s.needsPinReset).length;

    const filteredMasters = activeMasters.filter(m => {
      const ek = m.email_akun.toLowerCase();
      const emailSlots = netflixSlots.filter(s => String(s.email_akun || '').toLowerCase() === ek);
      if (akunState.onlyNeedPin) {
        if (!emailSlots.some(isPendingExpired)) return false;
      }
      if (!q) return true;
      const payInfo = getMasterPayInfo(m);
      const hay = (m.email_akun + ' ' + payInfo.caraBayar + ' ' + payInfo.catatan + ' ' + emailSlots.map(s => s.nama_pihak + ' ' + s.profile + ' ' + s.jenis_akun).join(' ')).toLowerCase();
      return hay.includes(q);
    });

    // Email Netflix aktif di TRANSAKSI tapi belum didaftarkan di master_netflix
    const unregisteredMap = {};
    netflixSlots.filter(s => s.status !== 'Kedaluwarsa' && s.email_akun).forEach(s => {
      const ek = s.email_akun.toLowerCase();
      if (!masterEmailSet.has(ek)) {
        if (!unregisteredMap[ek]) unregisteredMap[ek] = { email: s.email_akun, password: s.password || '', users: [] };
        unregisteredMap[ek].users.push(s);
      }
    });
    const unregisteredList = Object.values(unregisteredMap);

    const colorByEmail = {};
    activeMasters.forEach((m, idx) => {
      colorByEmail[String(m.email_akun || '').trim().toLowerCase()] = (idx % 6) + 1;
    });

    let detailTableHtml = '';
    if (akunState.nfViewMode === 'detail') {
      let rowsHtml = '';

      const nfMetaByEmail = {};
      filteredMasters.forEach(m => {
        const ek = String(m.email_akun || '').trim().toLowerCase();
        const actFor = netflixSlots.filter(s => String(s.email_akun || '').toLowerCase() === ek && s.status !== 'Kedaluwarsa');
        const soonCnt = actFor.filter(s => s.status === 'Akan Kedaluwarsa').length;
        const loadEff = Math.max(0, actFor.length - soonCnt);
        let emptyProfs = 0;
        for (let i = 1; i <= 5; i++) {
          const pn = String(m['profil_' + i] || `Profil ${i}`).trim().toLowerCase();
          if (!actFor.some(s => String(s.profile || '').trim().toLowerCase() === pn)) emptyProfs++;
        }
        const fin = KookieApp.computeMasterFinancials(m, true);
        nfMetaByEmail[ek] = { loadEff, emptyProfs, bepPct: fin.bepPct / 100, exp: m.tgl_exp_induk || '9999-12-31', fin };
      });

      const sortedNfMasters = [...filteredMasters];
      if (akunState.nfSortBy === 'exp_asc') sortedNfMasters.sort((a, b) => nfMetaByEmail[a.email_akun.toLowerCase()].exp.localeCompare(nfMetaByEmail[b.email_akun.toLowerCase()].exp));
      else if (akunState.nfSortBy === 'bep_asc') sortedNfMasters.sort((a, b) => nfMetaByEmail[a.email_akun.toLowerCase()].bepPct - nfMetaByEmail[b.email_akun.toLowerCase()].bepPct);
      else if (akunState.nfSortBy === 'load_asc') sortedNfMasters.sort((a, b) => nfMetaByEmail[a.email_akun.toLowerCase()].loadEff - nfMetaByEmail[b.email_akun.toLowerCase()].loadEff);
      else if (akunState.nfSortBy === 'empty_desc') sortedNfMasters.sort((a, b) => nfMetaByEmail[b.email_akun.toLowerCase()].emptyProfs - nfMetaByEmail[a.email_akun.toLowerCase()].emptyProfs);
      else if (akunState.nfSortBy === 'email_asc') sortedNfMasters.sort((a, b) => a.email_akun.localeCompare(b.email_akun));

      sortedNfMasters.forEach((m) => {
        const ek = String(m.email_akun || '').trim().toLowerCase();
        const accColor = colorByEmail[ek] || 1;
        const accHeadCls = `nf-acc-head-${accColor}`;
        const accRowCls = `nf-acc-row-${accColor}`;
        const allForEmail = netflixSlots.filter(s => String(s.email_akun || '').toLowerCase() === ek);
        const activeForEmail = allForEmail.filter(s => s.status !== 'Kedaluwarsa');
        const expiredPendingForEmail = allForEmail.filter(isPendingExpired);

        const hasPrivate = activeForEmail.some(s => String(s.jenis_akun || '').toLowerCase() === 'private');
        const soonCount = activeForEmail.filter(s => s.status === 'Akan Kedaluwarsa').length;
        const bebanEfektif = Math.max(0, activeForEmail.length - soonCount);
        const maxCap = hasPrivate ? 6 : 10;

        const dueInfo = KookieApp.getMasterDueInfo(m.tgl_exp_induk, 7);
        const payInfo = getMasterPayInfo(m);

        // Hitung BEP Siklus (Prorata Lintas Siklus) & Laba Kumulatif Cash
        const fin = (nfMetaByEmail[ek] && nfMetaByEmail[ek].fin) || KookieApp.computeMasterFinancials(m, true);
        const { modal, omzetSiklus, omzetTotal, modalTotal, selisihBep, isBep, labaCash } = fin;
        const bepTooltip = `Prorata Siklus Ini: ${fmt(omzetSiklus)} / Modal ${fmt(modal)} | Total Kumulatif: Omzet ${fmt(omzetTotal)} − Modal ${fmt(modalTotal)} = ${fmt(labaCash)}`;

        rowsHtml += `
          <tr class="nf-group-row ${accHeadCls}">
            <td colspan="7">
              <div class="nf-head-flex">
                <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;">
                  <button type="button" class="entity-link sensitive-value" style="font-weight:700;" data-ak-master-prod="NETFLIX" data-ak-master-email="${esc(m.email_akun)}" title="Buka Detail Akun Induk">${esc(m.email_akun)}</button>
                  ${m.password ? `<small class="muted sensitive-value">Pass Admin: ${esc(m.password)}</small>` : `<small class="muted">Mode OTP</small>`}
                  <span class="badge-pill ${hasPrivate ? 'maroon' : 'sage'}">${hasPrivate ? 'Mode Private' : 'Mode Normal'}</span>
                  <span class="badge-pill ${bebanEfektif > maxCap ? 'terracotta' : 'butter'}">${activeForEmail.length} user (Efektif ${bebanEfektif}/${maxCap})</span>
                  ${payInfo.displayPay ? `<span class="badge-pill pay-badge" title="Cara Pembayaran Akun"><i data-lucide="credit-card"></i> ${esc(payInfo.displayPay)}</span>` : ''}
                  ${payInfo.caraBayar && payInfo.catatan && payInfo.catatan !== payInfo.caraBayar ? `<span class="tag-chip">${esc(payInfo.catatan)}</span>` : ''}
                  ${dueInfo.badgeText ? `<span class="badge-pill ${dueInfo.badgeClass}">${esc(dueInfo.badgeText)}</span>` : ''}
                  ${expiredPendingForEmail.length > 0 ? `<span class="badge-pill terracotta">${expiredPendingForEmail.length} Exp Belum Ganti PIN</span>` : ''}
                </div>
                <div class="nf-metrics-inline">
                  <span>Siklus: <b>${esc(KookieApp.formatDateID(m.tgl_mulai_siklus))}</b> &rarr; <b>${esc(KookieApp.formatDateID(m.tgl_exp_induk))}</b></span>
                  <span class="badge-pill ${isBep ? 'sage' : 'terracotta'} sensitive-value" title="${esc(bepTooltip)}">${isBep ? 'BEP +' + fmt(selisihBep) : 'Kurang BEP ' + fmt(Math.abs(selisihBep))}</span>
                  <span class="muted">Laba Cash: <b class="sensitive-value">${fmt(labaCash)}</b></span>
                  ${(modal > 0 && !KookieApp.findMasterCycleStock(m, true)) ? `<button type="button" class="btn-chip terracotta" data-ak-act="record-master-nf-tx" data-mid="${m.id}" title="Siklus aktif ini belum tercatat di Buku Transaksi — klik untuk mencatat Stock"><i data-lucide="alert-circle"></i> Belum di Transaksi</button>` : ''}
                  <button type="button" class="btn-chip sage" data-ak-act="renew-master" data-mid="${m.id}" title="Catat bayar bulanan (otomatis lanjutkan jatuh tempo masa tenggang)"><i data-lucide="calendar-plus"></i> Perpanjang Induk</button>
                  <button type="button" class="btn-chip" data-ak-act="edit-master" data-mid="${m.id}"><i data-lucide="pencil"></i> Edit</button>
                  <button type="button" class="btn-chip terracotta" data-ak-act="del-master" data-mid="${m.id}" title="Hapus Akun Induk Netflix"><i data-lucide="trash-2"></i></button>
                </div>
              </div>
            </td>
          </tr>
        `;

        // 5 baris profil — warna baris mengikuti AKUN (accRowCls), numbering pill tetap 5 warna berbeda (p-1..p-5)!
        const matchedIds = new Set();
        for (let i = 1; i <= 5; i++) {
          const pName = String(m['profil_' + i] || `Profil ${i}`).trim();
          const pPin = String(m['pin_' + i] || '-').trim();
          const usersActive = activeForEmail.filter(s => String(s.profile || '').trim().toLowerCase() === pName.toLowerCase());
          const usersExpired = expiredPendingForEmail.filter(s => String(s.profile || '').trim().toLowerCase() === pName.toLowerCase());
          usersActive.forEach(u => matchedIds.add(u.id));
          usersExpired.forEach(u => matchedIds.add(u.id));

          if (akunState.onlyNeedPin && usersExpired.length === 0) continue;

          const pinBtnHtml = `<button type="button" class="pin-edit-chip" data-ak-act="quick-pin" data-mid="${m.id}" data-pidx="${i}" title="Klik untuk Ganti PIN 1-Klik">PIN ${esc(pPin)} <i data-lucide="pencil"></i></button>`;

          usersExpired.forEach((u, eIdx) => {
            const waLink = u.no_wa ? `https://wa.me/${esc(u.no_wa)}?text=${encodeURIComponent(buildReminderText(u))}` : '';
            const pinStillSame = String(u.pin || '').trim() && String(u.pin || '').trim() === pPin;
            rowsHtml += `
              <tr class="${accRowCls} nf-expired-alert${eIdx === 0 ? ' nf-prof-start' : ''}">
                <td><span class="prof-pill p-${i}">${i}</span> <b>${esc(pName)}</b> ${pinBtnHtml}</td>
                <td class="font-bold">
                  ${esc(u.nama_pihak || '-')}
                  <span class="badge-pill terracotta">EXPIRED ${Math.abs(u.sisaHari)}h lalu</span>
                  ${u.isUnpaid ? ' <span class="badge-pill terracotta">Belum Bayar</span>' : ''}
                </td>
                <td>${esc(u.jenis_akun || '-')} &bull; ${esc(u.durasi || '-')}</td>
                <td class="text-terracotta font-bold">${esc(KookieApp.formatDateID(u.tgl_expired))}</td>
                <td><span class="badge-pill terracotta">${pinStillSame ? 'PIN Sama • Wajib Ganti!' : 'Belum Ganti PIN?'}</span></td>
                <td><small class="muted">${esc(u.no_wa || '-')}</small></td>
                <td class="num" style="white-space:nowrap;">
                  <button type="button" class="btn-chip terracotta" data-ak-act="quick-pin" data-mid="${m.id}" data-pidx="${i}" title="Ganti PIN Profil & otomatis bereskan antrean"><i data-lucide="key-round"></i> Ganti PIN</button>
                  <button type="button" class="btn-chip sage" data-ak-act="mark-cleared" data-txid="${u.id}" title="Tandai sudah ganti PIN / selesai"><i data-lucide="check"></i> Beres</button>
                  ${waLink ? `<a href="${waLink}" target="_blank" rel="noopener" class="btn-chip" title="Chat WA Follow-up"><i data-lucide="message-circle"></i></a>` : ''}
                  <button type="button" class="btn-chip maroon" data-ak-act="renew" data-txid="${u.id}">Renew</button>
                  <button type="button" class="btn-chip" data-ak-act="edit-tx" data-txid="${u.id}" title="Edit Transaksi"><i data-lucide="pencil"></i></button>
                  <button type="button" class="btn-chip terracotta" data-ak-act="del-tx" data-txid="${u.id}" title="Hapus Transaksi"><i data-lucide="trash-2"></i></button>
                </td>
              </tr>
            `;
          });

          if (usersActive.length === 0) {
            if (!akunState.onlyNeedPin) {
              rowsHtml += `
                <tr class="${accRowCls} nf-slot-empty${usersExpired.length === 0 ? ' nf-prof-start' : ''}">
                  <td><span class="prof-pill p-${i}">${i}</span> <b>${esc(pName)}</b> ${pinBtnHtml}</td>
                  <td colspan="4">
                    <span class="badge-pill ${usersExpired.length > 0 ? 'butter' : 'sage'}">
                      ${usersExpired.length > 0 ? 'KOSONG — Ganti PIN dulu sebelum isi user baru' : 'KOSONG — Siap Dijual'}
                    </span>
                  </td>
                  <td class="muted">-</td>
                  <td class="num">
                    <button type="button" class="btn-chip maroon" data-ak-act="fill-slot"
                      data-email="${esc(m.email_akun)}" data-pass="OTP (Send Code)"
                      data-profile="${esc(pName)}" data-pin="${esc(pPin)}">
                      <i data-lucide="plus"></i> Isi Slot
                    </button>
                  </td>
                </tr>
              `;
            }
          } else if (!akunState.onlyNeedPin) {
            usersActive.forEach((u, uIdx) => {
              const stCls = u.status === 'Aktif' ? 'sage' : 'butter';
              const waLink = u.no_wa ? `https://wa.me/${esc(u.no_wa)}?text=${encodeURIComponent(buildReminderText(u))}` : '';
              rowsHtml += `
                <tr class="${accRowCls}${uIdx === 0 && usersExpired.length === 0 ? ' nf-prof-start' : ''}">
                  <td><span class="prof-pill p-${i}">${i}</span> <b>${esc(pName)}</b> ${pinBtnHtml}</td>
                  <td class="font-bold">
                    <button type="button" class="entity-link" data-ak-contact="${esc(u.nama_pihak || '')}" data-ak-wa="${esc(u.no_wa || '')}" title="Buka Profil Kontak">${esc(u.nama_pihak || '-')}</button>
                    ${KookieApp.isSecondProfileTx(u) ? ' <span class="badge-pill maroon" style="font-size:0.65rem;">Profil 2</span>' : (String(u.catatan || '').toLowerCase().includes('paket 2 profil') ? ' <span class="badge-pill maroon" style="font-size:0.65rem;">2 Profil</span>' : '')}
                    ${u.isUnpaid ? ` <button type="button" class="btn-chip sage" style="margin-left:4px;padding:1px 6px;font-size:0.68rem;" data-ak-act="lunasi-slot" data-txid="${u.id}" title="Lunasi Piutang Langsung">Belum Bayar • Lunasi</button>` : ''}
                  </td>
                  <td>${esc(u.jenis_akun || '-')} &bull; ${esc(u.durasi || '-')}</td>
                  <td>${esc(KookieApp.formatDateID(u.tgl_expired))}</td>
                  <td>
                <span class="badge-pill ${stCls}">${u.sisaHari === 0 ? 'Hari ini' : `Sisa ${u.sisaHari}h`}</span>
                ${(() => {
                  const wi = KookieApp.getWarrantyInfo(u);
                  if (!wi.applicable || wi.isWaived) return '';
                  const waSs = (wi.isPending && u.no_wa) ? `https://wa.me/${esc(u.no_wa)}?text=${encodeURIComponent(KookieApp.buildRequestSsWaText(u))}` : '';
                  return `<div class="ss-inline-wrap">
                    <button type="button" class="ss-pill ${wi.isDone ? 'done' : 'pending'}" data-ak-act="toggle-ss" data-txid="${u.id}" title="${wi.isDone ? 'Syarat Garansi SS Login sudah diterima — klik untuk ubah' : 'Syarat Garansi SS Login BELUM diterima — klik jika customer sudah kirim SS'}">${wi.isDone ? '✓ SS OK' : '⚠ Belum SS'}</button>
                    ${waSs ? `<a href="${waSs}" target="_blank" rel="noopener" class="ss-wa-link" title="Kirim WA pengingat minta SS Login ke customer">WA SS</a>` : ''}
                  </div>`;
                })()}
              </td>
                  <td><small class="muted">${esc(u.no_wa || '-')}</small></td>
                  <td class="num" style="white-space:nowrap;">
                    <button type="button" class="btn-chip" data-ak-act="open-rundown" data-txid="${u.id}" title="Lihat Rundown Alur"><i data-lucide="git-branch"></i></button>
                    <button type="button" class="btn-chip butter" data-ak-act="replace-acc" data-txid="${u.id}" title="Ganti ke akun Netflix lain (Replace)"><i data-lucide="repeat"></i> Ganti</button>
                    <button type="button" class="btn-chip terracotta" data-ak-act="refund-cust" data-txid="${u.id}" title="Refund Customer & kosongkan slot"><i data-lucide="undo-2"></i></button>
                    <button type="button" class="btn-chip sage" data-ak-act="remind" data-txid="${u.id}" title="Salin Pengingat"><i data-lucide="bell-ring"></i></button>
                    ${waLink ? `<a href="${waLink}" target="_blank" rel="noopener" class="btn-chip" title="Chat WA"><i data-lucide="message-circle"></i></a>` : ''}
                    <button type="button" class="btn-chip maroon" data-ak-act="renew" data-txid="${u.id}">Renew</button>
                    <button type="button" class="btn-chip" data-ak-act="edit-tx" data-txid="${u.id}" title="Edit Transaksi / Tambah Profil 2"><i data-lucide="pencil"></i></button>
                    <button type="button" class="btn-chip terracotta" data-ak-act="del-tx" data-txid="${u.id}" title="Hapus Transaksi"><i data-lucide="trash-2"></i></button>
                  </td>
                </tr>
              `;
            });
          }
        }

        // User aktif / expired-pending di email ini yang nama profilnya tidak cocok 1..5
        const unmatched = [...expiredPendingForEmail, ...(akunState.onlyNeedPin ? [] : activeForEmail)].filter(u => !matchedIds.has(u.id));
        unmatched.forEach(u => {
          const isExpRow = u.status === 'Kedaluwarsa';
          const stCls = isExpRow ? 'terracotta' : (u.status === 'Aktif' ? 'sage' : 'butter');
          rowsHtml += `
            <tr class="${accRowCls}${isExpRow ? ' nf-expired-alert' : ''}">
              <td><span class="prof-pill p-other">?</span> <span class="badge-pill butter">${esc(u.profile || 'Tanpa Profil')}</span></td>
              <td class="font-bold">
                ${esc(u.nama_pihak || '-')}
                ${isExpRow ? ` <span class="badge-pill terracotta">EXPIRED ${Math.abs(u.sisaHari)}h lalu</span>` : ''}
                ${u.isUnpaid ? ' <span class="badge-pill terracotta">Belum Bayar</span>' : ''}
              </td>
              <td>${esc(u.jenis_akun || '-')} &bull; ${esc(u.durasi || '-')}</td>
              <td>${esc(KookieApp.formatDateID(u.tgl_expired))}</td>
              <td><span class="badge-pill ${stCls}">${isExpRow ? 'Belum Beres' : `Sisa ${u.sisaHari}h`}</span></td>
              <td><small class="muted">${esc(u.no_wa || '-')}</small></td>
              <td class="num" style="white-space:nowrap;">
                ${isExpRow
                  ? `<button type="button" class="btn-chip sage" data-ak-act="mark-cleared" data-txid="${u.id}"><i data-lucide="check"></i> Beres</button>`
                  : `<button type="button" class="btn-chip butter" data-ak-act="replace-acc" data-txid="${u.id}"><i data-lucide="repeat"></i> Ganti</button>
                     <button type="button" class="btn-chip terracotta" data-ak-act="refund-cust" data-txid="${u.id}"><i data-lucide="undo-2"></i></button>`}
                <button type="button" class="btn-chip sage" data-ak-act="remind" data-txid="${u.id}" title="Salin Pengingat"><i data-lucide="bell-ring"></i></button>
                <button type="button" class="btn-chip maroon" data-ak-act="renew" data-txid="${u.id}">Renew</button>
                <button type="button" class="btn-chip" data-ak-act="edit-tx" data-txid="${u.id}" title="Edit Transaksi"><i data-lucide="pencil"></i></button>
                <button type="button" class="btn-chip terracotta" data-ak-act="del-tx" data-txid="${u.id}" title="Hapus Transaksi"><i data-lucide="trash-2"></i></button>
              </td>
            </tr>
          `;
        });
      });

      if (!rowsHtml) {
        rowsHtml = `<tr><td colspan="7" class="empty-cell">${akunState.onlyNeedPin
          ? 'Mantap! Tidak ada customer kedaluwarsa yang menunggu ganti PIN.'
          : 'Belum ada Email Induk di tabel <code>master_netflix</code>. Klik <b>+ Akun Induk Netflix</b> atau klik "Daftarkan ke Master" pada daftar email terdeteksi di bawah.'}</td></tr>`;
      }

      detailTableHtml = `
        <div class="table-scroll">
          <table class="clay-table dense sticky-actions">
            <thead>
              <tr>
                <th>Profil &amp; PIN (Klik PIN untuk Ganti)</th>
                <th>Customer</th>
                <th>Paket</th>
                <th>Tgl Expired</th>
                <th>Status</th>
                <th>No WA</th>
                <th class="num">Aksi</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      `;
    }

    const unregHtml = unregisteredList.length ? `
      <div class="clay-card" style="margin-top:14px;">
        <div class="section-head">
          <div>
            <h3 class="section-title">Email Netflix Aktif Belum Terdaftar di Master (${unregisteredList.length})</h3>
            <p class="section-sub">Terdeteksi otomatis dari riwayat transaksi — klik Daftarkan untuk mengaktifkan kontrol 5 profil &amp; BEP</p>
          </div>
        </div>
        <div class="table-scroll">
          <table class="clay-table dense">
            <thead><tr><th>Email Akun</th><th>User Aktif</th><th>Profil Terpakai</th><th class="num">Aksi</th></tr></thead>
            <tbody>
              ${unregisteredList.map(u => `
                <tr>
                  <td class="font-bold sensitive-value">${esc(u.email)}</td>
                  <td><span class="badge-pill butter">${u.users.length} user</span></td>
                  <td>${u.users.map(x => `<span class="tag-chip">${esc(x.profile || '-')} (${esc(x.nama_pihak)})</span>`).join(' ')}</td>
                  <td class="num">
                    <button type="button" class="btn-chip maroon" data-ak-act="reg-master" data-email="${esc(u.email)}" data-pass="${esc(u.password)}">+ Daftarkan ke Master</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    ` : '';

    return `
      ${totalNeedPin > 0 ? `
        <div class="alert-banner" style="background:var(--terracotta-soft);border-color:#E7B7A8;color:#8F321B;">
          <div>
            <strong>Wajib Cek &amp; Ganti PIN:</strong> Ada <b>${totalNeedPin} customer Netflix</b> sudah kedaluwarsa (&le;14 hari terakhir) dan belum ditandai ganti PIN!
          </div>
          <button type="button" class="btn-chip terracotta" id="btnFocusNeedPin">
            <i data-lucide="key-round"></i><span>${akunState.onlyNeedPin ? 'Tampilkan Semua Slot' : `Fokus Belum Ganti PIN (${totalNeedPin})`}</span>
          </button>
        </div>
      ` : ''}

      <div class="clay-card">
        <div class="filter-bar">
          <div class="view-switcher" role="group" aria-label="Mode Tampilan Netflix">
            <button type="button" class="vs-btn ${akunState.nfViewMode === 'detail' ? 'active' : ''}" data-nf-mode="detail">
              <i data-lucide="list"></i><span>Detail Slot &amp; PIN</span>
            </button>
            <button type="button" class="vs-btn ${akunState.nfViewMode === 'pivot' ? 'active' : ''}" data-nf-mode="pivot">
              <i data-lucide="table-2"></i><span>Rekap Akun &amp; Jenis (Pivot)</span>
            </button>
          </div>
          <div class="search-wrap">
            <i data-lucide="search"></i>
            <input id="akunSearchInp" type="text" value="${esc(akunState.search)}" placeholder="Cari email, jenis, profil, customer, atau cara bayar..." />
          </div>
          ${akunState.nfViewMode === 'detail' ? `
            <select id="nfSortSel" class="clay-select" aria-label="Urutkan Akun Induk Netflix">
              <option value="default" ${akunState.nfSortBy === 'default' ? 'selected' : ''}>Urut: Default Master</option>
              <option value="exp_asc" ${akunState.nfSortBy === 'exp_asc' ? 'selected' : ''}>Urut: Exp Induk Terdekat</option>
              <option value="bep_asc" ${akunState.nfSortBy === 'bep_asc' ? 'selected' : ''}>Urut: BEP Terendah</option>
              <option value="empty_desc" ${akunState.nfSortBy === 'empty_desc' ? 'selected' : ''}>Urut: Kosong Terbanyak</option>
              <option value="load_asc" ${akunState.nfSortBy === 'load_asc' ? 'selected' : ''}>Urut: Beban Teringan</option>
              <option value="email_asc" ${akunState.nfSortBy === 'email_asc' ? 'selected' : ''}>Urut: Email A–Z</option>
            </select>
            <label class="checkbox-row" style="font-size:0.78rem;white-space:nowrap;">
              <input id="chkOnlyNeedPin" type="checkbox" ${akunState.onlyNeedPin ? 'checked' : ''} />
              <span>Belum Ganti PIN</span>
            </label>
            <label class="checkbox-row" style="font-size:0.78rem;white-space:nowrap;">
              <input id="chkShowOldExpired" type="checkbox" ${akunState.showOldExpired ? 'checked' : ''} />
              <span>Exp &gt;14h</span>
            </label>
          ` : ''}
          ${(q || akunState.onlyNeedPin || akunState.nfSortBy !== 'default') ? `<button type="button" id="btnAkunReset" class="btn-chip terracotta"><i data-lucide="rotate-ccw"></i> Reset</button>` : ''}
        </div>
        ${akunState.nfViewMode === 'pivot' ? buildNetflixPivotHtml(masters, netflixSlots, esc) : detailTableHtml}
      </div>
      ${unregHtml}
    `;
  }

  // ==================== SUB-TAB 2: AKUN INDUK SENDIRI (VIDIO, WE TV, MAXSTREAM, VISION+) ====================

  function buildOwnedOtherBoardHtml(mastersLain, allSlots, esc, fmt) {
    const q = String(akunState.search || '').trim().toLowerCase();
    const allTxs = KookieApp.store.transaksi || [];
    const activeMasters = (mastersLain || []).filter(m => m.status_induk !== 'Nonaktif');
    const regKeySet = new Set((mastersLain || []).map(m => `${String(m.produk || '').trim().toLowerCase()}|${String(m.email_akun || '').trim().toLowerCase()}`));

    const isPendingExpired = (s) => {
      if (s.status !== 'Kedaluwarsa' || s.wasReplaced || s.wasRefunded || s.isCleared) return false;
      if (akunState.showOldExpired) return s.sisaHari < 0 && s.sisaHari > -900;
      return s.needsPinReset;
    };

    const ownedProdList = Array.from(new Set(activeMasters.map(m => String(m.produk || '').trim().toUpperCase()).filter(Boolean))).sort();
    const filteredMasters = activeMasters.filter(m => {
      const pk = String(m.produk || '').trim().toLowerCase();
      const ek = String(m.email_akun || '').trim().toLowerCase();
      if (akunState.ownedProdFilter !== 'ALL' && pk !== akunState.ownedProdFilter.toLowerCase()) return false;
      const slotsForM = allSlots.filter(s => String(s.nama_produk || '').trim().toLowerCase() === pk && String(s.email_akun || '').trim().toLowerCase() === ek);
      if (akunState.onlyNeedPin && !slotsForM.some(isPendingExpired)) return false;
      if (!q) return true;
      const hay = `${m.produk} ${m.email_akun} ${m.asal_nomor || ''} ${m.sumber_nomor || ''} ${m.cara_bayar || ''} ${m.catatan || ''} ${slotsForM.map(s => s.nama_pihak).join(' ')}`.toLowerCase();
      return hay.includes(q);
    });

    const unregMap = {};
    const autoDetectProds = new Set(['VIDIO', 'WE TV', 'MAXSTREAM', 'VISION+']);
    allSlots.filter(s => s.status !== 'Kedaluwarsa' && s.email_akun && autoDetectProds.has(String(s.nama_produk || '').trim().toUpperCase())).forEach(s => {
      const key = `${String(s.nama_produk || '').trim().toLowerCase()}|${String(s.email_akun || '').trim().toLowerCase()}`;
      if (!regKeySet.has(key)) {
        if (!unregMap[key]) unregMap[key] = { produk: s.nama_produk, email: s.email_akun, password: s.password || '', users: [] };
        unregMap[key].users.push(s);
      }
    });
    const unregList = Object.values(unregMap);

    const ownedColorByKey = {};
    activeMasters.forEach((m, i) => {
      const key = `${String(m.produk || '').trim().toLowerCase()}|${String(m.email_akun || '').trim().toLowerCase()}`;
      ownedColorByKey[key] = i;
    });

    const ownedFinMap = {};
    filteredMasters.forEach(m => {
      const mk = `${String(m.produk || '').trim().toLowerCase()}|${String(m.email_akun || '').trim().toLowerCase()}`;
      ownedFinMap[mk] = KookieApp.computeMasterFinancials(m, false);
    });

    const sortedOwned = [...filteredMasters];
    if (akunState.ownedSortBy === 'exp_asc') {
      sortedOwned.sort((a, b) => String(a.tgl_exp_induk || '9999-12-31').localeCompare(String(b.tgl_exp_induk || '9999-12-31')));
    } else if (akunState.ownedSortBy === 'bep_asc') {
      sortedOwned.sort((a, b) => {
        const fa = ownedFinMap[`${String(a.produk || '').trim().toLowerCase()}|${String(a.email_akun || '').trim().toLowerCase()}`];
        const fb = ownedFinMap[`${String(b.produk || '').trim().toLowerCase()}|${String(b.email_akun || '').trim().toLowerCase()}`];
        return ((fa ? fa.bepPct : 100) - (fb ? fb.bepPct : 100));
      });
    } else if (akunState.ownedSortBy === 'prod_asc') {
      sortedOwned.sort((a, b) => String(a.produk || '').localeCompare(String(b.produk || '')) || String(a.email_akun || '').localeCompare(String(b.email_akun || '')));
    } else if (akunState.ownedSortBy === 'users_desc') {
      const cntFor = (m) => allSlots.filter(s => s.status !== 'Kedaluwarsa' && String(s.nama_produk || '').trim().toLowerCase() === String(m.produk || '').trim().toLowerCase() && String(s.email_akun || '').trim().toLowerCase() === String(m.email_akun || '').trim().toLowerCase()).length;
      sortedOwned.sort((a, b) => cntFor(b) - cntFor(a));
    }

    let rowsHtml = '';
    sortedOwned.forEach((m) => {
      const pk = String(m.produk || '').trim().toLowerCase();
      const ek = String(m.email_akun || '').trim().toLowerCase();
      const stableIdx = ownedColorByKey[`${pk}|${ek}`] ?? 0;
      const allForM = allSlots.filter(s => String(s.nama_produk || '').trim().toLowerCase() === pk && String(s.email_akun || '').trim().toLowerCase() === ek);
      const activeForM = allForM.filter(s => s.status !== 'Kedaluwarsa');
      const expPendingForM = allForM.filter(isPendingExpired);
      const maxCap = Number(m.max_user) || 5;
      const dueInfo = KookieApp.getMasterDueInfo(m.tgl_exp_induk, 7);

      const fin = ownedFinMap[`${pk}|${ek}`] || KookieApp.computeMasterFinancials(m, false);
      const { modal, omzetSiklus, omzetTotal, modalTotal, selisihBep, isBep, labaCash } = fin;
      const bepTooltip = `Prorata Siklus Ini: ${fmt(omzetSiklus)} / Modal ${fmt(modal)} | Total Kumulatif: Omzet ${fmt(omzetTotal)} − Modal ${fmt(modalTotal)} = ${fmt(labaCash)}`;
      const accColor = (stableIdx % 6) + 1;
      const accHeadCls = `nf-acc-head-${accColor}`;
      const accRowCls = `nf-acc-row-${accColor}`;
      const payLabel = String(m.cara_bayar || '').trim() || String(m.catatan || '').trim();
      const hasOrigin = Boolean((m.asal_nomor && m.asal_nomor.trim()) || (m.sumber_nomor && m.sumber_nomor.trim()));

      rowsHtml += `
        <tr class="nf-group-row ${accHeadCls}">
          <td colspan="6">
            <div class="nf-head-flex">
              <div class="nf-head-info">
                <span class="prof-pill p-${((stableIdx % 5) + 1)}" style="width:auto;padding:0 8px;">${esc(m.produk)}</span>
                <button type="button" class="entity-link sensitive-value" style="font-weight:700;" data-ak-master-prod="${esc(m.produk)}" data-ak-master-email="${esc(m.email_akun)}" title="Klik untuk buka Detail Akun Induk & Riwayat Perpanjangan">${esc(m.email_akun)}</button>
                ${m.password ? `<small class="muted sensitive-value">Pass: ${esc(m.password)}</small>` : ''}
                <span class="badge-pill ${activeForM.length > maxCap ? 'terracotta' : 'sage'}">${activeForM.length}/${maxCap} user</span>
                ${hasOrigin ? `<span class="badge-pill origin-badge sensitive-value" title="Asal Usul Nomor HP Pembelian"><i data-lucide="smartphone"></i> Asal No: ${esc(m.asal_nomor || '-')}${m.sumber_nomor ? ' (' + esc(m.sumber_nomor) + ')' : ''}</span>` : ''}
                ${payLabel ? `<span class="badge-pill pay-badge" title="Cara Pembayaran Akun"><i data-lucide="credit-card"></i> ${esc(payLabel)}</span>` : ''}
                ${m.cara_bayar && m.catatan && m.catatan !== m.cara_bayar ? `<span class="tag-chip">${esc(m.catatan)}</span>` : ''}
                ${dueInfo.badgeText ? `<span class="badge-pill ${dueInfo.badgeClass}">${esc(dueInfo.badgeText)}</span>` : ''}
                ${expPendingForM.length > 0 ? `<span class="badge-pill terracotta">${expPendingForM.length} Exp Belum Beres</span>` : ''}
              </div>
              <div class="nf-metrics-inline">
                <span>Siklus: <b>${esc(KookieApp.formatDateID(m.tgl_mulai_siklus))}</b> &rarr; <b>${esc(KookieApp.formatDateID(m.tgl_exp_induk))}</b></span>
                ${modal > 0 ? `<span class="badge-pill ${isBep ? 'sage' : 'terracotta'} sensitive-value" title="${esc(bepTooltip)}">${isBep ? 'BEP +' + fmt(selisihBep) : 'Kurang BEP ' + fmt(Math.abs(selisihBep))}</span>` : ''}
                <span class="muted" title="${esc(bepTooltip)}">Laba Total: <b class="${labaCash >= 0 ? 'text-sage' : 'text-terracotta'} sensitive-value">${fmt(labaCash)}</b></span>
                ${(modal > 0 && !KookieApp.findMasterCycleStock(m, false)) ? `<button type="button" class="btn-chip terracotta" data-ak-act="record-master-lain-tx" data-mid="${esc(m.id)}" title="Siklus aktif ini belum tercatat di Buku Transaksi — klik untuk mencatat Stock"><i data-lucide="alert-circle"></i> Belum di Transaksi</button>` : ''}
                <button type="button" class="btn-chip maroon" data-ak-act="fill-other-slot" data-mid="${esc(m.id)}"><i data-lucide="plus"></i> Isi User</button>
                <button type="button" class="btn-chip sage" data-ak-act="renew-master-lain" data-mid="${esc(m.id)}" title="Catat bayar bulanan & lanjutkan jatuh tempo"><i data-lucide="calendar-plus"></i> Perpanjang</button>
                <button type="button" class="btn-chip" data-ak-act="edit-master-lain" data-mid="${esc(m.id)}" title="Edit Akun Induk"><i data-lucide="pencil"></i></button>
                <button type="button" class="btn-chip terracotta" data-ak-act="del-master-lain" data-mid="${esc(m.id)}" title="Hapus Akun Induk"><i data-lucide="trash-2"></i></button>
              </div>
            </div>
          </td>
        </tr>
      `;

      expPendingForM.forEach(u => {
        const waLink = u.no_wa ? `https://wa.me/${esc(u.no_wa)}?text=${encodeURIComponent(buildReminderText(u))}` : '';
        rowsHtml += `
          <tr class="${accRowCls} nf-expired-alert">
            <td class="font-bold">
              ${esc(u.nama_pihak || '-')}
              <span class="badge-pill terracotta">EXPIRED ${Math.abs(u.sisaHari)}h lalu</span>
              ${u.isUnpaid ? ' <span class="badge-pill terracotta">Belum Bayar</span>' : ''}
            </td>
            <td>${esc(u.jenis_akun || '-')} &bull; ${esc(u.durasi || '-')}</td>
            <td class="text-terracotta font-bold">${esc(KookieApp.formatDateID(u.tgl_expired))}</td>
            <td><span class="badge-pill terracotta">Belum Kick / Ganti Pass</span></td>
            <td><small class="muted">${esc(u.no_wa || '-')}</small></td>
            <td class="num" style="white-space:nowrap;">
              <button type="button" class="btn-chip sage" data-ak-act="mark-cleared" data-txid="${u.id}"><i data-lucide="check"></i> Beres</button>
              ${waLink ? `<a href="${waLink}" target="_blank" rel="noopener" class="btn-chip" title="Chat WA"><i data-lucide="message-circle"></i></a>` : ''}
              <button type="button" class="btn-chip maroon" data-ak-act="renew" data-txid="${u.id}">Renew</button>
              <button type="button" class="btn-chip" data-ak-act="edit-tx" data-txid="${u.id}" title="Edit Transaksi"><i data-lucide="pencil"></i></button>
              <button type="button" class="btn-chip terracotta" data-ak-act="del-tx" data-txid="${u.id}" title="Hapus Transaksi"><i data-lucide="trash-2"></i></button>
            </td>
          </tr>
        `;
      });

      if (activeForM.length === 0 && !akunState.onlyNeedPin) {
        rowsHtml += `
          <tr class="${accRowCls} nf-slot-empty">
            <td colspan="5"><span class="badge-pill sage">Belum ada customer aktif — Siap dijual</span></td>
            <td class="num">
              <button type="button" class="btn-chip maroon" data-ak-act="fill-other-slot" data-mid="${esc(m.id)}"><i data-lucide="plus"></i> Isi User</button>
            </td>
          </tr>
        `;
      } else if (!akunState.onlyNeedPin) {
        activeForM.forEach(u => {
          const stCls = u.status === 'Aktif' ? 'sage' : 'butter';
          const waLink = u.no_wa ? `https://wa.me/${esc(u.no_wa)}?text=${encodeURIComponent(buildReminderText(u))}` : '';
          rowsHtml += `
            <tr class="${accRowCls}">
              <td class="font-bold">
                <button type="button" class="entity-link" data-ak-contact="${esc(u.nama_pihak || '')}" data-ak-wa="${esc(u.no_wa || '')}" title="Buka Profil Kontak">${esc(u.nama_pihak || '-')}</button>
                ${u.isUnpaid ? ` <button type="button" class="btn-chip sage" style="margin-left:4px;padding:1px 6px;font-size:0.68rem;" data-ak-act="lunasi-slot" data-txid="${u.id}">Belum Bayar • Lunasi</button>` : ''}
              </td>
              <td>${esc(u.jenis_akun || '-')} &bull; ${esc(u.durasi || '-')}</td>
              <td>${esc(KookieApp.formatDateID(u.tgl_expired))}</td>
              <td><span class="badge-pill ${stCls}">${u.sisaHari === 0 ? 'Hari ini' : `Sisa ${u.sisaHari}h`}</span></td>
              <td><small class="muted">${esc(u.no_wa || '-')}</small></td>
              <td class="num" style="white-space:nowrap;">
                <button type="button" class="btn-chip" data-ak-act="open-rundown" data-txid="${u.id}" title="Lihat Rundown Alur"><i data-lucide="git-branch"></i></button>
                <button type="button" class="btn-chip butter" data-ak-act="replace-acc" data-txid="${u.id}" title="Ganti akun"><i data-lucide="repeat"></i> Ganti</button>
                <button type="button" class="btn-chip terracotta" data-ak-act="refund-cust" data-txid="${u.id}" title="Refund Customer"><i data-lucide="undo-2"></i></button>
                <button type="button" class="btn-chip sage" data-ak-act="remind" data-txid="${u.id}" title="Salin Pengingat"><i data-lucide="bell-ring"></i></button>
                ${waLink ? `<a href="${waLink}" target="_blank" rel="noopener" class="btn-chip" title="Chat WA"><i data-lucide="message-circle"></i></a>` : ''}
                <button type="button" class="btn-chip maroon" data-ak-act="renew" data-txid="${u.id}">Renew</button>
                <button type="button" class="btn-chip" data-ak-act="edit-tx" data-txid="${u.id}" title="Edit Transaksi"><i data-lucide="pencil"></i></button>
                <button type="button" class="btn-chip terracotta" data-ak-act="del-tx" data-txid="${u.id}" title="Hapus Transaksi"><i data-lucide="trash-2"></i></button>
              </td>
            </tr>
          `;
        });
      }
    });

    if (!rowsHtml) {
      rowsHtml = `<tr><td colspan="6" class="empty-cell">Belum ada Akun Induk Sendiri (<b>VIDIO, WE TV, MAXSTREAM, VISION+</b>) yang didaftarkan. Klik <b>+ Akun Induk Lain</b> di kanan atas untuk melacak asal nomor HP, cara bayar, siklus &amp; BEP.</td></tr>`;
    }

    const unregHtml = unregList.length ? `
      <div class="clay-card" style="margin-top:14px;">
        <div class="section-head">
          <div>
            <h3 class="section-title">Akun VIDIO / WE TV / MAXSTREAM / VISION+ Aktif Belum Didaftarkan (${unregList.length})</h3>
            <p class="section-sub">Jika akun di bawah adalah akun milik sendiri (bukan beli eceran supplier), klik Daftarkan agar pindah ke papan ini</p>
          </div>
        </div>
        <div class="table-scroll">
          <table class="clay-table dense">
            <thead><tr><th>Produk</th><th>Email / ID Akun</th><th>User Aktif</th><th class="num">Aksi</th></tr></thead>
            <tbody>
              ${unregList.map(u => `
                <tr>
                  <td class="font-bold">${esc(u.produk)}</td>
                  <td class="sensitive-value">${esc(u.email)}</td>
                  <td>${u.users.map(x => `<span class="tag-chip">${esc(x.nama_pihak)}</span>`).join(' ')}</td>
                  <td class="num">
                    <button type="button" class="btn-chip maroon" data-ak-act="reg-master-lain" data-produk="${esc(u.produk)}" data-email="${esc(u.email)}" data-pass="${esc(u.password)}">+ Daftarkan Akun Sendiri</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    ` : '';

    return `
      <div class="clay-card">
        <div class="filter-bar">
          <div class="search-wrap">
            <i data-lucide="search"></i>
            <input id="akunSearchInp" type="text" value="${esc(akunState.search)}" placeholder="Cari produk, email, asal nomor HP, sumber nomor, cara bayar, atau customer..." />
          </div>
          <select id="ownedProdSel" class="clay-select" aria-label="Filter Produk Akun Sendiri">
            <option value="ALL" ${akunState.ownedProdFilter === 'ALL' ? 'selected' : ''}>Semua Produk (${ownedProdList.length})</option>
            ${ownedProdList.map(p => `<option value="${esc(p)}" ${akunState.ownedProdFilter === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}
          </select>
          <select id="ownedSortSel" class="clay-select" aria-label="Urutkan Akun Sendiri">
            <option value="default" ${akunState.ownedSortBy === 'default' ? 'selected' : ''}>Urut: Default</option>
            <option value="exp_asc" ${akunState.ownedSortBy === 'exp_asc' ? 'selected' : ''}>Urut: Exp Induk Terdekat</option>
            <option value="bep_asc" ${akunState.ownedSortBy === 'bep_asc' ? 'selected' : ''}>Urut: BEP Terendah</option>
            <option value="prod_asc" ${akunState.ownedSortBy === 'prod_asc' ? 'selected' : ''}>Urut: Produk A–Z</option>
            <option value="users_desc" ${akunState.ownedSortBy === 'users_desc' ? 'selected' : ''}>Urut: User Terbanyak</option>
          </select>
          <label class="checkbox-row" style="font-size:0.78rem;white-space:nowrap;">
            <input id="chkShowOldExpired" type="checkbox" ${akunState.showOldExpired ? 'checked' : ''} />
            <span>Sertakan Expired &gt;14h</span>
          </label>
          ${(q || akunState.ownedProdFilter !== 'ALL' || akunState.ownedSortBy !== 'default') ? `<button type="button" id="btnAkunReset" class="btn-chip terracotta"><i data-lucide="rotate-ccw"></i> Reset</button>` : ''}
        </div>
        <div class="table-scroll">
          <table class="clay-table dense sticky-actions">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Paket</th>
                <th>Tgl Expired</th>
                <th>Status</th>
                <th>No WA</th>
                <th class="num">Aksi</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
      ${unregHtml}
    `;
  }

  // ==================== SUB-TAB 3: ORDER SUPPLIER (DUAL-EXPIRY) ====================

  function buildNonNetflixTableHtml(list, esc, fmt) {
    const q = String(akunState.search || '').trim().toLowerCase();
    const filtered = list.filter(s => {
      if (akunState.statusFilter === 'REORDER') {
        if (!s.needsReorder) return false;
      } else if (akunState.statusFilter === 'PARTIAL') {
        if (!s.isPartialSupplier || s.status === 'Kedaluwarsa') return false;
      } else if (akunState.statusFilter === 'PENDING_SS') {
        if (s.status === 'Kedaluwarsa' || !KookieApp.getWarrantyInfo(s).isPending) return false;
      } else if (akunState.statusFilter === 'SS_DONE') {
        if (!KookieApp.getWarrantyInfo(s).isDone) return false;
      } else if (akunState.statusFilter !== 'ALL' && s.status !== akunState.statusFilter) {
        return false;
      }

      if (q) {
        const hay = `${s.nama_pihak} ${s.nama_produk} ${s.email_akun} ${s.no_wa} ${s.metode_bayar || ''} ${s.supplierLastName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (akunState.suppSortCol !== 'priority') {
      const m = akunState.suppSortDir === 'asc' ? 1 : -1;
      const cmpS = (a, b) => String(a || '').localeCompare(String(b || ''), 'id', { sensitivity: 'base' });
      filtered.sort((a, b) => {
        switch (akunState.suppSortCol) {
          case 'produk': return cmpS(a.nama_produk, b.nama_produk) * m;
          case 'customer': return cmpS(a.nama_pihak, b.nama_pihak) * m;
          case 'exp_cust': return String(a.tgl_expired || '9999-12-31').localeCompare(String(b.tgl_expired || '9999-12-31')) * m;
          case 'exp_supp': return String(a.supplierExp || '9999-12-31').localeCompare(String(b.supplierExp || '9999-12-31')) * m;
          case 'modal': return ((Number(a.supplierTotalModal) || 0) - (Number(b.supplierTotalModal) || 0)) * m;
          default: return 0;
        }
      });
    }

    const reorderCount = list.filter(s => s.needsReorder).length;
    const partialCount = list.filter(s => s.isPartialSupplier && s.status !== 'Kedaluwarsa').length;
    const pendingSsCount = list.filter(s => s.status !== 'Kedaluwarsa' && KookieApp.getWarrantyInfo(s).isPending).length;

    return `
      ${reorderCount > 0 ? `
        <div class="alert-banner" style="background:var(--terracotta-soft);border-color:#E7B7A8;color:#8F321B;">
          <div>
            <strong>Alarm Re-order Supplier:</strong> Ada <b>${reorderCount} akun Supplier</b> aktif yang stok supplier-nya habis / segera habis (&le; 3 hari) atau belum tercatat stoknya!
          </div>
          <button type="button" class="btn-chip terracotta" id="btnFilterOnlyReorder">
            <i data-lucide="package-plus"></i><span>Tampilkan Wajib Re-order (${reorderCount})</span>
          </button>
        </div>
      ` : ''}
      ${pendingSsCount > 0 ? `
        <div class="alert-banner" style="background:#FFF8E6;border-color:#E6C97A;color:#6B4D0B;">
          <div>
            <strong>Pengingat Syarat Garansi (SS Login):</strong> Ada <b>${pendingSsCount} customer aktif</b> yang belum ditandai kirim <b>SS bukti login</b> (garansi supplier bisa hangus jika belum SS).
          </div>
          <button type="button" class="btn-chip butter" id="btnFilterPendingSs">
            <i data-lucide="shield-alert"></i><span>Tampilkan Belum SS (${pendingSsCount})</span>
          </button>
        </div>
      ` : ''}

      <div class="clay-card">
        <div class="filter-bar">
          <div class="search-wrap">
            <i data-lucide="search"></i>
            <input id="akunSearchInp" type="text" value="${esc(akunState.search)}" placeholder="Cari produk, customer, supplier, metode bayar, email/no HP akun..." />
          </div>
          <select id="akunStatusSel" class="clay-select">
            <option value="ALL" ${akunState.statusFilter === 'ALL' ? 'selected' : ''}>Semua Status</option>
            <option value="REORDER" ${akunState.statusFilter === 'REORDER' ? 'selected' : ''}>Wajib Re-order Supplier (${reorderCount})</option>
            <option value="PARTIAL" ${akunState.statusFilter === 'PARTIAL' ? 'selected' : ''}>Bertahap / Exp Supp &lt; Cust (${partialCount})</option>
            <option value="PENDING_SS" ${akunState.statusFilter === 'PENDING_SS' ? 'selected' : ''}>⚠ Belum SS Login (${pendingSsCount})</option>
            <option value="SS_DONE" ${akunState.statusFilter === 'SS_DONE' ? 'selected' : ''}>✓ Sudah SS Login</option>
            <option value="Akan Kedaluwarsa" ${akunState.statusFilter === 'Akan Kedaluwarsa' ? 'selected' : ''}>Exp Customer (&le; 3 Hari)</option>
            <option value="Aktif" ${akunState.statusFilter === 'Aktif' ? 'selected' : ''}>Aktif</option>
            <option value="Kedaluwarsa" ${akunState.statusFilter === 'Kedaluwarsa' ? 'selected' : ''}>Kedaluwarsa</option>
          </select>
          <select id="suppSortSel" class="clay-select" aria-label="Urutkan Akun Supplier">
            <option value="priority:asc" ${akunState.suppSortCol === 'priority' ? 'selected' : ''}>Urut: Prioritas Re-order</option>
            <option value="exp_cust:asc" ${akunState.suppSortCol === 'exp_cust' && akunState.suppSortDir === 'asc' ? 'selected' : ''}>Urut: Exp Cust Terdekat</option>
            <option value="exp_supp:asc" ${akunState.suppSortCol === 'exp_supp' && akunState.suppSortDir === 'asc' ? 'selected' : ''}>Urut: Exp Supp Terdekat</option>
            <option value="produk:asc" ${akunState.suppSortCol === 'produk' ? 'selected' : ''}>Urut: Produk A–Z</option>
            <option value="customer:asc" ${akunState.suppSortCol === 'customer' ? 'selected' : ''}>Urut: Customer A–Z</option>
            <option value="modal:desc" ${akunState.suppSortCol === 'modal' && akunState.suppSortDir === 'desc' ? 'selected' : ''}>Urut: Modal Tertinggi</option>
          </select>
          ${(q || akunState.statusFilter !== 'ALL' || akunState.suppSortCol !== 'priority') ? `<button type="button" id="btnAkunReset" class="btn-chip terracotta"><i data-lucide="rotate-ccw"></i> Reset</button>` : ''}
        </div>

        <div class="table-scroll">
          <table class="clay-table dense sticky-actions" id="suppMainTable">
            <thead>
              <tr>
                ${KookieApp.sortTh('Produk', 'produk', akunState.suppSortCol, akunState.suppSortDir)}
                ${KookieApp.sortTh('Customer', 'customer', akunState.suppSortCol, akunState.suppSortDir)}
                <th>Email / ID Akun &amp; Pass</th>
                ${KookieApp.sortTh('Exp Customer', 'exp_cust', akunState.suppSortCol, akunState.suppSortDir)}
                ${KookieApp.sortTh('Exp Supplier', 'exp_supp', akunState.suppSortCol, akunState.suppSortDir)}
                ${KookieApp.sortTh('Modal Stok', 'modal', akunState.suppSortCol, akunState.suppSortDir)}
                <th class="num">Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.slice(0, 250).map(a => {
                const stCls = a.status === 'Aktif' ? 'sage' : (a.status === 'Akan Kedaluwarsa' ? 'butter' : 'terracotta');
                const sisaTxt = a.sisaHari > -900 ? (a.sisaHari >= 0 ? `Sisa ${a.sisaHari}h` : `Lewat ${Math.abs(a.sisaHari)}h`) : '-';
                const waLink = a.no_wa ? `https://wa.me/${esc(a.no_wa)}?text=${encodeURIComponent(buildReminderText(a))}` : '';
                const showBuyStock = a.status !== 'Kedaluwarsa' && (a.needsReorder || a.isPartialSupplier || a.supplierStockCount === 0);
                const modalInfo = a.supplierStockCount > 0
                  ? `<div class="font-bold sensitive-value">${fmt(a.supplierTotalModal)}</div><small class="muted">${a.supplierStockCount}x beli${a.supplierLastName ? ' &bull; ' + esc(a.supplierLastName) : ''}</small>`
                  : `<span class="muted">Rp 0 (0x)</span>`;

                return `
                  <tr style="${a.needsReorder ? 'background:#FFF6F3;' : ''}">
                    <td>
                      <div class="font-bold">${esc(a.nama_produk)}</div>
                      <small class="muted">${esc(a.durasi || '-')}</small>
                      ${a.isYoutube && a.status !== 'Kedaluwarsa' ? `<div style="margin-top:3px;"><span class="badge-pill ${a.ytLimitReached ? 'terracotta' : 'sage'}" title="${a.ytLimitReached ? 'Limit pindah family Google 2/2 sudah mentok — wajib email baru jika komplain lagi!' : 'Baru 1x family (sisa 1x re-invite di email ini)'}">${a.ytLimitReached ? '⚠ YT Limit 2/2' : 'YT Family 1/2'}</span></div>` : ''}
                      ${a.isCanva && a.reinviteCount > 0 ? `<div style="margin-top:3px;"><span class="badge-pill ${a.reinviteCount >= 3 ? 'terracotta' : 'butter'}">${a.reinviteCount >= 3 ? '⚠ Back Free ' + a.reinviteCount + '×' : 'Re-invite ' + a.reinviteCount + '×'}</span></div>` : ''}
                      ${(() => {
                        if (a.status === 'Kedaluwarsa') return '';
                        const wi = KookieApp.getWarrantyInfo(a);
                        if (!wi.applicable || wi.isWaived) return '';
                        const waSs = (wi.isPending && a.no_wa) ? `https://wa.me/${esc(a.no_wa)}?text=${encodeURIComponent(KookieApp.buildRequestSsWaText(a))}` : '';
                        return `<div class="ss-inline-wrap">
                          <button type="button" class="ss-pill ${wi.isDone ? 'done' : 'pending'}" data-ak-act="toggle-ss" data-txid="${a.id}" title="${wi.isDone ? 'Syarat Garansi SS Login sudah diterima — klik untuk ubah' : 'BELUM kirim SS Login — klik jika customer sudah kirim SS'}">${wi.isDone ? '✓ SS OK' : '⚠ Belum SS'}</button>
                          ${waSs ? `<a href="${waSs}" target="_blank" rel="noopener" class="ss-wa-link" title="Kirim WA pengingat minta SS Login ke customer">WA SS</a>` : ''}
                        </div>`;
                      })()}
                    </td>
                    <td>
                      <div class="font-bold">
                        <button type="button" class="entity-link" data-ak-contact="${esc(a.nama_pihak || '')}" data-ak-wa="${esc(a.no_wa || '')}" title="Buka Profil Kontak">${esc(a.nama_pihak || '-')}</button>
                        ${a.isUnpaid ? ` <button type="button" class="btn-chip sage" style="margin-left:4px;padding:1px 6px;font-size:0.68rem;" data-ak-act="lunasi-slot" data-txid="${a.id}">Belum Bayar • Lunasi</button>` : ''}
                      </div>
                      <small class="muted">${esc(a.no_wa || '-')}</small>
                    </td>
                    <td class="sensitive-value">
                      <div>${esc(a.email_akun || '-')}</div>
                      <small class="muted">Pass: ${esc(a.password || '-')}</small>
                    </td>
                    <td>
                      <div class="font-bold">${esc(KookieApp.formatDateID(a.tgl_expired))}</div>
                      <span class="badge-pill ${stCls}">${esc(a.status)} (${sisaTxt})</span>
                      ${a.metode_bayar && a.metode_bayar !== '-' ? `<div style="margin-top:2px;"><small class="muted">Bayar: ${esc(a.metode_bayar)}</small></div>` : ''}
                    </td>
                    <td>
                      <div class="font-bold">${esc(KookieApp.formatDateID(a.supplierExp))}</div>
                      ${a.supplierStatus && a.supplierStatus !== '-'
                        ? `<span class="badge-pill ${a.supplierBadge}">${esc(a.supplierStatus)}</span>`
                        : '<span class="muted">-</span>'}
                    </td>
                    <td>${modalInfo}</td>
                    <td class="num" style="white-space:nowrap;">
                      ${showBuyStock ? `<button type="button" class="btn-chip ${a.needsReorder ? 'terracotta' : 'butter'}" data-ak-act="buy-stock" data-txid="${a.id}" title="Beli Stok Lanjutan ke Supplier">+ Beli Stok</button>` : ''}
                      ${a.status !== 'Kedaluwarsa' ? `<button type="button" class="btn-chip ${a.ytLimitReached ? 'terracotta' : 'butter'}" data-ak-act="replace-acc" data-txid="${a.id}" title="${a.isCanva ? 'Catat Re-invite Canva (Back Free)' : (a.isYoutube ? (a.ytLimitReached ? 'Pindah Family (WAJIB Email Google Baru!)' : 'Re-invite / Pindah Family YouTube') : 'Ganti Akun / Replace')}"><i data-lucide="repeat"></i> ${a.isCanva ? 'Re-invite' : 'Ganti'}</button>` : ''}
                      ${a.status !== 'Kedaluwarsa' ? `<button type="button" class="btn-chip terracotta" data-ak-act="refund-cust" data-txid="${a.id}" title="Refund Customer"><i data-lucide="undo-2"></i></button>` : ''}
                      <button type="button" class="btn-chip" data-ak-act="open-rundown" data-txid="${a.id}" title="Lihat Rundown Alur"><i data-lucide="git-branch"></i></button>
                      <button type="button" class="btn-chip sage" data-ak-act="remind" data-txid="${a.id}" title="Salin Pengingat"><i data-lucide="bell-ring"></i></button>
                      ${waLink ? `<a href="${waLink}" target="_blank" rel="noopener" class="btn-chip" title="Chat WA"><i data-lucide="message-circle"></i></a>` : ''}
                      <button type="button" class="btn-chip maroon" data-ak-act="renew" data-txid="${a.id}">Renew</button>
                      <button type="button" class="btn-chip" data-ak-act="edit-tx" data-txid="${a.id}" title="Edit Transaksi"><i data-lucide="pencil"></i></button>
                      <button type="button" class="btn-chip terracotta" data-ak-act="del-tx" data-txid="${a.id}" title="Hapus Transaksi"><i data-lucide="trash-2"></i></button>
                    </td>
                  </tr>
                `;
              }).join('') || '<tr><td colspan="7" class="empty-cell">Tidak ada akun supplier yang cocok dengan filter ini.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // ==================== MODAL GANTI PIN CEPAT 1-KLIK (SHARING HARIAN) ====================

  function openQuickPinModal(masterObj, profileIdx, netflixSlots) {
    const esc = KookieApp.escapeHtml;
    const pName = String(masterObj['profil_' + profileIdx] || `Profil ${profileIdx}`).trim();
    const oldPin = String(masterObj['pin_' + profileIdx] || '').trim();
    const ek = String(masterObj.email_akun || '').trim().toLowerCase();

    const slotsInProfile = (netflixSlots || []).filter(s =>
      String(s.email_akun || '').trim().toLowerCase() === ek &&
      String(s.profile || '').trim().toLowerCase() === pName.toLowerCase()
    );
    const activeUsers = slotsInProfile.filter(s => s.status !== 'Kedaluwarsa');
    const expiredPending = slotsInProfile.filter(s => s.status === 'Kedaluwarsa' && !s.wasReplaced && !s.wasRefunded && !s.isCleared && s.sisaHari >= -30);

    const genRandomPin = () => {
      let cand = '';
      for (let tries = 0; tries < 10; tries++) {
        cand = String(Math.floor(1000 + Math.random() * 9000));
        if (cand !== oldPin) break;
      }
      return cand;
    };

    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="qpBackdrop">
        <div class="modal-card sm">
          <div class="modal-head">
            <h3>Ganti PIN Cepat — ${esc(pName)}</h3>
            <button type="button" class="icon-btn" id="btnCloseQp"><i data-lucide="x"></i></button>
          </div>

          <div class="mode-banner">
            Akun: <strong>${esc(masterObj.email_akun)}</strong><br/>
            Profil #${profileIdx}: <strong>${esc(pName)}</strong> &bull; PIN Lama: <strong>${esc(oldPin || '-')}</strong>
          </div>

          <form id="formQuickPin">
            <div class="field-group" style="margin-bottom:10px;">
              <label for="qpNewPin">PIN Baru (4 Digit)</label>
              <div style="display:flex;gap:8px;">
                <input id="qpNewPin" type="text" maxlength="8" value="${genRandomPin()}" required style="flex:1;font-weight:700;font-size:1rem;letter-spacing:2px;" />
                <button type="button" class="btn-pill" id="btnRandPin" title="Acak PIN 4 digit baru">
                  <i data-lucide="shuffle"></i><span>Acak</span>
                </button>
              </div>
            </div>

            ${expiredPending.length > 0 ? `
              <label class="checkbox-row" style="margin-bottom:10px;padding:8px 10px;border-radius:10px;background:var(--sage-soft);font-size:0.78rem;">
                <input id="chkClearExpProfile" type="checkbox" checked />
                <span>Otomatis tandai <b>${expiredPending.length} customer kedaluwarsa</b> di profil ini sudah beres (${expiredPending.map(x => esc(x.nama_pihak)).join(', ')})</span>
              </label>
            ` : ''}

            ${activeUsers.length > 0 ? `
              <div style="margin-bottom:10px;padding:8px 10px;border-radius:10px;background:var(--butter-soft);font-size:0.76rem;">
                <strong>Info:</strong> Masih ada <b>${activeUsers.length} customer aktif</b> di profil ini (${activeUsers.map(x => esc(x.nama_pihak)).join(', ')}). Klik tombol <b>Simpan &amp; Salin Info WA</b> agar langsung bisa kirim PIN baru ke mereka.
              </div>
            ` : ''}

            <div class="modal-foot">
              <button type="button" class="btn-pill" id="btnCancelQp">Batal</button>
              ${activeUsers.length > 0 ? `
                <button type="button" id="btnSaveQpCopy" class="btn-pill sage">
                  <i data-lucide="copy"></i><span>Simpan &amp; Salin WA</span>
                </button>
              ` : ''}
              <button type="submit" id="btnSaveQp" class="btn-primary">
                <i data-lucide="save"></i><span>Simpan PIN</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    `;

    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnCloseQp').addEventListener('click', close);
    document.getElementById('btnCancelQp').addEventListener('click', close);
    document.getElementById('qpBackdrop').addEventListener('click', (e) => { if (e.target.id === 'qpBackdrop') KookieApp.nudgeModal('qpBackdrop'); });

    const inpPin = document.getElementById('qpNewPin');
    document.getElementById('btnRandPin').addEventListener('click', () => {
      inpPin.value = genRandomPin();
      inpPin.focus();
    });

    const savePinFlow = async (copyAfter) => {
      const newPin = inpPin.value.trim();
      if (!newPin) return;
      const btn = document.getElementById('btnSaveQp');
      btn.disabled = true;
      btn.textContent = 'Menyimpan...';

      try {
        KookieApp.state.pauseRealtime = true;
        const patch = {};
        patch['pin_' + profileIdx] = newPin;
        const { error } = await KookieApp.sb.from('master_netflix').update(patch).eq('id', masterObj.id);
        if (error) throw error;

        const chkClear = document.getElementById('chkClearExpProfile');
        if (chkClear && chkClear.checked && expiredPending.length > 0) {
          await markExpiredIdsCleared(expiredPending.map(x => x.id));
        }

        if (copyAfter) {
          const msg = buildNewPinBroadcastText(masterObj.email_akun, pName, newPin);
          try { await navigator.clipboard.writeText(msg); } catch (_) {}
          KookieApp.showToast(`PIN ${pName} diubah jadi ${newPin} & pesan WA disalin!`);
        } else {
          KookieApp.showToast(`PIN ${pName} berhasil diubah jadi ${newPin}!`);
        }

        close();
        await KookieApp.syncAllData(true);
      } catch (err) {
        KookieApp.showToast('Gagal update PIN: ' + err.message);
        btn.disabled = false;
        btn.textContent = 'Simpan PIN';
      } finally {
        KookieApp.state.pauseRealtime = false;
      }
    };

    document.getElementById('formQuickPin').addEventListener('submit', (e) => {
      e.preventDefault();
      savePinFlow(false);
    });
    const btnCopy = document.getElementById('btnSaveQpCopy');
    if (btnCopy) btnCopy.addEventListener('click', () => savePinFlow(true));

    if (window.lucide) lucide.createIcons();
    inpPin.select();
  }

  // ==================== MODAL TAMBAH/EDIT AKUN INDUK LAIN (VIDIO, WE TV, MAXSTREAM, VISION+) ====================

  function openMasterLainModal(editObj) {
    const isEdit = Boolean(editObj && editObj.id);
    const m = editObj || {};
    const esc = KookieApp.escapeHtml;
    const today = KookieApp.todayISO();
    const defaultExp = KookieApp.calcExpiredDate(today, '1 Bulan');
    const ddProds = (KookieApp.store.pengaturan.dropdowns && KookieApp.store.pengaturan.dropdowns.produk) || [];
    const prodOptions = Array.from(new Set([...OWNED_OTHER_PRODUCTS, ...ddProds.filter(p => p.toUpperCase() !== 'NETFLIX' && p.toUpperCase() !== 'NASKUN' && p.toUpperCase() !== 'JUALAN IBU INTAN')]));
    const curProd = m.produk || 'VIDIO';

    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="mlBackdrop">
        <div class="modal-card">
          <div class="modal-head">
            <h3>${isEdit ? 'Edit Akun Induk Sendiri' : 'Tambah Akun Induk Sendiri (Vidio/WeTV/Maxstream/Vision+)'}</h3>
            <button type="button" class="icon-btn" id="btnCloseMl"><i data-lucide="x"></i></button>
          </div>
          ${isEdit ? `
            <div class="mode-banner" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
              <span><b>Catatan:</b> Edit di sini hanya mengubah profil akun induk (<b>tidak membuat transaksi</b>). Untuk perpanjang bulanan yang masuk ke Buku Transaksi &amp; Kas:</span>
              <button type="button" class="btn-chip sage" id="btnMlJumpRenew"><i data-lucide="calendar-plus"></i> Catat Perpanjang ke Transaksi</button>
            </div>
          ` : ''}
          <form id="formMasterLain">
            <div class="form-grid-3" style="margin-bottom:10px;">
              <div class="field-group">
                <label for="mlProd">Produk</label>
                <select id="mlProd" required>
                  ${prodOptions.map(p => `<option value="${esc(p)}" ${p.toUpperCase() === curProd.toUpperCase() ? 'selected' : ''}>${esc(p)}</option>`).join('')}
                </select>
              </div>
              <div class="field-group">
                <label for="mlEmail">Email / ID Login (Setelah Ditautkan)</label>
                <input id="mlEmail" type="text" value="${esc(m.email_akun || '')}" placeholder="email@domain.com / 08xxx" required />
              </div>
              <div class="field-group">
                <label for="mlPass">Password / Login</label>
                <input id="mlPass" type="text" value="${esc(m.password || '')}" placeholder="Password / OTP" />
              </div>
            </div>

            <!-- BLOK ASAL USUL NOMOR HP & PEMBAYARAN -->
            <div style="padding:10px 12px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border);margin-bottom:10px;">
              <div style="font-size:0.75rem;font-weight:700;color:var(--maroon);margin-bottom:8px;">Asal Usul Nomor HP &amp; Pembayaran Akun</div>
              <div class="form-grid-3">
                <div class="field-group">
                  <label for="mlAsalNomor">Nomor HP Asal (Saat Beli/Daftar)</label>
                  <input id="mlAsalNomor" type="text" value="${esc(m.asal_nomor || '')}" placeholder="Mis. 081234567890" />
                </div>
                <div class="field-group">
                  <label for="mlSumberNomor">Pemilik / Operator / Sumber Nomor</label>
                  <input id="mlSumberNomor" type="text" value="${esc(m.sumber_nomor || '')}" placeholder="Mis. Telkomsel Geri / XL Ibu / Nokos" />
                </div>
                <div class="field-group">
                  <label for="mlCaraBayar">Cara Pembayaran Akun</label>
                  <input id="mlCaraBayar" type="text" list="dlPayMethods" value="${esc(m.cara_bayar || '')}" placeholder="Mis. Pulsa / Kantong Kookies Store" />
                </div>
              </div>
            </div>

            <div class="form-grid-4" style="margin-bottom:10px;">
              <div class="field-group">
                <label for="mlMulai">Mulai Siklus</label>
                <input id="mlMulai" type="date" value="${esc(m.tgl_mulai_siklus || today)}" />
              </div>
              <div class="field-group">
                <label for="mlExp">Exp Induk</label>
                <input id="mlExp" type="date" value="${esc(m.tgl_exp_induk || defaultExp)}" />
              </div>
              <div class="field-group">
                <label for="mlModal">Modal Siklus (Rp)</label>
                <input id="mlModal" type="number" min="0" value="${Number(m.modal_siklus) || 0}" placeholder="Mis. 39000" />
              </div>
              <div class="field-group">
                <label for="mlCap">Kapasitas User</label>
                <input id="mlCap" type="number" min="1" max="50" value="${Number(m.max_user) || 5}" />
              </div>
            </div>

            <div class="form-grid-2" style="margin-bottom:10px;">
              <div class="field-group">
                <label for="mlStatus">Status Induk</label>
                <select id="mlStatus">
                  <option value="Aktif" ${m.status_induk !== 'Nonaktif' ? 'selected' : ''}>Aktif</option>
                  <option value="Nonaktif" ${m.status_induk === 'Nonaktif' ? 'selected' : ''}>Nonaktif</option>
                </select>
              </div>
              <div class="field-group">
                <label for="mlCat">Catatan Tambahan</label>
                <input id="mlCat" type="text" value="${esc(m.catatan || '')}" placeholder="Mis. Paket Platinum / Max 2 device" />
              </div>
            </div>

            <datalist id="dlPayMethods">
              ${PAY_SUGGESTIONS.map(p => `<option value="${esc(p)}"></option>`).join('')}
            </datalist>

            <div class="master-tx-sync-box" id="mlTxSyncBox">
              <label class="checkbox-row" style="font-size:0.8rem;font-weight:700;color:#2E4823;">
                <input id="chkMlRecordTx" type="checkbox" ${!isEdit ? 'checked' : ''} />
                <span id="lblMlRecordTx">Sekaligus catat pengeluaran ke Buku Transaksi (Stock)</span>
              </label>
              <div id="mlTxSyncHint" class="muted" style="font-size:0.72rem;margin-top:3px;padding-left:22px;">
                Otomatis tercentang saat tambah akun baru atau saat tanggal Exp Induk dimajukan (perpanjangan), agar semua transaksi pasti masuk ke Buku Transaksi &amp; Kas.
              </div>
              <div id="mlTxSyncFields" class="${!isEdit ? '' : 'hidden'}" style="margin-top:8px;">
                <div class="form-grid-3">
                  <div class="field-group">
                    <label for="mlTxTgl">Tgl Transaksi Kas</label>
                    <input id="mlTxTgl" type="date" value="${esc(today)}" />
                  </div>
                  <div class="field-group">
                    <label for="mlTxSupp">Nama Supplier / Pihak</label>
                    <input id="mlTxSupp" type="text" value="${esc(m.sumber_nomor || (m.produk ? m.produk + ' Induk' : 'Akun Induk'))}" placeholder="Mis. Geri / Ney Sup" />
                  </div>
                  <div class="field-group">
                    <label for="mlTxMetode">Metode Bayar (Kas)</label>
                    <select id="mlTxMetode">
                      ${((KookieApp.store.pengaturan && KookieApp.store.pengaturan.dropdowns && KookieApp.store.pengaturan.dropdowns.metode_bayar) || ['Jago - Kantong Kookies Store', 'Bank Jago', 'BCA', 'BSI Geri', 'Seabank', 'Tunai', 'Arsip Lama (Non-Kas)'])
                        .map(mt => `<option value="${esc(mt)}" ${mt === mapPayMethodToDropdown(m.cara_bayar || m.catatan) ? 'selected' : ''}>${esc(mt)}</option>`).join('')}
                    </select>
                  </div>
                </div>
              </div>
            </div>

            <div class="modal-foot">
              <button type="button" class="btn-pill" id="btnCancelMl">Batal</button>
              <button type="submit" id="btnSaveMl" class="btn-primary"><i data-lucide="save"></i><span>Simpan Akun Sendiri</span></button>
            </div>
          </form>
        </div>
      </div>
    `;

    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnCloseMl').addEventListener('click', close);
    const btnMlJumpRenew = document.getElementById('btnMlJumpRenew');
    if (btnMlJumpRenew && isEdit) {
      btnMlJumpRenew.addEventListener('click', () => {
        close();
        const anchor = m.tgl_exp_induk || KookieApp.todayISO();
        const nextExp = KookieApp.calcExpiredDate(anchor, '1 Bulan');
        window.KookieTx && window.KookieTx.openCreate({
          kategori_transaksi: 'Stock',
          nama_pihak: `${m.produk} Induk (Perpanjangan Bulanan)`,
          nama_produk: m.produk,
          durasi: '1 Bulan',
          email_akun: m.email_akun,
          password: '',
          nominal: Number(m.modal_siklus) || 0,
          arus_kas: 'Keluar',
          metode_bayar: mapPayMethodToDropdown(m.cara_bayar || m.catatan),
          anchorMulai: m.tgl_exp_induk || '',
          tgl_expired: nextExp,
          catatan: `Perpanjang akun sendiri ${m.produk} ${m.email_akun}`
        });
      });
    }
    document.getElementById('btnCancelMl').addEventListener('click', close);
    document.getElementById('mlBackdrop').addEventListener('click', (e) => { if (e.target.id === 'mlBackdrop') KookieApp.nudgeModal('mlBackdrop'); });

    const chkMlRecordTx = document.getElementById('chkMlRecordTx');
    const mlTxSyncFields = document.getElementById('mlTxSyncFields');
    const mlTxSyncHint = document.getElementById('mlTxSyncHint');
    const origMlExp = String(m.tgl_exp_induk || '');
    const origMlMulai = String(m.tgl_mulai_siklus || '');
    let mlUserToggledTx = false;

    const refreshMlTxSyncState = () => {
      const prodVal = document.getElementById('mlProd').value.trim().toUpperCase();
      const emailVal = document.getElementById('mlEmail').value.trim();
      const mulaiVal = document.getElementById('mlMulai').value || '';
      const expVal = document.getElementById('mlExp').value || '';
      const modalVal = Math.round(Number(document.getElementById('mlModal').value) || 0);
      const existingStk = emailVal ? KookieApp.findMasterCycleStock({ produk: prodVal, email_akun: emailVal, tgl_mulai_siklus: mulaiVal, tgl_exp_induk: expVal }, false) : null;

      if (!mlUserToggledTx) {
        const expExtended = isEdit && ((expVal && origMlExp && expVal > origMlExp) || (mulaiVal && origMlMulai && mulaiVal > origMlMulai));
        if (existingStk) {
          chkMlRecordTx.checked = false;
        } else if ((!isEdit && modalVal > 0) || (expExtended && modalVal > 0)) {
          chkMlRecordTx.checked = true;
        } else if (!isEdit && modalVal === 0) {
          chkMlRecordTx.checked = false;
        }
      }

      mlTxSyncFields.classList.toggle('hidden', !chkMlRecordTx.checked);
      if (existingStk) {
        mlTxSyncHint.innerHTML = `<span class="text-sage"><b>Sudah ada transaksi Stock (${esc(existingStk.kode)}, ${esc(KookieApp.formatDateID(existingStk.tanggal))})</b> untuk siklus ini. Biarkan tidak dicentang agar tidak dobel.</span>`;
      } else if (chkMlRecordTx.checked) {
        mlTxSyncHint.innerHTML = `Saat disimpan, sistem otomatis membuat baris <b>Stock</b> (<b>${KookieApp.formatRupiah(modalVal)}</b>) di <b>Buku Transaksi</b> &amp; memotong saldo metode bayar yang dipilih.`;
      } else {
        mlTxSyncHint.textContent = 'Centang jika pembelian / perpanjangan akun ini belum dicatat di Buku Transaksi.';
      }
    };

    chkMlRecordTx.addEventListener('change', () => { mlUserToggledTx = true; refreshMlTxSyncState(); });
    ['mlProd', 'mlEmail', 'mlMulai', 'mlExp', 'mlModal'].forEach(fid => {
      const el = document.getElementById(fid);
      if (el) el.addEventListener('change', refreshMlTxSyncState);
      if (el && (fid === 'mlModal' || fid === 'mlEmail')) el.addEventListener('input', refreshMlTxSyncState);
    });
    const mlCaraEl = document.getElementById('mlCaraBayar');
    if (mlCaraEl) {
      mlCaraEl.addEventListener('change', () => {
        const metSel = document.getElementById('mlTxMetode');
        if (metSel) metSel.value = mapPayMethodToDropdown(mlCaraEl.value);
      });
    }
    refreshMlTxSyncState();

    document.getElementById('formMasterLain').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('btnSaveMl');
      btn.disabled = true;
      btn.textContent = 'Menyimpan...';

      const rec = {
        id: isEdit ? m.id : ('ml_' + Date.now() + '_' + Math.floor(Math.random() * 1000)),
        produk: document.getElementById('mlProd').value.trim().toUpperCase(),
        email_akun: document.getElementById('mlEmail').value.trim(),
        password: document.getElementById('mlPass').value.trim(),
        asal_nomor: document.getElementById('mlAsalNomor').value.trim(),
        sumber_nomor: document.getElementById('mlSumberNomor').value.trim(),
        cara_bayar: document.getElementById('mlCaraBayar').value.trim(),
        tgl_mulai_siklus: document.getElementById('mlMulai').value || '',
        tgl_exp_induk: document.getElementById('mlExp').value || '',
        modal_siklus: Math.round(Number(document.getElementById('mlModal').value) || 0),
        max_user: Math.max(1, Math.round(Number(document.getElementById('mlCap').value) || 5)),
        status_induk: document.getElementById('mlStatus').value,
        catatan: document.getElementById('mlCat').value.trim()
      };

      try {
        KookieApp.state.pauseRealtime = true;
        const list = JSON.parse(JSON.stringify(KookieApp.store.masterLain || []));
        if (isEdit) {
          const i = list.findIndex(x => String(x.id) === String(m.id));
          if (i !== -1) list[i] = rec;
          else list.push(rec);
        } else {
          const dupIdx = list.findIndex(x =>
            String(x.produk || '').toUpperCase() === rec.produk &&
            String(x.email_akun || '').toLowerCase() === rec.email_akun.toLowerCase()
          );
          if (dupIdx !== -1) list[dupIdx] = Object.assign({}, list[dupIdx], rec, { id: list[dupIdx].id });
          else list.push(rec);
        }
        await KookieApp.savePengaturanKey('master_lain', list);

        let createdKode = '';
        if (chkMlRecordTx && chkMlRecordTx.checked) {
          const stkKode = KookieApp.generateNextKode('Stock');
          const suppNama = (document.getElementById('mlTxSupp').value || '').trim() || `${rec.produk} Induk`;
          const txTgl = document.getElementById('mlTxTgl').value || rec.tgl_mulai_siklus || today;
          const txMet = document.getElementById('mlTxMetode').value || mapPayMethodToDropdown(rec.cara_bayar);
          const { error: txErr } = await KookieApp.sb.from('transaksi').insert([{
            kode: stkKode,
            tanggal: txTgl,
            kategori_transaksi: 'Stock',
            nama_pihak: suppNama,
            no_wa: '',
            nama_produk: rec.produk,
            jenis_akun: '-',
            durasi: '1 Bulan',
            email_akun: rec.email_akun,
            password: '',
            profile: '-',
            pin: '-',
            nominal: rec.modal_siklus,
            arus_kas: 'Keluar',
            metode_bayar: txMet,
            tgl_expired: rec.tgl_exp_induk || null,
            catatan: `${isEdit ? 'Perpanjang' : 'Beli'} akun sendiri ${rec.produk} ${rec.email_akun}`
          }]);
          if (txErr) throw txErr;
          createdKode = stkKode;
          if (suppNama) {
            await KookieApp.upsertContactIfNew({ nama: suppNama, no_wa: '', tipe: 'Supplier' });
          }
        }

        close();
        if (createdKode) {
          KookieApp.showToast(
            `Akun Induk ${rec.produk} tersimpan & otomatis masuk Buku Transaksi (${createdKode})!`,
            {
              duration: 7500,
              actions: [{
                label: 'Lihat di Transaksi',
                variant: 'sage',
                onClick: () => window.KookieTx && window.KookieTx.openFiltered({ search: createdKode })
              }]
            }
          );
        } else {
          KookieApp.showToast(`Akun Induk ${rec.produk} (${rec.email_akun}) tersimpan!`);
        }
        await KookieApp.syncAllData(true);
      } catch (err) {
        KookieApp.showToast('Gagal menyimpan: ' + err.message);
        btn.disabled = false;
        btn.textContent = 'Simpan Akun Sendiri';
      } finally {
        KookieApp.state.pauseRealtime = false;
      }
    });

    KookieApp.bindDatePreviews(root);
    if (window.lucide) lucide.createIcons();
  }

  // ==================== MODAL TAMBAH/EDIT MASTER NETFLIX ====================

  function openMasterNfModal(editObj) {
    const isEdit = Boolean(editObj && editObj.id);
    const m = editObj || {};
    const esc = KookieApp.escapeHtml;
    const today = KookieApp.todayISO();
    const defaultExp = KookieApp.calcExpiredDate(today, '1 Bulan');
    const payInfo = getMasterPayInfo(m);

    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="nfBackdrop">
        <div class="modal-card">
          <div class="modal-head">
            <h3>${isEdit ? 'Edit Akun Induk Netflix' : 'Tambah Akun Induk Netflix'}</h3>
            <button type="button" class="icon-btn" id="btnCloseNf"><i data-lucide="x"></i></button>
          </div>
          ${isEdit ? `
            <div class="mode-banner" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
              <span><b>Catatan:</b> Edit di sini hanya mengubah profil Master Netflix (<b>tidak membuat transaksi</b>). Untuk perpanjang bulanan yang masuk ke Buku Transaksi &amp; Kas:</span>
              <button type="button" class="btn-chip sage" id="btnNfJumpRenew"><i data-lucide="calendar-plus"></i> Catat Perpanjang ke Transaksi</button>
            </div>
          ` : ''}
          <form id="formMasterNf">
            <div class="form-grid-2" style="margin-bottom:10px;">
              <div class="field-group">
                <label for="nfEmail">Email Induk Netflix</label>
                <input id="nfEmail" type="email" value="${esc(m.email_akun || '')}" required />
              </div>
              <div class="field-group">
                <label for="nfPass">Password Admin (Opsional — Tidak dikirim ke Cust)</label>
                <input id="nfPass" type="text" value="${esc(m.password || '')}" placeholder="Kosongkan jika tidak ingin disimpan" />
              </div>
            </div>
            <div class="form-grid-4" style="margin-bottom:12px;">
              <div class="field-group">
                <label for="nfMulai">Mulai Siklus</label>
                <input id="nfMulai" type="date" value="${esc(m.tgl_mulai_siklus || today)}" />
              </div>
              <div class="field-group">
                <label for="nfExp">Exp Induk</label>
                <input id="nfExp" type="date" value="${esc(m.tgl_exp_induk || defaultExp)}" />
              </div>
              <div class="field-group">
                <label for="nfModal">Modal Siklus (Rp)</label>
                <input id="nfModal" type="number" value="${Number(m.modal_siklus) || 186000}" />
              </div>
              <div class="field-group">
                <label for="nfStatus">Status</label>
                <select id="nfStatus">
                  <option value="Aktif" ${m.status_induk !== 'Nonaktif' ? 'selected' : ''}>Aktif</option>
                  <option value="Nonaktif" ${m.status_induk === 'Nonaktif' ? 'selected' : ''}>Nonaktif</option>
                </select>
              </div>
            </div>

            <div style="font-size:0.78rem;font-weight:700;color:var(--maroon);margin-bottom:6px;">Daftar 5 Slot Profil &amp; PIN</div>
            ${[1, 2, 3, 4, 5].map(i => `
              <div class="form-grid-2" style="margin-bottom:7px;">
                <div class="field-group">
                  <input id="nfP${i}" type="text" value="${esc(m['profil_' + i] || 'Profil ' + i)}" placeholder="Nama Profil ${i}" />
                </div>
                <div class="field-group">
                  <input id="nfPin${i}" type="text" value="${esc(m['pin_' + i] || '')}" placeholder="PIN Profil ${i} (4 digit)" />
                </div>
              </div>
            `).join('')}

            <div class="form-grid-2" style="margin-top:8px;">
              <div class="field-group">
                <label for="nfCaraBayar">Cara Pembayaran Akun (Tampil di Tabel)</label>
                <input id="nfCaraBayar" type="text" list="dlNfPay" value="${esc(payInfo.caraBayar || '')}" placeholder="Mis. Jago - Kantong Kookies Store / Auto-debit Jago" />
              </div>
              <div class="field-group">
                <label for="nfCat">Catatan Tambahan</label>
                <input id="nfCat" type="text" value="${esc(m.catatan || '')}" placeholder="Mis. Tagihan tgl 5 tiap bulan" />
              </div>
            </div>

            <datalist id="dlNfPay">
              ${PAY_SUGGESTIONS.map(p => `<option value="${esc(p)}"></option>`).join('')}
            </datalist>

            <div class="master-tx-sync-box" id="nfTxSyncBox">
              <label class="checkbox-row" style="font-size:0.8rem;font-weight:700;color:#2E4823;">
                <input id="chkNfRecordTx" type="checkbox" ${!isEdit ? 'checked' : ''} />
                <span>Sekaligus catat pengeluaran ke Buku Transaksi (Stock Netflix Induk)</span>
              </label>
              <div id="nfTxSyncHint" class="muted" style="font-size:0.72rem;margin-top:3px;padding-left:22px;">
                Otomatis tercentang saat tambah akun baru atau saat tanggal Exp Induk dimajukan (perpanjangan), agar pasti tercatat di Buku Transaksi &amp; Kas.
              </div>
              <div id="nfTxSyncFields" class="${!isEdit ? '' : 'hidden'}" style="margin-top:8px;">
                <div class="form-grid-3">
                  <div class="field-group">
                    <label for="nfTxTgl">Tgl Transaksi Kas</label>
                    <input id="nfTxTgl" type="date" value="${esc(today)}" />
                  </div>
                  <div class="field-group">
                    <label for="nfTxSupp">Nama Pihak / Supplier</label>
                    <input id="nfTxSupp" type="text" value="Netflix Induk (Perpanjangan Bulanan)" />
                  </div>
                  <div class="field-group">
                    <label for="nfTxMetode">Metode Bayar (Kas)</label>
                    <select id="nfTxMetode">
                      ${((KookieApp.store.pengaturan && KookieApp.store.pengaturan.dropdowns && KookieApp.store.pengaturan.dropdowns.metode_bayar) || ['Jago - Kantong Kookies Store', 'Bank Jago', 'BCA', 'BSI Geri', 'Seabank', 'Tunai', 'Arsip Lama (Non-Kas)'])
                        .map(mt => `<option value="${esc(mt)}" ${mt === mapPayMethodToDropdown(payInfo.displayPay) ? 'selected' : ''}>${esc(mt)}</option>`).join('')}
                    </select>
                  </div>
                </div>
              </div>
            </div>

            <div class="modal-foot">
              <button type="button" class="btn-pill" id="btnCancelNf">Batal</button>
              <button type="submit" id="btnSaveNf" class="btn-primary"><i data-lucide="save"></i><span>Simpan Master Netflix</span></button>
            </div>
          </form>
        </div>
      </div>
    `;

    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnCloseNf').addEventListener('click', close);
    const btnNfJumpRenew = document.getElementById('btnNfJumpRenew');
    if (btnNfJumpRenew && isEdit) {
      btnNfJumpRenew.addEventListener('click', () => {
        close();
        const anchor = m.tgl_exp_induk || KookieApp.todayISO();
        const nextExp = KookieApp.calcExpiredDate(anchor, '1 Bulan');
        window.KookieTx && window.KookieTx.openCreate({
          kategori_transaksi: 'Stock',
          nama_pihak: 'Netflix Induk (Perpanjangan Bulanan)',
          nama_produk: 'NETFLIX',
          durasi: '1 Bulan',
          email_akun: m.email_akun,
          password: '',
          nominal: Number(m.modal_siklus) || 186000,
          arus_kas: 'Keluar',
          metode_bayar: mapPayMethodToDropdown(payInfo.displayPay),
          anchorMulai: m.tgl_exp_induk || '',
          tgl_expired: nextExp,
          catatan: `Perpanjang siklus ${m.email_akun} (jatuh tempo ${KookieApp.formatDateID(anchor)} -> ${KookieApp.formatDateID(nextExp)})`
        });
      });
    }
    document.getElementById('btnCancelNf').addEventListener('click', close);
    document.getElementById('nfBackdrop').addEventListener('click', (e) => { if (e.target.id === 'nfBackdrop') KookieApp.nudgeModal('nfBackdrop'); });

    const chkNfRecordTx = document.getElementById('chkNfRecordTx');
    const nfTxSyncFields = document.getElementById('nfTxSyncFields');
    const nfTxSyncHint = document.getElementById('nfTxSyncHint');
    const origNfExp = String(m.tgl_exp_induk || '');
    const origNfMulai = String(m.tgl_mulai_siklus || '');
    let nfUserToggledTx = false;

    const refreshNfTxSyncState = () => {
      const emailVal = document.getElementById('nfEmail').value.trim();
      const mulaiVal = document.getElementById('nfMulai').value || '';
      const expVal = document.getElementById('nfExp').value || '';
      const modalVal = Math.round(Number(document.getElementById('nfModal').value) || 0);
      const existingStk = emailVal ? KookieApp.findMasterCycleStock({ email_akun: emailVal, tgl_mulai_siklus: mulaiVal, tgl_exp_induk: expVal }, true) : null;

      if (!nfUserToggledTx) {
        const expExtended = isEdit && ((expVal && origNfExp && expVal > origNfExp) || (mulaiVal && origNfMulai && mulaiVal > origNfMulai));
        if (existingStk) chkNfRecordTx.checked = false;
        else if ((!isEdit && modalVal > 0) || (expExtended && modalVal > 0)) chkNfRecordTx.checked = true;
      }

      nfTxSyncFields.classList.toggle('hidden', !chkNfRecordTx.checked);
      if (existingStk) {
        nfTxSyncHint.innerHTML = `<span class="text-sage"><b>Sudah ada transaksi Stock (${esc(existingStk.kode)}, ${esc(KookieApp.formatDateID(existingStk.tanggal))})</b> untuk siklus ini. Biarkan tidak dicentang agar tidak dobel.</span>`;
      } else if (chkNfRecordTx.checked) {
        nfTxSyncHint.innerHTML = `Saat disimpan, sistem otomatis membuat baris <b>Stock</b> (<b>${KookieApp.formatRupiah(modalVal)}</b>) di <b>Buku Transaksi</b> &amp; memotong saldo metode bayar yang dipilih.`;
      } else {
        nfTxSyncHint.textContent = 'Centang jika pembelian / perpanjangan Netflix ini belum dicatat di Buku Transaksi.';
      }
    };

    chkNfRecordTx.addEventListener('change', () => { nfUserToggledTx = true; refreshNfTxSyncState(); });
    ['nfEmail', 'nfMulai', 'nfExp', 'nfModal'].forEach(fid => {
      const el = document.getElementById(fid);
      if (el) el.addEventListener('change', refreshNfTxSyncState);
      if (el && (fid === 'nfModal' || fid === 'nfEmail')) el.addEventListener('input', refreshNfTxSyncState);
    });
    const nfCaraEl = document.getElementById('nfCaraBayar');
    if (nfCaraEl) {
      nfCaraEl.addEventListener('change', () => {
        const metSel = document.getElementById('nfTxMetode');
        if (metSel) metSel.value = mapPayMethodToDropdown(nfCaraEl.value);
      });
    }
    refreshNfTxSyncState();

    document.getElementById('formMasterNf').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('btnSaveNf');
      btn.disabled = true;
      btn.textContent = 'Menyimpan...';

      const emailVal = document.getElementById('nfEmail').value.trim();
      const caraBayarVal = document.getElementById('nfCaraBayar').value.trim();
      const payload = {
        email_akun: emailVal,
        password: document.getElementById('nfPass').value.trim(),
        tgl_mulai_siklus: document.getElementById('nfMulai').value || null,
        tgl_exp_induk: document.getElementById('nfExp').value || null,
        modal_siklus: Number(document.getElementById('nfModal').value) || 186000,
        status_induk: document.getElementById('nfStatus').value,
        profil_1: document.getElementById('nfP1').value.trim(), pin_1: document.getElementById('nfPin1').value.trim(),
        profil_2: document.getElementById('nfP2').value.trim(), pin_2: document.getElementById('nfPin2').value.trim(),
        profil_3: document.getElementById('nfP3').value.trim(), pin_3: document.getElementById('nfPin3').value.trim(),
        profil_4: document.getElementById('nfP4').value.trim(), pin_4: document.getElementById('nfPin4').value.trim(),
        profil_5: document.getElementById('nfP5').value.trim(), pin_5: document.getElementById('nfPin5').value.trim(),
        catatan: document.getElementById('nfCat').value.trim()
      };

      try {
        KookieApp.state.pauseRealtime = true;
        if (isEdit) {
          const { error } = await KookieApp.sb.from('master_netflix').update(payload).eq('id', m.id);
          if (error) throw error;
        } else {
          const { error } = await KookieApp.sb.from('master_netflix').upsert([payload], { onConflict: 'email_akun' });
          if (error) throw error;
        }

        // Simpan Cara Pembayaran ke pengaturan.master_meta (tanpa perlu ALTER TABLE)
        const nextMeta = Object.assign({}, KookieApp.store.masterMeta || {});
        const ek = emailVal.toLowerCase();
        nextMeta[ek] = Object.assign({}, nextMeta[ek] || {}, { cara_bayar: caraBayarVal });
        await KookieApp.savePengaturanKey('master_meta', nextMeta);

        let createdKode = '';
        if (chkNfRecordTx && chkNfRecordTx.checked) {
          const stkKode = KookieApp.generateNextKode('Stock');
          const suppNama = (document.getElementById('nfTxSupp').value || '').trim() || 'Netflix Induk (Perpanjangan Bulanan)';
          const txTgl = document.getElementById('nfTxTgl').value || payload.tgl_mulai_siklus || today;
          const txMet = document.getElementById('nfTxMetode').value || mapPayMethodToDropdown(caraBayarVal);
          const { error: txErr } = await KookieApp.sb.from('transaksi').insert([{
            kode: stkKode,
            tanggal: txTgl,
            kategori_transaksi: 'Stock',
            nama_pihak: suppNama,
            no_wa: '',
            nama_produk: 'NETFLIX',
            jenis_akun: '-',
            durasi: '1 Bulan',
            email_akun: emailVal,
            password: '',
            profile: '-',
            pin: '-',
            nominal: payload.modal_siklus,
            arus_kas: 'Keluar',
            metode_bayar: txMet,
            tgl_expired: payload.tgl_exp_induk || null,
            catatan: `${isEdit ? 'Perpanjang' : 'Beli'} siklus Netflix ${emailVal}`
          }]);
          if (txErr) throw txErr;
          createdKode = stkKode;
        }

        close();
        if (createdKode) {
          KookieApp.showToast(
            `Master Netflix tersimpan & otomatis masuk Buku Transaksi (${createdKode})!`,
            {
              duration: 7500,
              actions: [{
                label: 'Lihat di Transaksi',
                variant: 'sage',
                onClick: () => window.KookieTx && window.KookieTx.openFiltered({ search: createdKode })
              }]
            }
          );
        } else {
          KookieApp.showToast('Master Netflix & cara pembayaran tersimpan!');
        }
        await KookieApp.syncAllData(true);
      } catch (err) {
        KookieApp.showToast('Gagal menyimpan Master Netflix: ' + err.message);
        btn.disabled = false;
        btn.textContent = 'Simpan Master Netflix';
      } finally {
        KookieApp.state.pauseRealtime = false;
      }
    });

    KookieApp.bindDatePreviews(root);
    if (window.lucide) lucide.createIcons();
  }

  // ==================== 2. MODUL DATABASE KONTAK (db_kontak + CRM) ====================

  function renderKontak() {
    const container = document.getElementById('view-pelanggan');
    if (!container) return;

    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;
    const kontakList = KookieApp.store.kontak || [];
    const txs = KookieApp.store.transaksi || [];

    // Hitung statistik CRM per nama/WA dari transaksi (Refund mengurangi nominal bersih; kategori internal diabaikan)
    const ignoredKats = new Set([
      'settlement qris', 'pindah kantong jago', 'transfer antar kas',
      'titipan bca', 'arus luar bisnis', 'deposit customer', 'deposit supplier', 'operasional', 'jualan ibu intan', 'hutang ibu intan'
    ]);
    const statsByKey = {};
    txs.forEach(t => {
      const kName = String(t.nama_pihak || '').trim().toLowerCase();
      const kWa = KookieApp.cleanPhone(t.no_wa);
      if (!kName && !kWa) return;
      const katLow = String(t.kategori_transaksi || '').toLowerCase();
      if (ignoredKats.has(katLow)) return;
      const nom = Number(t.nominal) || 0;
      const isRefund = katLow === 'refund customer' || katLow === 'refund supplier';
      const isReplace = katLow === 'replace';

      const touch = (key) => {
        if (!key) return;
        if (!statsByKey[key]) statsByKey[key] = { trx: 0, nominal: 0, lastDate: '', favMap: {} };
        const st = statsByKey[key];
        if (isRefund) {
          st.nominal -= nom;
        } else if (!isReplace) {
          if (!KookieApp.isSecondProfileTx(t)) st.trx += 1;
          st.nominal += nom;
          if (t.nama_produk && t.nama_produk !== '-') {
            st.favMap[t.nama_produk] = (st.favMap[t.nama_produk] || 0) + 1;
          }
        }
        if (t.tanggal && t.tanggal > st.lastDate) st.lastDate = t.tanggal;
      };
      if (kName) touch('n:' + kName);
      if (kWa) touch('w:' + kWa);
    });

    const enriched = kontakList.map(k => {
      const wa = KookieApp.cleanPhone(k.no_wa);
      const st = (wa && statsByKey['w:' + wa]) || statsByKey['n:' + k.nama.trim().toLowerCase()] || { trx: 0, nominal: 0, lastDate: '', favMap: {} };
      let fav = '-';
      let maxC = 0;
      Object.keys(st.favMap).forEach(p => { if (st.favMap[p] > maxC) { maxC = st.favMap[p]; fav = p; } });
      const totNom = Math.max(0, st.nominal);
      const tierInfo = k.tipe === 'Customer' ? KookieApp.getCustomerTier(st.trx, totNom) : null;
      return { ...k, totalTrx: st.trx, totalNominal: totNom, lastDate: st.lastDate, fav, tierInfo };
    });

    const tierCounts = { platinum: 0, gold: 0, silver: 0, member: 0 };
    enriched.forEach(k => { if (k.tierInfo) tierCounts[k.tierInfo.id]++; });

    const q = String(kontakState.search || '').trim().toLowerCase();
    let filtered = enriched.filter(k => {
      if (kontakState.tipe !== 'ALL' && k.tipe !== kontakState.tipe) return false;
      if (kontakState.tier !== 'ALL') {
        if (!k.tierInfo || k.tierInfo.id !== kontakState.tier) return false;
      }
      if (q && !(k.nama + ' ' + k.no_wa + ' ' + k.catatan + ' ' + k.fav + ' ' + (k.tierInfo ? k.tierInfo.label : '')).toLowerCase().includes(q)) return false;
      return true;
    });

    const knMult = kontakState.sortDir === 'asc' ? 1 : -1;
    filtered.sort((a, b) => {
      switch (kontakState.sortCol) {
        case 'tipe': return String(a.tipe || '').localeCompare(String(b.tipe || '')) * knMult || a.nama.localeCompare(b.nama);
        case 'transaksi': return ((a.totalTrx - b.totalTrx) * knMult) || a.nama.localeCompare(b.nama);
        case 'belanja': return ((a.totalNominal - b.totalNominal) * knMult) || a.nama.localeCompare(b.nama);
        case 'terakhir': return String(a.lastDate || '0000-00-00').localeCompare(String(b.lastDate || '0000-00-00')) * knMult;
        case 'nama':
        default:
          return String(a.nama || '').localeCompare(String(b.nama || ''), 'id', { sensitivity: 'base' }) * knMult;
      }
    });

    const custCount = kontakList.filter(k => k.tipe === 'Customer').length;
    const suppCount = kontakList.filter(k => k.tipe === 'Supplier').length;

    container.innerHTML = `
      <div class="section-bar">
        <div>
          <div class="dash-greeting">Database Kontak (Customer &amp; Supplier)</div>
          <p class="dash-meta">Total <b>${kontakList.length}</b> kontak di <code>db_kontak</code> (${custCount} Customer &bull; ${suppCount} Supplier) — otomatis jadi dropdown &amp; auto-WA di Form Transaksi</p>
        </div>
        <div class="controls-row">
          <button type="button" id="btnSyncKontakFromTx" class="btn-pill">
            <i data-lucide="user-check"></i><span>Tarik dari Riwayat Transaksi</span>
          </button>
          <button type="button" id="btnAddKontak" class="btn-primary sm">
            <i data-lucide="user-plus"></i><span>Tambah Kontak</span>
          </button>
        </div>
      </div>

      <div class="clay-card">
        ${(() => {
          const cfg = KookieApp.store.crmTiers || {};
          const lbl = (k, def) => (cfg[k] && cfg[k].label) || def;
          const tPill = (id, name, cnt) => `
            <button type="button" class="flow-pill ${kontakState.tier === id ? 'active' : ''}" data-kn-tier="${id}">
              ${esc(name)} <span>${cnt}</span>
            </button>
          `;
          return `
            <div class="flow-pills-row" style="margin-bottom:10px;padding-bottom:10px;border-bottom:1px dashed var(--border);">
              ${tPill('ALL', 'Semua Tier', filtered.length)}
              ${tPill('platinum', '💎 ' + lbl('platinum', 'Platinum'), tierCounts.platinum)}
              ${tPill('gold', '🥇 ' + lbl('gold', 'Gold'), tierCounts.gold)}
              ${tPill('silver', '🥈 ' + lbl('silver', 'Silver'), tierCounts.silver)}
              ${tPill('member', lbl('member', 'Member'), tierCounts.member)}
            </div>
          `;
        })()}

        <div class="filter-bar">
          <div class="search-wrap">
            <i data-lucide="search"></i>
            <input id="knSearch" type="text" value="${esc(kontakState.search)}" placeholder="Cari nama customer/supplier, nomor WA, tier, atau produk..." />
          </div>
          <select id="knTipe" class="clay-select">
            <option value="ALL" ${kontakState.tipe === 'ALL' ? 'selected' : ''}>Semua Tipe</option>
            <option value="Customer" ${kontakState.tipe === 'Customer' ? 'selected' : ''}>Customer</option>
            <option value="Supplier" ${kontakState.tipe === 'Supplier' ? 'selected' : ''}>Supplier</option>
            <option value="Internal" ${kontakState.tipe === 'Internal' ? 'selected' : ''}>Internal</option>
          </select>
          <select id="knSort" class="clay-select" aria-label="Urutkan Kontak">
            <option value="nama:asc" ${kontakState.sortCol === 'nama' && kontakState.sortDir === 'asc' ? 'selected' : ''}>Urut: Nama A–Z</option>
            <option value="nama:desc" ${kontakState.sortCol === 'nama' && kontakState.sortDir === 'desc' ? 'selected' : ''}>Urut: Nama Z–A</option>
            <option value="belanja:desc" ${kontakState.sortCol === 'belanja' && kontakState.sortDir === 'desc' ? 'selected' : ''}>Urut: Total Nominal Tertinggi</option>
            <option value="transaksi:desc" ${kontakState.sortCol === 'transaksi' && kontakState.sortDir === 'desc' ? 'selected' : ''}>Urut: Transaksi Terbanyak</option>
            <option value="terakhir:desc" ${kontakState.sortCol === 'terakhir' && kontakState.sortDir === 'desc' ? 'selected' : ''}>Urut: Terbaru Transaksi</option>
          </select>
          ${(kontakState.tipe !== 'ALL' || kontakState.tier !== 'ALL' || q || kontakState.sortCol !== 'nama' || kontakState.sortDir !== 'asc')
            ? `<button type="button" id="knReset" class="btn-chip terracotta"><i data-lucide="rotate-ccw"></i> Reset</button>`
            : ''}
        </div>

        ${(() => {
          const totalPages = Math.max(1, Math.ceil(filtered.length / kontakState.pageSize));
          if (kontakState.page > totalPages) kontakState.page = totalPages;
          const startIdx = kontakState.showAll ? 0 : (kontakState.page - 1) * kontakState.pageSize;
          const pageRows = kontakState.showAll ? filtered : filtered.slice(startIdx, startIdx + kontakState.pageSize);
          return `
            <div class="table-scroll">
              <table class="clay-table dense sticky-actions" id="kontakMainTable">
                <thead>
                  <tr>
                    ${KookieApp.sortTh('Nama & Tier', 'nama', kontakState.sortCol, kontakState.sortDir)}
                    ${KookieApp.sortTh('Tipe', 'tipe', kontakState.sortCol, kontakState.sortDir)}
                    <th>Nomor WhatsApp</th>
                    ${KookieApp.sortTh('Transaksi', 'transaksi', kontakState.sortCol, kontakState.sortDir, 'num')}
                    ${KookieApp.sortTh('Total Nominal', 'belanja', kontakState.sortCol, kontakState.sortDir, 'num')}
                    ${KookieApp.sortTh('Favorit / Terakhir', 'terakhir', kontakState.sortCol, kontakState.sortDir)}
                    <th class="num">Aksi</th>
                  </tr>
                </thead>
                <tbody id="tbodyKontak">
                  ${pageRows.map(k => {
                    const tipeCls = k.tipe === 'Customer' ? 'sage' : (k.tipe === 'Supplier' ? 'maroon' : 'butter');
                    const waClean = KookieApp.cleanPhone(k.no_wa);
                    return `
                      <tr class="tx-clickable" data-kn-open="${k.id}" title="Klik baris untuk buka Profil & Riwayat Lengkap">
                        <td class="font-bold">
                          ${esc(k.nama)}
                          ${k.tierInfo ? `<span class="badge-pill ${esc(k.tierInfo.cls)}" style="margin-left:4px;" title="${esc(k.tierInfo.nextHint)}">${esc(k.tierInfo.label)}</span>` : ''}
                          ${k.catatan ? `<div class="muted" style="font-size:0.71rem;">${esc(k.catatan)}</div>` : ''}
                        </td>
                        <td><span class="badge-pill ${tipeCls}">${esc(k.tipe)}</span></td>
                        <td>${waClean ? esc(waClean) : '<span class="muted">-</span>'}</td>
                        <td class="num">${k.totalTrx}x</td>
                        <td class="num font-bold sensitive-value">${fmt(k.totalNominal)}</td>
                        <td><small>${esc(k.fav)} &bull; ${esc(KookieApp.formatDateID(k.lastDate))}</small></td>
                        <td class="num" style="white-space:nowrap;">
                          ${waClean ? `<a href="https://wa.me/${esc(waClean)}" target="_blank" rel="noopener" class="btn-chip sage" title="Chat WA"><i data-lucide="message-circle"></i></a>` : ''}
                          <button type="button" class="btn-chip maroon" data-kn-act="newtx" data-id="${k.id}" title="Buat Transaksi">+</button>
                          <button type="button" class="btn-chip" data-kn-act="edit" data-id="${k.id}" title="Edit"><i data-lucide="pencil"></i></button>
                          <button type="button" class="btn-chip terracotta" data-kn-act="del" data-id="${k.id}" title="Hapus"><i data-lucide="trash-2"></i></button>
                        </td>
                      </tr>
                    `;
                  }).join('') || '<tr><td colspan="7" class="empty-cell">Belum ada kontak yang sesuai filter.</td></tr>'}
                </tbody>
              </table>
            </div>
            ${filtered.length > kontakState.pageSize ? `
              <div class="pagination-bar">
                <span class="muted">${kontakState.showAll ? `Menampilkan semua ${filtered.length} kontak` : `Halaman ${kontakState.page} dari ${totalPages} (${filtered.length} kontak)`}</span>
                <div class="controls-row">
                  ${!kontakState.showAll ? `
                    <button type="button" class="btn-pill" id="knPrev" ${kontakState.page <= 1 ? 'disabled' : ''}>&larr; Sebelumnya</button>
                    <button type="button" class="btn-pill" id="knNext" ${kontakState.page >= totalPages ? 'disabled' : ''}>Berikutnya &rarr;</button>
                  ` : ''}
                  <button type="button" class="btn-pill" id="knToggleAll">${kontakState.showAll ? 'Per 100 Baris' : `Tampilkan Semua (${filtered.length})`}</button>
                </div>
              </div>
            ` : ''}
          `;
        })()}
      </div>
    `;

    document.getElementById('btnAddKontak').addEventListener('click', () => openKontakModal(null));
    document.getElementById('btnSyncKontakFromTx').addEventListener('click', syncKontakFromHistory);

    let tmr;
    document.getElementById('knSearch').addEventListener('input', (e) => {
      clearTimeout(tmr);
      const val = e.target.value;
      tmr = setTimeout(() => {
        kontakState.search = val;
        if (typeof KookieApp.preserveFocusRender === 'function') {
          KookieApp.preserveFocusRender('knSearch', renderKontak);
        } else {
          renderKontak();
        }
      }, 220);
    });
    container.querySelectorAll('[data-kn-tier]').forEach(btn => {
      btn.addEventListener('click', () => {
        kontakState.tier = btn.dataset.knTier;
        if (kontakState.tier !== 'ALL') kontakState.tipe = 'Customer';
        kontakState.page = 1;
        renderKontak();
      });
    });
    const knPrev = document.getElementById('knPrev');
    const knNext = document.getElementById('knNext');
    const knToggleAll = document.getElementById('knToggleAll');
    if (knPrev) knPrev.addEventListener('click', () => { if (kontakState.page > 1) { kontakState.page--; renderKontak(); } });
    if (knNext) knNext.addEventListener('click', () => { kontakState.page++; renderKontak(); });
    if (knToggleAll) knToggleAll.addEventListener('click', () => { kontakState.showAll = !kontakState.showAll; kontakState.page = 1; renderKontak(); });

    document.getElementById('knTipe').addEventListener('change', (e) => { kontakState.tipe = e.target.value; if (kontakState.tipe !== 'Customer' && kontakState.tipe !== 'ALL') kontakState.tier = 'ALL'; kontakState.page = 1; renderKontak(); });
    document.getElementById('knSort').addEventListener('change', (e) => {
      const [c, d] = e.target.value.split(':');
      kontakState.sortCol = c;
      kontakState.sortDir = d || 'asc';
      renderKontak();
    });
    const knReset = document.getElementById('knReset');
    if (knReset) {
      knReset.addEventListener('click', () => {
        kontakState.tipe = 'ALL';
        kontakState.tier = 'ALL';
        kontakState.page = 1;
        kontakState.search = '';
        kontakState.sortCol = 'nama';
        kontakState.sortDir = 'asc';
        renderKontak();
      });
    }
    const knTbl = document.getElementById('kontakMainTable');
    if (knTbl) {
      knTbl.querySelector('thead').addEventListener('click', (e) => {
        const th = e.target.closest('th[data-sort-col]');
        if (!th) return;
        const col = th.dataset.sortCol;
        KookieApp.toggleSort(kontakState, col, (col === 'belanja' || col === 'transaksi' || col === 'terakhir') ? 'desc' : 'asc');
        renderKontak();
      });
    }

    document.getElementById('tbodyKontak').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-kn-act]');
      if (btn) {
        const k = kontakList.find(x => Number(x.id) === Number(btn.dataset.id));
        if (!k) return;

        const act = btn.dataset.knAct;
        if (act === 'edit') openKontakModal(k);
        else if (act === 'del') deleteKontak(k);
        else if (act === 'newtx') {
          window.KookieTx && window.KookieTx.openCreate({
            kategori_transaksi: k.tipe === 'Supplier' ? 'Stock' : 'Order',
            nama_pihak: k.nama,
            no_wa: k.no_wa
          });
        }
        return;
      }
      if (e.target.closest('a')) return;
      const tr = e.target.closest('tr[data-kn-open]');
      if (tr && window.KookieFlow) {
        window.KookieFlow.openContactDrawer({ id: Number(tr.dataset.knOpen) });
      }
    });

    if (window.lucide) lucide.createIcons();
  }

  function openKontakModal(editK) {
    const isEdit = Boolean(editK);
    const k = editK || {};
    const esc = KookieApp.escapeHtml;

    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="knBackdrop">
        <div class="modal-card sm">
          <div class="modal-head">
            <h3>${isEdit ? 'Edit Kontak' : 'Tambah Kontak Baru (db_kontak)'}</h3>
            <button type="button" class="icon-btn" id="btnCloseKn"><i data-lucide="x"></i></button>
          </div>
          <form id="formKontak">
            <div class="field-group" style="margin-bottom:10px;">
              <label for="kTipe">Tipe Kontak</label>
              <select id="kTipe">
                <option value="Customer" ${k.tipe !== 'Supplier' && k.tipe !== 'Internal' ? 'selected' : ''}>Customer</option>
                <option value="Supplier" ${k.tipe === 'Supplier' ? 'selected' : ''}>Supplier</option>
                <option value="Internal" ${k.tipe === 'Internal' ? 'selected' : ''}>Internal</option>
              </select>
            </div>
            <div class="field-group" style="margin-bottom:10px;">
              <label for="kNama">Nama Lengkap / Panggilan</label>
              <input id="kNama" type="text" value="${esc(k.nama || '')}" required />
            </div>
            <div class="field-group" style="margin-bottom:10px;">
              <label for="kWa">Nomor WhatsApp (Otomatis diformat 628...)</label>
              <input id="kWa" type="text" value="${esc(k.no_wa || '')}" placeholder="08xxxxxxxxxx / 628xxxxxxxxxx" />
            </div>
            <div class="field-group">
              <label for="kCat">Catatan (Opsional)</label>
              <input id="kCat" type="text" value="${esc(k.catatan || '')}" placeholder="Mis. Langganan Netflix bulanan / Supplier Vidio" />
            </div>
            <div class="modal-foot">
              <button type="button" class="btn-pill" id="btnCancelKn">Batal</button>
              <button type="submit" id="btnSaveKn" class="btn-primary"><i data-lucide="save"></i><span>Simpan Kontak</span></button>
            </div>
          </form>
        </div>
      </div>
    `;

    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnCloseKn').addEventListener('click', close);
    document.getElementById('btnCancelKn').addEventListener('click', close);
    document.getElementById('knBackdrop').addEventListener('click', (e) => { if (e.target.id === 'knBackdrop') KookieApp.nudgeModal('knBackdrop'); });

    document.getElementById('formKontak').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('btnSaveKn');
      btn.disabled = true;

      const payload = {
        tipe: document.getElementById('kTipe').value,
        nama: document.getElementById('kNama').value.trim(),
        no_wa: KookieApp.cleanPhone(document.getElementById('kWa').value),
        catatan: document.getElementById('kCat').value.trim()
      };

      try {
        KookieApp.state.pauseRealtime = true;
        if (isEdit) {
          const { error } = await KookieApp.sb.from('db_kontak').update(payload).eq('id', k.id);
          if (error) throw error;
        } else {
          const { error } = await KookieApp.sb.from('db_kontak').insert([payload]);
          if (error) throw error;
        }
        close();
        KookieApp.showToast('Kontak tersimpan di db_kontak!');
        await KookieApp.syncAllData(true);
      } catch (err) {
        KookieApp.showToast('Gagal menyimpan kontak (cek duplikat No WA): ' + err.message);
        btn.disabled = false;
      } finally {
        KookieApp.state.pauseRealtime = false;
      }
    });

    if (window.lucide) lucide.createIcons();
  }

  async function deleteKontak(k) {
    if (!confirm(`Hapus kontak "${k.nama}" dari db_kontak? (Riwayat transaksi tidak ikut terhapus)`)) return;
    try {
      KookieApp.state.pauseRealtime = true;
      const { error } = await KookieApp.sb.from('db_kontak').delete().eq('id', k.id);
      if (error) throw error;
      KookieApp.showToast('Kontak dihapus.');
      await KookieApp.syncAllData(true);
    } catch (err) {
      KookieApp.showToast('Gagal menghapus: ' + err.message);
    } finally {
      KookieApp.state.pauseRealtime = false;
    }
  }

  async function syncKontakFromHistory() {
    const txs = KookieApp.store.transaksi || [];
    const existing = KookieApp.store.kontak || [];
    const existingWa = new Set(existing.map(k => KookieApp.cleanPhone(k.no_wa)).filter(Boolean));
    const existingNameTipe = new Set(existing.map(k => `${k.nama.trim().toLowerCase()}|${k.tipe}`));

    const toInsert = [];
    const seenWa = new Set(existingWa);
    const seenNT = new Set(existingNameTipe);

    txs.forEach(t => {
      const katLow = String(t.kategori_transaksi || '').toLowerCase();
      let tipe = null;
      if (katLow === 'order' || katLow === 'renewal' || katLow === 'replace') tipe = 'Customer';
      else if (katLow === 'stock') tipe = 'Supplier';
      if (!tipe) return;

      const nama = String(t.nama_pihak || '').trim();
      const wa = KookieApp.cleanPhone(t.no_wa);
      if (!nama || nama === '-') return;

      if (wa && seenWa.has(wa)) return;
      const ntKey = `${nama.toLowerCase()}|${tipe}`;
      if (seenNT.has(ntKey)) return;

      if (wa) seenWa.add(wa);
      seenNT.add(ntKey);
      toInsert.push({ tipe, nama, no_wa: wa || '', catatan: 'Auto-impor dari riwayat transaksi' });
    });

    if (toInsert.length === 0) {
      KookieApp.showToast('Semua customer & supplier dari transaksi sudah ada di db_kontak.');
      return;
    }

    if (!confirm(`Ditemukan ${toInsert.length} kontak baru (Customer/Supplier) dari riwayat transaksi. Masukkan ke db_kontak?`)) return;

    try {
      KookieApp.state.pauseRealtime = true;
      for (let i = 0; i < toInsert.length; i += 200) {
        const chunk = toInsert.slice(i, i + 200);
        const { error } = await KookieApp.sb.from('db_kontak').insert(chunk);
        if (error) throw error;
      }
      KookieApp.showToast(`${toInsert.length} kontak baru berhasil ditambahkan ke db_kontak!`);
      await KookieApp.syncAllData(true);
    } catch (err) {
      KookieApp.showToast('Sebagian/gagal sinkron kontak: ' + err.message);
    } finally {
      KookieApp.state.pauseRealtime = false;
    }
  }

  window.KookieMonitor = {
    openNonNetflixReorder() {
      akunState.subTab = 'non-netflix';
      akunState.statusFilter = 'REORDER';
      KookieApp.switchTab('akun');
    },
    openExpiredPinQueue() {
      akunState.subTab = 'netflix';
      akunState.nfViewMode = 'detail';
      akunState.onlyNeedPin = true;
      KookieApp.switchTab('akun');
    },
    openAkunSendiri() {
      akunState.subTab = 'akun-sendiri';
      akunState.onlyNeedPin = false;
      KookieApp.switchTab('akun');
    },
    openWithFilter(opts = {}) {
      if (opts.subTab) akunState.subTab = opts.subTab;
      if (opts.statusFilter !== undefined) akunState.statusFilter = opts.statusFilter;
      if (opts.search !== undefined) akunState.search = opts.search;
      if (opts.onlyNeedPin !== undefined) akunState.onlyNeedPin = opts.onlyNeedPin;
      if (opts.subTab === 'netflix') akunState.nfViewMode = 'detail';
      KookieApp.switchTab('akun');
    },
    openQuickPin(email, profileName) {
      const ek = String(email || '').trim().toLowerCase();
      const pn = String(profileName || '').trim().toLowerCase();
      const m = (KookieApp.store.masterNetflix || []).find(x => String(x.email_akun || '').trim().toLowerCase() === ek);
      if (!m) { KookieApp.showToast('Akun induk Netflix belum terdaftar di Master.'); return; }
      let pIdx = 1;
      for (let i = 1; i <= 5; i++) {
        if (String(m['profil_' + i] || '').trim().toLowerCase() === pn) { pIdx = i; break; }
      }
      const nfSlots = KookieApp.getLatestAccountSlots().filter(s => String(s.nama_produk || '').toUpperCase() === 'NETFLIX');
      openQuickPinModal(m, pIdx, nfSlots);
    },
    openMasterEdit(type, email, produk) {
      const ek = String(email || '').trim().toLowerCase();
      if (type === 'netflix') {
        const m = (KookieApp.store.masterNetflix || []).find(x => String(x.email_akun || '').trim().toLowerCase() === ek);
        if (m) openMasterNfModal(m);
      } else {
        const pk = String(produk || '').trim().toUpperCase();
        const m = (KookieApp.store.masterLain || []).find(x => String(x.email_akun || '').trim().toLowerCase() === ek && (!pk || String(x.produk || '').trim().toUpperCase() === pk));
        if (m) openMasterLainModal(m);
      }
    },
    openKontakEdit(kontakObj) {
      openKontakModal(kontakObj);
    },
    deleteKontak(kontakObj) {
      return deleteKontak(kontakObj);
    }
  };

  KookieApp.registerModule('akun', renderMonitorAkun);
  KookieApp.registerModule('pelanggan', renderKontak);
})();
