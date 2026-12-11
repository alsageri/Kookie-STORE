/**
 * KOOKIE STORE HUB v3.0 — MONITOR AKUN (MODEL TABEL) & DATABASE KONTAK (db_kontak + CRM)
 * - Sub-tab 1: Tabel Kontrol Slot & Profit Netflix per Email Induk (5 Profil + BEP + +Isi Slot)
 * - Sub-tab 2: Tabel Akun Non-Netflix (Supplier)
 * - Menu Kontak: CRUD penuh db_kontak (Customer & Supplier) + statistik CRM + Auto-Sync
 */

(function () {
  const akunState = {
    subTab: 'netflix', // 'netflix' | 'non-netflix'
    statusFilter: 'ALL',
    search: ''
  };

  const kontakState = {
    tipe: 'ALL',
    sortBy: 'nama', // 'nama' | 'belanja' | 'transaksi'
    search: ''
  };

  // ==================== 1. MODUL MONITOR AKUN (TABEL) ====================

  function buildReminderText(a) {
    const nama = a.nama_pihak || 'Kak';
    const prod = a.nama_produk || 'layanan premium';
    const exp = a.tgl_expired || 'segera';
    if (a.status === 'Akan Kedaluwarsa') {
      return `Halo kak ${nama}, izin menginformasikan masa aktif langganan *${prod}* kakak akan berakhir pada *${exp}* (${a.sisaHari === 0 ? 'hari ini' : a.sisaHari + ' hari lagi'}). Apakah ingin diperpanjang kak? Terima kasih!`;
    }
    return `Halo kak ${nama}, izin menginformasikan langganan *${prod}* kakak telah berakhir pada *${exp}*. Kabari ya kak jika ingin perpanjang kembali. Terima kasih!`;
  }

  function renderMonitorAkun() {
    const container = document.getElementById('view-akun');
    if (!container) return;

    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;
    const allSlots = KookieApp.getLatestAccountSlots();
    const masters = KookieApp.store.masterNetflix || [];

    const netflixSlots = allSlots.filter(s => String(s.nama_produk || '').toUpperCase() === 'NETFLIX');
    const nonNetflixSlots = allSlots.filter(s => String(s.nama_produk || '').toUpperCase() !== 'NETFLIX');

    const countAktif = allSlots.filter(s => s.status === 'Aktif').length;
    const countSoon = allSlots.filter(s => s.status === 'Akan Kedaluwarsa').length;
    const countExp = allSlots.filter(s => s.status === 'Kedaluwarsa').length;
    const countReorder = nonNetflixSlots.filter(s => s.needsReorder).length;

    container.innerHTML = `
      <div class="section-bar">
        <div>
          <div class="dash-greeting">Monitor Akun &amp; Slot (Model Tabel)</div>
          <p class="dash-meta">
            Aktif: <b>${countAktif}</b> &bull;
            Akan Habis (&le;3h): <b class="text-butter">${countSoon}</b> &bull;
            Wajib Re-order Supplier: <b class="${countReorder > 0 ? 'text-terracotta' : 'text-sage'}">${countReorder}</b> &bull;
            Kedaluwarsa: <b class="muted">${countExp}</b>
          </p>
        </div>
        <div class="controls-row">
          <div class="subtab-pills">
            <button type="button" class="subtab-btn ${akunState.subTab === 'netflix' ? 'active' : ''}" data-ak-tab="netflix">
              <i data-lucide="tv-minimal-play"></i><span>Kontrol Netflix (${masters.length} Induk)</span>
            </button>
            <button type="button" class="subtab-btn ${akunState.subTab === 'non-netflix' ? 'active' : ''}" data-ak-tab="non-netflix">
              <i data-lucide="layers"></i><span>Non-Netflix (${nonNetflixSlots.length})${countReorder > 0 ? ` &bull; ${countReorder} Re-order` : ''}</span>
            </button>
          </div>
          <button type="button" id="btnAddMasterNf" class="btn-primary sm">
            <i data-lucide="plus"></i><span>Akun Induk Netflix</span>
          </button>
        </div>
      </div>

      <div id="akunSubContent">
        ${akunState.subTab === 'netflix'
          ? buildNetflixBoardHtml(masters, netflixSlots, esc, fmt)
          : buildNonNetflixTableHtml(nonNetflixSlots, esc, fmt)}
      </div>
    `;

    // Bind events
    document.querySelectorAll('[data-ak-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        akunState.subTab = btn.dataset.akTab;
        renderMonitorAkun();
      });
    });

    document.getElementById('btnAddMasterNf').addEventListener('click', () => openMasterNfModal(null));

    const searchInp = document.getElementById('akunSearchInp');
    if (searchInp) {
      let tmr;
      searchInp.addEventListener('input', (e) => {
        clearTimeout(tmr);
        tmr = setTimeout(() => { akunState.search = e.target.value.trim(); renderMonitorAkun(); }, 220);
      });
    }

    const stSel = document.getElementById('akunStatusSel');
    if (stSel) {
      stSel.addEventListener('change', (e) => { akunState.statusFilter = e.target.value; renderMonitorAkun(); });
    }

    const btnReord = document.getElementById('btnFilterOnlyReorder');
    if (btnReord) {
      btnReord.addEventListener('click', () => {
        akunState.statusFilter = 'REORDER';
        renderMonitorAkun();
      });
    }

    // Delegasi tombol aksi di dalam tabel
    document.getElementById('akunSubContent').addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-ak-act]');
      if (!btn) return;
      const act = btn.dataset.akAct;

      if (act === 'edit-master') {
        const m = masters.find(x => Number(x.id) === Number(btn.dataset.mid));
        if (m) openMasterNfModal(m);
      } else if (act === 'renew-master') {
        const m = masters.find(x => Number(x.id) === Number(btn.dataset.mid));
        if (m && window.KookieTx) {
          window.KookieTx.openCreate({
            kategori_transaksi: 'Stock',
            nama_pihak: 'Netflix Induk (Perpanjangan Bulanan)',
            nama_produk: 'NETFLIX',
            durasi: '1 Bulan',
            email_akun: m.email_akun,
            password: '',
            nominal: Number(m.modal_siklus) || 186000,
            arus_kas: 'Keluar',
            metode_bayar: 'Bank Jago',
            catatan: `Perpanjang siklus bulanan ${m.email_akun}`
          });
        }
      } else if (act === 'reg-master') {
        openMasterNfModal({ email_akun: btn.dataset.email, password: btn.dataset.pass || '', status_induk: 'Aktif', modal_siklus: 186000 });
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
          catatan: `Refund dari ${tx.kode}${tx.profile && tx.profile !== '-' ? ' (' + tx.profile + ')' : ''}`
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
          metode_bayar: 'Bank Jago',
          catatan: `Stok lanjutan ${tx.nama_pihak || ''} (Exp Cust: ${tx.tgl_expired || '-'})`
        });
      } else if (act === 'replace-acc') {
        const tx = allSlots.find(x => Number(x.id) === Number(btn.dataset.txid));
        if (!tx) return;
        const oldRef = `${tx.email_akun || '-'}${tx.profile && tx.profile !== '-' ? ' (' + tx.profile + ')' : ''}`;
        window.KookieTx && window.KookieTx.openCreate({
          kategori_transaksi: 'Replace',
          nama_pihak: tx.nama_pihak,
          no_wa: tx.no_wa,
          nama_produk: tx.nama_produk || 'NETFLIX',
          jenis_akun: tx.jenis_akun || 'Sharing Copper',
          durasi: tx.durasi && tx.durasi !== '-' ? tx.durasi : '1 Bulan',
          tgl_expired: tx.tgl_expired || '',
          nominal: 0,
          arus_kas: 'Keluar',
          metode_bayar: 'Bank Jago',
          catatan: `Ganti akun dari ${oldRef} (${tx.kode})`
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
            catatan: `Renewal dari ${tx.kode}`
          });
        }
      }
    });

    if (window.lucide) lucide.createIcons();
  }

  function buildNetflixBoardHtml(masters, netflixSlots, esc, fmt) {
    const q = akunState.search.toLowerCase();
    const allTxs = KookieApp.store.transaksi || [];
    const activeMasters = masters.filter(m => m.status_induk !== 'Nonaktif');
    const masterEmailSet = new Set(masters.map(m => m.email_akun.toLowerCase()));

    // Filter masters jika ada pencarian
    const filteredMasters = activeMasters.filter(m => {
      if (!q) return true;
      const emailSlots = netflixSlots.filter(s => String(s.email_akun || '').toLowerCase() === m.email_akun.toLowerCase());
      const hay = (m.email_akun + ' ' + emailSlots.map(s => s.nama_pihak + ' ' + s.profile).join(' ')).toLowerCase();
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

    let rowsHtml = '';

    filteredMasters.forEach(m => {
      const ek = m.email_akun.toLowerCase();
      const activeForEmail = netflixSlots.filter(s => String(s.email_akun || '').toLowerCase() === ek && s.status !== 'Kedaluwarsa');
      const hasPrivate = activeForEmail.some(s => String(s.jenis_akun || '').toLowerCase() === 'private');
      const soonCount = activeForEmail.filter(s => s.status === 'Akan Kedaluwarsa').length;
      const bebanEfektif = Math.max(0, activeForEmail.length - soonCount);
      const maxCap = hasPrivate ? 6 : 10;

      // Hitung omzet siklus ini & laba kumulatif cash
      const modal = Number(m.modal_siklus) || 186000;
      let omzetSiklus = 0, omzetTotal = 0, modalTotal = 0;
      allTxs.forEach(t => {
        if (String(t.email_akun || '').toLowerCase() !== ek) return;
        const k = String(t.kategori_transaksi || '').toLowerCase();
        const nom = Number(t.nominal) || 0;
        if (k === 'order' || k === 'renewal') {
          omzetTotal += nom;
          if (!m.tgl_mulai_siklus || String(t.tanggal || '') >= String(m.tgl_mulai_siklus)) {
            omzetSiklus += nom;
          }
        } else if (k === 'refund customer') {
          omzetTotal -= nom;
          if (!m.tgl_mulai_siklus || String(t.tanggal || '') >= String(m.tgl_mulai_siklus)) {
            omzetSiklus -= nom;
          }
        } else if (k === 'stock') {
          modalTotal += nom;
        } else if (k === 'refund supplier') {
          modalTotal -= nom;
        }
      });
      const selisihBep = omzetSiklus - modal;
      const isBep = selisihBep >= 0;
      const labaCash = omzetTotal - (modalTotal || modal);

      rowsHtml += `
        <tr class="nf-group-row">
          <td colspan="7">
            <div class="nf-head-flex">
              <div>
                <strong class="sensitive-value">${esc(m.email_akun)}</strong>
                ${m.password ? `<small class="muted sensitive-value" style="margin-left:6px;">Pass Admin: ${esc(m.password)}</small>` : `<small class="muted" style="margin-left:6px;">Mode OTP</small>`}
                <span class="badge-pill ${hasPrivate ? 'maroon' : 'sage'}" style="margin-left:6px;">${hasPrivate ? 'Mode Private' : 'Mode Normal'}</span>
                <span class="badge-pill ${bebanEfektif > maxCap ? 'terracotta' : 'butter'}">${activeForEmail.length} user (Efektif ${bebanEfektif}/${maxCap})</span>
              </div>
              <div class="nf-metrics-inline">
                <span>Siklus: <b>${esc(m.tgl_mulai_siklus || '-')}</b> &rarr; <b>${esc(m.tgl_exp_induk || '-')}</b></span>
                <span class="badge-pill ${isBep ? 'sage' : 'terracotta'} sensitive-value">${isBep ? 'BEP +' + fmt(selisihBep) : 'Kurang BEP ' + fmt(Math.abs(selisihBep))}</span>
                <span class="muted">Laba Cash: <b class="sensitive-value">${fmt(labaCash)}</b></span>
                <button type="button" class="btn-chip sage" data-ak-act="renew-master" data-mid="${m.id}" title="Catat bayar bulanan & otomatis perbarui siklus"><i data-lucide="calendar-plus"></i> Perpanjang Induk</button>
                <button type="button" class="btn-chip" data-ak-act="edit-master" data-mid="${m.id}"><i data-lucide="pencil"></i> Edit</button>
              </div>
            </div>
          </td>
        </tr>
      `;

      // 5 baris profil
      const matchedIds = new Set();
      for (let i = 1; i <= 5; i++) {
        const pName = String(m['profil_' + i] || `Profil ${i}`).trim();
        const pPin = String(m['pin_' + i] || '-').trim();
        const usersInProfile = activeForEmail.filter(s => String(s.profile || '').trim().toLowerCase() === pName.toLowerCase());
        usersInProfile.forEach(u => matchedIds.add(u.id));

        const profCls = `nf-prof-${i}`;
        if (usersInProfile.length === 0) {
          rowsHtml += `
            <tr class="${profCls} nf-slot-empty">
              <td><span class="prof-pill p-${i}">${i}</span> <b>${esc(pName)}</b> <small class="muted">PIN ${esc(pPin)}</small></td>
              <td colspan="4"><span class="badge-pill sage">KOSONG — Siap Dijual</span></td>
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
        } else {
          usersInProfile.forEach((u, uIdx) => {
            const stCls = u.status === 'Aktif' ? 'sage' : 'butter';
            const waLink = u.no_wa ? `https://wa.me/${esc(u.no_wa)}?text=${encodeURIComponent(buildReminderText(u))}` : '';
            rowsHtml += `
              <tr class="${profCls}${uIdx === 0 ? ' nf-prof-start' : ''}">
                <td><span class="prof-pill p-${i}">${i}</span> <b>${esc(pName)}</b> <small class="muted">PIN ${esc(u.pin || pPin)}</small></td>
                <td class="font-bold">
                  ${esc(u.nama_pihak || '-')}
                  ${u.isUnpaid ? ' <span class="badge-pill terracotta">Belum Bayar</span>' : ''}
                </td>
                <td>${esc(u.jenis_akun || '-')} &bull; ${esc(u.durasi || '-')}</td>
                <td>${esc(u.tgl_expired || '-')}</td>
                <td><span class="badge-pill ${stCls}">${u.sisaHari === 0 ? 'Hari ini' : `Sisa ${u.sisaHari}h`}</span></td>
                <td><small class="muted">${esc(u.no_wa || '-')}</small></td>
                <td class="num" style="white-space:nowrap;">
                  <button type="button" class="btn-chip butter" data-ak-act="replace-acc" data-txid="${u.id}" title="Ganti ke akun Netflix lain (Replace)"><i data-lucide="repeat"></i> Ganti</button>
                  <button type="button" class="btn-chip terracotta" data-ak-act="refund-cust" data-txid="${u.id}" title="Refund Customer & kosongkan slot"><i data-lucide="undo-2"></i></button>
                  <button type="button" class="btn-chip sage" data-ak-act="remind" data-txid="${u.id}" title="Salin Pengingat"><i data-lucide="bell-ring"></i></button>
                  ${waLink ? `<a href="${waLink}" target="_blank" rel="noopener" class="btn-chip" title="Chat WA"><i data-lucide="message-circle"></i></a>` : ''}
                  <button type="button" class="btn-chip maroon" data-ak-act="renew" data-txid="${u.id}">Renew</button>
                </td>
              </tr>
            `;
          });
        }
      }

      // User aktif di email ini yang nama profilnya tidak cocok 1..5
      const unmatched = activeForEmail.filter(u => !matchedIds.has(u.id));
      unmatched.forEach(u => {
        const stCls = u.status === 'Aktif' ? 'sage' : 'butter';
        rowsHtml += `
          <tr class="nf-prof-other">
            <td><span class="prof-pill p-other">?</span> <span class="badge-pill butter">${esc(u.profile || 'Tanpa Profil')}</span></td>
            <td class="font-bold">
              ${esc(u.nama_pihak || '-')}
              ${u.isUnpaid ? ' <span class="badge-pill terracotta">Belum Bayar</span>' : ''}
            </td>
            <td>${esc(u.jenis_akun || '-')} &bull; ${esc(u.durasi || '-')}</td>
            <td>${esc(u.tgl_expired || '-')}</td>
            <td><span class="badge-pill ${stCls}">Sisa ${u.sisaHari}h</span></td>
            <td><small class="muted">${esc(u.no_wa || '-')}</small></td>
            <td class="num" style="white-space:nowrap;">
              <button type="button" class="btn-chip butter" data-ak-act="replace-acc" data-txid="${u.id}" title="Ganti ke akun Netflix lain (Replace)"><i data-lucide="repeat"></i> Ganti</button>
              <button type="button" class="btn-chip terracotta" data-ak-act="refund-cust" data-txid="${u.id}" title="Refund Customer"><i data-lucide="undo-2"></i></button>
              <button type="button" class="btn-chip sage" data-ak-act="remind" data-txid="${u.id}"><i data-lucide="bell-ring"></i></button>
              <button type="button" class="btn-chip maroon" data-ak-act="renew" data-txid="${u.id}">Renew</button>
            </td>
          </tr>
        `;
      });
    });

    if (!rowsHtml) {
      rowsHtml = `<tr><td colspan="7" class="empty-cell">Belum ada Email Induk di tabel <code>master_netflix</code>. Klik <b>+ Akun Induk Netflix</b> atau klik "Daftarkan ke Master" pada daftar email terdeteksi di bawah.</td></tr>`;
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
      <div class="clay-card">
        <div class="filter-bar">
          <div class="search-wrap">
            <i data-lucide="search"></i>
            <input id="akunSearchInp" type="text" value="${esc(akunState.search)}" placeholder="Cari email induk, nama customer, atau nama profil..." />
          </div>
        </div>
        <div class="table-scroll">
          <table class="clay-table dense">
            <thead>
              <tr>
                <th>Profil &amp; PIN</th>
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

  function buildNonNetflixTableHtml(list, esc, fmt) {
    const q = akunState.search.toLowerCase();
    const filtered = list.filter(s => {
      if (akunState.statusFilter === 'REORDER') {
        if (!s.needsReorder) return false;
      } else if (akunState.statusFilter === 'PARTIAL') {
        if (!s.isPartialSupplier || s.status === 'Kedaluwarsa') return false;
      } else if (akunState.statusFilter !== 'ALL' && s.status !== akunState.statusFilter) {
        return false;
      }

      if (q) {
        const hay = `${s.nama_pihak} ${s.nama_produk} ${s.email_akun} ${s.no_wa} ${s.supplierLastName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const reorderCount = list.filter(s => s.needsReorder).length;
    const partialCount = list.filter(s => s.isPartialSupplier && s.status !== 'Kedaluwarsa').length;

    return `
      ${reorderCount > 0 ? `
        <div class="alert-banner" style="background:var(--terracotta-soft);border-color:#E7B7A8;color:#8F321B;">
          <div>
            <strong>Alarm Re-order Supplier:</strong> Ada <b>${reorderCount} akun Non-Netflix</b> aktif yang stok supplier-nya habis / segera habis (&le; 3 hari) atau belum tercatat stoknya!
          </div>
          <button type="button" class="btn-chip terracotta" id="btnFilterOnlyReorder">
            <i data-lucide="package-plus"></i><span>Tampilkan Wajib Re-order (${reorderCount})</span>
          </button>
        </div>
      ` : ''}

      <div class="clay-card">
        <div class="filter-bar">
          <div class="search-wrap">
            <i data-lucide="search"></i>
            <input id="akunSearchInp" type="text" value="${esc(akunState.search)}" placeholder="Cari produk, customer, supplier, email/no HP akun..." />
          </div>
          <select id="akunStatusSel" class="clay-select">
            <option value="ALL" ${akunState.statusFilter === 'ALL' ? 'selected' : ''}>Semua Status</option>
            <option value="REORDER" ${akunState.statusFilter === 'REORDER' ? 'selected' : ''}>Wajib Re-order Supplier (${reorderCount})</option>
            <option value="PARTIAL" ${akunState.statusFilter === 'PARTIAL' ? 'selected' : ''}>Bertahap / Exp Supp &lt; Cust (${partialCount})</option>
            <option value="Akan Kedaluwarsa" ${akunState.statusFilter === 'Akan Kedaluwarsa' ? 'selected' : ''}>Exp Customer (&le; 3 Hari)</option>
            <option value="Aktif" ${akunState.statusFilter === 'Aktif' ? 'selected' : ''}>Aktif</option>
            <option value="Kedaluwarsa" ${akunState.statusFilter === 'Kedaluwarsa' ? 'selected' : ''}>Kedaluwarsa</option>
          </select>
        </div>

        <div class="table-scroll">
          <table class="clay-table dense">
            <thead>
              <tr>
                <th>Produk</th>
                <th>Customer</th>
                <th>Email / ID Akun &amp; Pass</th>
                <th>Exp Customer</th>
                <th>Exp Supplier (Dual-Expiry)</th>
                <th>Modal Stok</th>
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
                    </td>
                    <td>
                      <div class="font-bold">
                        ${esc(a.nama_pihak || '-')}
                        ${a.isUnpaid ? ' <span class="badge-pill terracotta">Belum Bayar</span>' : ''}
                      </div>
                      <small class="muted">${esc(a.no_wa || '-')}</small>
                    </td>
                    <td class="sensitive-value">
                      <div>${esc(a.email_akun || '-')}</div>
                      <small class="muted">Pass: ${esc(a.password || '-')}</small>
                    </td>
                    <td>
                      <div class="font-bold">${esc(a.tgl_expired || '-')}</div>
                      <span class="badge-pill ${stCls}">${esc(a.status)} (${sisaTxt})</span>
                    </td>
                    <td>
                      <div class="font-bold">${esc(a.supplierExp || '-')}</div>
                      ${a.supplierStatus && a.supplierStatus !== '-'
                        ? `<span class="badge-pill ${a.supplierBadge}">${esc(a.supplierStatus)}</span>`
                        : '<span class="muted">-</span>'}
                    </td>
                    <td>${modalInfo}</td>
                    <td class="num" style="white-space:nowrap;">
                      ${showBuyStock ? `<button type="button" class="btn-chip ${a.needsReorder ? 'terracotta' : 'butter'}" data-ak-act="buy-stock" data-txid="${a.id}" title="Beli Stok Lanjutan ke Supplier">+ Beli Stok</button>` : ''}
                      ${a.status !== 'Kedaluwarsa' ? `<button type="button" class="btn-chip terracotta" data-ak-act="refund-cust" data-txid="${a.id}" title="Refund Customer"><i data-lucide="undo-2"></i></button>` : ''}
                      <button type="button" class="btn-chip sage" data-ak-act="remind" data-txid="${a.id}" title="Salin Pengingat"><i data-lucide="bell-ring"></i></button>
                      ${waLink ? `<a href="${waLink}" target="_blank" rel="noopener" class="btn-chip" title="Chat WA"><i data-lucide="message-circle"></i></a>` : ''}
                      <button type="button" class="btn-chip maroon" data-ak-act="renew" data-txid="${a.id}">Renew</button>
                    </td>
                  </tr>
                `;
              }).join('') || '<tr><td colspan="7" class="empty-cell">Tidak ada akun non-Netflix yang cocok dengan filter ini.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function openMasterNfModal(editObj) {
    const isEdit = Boolean(editObj && editObj.id);
    const m = editObj || {};
    const esc = KookieApp.escapeHtml;
    const today = KookieApp.todayISO();
    const defaultExp = KookieApp.calcExpiredDate(today, '1 Bulan');

    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="nfBackdrop">
        <div class="modal-card">
          <div class="modal-head">
            <h3>${isEdit ? 'Edit Akun Induk Netflix' : 'Tambah Akun Induk Netflix'}</h3>
            <button type="button" class="icon-btn" id="btnCloseNf"><i data-lucide="x"></i></button>
          </div>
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

            <div class="field-group" style="margin-top:8px;">
              <label for="nfCat">Catatan</label>
              <input id="nfCat" type="text" value="${esc(m.catatan || '')}" placeholder="Mis. Bayar via Bank Jago" />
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
    document.getElementById('btnCancelNf').addEventListener('click', close);
    document.getElementById('nfBackdrop').addEventListener('click', (e) => { if (e.target.id === 'nfBackdrop') close(); });

    document.getElementById('formMasterNf').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('btnSaveNf');
      btn.disabled = true;
      btn.textContent = 'Menyimpan...';

      const payload = {
        email_akun: document.getElementById('nfEmail').value.trim(),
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
        close();
        KookieApp.showToast('Master Netflix tersimpan!');
        await KookieApp.syncAllData(true);
      } catch (err) {
        KookieApp.showToast('Gagal menyimpan Master Netflix: ' + err.message);
        btn.disabled = false;
        btn.textContent = 'Simpan Master Netflix';
      } finally {
        KookieApp.state.pauseRealtime = false;
      }
    });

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

    // Hitung statistik CRM per nama/WA dari transaksi
    const statsByKey = {};
    txs.forEach(t => {
      const kName = String(t.nama_pihak || '').trim().toLowerCase();
      const kWa = KookieApp.cleanPhone(t.no_wa);
      if (!kName && !kWa) return;
      const katLow = String(t.kategori_transaksi || '').toLowerCase();
      const nom = Number(t.nominal) || 0;

      const touch = (key) => {
        if (!key) return;
        if (!statsByKey[key]) statsByKey[key] = { trx: 0, nominal: 0, lastDate: '', favMap: {} };
        const st = statsByKey[key];
        st.trx += 1;
        if (katLow !== 'replace') st.nominal += nom;
        if (t.tanggal && t.tanggal > st.lastDate) st.lastDate = t.tanggal;
        if (t.nama_produk && t.nama_produk !== '-') {
          st.favMap[t.nama_produk] = (st.favMap[t.nama_produk] || 0) + 1;
        }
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
      return { ...k, totalTrx: st.trx, totalNominal: st.nominal, lastDate: st.lastDate, fav };
    });

    const q = kontakState.search.toLowerCase();
    let filtered = enriched.filter(k => {
      if (kontakState.tipe !== 'ALL' && k.tipe !== kontakState.tipe) return false;
      if (q && !(k.nama + ' ' + k.no_wa + ' ' + k.catatan + ' ' + k.fav).toLowerCase().includes(q)) return false;
      return true;
    });

    if (kontakState.sortBy === 'belanja') filtered.sort((a, b) => b.totalNominal - a.totalNominal);
    else if (kontakState.sortBy === 'transaksi') filtered.sort((a, b) => b.totalTrx - a.totalTrx);
    else filtered.sort((a, b) => a.nama.localeCompare(b.nama));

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
        <div class="filter-bar">
          <div class="search-wrap">
            <i data-lucide="search"></i>
            <input id="knSearch" type="text" value="${esc(kontakState.search)}" placeholder="Cari nama customer/supplier, nomor WA, atau produk..." />
          </div>
          <select id="knTipe" class="clay-select">
            <option value="ALL" ${kontakState.tipe === 'ALL' ? 'selected' : ''}>Semua Tipe</option>
            <option value="Customer" ${kontakState.tipe === 'Customer' ? 'selected' : ''}>Customer</option>
            <option value="Supplier" ${kontakState.tipe === 'Supplier' ? 'selected' : ''}>Supplier</option>
            <option value="Internal" ${kontakState.tipe === 'Internal' ? 'selected' : ''}>Internal</option>
          </select>
          <select id="knSort" class="clay-select">
            <option value="nama" ${kontakState.sortBy === 'nama' ? 'selected' : ''}>Urut: Nama A–Z</option>
            <option value="belanja" ${kontakState.sortBy === 'belanja' ? 'selected' : ''}>Urut: Total Nominal</option>
            <option value="transaksi" ${kontakState.sortBy === 'transaksi' ? 'selected' : ''}>Urut: Transaksi Terbanyak</option>
          </select>
        </div>

        <div class="table-scroll">
          <table class="clay-table dense">
            <thead>
              <tr>
                <th>Nama</th>
                <th>Tipe</th>
                <th>Nomor WhatsApp</th>
                <th class="num">Transaksi</th>
                <th class="num">Total Nominal</th>
                <th>Favorit / Terakhir</th>
                <th class="num">Aksi</th>
              </tr>
            </thead>
            <tbody id="tbodyKontak">
              ${filtered.slice(0, 300).map(k => {
                const isVip = k.tipe === 'Customer' && (k.totalTrx >= 3 || k.totalNominal >= 100000);
                const tipeCls = k.tipe === 'Customer' ? 'sage' : (k.tipe === 'Supplier' ? 'maroon' : 'butter');
                const waClean = KookieApp.cleanPhone(k.no_wa);
                return `
                  <tr>
                    <td class="font-bold">
                      ${esc(k.nama)}
                      ${isVip ? '<span class="badge-pill butter" style="margin-left:4px;">VIP</span>' : ''}
                      ${k.catatan ? `<div class="muted" style="font-size:0.71rem;">${esc(k.catatan)}</div>` : ''}
                    </td>
                    <td><span class="badge-pill ${tipeCls}">${esc(k.tipe)}</span></td>
                    <td>${waClean ? esc(waClean) : '<span class="muted">-</span>'}</td>
                    <td class="num">${k.totalTrx}x</td>
                    <td class="num font-bold sensitive-value">${fmt(k.totalNominal)}</td>
                    <td><small>${esc(k.fav)} &bull; ${esc(k.lastDate || '-')}</small></td>
                    <td class="num" style="white-space:nowrap;">
                      ${waClean ? `<a href="https://wa.me/${esc(waClean)}" target="_blank" rel="noopener" class="btn-chip sage" title="Chat WA"><i data-lucide="message-circle"></i></a>` : ''}
                      <button type="button" class="btn-chip maroon" data-kn-act="newtx" data-id="${k.id}" title="Buat Transaksi">+</button>
                      <button type="button" class="btn-chip" data-kn-act="edit" data-id="${k.id}" title="Edit"><i data-lucide="pencil"></i></button>
                      <button type="button" class="btn-chip terracotta" data-kn-act="del" data-id="${k.id}" title="Hapus"><i data-lucide="trash-2"></i></button>
                    </td>
                  </tr>
                `;
              }).join('') || '<tr><td colspan="7" class="empty-cell">Belum ada kontak di <code>db_kontak</code>. Klik <b>Tarik dari Riwayat Transaksi</b> atau <b>+ Tambah Kontak</b>.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('btnAddKontak').addEventListener('click', () => openKontakModal(null));
    document.getElementById('btnSyncKontakFromTx').addEventListener('click', syncKontakFromHistory);

    let tmr;
    document.getElementById('knSearch').addEventListener('input', (e) => {
      clearTimeout(tmr);
      tmr = setTimeout(() => { kontakState.search = e.target.value.trim(); renderKontak(); }, 220);
    });
    document.getElementById('knTipe').addEventListener('change', (e) => { kontakState.tipe = e.target.value; renderKontak(); });
    document.getElementById('knSort').addEventListener('change', (e) => { kontakState.sortBy = e.target.value; renderKontak(); });

    document.getElementById('tbodyKontak').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-kn-act]');
      if (!btn) return;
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
    document.getElementById('knBackdrop').addEventListener('click', (e) => { if (e.target.id === 'knBackdrop') close(); });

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
    }
  };

  KookieApp.registerModule('akun', renderMonitorAkun);
  KookieApp.registerModule('pelanggan', renderKontak);
})();
