/**
 * KOOKIE STORE HUB v4.1 — PUSAT NOTIFIKASI & RITUAL HARIAN GLOBAL
 */

(function () {
  const CHECKLIST_STORAGE_PREFIX = 'kookie_daily_guide_';
  const DAILY_BANNER_KEY = 'kookie_notif_seen_';

  const notifState = {
    activePane: 'radar' // 'radar' | 'ritual'
  };

  let _escHandler = null;

  function getTodayKey() {
    return CHECKLIST_STORAGE_PREFIX + KookieApp.todayISO();
  }

  function loadChecks() {
    try {
      const raw = localStorage.getItem(getTodayKey());
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function saveChecks(map) {
    try {
      localStorage.setItem(getTodayKey(), JSON.stringify(map || {}));
    } catch (_) {}
  }

  function buildLiveRadar() {
    const d = KookieApp.computeAnalytics({ tahun: 'ALL', bulan: 'ALL' });
    const dMonth = KookieApp.computeAnalytics({ tahun: new Date().getFullYear(), bulan: new Date().getMonth() + 1 });
    const akun = d.ringkasanAkun || {};
    const induk = d.ringkasanInduk || { totalPerluPerhatian: 0, lewatTenggang: 0, masaTenggang: 0, jatuhTempoSegera: 0, items: [] };
    const hl = d.highlights || {};
    const fmt = KookieApp.formatRupiah;
    const now = new Date();
    const dayOfMonth = now.getDate();
    const isMonthEdge = dayOfMonth >= 28 || dayOfMonth <= 3;

    const alerts = [];

    if (induk.totalPerluPerhatian > 0) {
      const first = induk.items[0];
      const names = induk.items.slice(0, 2).map(x => `${x.produk}: ${x.email_akun}`).join(', ');
      alerts.push({
        id: 'al-induk',
        priority: induk.lewatTenggang > 0 ? 1 : 2,
        tone: induk.lewatTenggang > 0 ? 'terracotta' : 'maroon',
        urgent: true,
        count: induk.totalPerluPerhatian,
        title: `${induk.totalPerluPerhatian} Akun Induk Jatuh Tempo / Tenggang`,
        desc: `${names}${induk.items.length > 2 ? ` +${induk.items.length - 2} lainnya` : ''}`,
        actionLabel: 'Cek Induk',
        run: () => {
          if (first && first.type === 'lain' && window.KookieMonitor) window.KookieMonitor.openAkunSendiri();
          else KookieApp.switchTab('akun');
        }
      });
    }

    if ((akun.expiredBelumBeres || 0) > 0) {
      alerts.push({
        id: 'al-pin',
        priority: 1,
        tone: 'terracotta',
        urgent: true,
        count: akun.expiredBelumBeres,
        title: `${akun.expiredBelumBeres} Customer Expired Belum Ganti PIN`,
        desc: 'Segera acak/ganti PIN profil atau tandai Beres agar slot aman untuk user berikutnya.',
        actionLabel: 'Buka Antrean PIN',
        run: () => window.KookieMonitor && window.KookieMonitor.openExpiredPinQueue()
      });
    }

    if ((akun.wajibReorderSupplier || 0) > 0) {
      alerts.push({
        id: 'al-reorder',
        priority: 1,
        tone: 'terracotta',
        urgent: true,
        count: akun.wajibReorderSupplier,
        title: `${akun.wajibReorderSupplier} Akun Supplier Wajib Re-order Stok`,
        desc: 'Stok supplier sudah habis / tinggal ≤ 3 hari sebelum masa aktif customer selesai.',
        actionLabel: 'Cek Re-order',
        run: () => window.KookieMonitor && window.KookieMonitor.openNonNetflixReorder()
      });
    }

    if ((akun.warrantyAlertCount || 0) > 0) {
      const ytList = (akun.warrantyAlerts || []).filter(s => s.ytLimitReached);
      const cvList = (akun.warrantyAlerts || []).filter(s => s.isCanva && s.reinviteCount >= 2);
      const parts = [];
      if (ytList.length) parts.push(`${ytList.length} YouTube limit 2/2 (wajib email baru jika komplain)`);
      if (cvList.length) parts.push(`${cvList.length} Canva back free ≥2×`);
      alerts.push({
        id: 'al-warranty',
        priority: 2,
        tone: 'butter',
        urgent: ytList.length > 0,
        count: akun.warrantyAlertCount,
        title: `${akun.warrantyAlertCount} Akun Rawan Garansi (Canva / YouTube)`,
        desc: parts.join(' • '),
        actionLabel: 'Lihat Supplier',
        run: () => window.KookieMonitor && window.KookieMonitor.openWithFilter({ subTab: 'non-netflix', statusFilter: 'ALL' })
      });
    }

    if (d.pendingPo && d.pendingPo.count > 0) {
      alerts.push({
        id: 'al-po',
        priority: 1,
        tone: 'terracotta',
        urgent: true,
        count: d.pendingPo.count,
        title: `${d.pendingPo.count} Order PO Menunggu Kirim Akun`,
        desc: `Total ${fmt(d.pendingPo.totalNominal)} sudah masuk — segera isi Email/Profil & hitung Expired dari tanggal kirim.`,
        actionLabel: 'Kirim Akun',
        run: () => window.KookieDepositPo && window.KookieDepositPo.open('po')
      });
    }

    if (d.deposits && d.deposits.totalSupplierSaldo > 0) {
      const cntSupp = d.deposits.supplierList.filter(x => x.saldo > 0).length;
      alerts.push({
        id: 'al-dep-supp',
        priority: 3,
        tone: 'sage',
        urgent: false,
        count: cntSupp,
        title: `Sisa Deposit di Supplier: ${fmt(d.deposits.totalSupplierSaldo)} (${cntSupp} supp)`,
        desc: 'Jangan lupa pakai metode "Potong Deposit Supplier" saat beli stok berikutnya agar sisa transfer tidak terlewat.',
        actionLabel: 'Cek Deposit',
        run: () => window.KookieDepositPo && window.KookieDepositPo.open('supp')
      });
    }

    if (d.piutang && d.piutang.jumlahTrx > 0) {
      alerts.push({
        id: 'al-piutang',
        priority: 2,
        tone: 'maroon',
        urgent: true,
        count: d.piutang.jumlahTrx,
        title: `${d.piutang.jumlahTrx} Piutang Belum Dibayar (${fmt(d.piutang.totalNominal)})`,
        desc: 'Tagih pembayaran lalu klik Lunasi 1-klik begitu transfer masuk.',
        actionLabel: 'Cek Piutang',
        run: () => window.KookieTx && window.KookieTx.openPiutangList()
      });
    }

    if ((akun.akanKedaluwarsa || 0) > 0) {
      alerts.push({
        id: 'al-soon',
        priority: 3,
        tone: 'butter',
        urgent: false,
        count: akun.akanKedaluwarsa,
        title: `${akun.akanKedaluwarsa} Slot Customer Berakhir ≤ 3 Hari`,
        desc: 'Kirim pesan pengingat WA supaya customer segera memperpanjang (Renewal).',
        actionLabel: 'Follow-up',
        run: () => KookieApp.switchTab('akun')
      });
    }

    if ((hl.saldoTransitKookie || 0) > 0) {
      alerts.push({
        id: 'al-qris-kk',
        priority: 3,
        tone: 'butter',
        urgent: false,
        count: 1,
        title: `QRIS Kookie Store Menunggu Cair (${fmt(hl.saldoTransitKookie)})`,
        desc: 'Cairkan ke Bank Jago (Kantong Utama) saat dana GoPay Merchant masuk H+1.',
        actionLabel: 'Cairkan QRIS',
        run: () => window.KookieKas && window.KookieKas.openSettlementModal('kookie', hl.saldoTransitKookie)
      });
    }
    if ((hl.saldoTransitIbu || 0) > 0) {
      alerts.push({
        id: 'al-qris-ib',
        priority: 3,
        tone: 'sage',
        urgent: false,
        count: 1,
        title: `QRIS Nasi Kuning Ibu Menunggu Cair (${fmt(hl.saldoTransitIbu)})`,
        desc: 'Cairkan ke BSI Intan saat dana GoPay Merchant Ibu masuk H+1.',
        actionLabel: 'Cairkan Ibu',
        run: () => window.KookieKas && window.KookieKas.openSettlementModal('ibu', hl.saldoTransitIbu)
      });
    }

    if (isMonthEdge) {
      const bills = (dMonth.pribadi && dMonth.pribadi.seabankBills) || { listrik: 0, paylater: 0, wifi: 0 };
      const belumBayar = [];
      if (!bills.listrik) belumBayar.push('Listrik');
      if (!bills.paylater) belumBayar.push('PayLater');
      if (!bills.wifi) belumBayar.push('WiFi');

      alerts.push({
        id: 'al-month-jago',
        priority: 2,
        tone: 'maroon',
        urgent: false,
        count: 1,
        title: 'Pengingat Akhir/Awal Bulan: Tutup Buku 3 Kantong Jago',
        desc: 'Bagi Kantong Utama Bank Jago ke Kantong Kookies Store (Modal) & Kantong Tabungan, lalu unduh Backup Full JSON.',
        actionLabel: 'Tutup Buku Jago',
        run: () => window.KookieJago && window.KookieJago.openTutupBukuModal()
      });

      if (belumBayar.length > 0) {
        alerts.push({
          id: 'al-month-gaji',
          priority: 3,
          tone: 'sage',
          urgent: false,
          count: 1,
          title: `Pengingat Pribadi: Gaji BPR & Tagihan (${belumBayar.join(', ')})`,
          desc: 'Catat Gaji BPR → Tab. Lebaran → Seabank & lunasi tagihan wajib bulanan di menu Kas Pribadi.',
          actionLabel: 'Buka Kas Pribadi',
          run: () => KookieApp.switchTab('kas-pribadi')
        });
      }
    }

    alerts.sort((a, b) => a.priority - b.priority);
    const totalCount = alerts.reduce((s, a) => s + (a.count || 1), 0);
    const hasUrgent = alerts.some(a => a.urgent);
    return { alerts, totalCount, hasUrgent, isMonthEdge };
  }

  function updateTopbarBadge() {
    if (!KookieApp.state.isLoaded) return;
    const btn = document.getElementById('btnNotifCenter');
    const badge = document.getElementById('topbarNotifBadge');
    if (!btn || !badge) return;

    const radar = buildLiveRadar();
    const rituals = (window.KookieGuide && typeof window.KookieGuide.getDailyRituals === 'function')
      ? window.KookieGuide.getDailyRituals()
      : [];
    const checks = loadChecks();
    const allItems = rituals.flatMap(g => g.items);
    const remainingRituals = allItems.filter(it => !checks[it.id]).length;

    if (radar.alerts.length > 0) {
      badge.textContent = radar.alerts.length > 99 ? '99+' : String(radar.alerts.length);
      badge.dataset.tone = radar.hasUrgent ? 'terracotta' : 'butter';
      badge.classList.remove('hidden');
      btn.classList.toggle('has-urgent', radar.hasUrgent);
    } else if (remainingRituals > 0) {
      badge.textContent = String(remainingRituals);
      badge.dataset.tone = 'sage';
      badge.classList.remove('hidden');
      btn.classList.remove('has-urgent');
    } else {
      badge.classList.add('hidden');
      btn.classList.remove('has-urgent');
    }
  }

  function maybeShowDailyBanner() {
    if (!KookieApp.state.isLoaded) return;
    const seenKey = DAILY_BANNER_KEY + KookieApp.todayISO();
    try {
      if (localStorage.getItem(seenKey) === '1') return;
    } catch (_) {}

    const radar = buildLiveRadar();
    if (!radar.alerts.length) return;

    try { localStorage.setItem(seenKey, '1'); } catch (_) {}
    KookieApp.showToast(
      `Halo! Ada ${radar.alerts.length} hal yang perlu perhatian hari ini (${KookieApp.todayID()}).`,
      {
        actions: [{
          label: 'Lihat Pusat Perhatian',
          variant: radar.hasUrgent ? 'butter' : 'sage',
          onClick: () => openDrawer('radar')
        }],
        duration: 9000
      }
    );
  }

  function closeDrawer() {
    if (_escHandler) {
      document.removeEventListener('keydown', _escHandler);
      _escHandler = null;
    }
    const root = document.getElementById('drawerRoot') || document.getElementById('modalRoot');
    if (root) root.innerHTML = '';
  }

  function openDrawer(initialPane) {
    if (initialPane) notifState.activePane = initialPane;
    renderDrawer();
  }

  function renderDrawer() {
    const esc = KookieApp.escapeHtml;
    const radar = buildLiveRadar();
    const checks = loadChecks();
    const rituals = (window.KookieGuide && typeof window.KookieGuide.getDailyRituals === 'function')
      ? window.KookieGuide.getDailyRituals()
      : [];
    const allItems = rituals.flatMap(g => g.items);
    const doneCount = allItems.filter(it => Boolean(checks[it.id])).length;
    const totalCount = allItems.length;
    const pct = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;

    const orderedRituals = radar.isMonthEdge
      ? [...rituals.filter(g => g.group.toLowerCase().includes('akhir bulan')), ...rituals.filter(g => !g.group.toLowerCase().includes('akhir bulan'))]
      : rituals;

    const radarHtml = radar.alerts.length > 0
      ? `<div class="mini-cards-stack">
          ${radar.alerts.map((al, i) => `
            <div class="notif-radar-item tone-${al.tone}">
              <div class="notif-radar-text">
                <div class="notif-radar-title">${esc(al.title)}</div>
                <div class="notif-radar-desc">${esc(al.desc)}</div>
              </div>
              <button type="button" class="btn-chip ${al.tone === 'terracotta' ? 'terracotta' : (al.tone === 'sage' ? 'sage' : (al.tone === 'butter' ? 'butter' : 'maroon'))}" data-notif-al="${i}">
                <span>${esc(al.actionLabel)}</span>
                <i data-lucide="arrow-right"></i>
              </button>
            </div>
          `).join('')}
        </div>`
      : `<div class="clay-card empty-cell" style="background:var(--sage-soft);border-color:#C2D6B8;color:#2E4823;">
          <b>Semua Aman Terkendali! 🌼</b><br/>
          Tidak ada akun jatuh tempo, antrean PIN, re-order supplier, piutang, maupun QRIS transit yang menumpuk hari ini.
        </div>`;

    const ritualHtml = `
      <div style="margin-bottom:12px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
          <span style="font-size:0.8rem;font-weight:700;color:var(--maroon);">Progres Hari Ini (${esc(KookieApp.todayID())})</span>
          <span class="badge-pill ${pct === 100 ? 'sage' : 'butter'}">${doneCount}/${totalCount} (${pct}%)</span>
        </div>
        <div class="progress-track" style="height:8px;margin:0;">
          <div class="progress-fill" style="width:${pct}%;background:${pct === 100 ? 'var(--sage)' : 'var(--maroon)'};"></div>
        </div>
      </div>
      <div class="mini-cards-stack">
        ${orderedRituals.map(g => `
          <div style="margin-bottom:6px;">
            <div class="rd-section-label" style="margin-bottom:6px;">
              <i data-lucide="${g.icon}"></i>
              <span>${esc(g.group)}</span>
            </div>
            <div class="mini-cards-stack">
              ${g.items.map(it => {
                const isDone = Boolean(checks[it.id]);
                return `
                  <div class="guide-check-item ${isDone ? 'is-done' : ''}" style="padding:8px 10px;">
                    <label class="guide-check-main" style="min-width:160px;">
                      <input type="checkbox" data-notif-chk="${it.id}" ${isDone ? 'checked' : ''} />
                      <div>
                        <div class="guide-check-title" style="font-size:0.8rem;">${esc(it.title)}</div>
                        <div class="guide-check-desc" style="font-size:0.71rem;">${esc(it.desc)}</div>
                      </div>
                    </label>
                    <button type="button" class="btn-chip ${isDone ? 'sage' : 'maroon'}" data-notif-act="${it.actionId}">
                      <span>Buka</span><i data-lucide="arrow-right"></i>
                    </button>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        `).join('')}
      </div>
    `;

    const root = document.getElementById('drawerRoot') || document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="drawer-backdrop" id="notifBackdrop">
        <aside class="drawer-panel" role="dialog" aria-label="Pusat Perhatian & Ritual Harian">
          <div class="drawer-head">
            <div>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span class="seoul-chip">🔔 Pusat Perhatian Global</span>
                <span class="badge-pill">${esc(KookieApp.todayID())}</span>
              </div>
              <h3 class="drawer-title">Radar &amp; Ritual Harian Kookie</h3>
              <p class="drawer-sub">Pantau tanggungan live &amp; centang ritual operasional dari halaman mana pun</p>
            </div>
            <button type="button" class="icon-btn" id="btnCloseNotif" title="Tutup"><i data-lucide="x"></i></button>
          </div>

          <div style="padding:10px 16px;border-bottom:1px solid var(--border);background:#FFF;">
            <div class="subtab-pills" style="width:100%;display:grid;grid-template-columns:1fr 1fr;">
              <button type="button" class="subtab-btn ${notifState.activePane === 'radar' ? 'active' : ''}" data-notif-pane="radar" style="justify-content:center;">
                <i data-lucide="bell-ring"></i><span>Radar Live (${radar.alerts.length})</span>
              </button>
              <button type="button" class="subtab-btn ${notifState.activePane === 'ritual' ? 'active' : ''}" data-notif-pane="ritual" style="justify-content:center;">
                <i data-lucide="check-square"></i><span>Ritual Harian (${doneCount}/${totalCount})</span>
              </button>
            </div>
          </div>

          <div class="drawer-body" id="notifDrawerBody">
            ${notifState.activePane === 'radar' ? radarHtml : ritualHtml}
          </div>

          <div class="drawer-foot">
            <button type="button" class="btn-chip maroon" id="btnNotifOpenPanduan">
              <i data-lucide="book-open"></i><span>Buka Halaman Panduan Penuh</span>
            </button>
            ${notifState.activePane === 'ritual' && doneCount > 0 ? `
              <button type="button" class="btn-chip" id="btnNotifResetRitual">
                <i data-lucide="rotate-ccw"></i><span>Reset Hari Ini</span>
              </button>
            ` : ''}
          </div>
        </aside>
      </div>
    `;

    if (_escHandler) document.removeEventListener('keydown', _escHandler);
    _escHandler = (e) => { if (e.key === 'Escape') closeDrawer(); };
    document.addEventListener('keydown', _escHandler);

    document.getElementById('btnCloseNotif').addEventListener('click', closeDrawer);
    document.getElementById('notifBackdrop').addEventListener('click', (e) => {
      if (e.target.id === 'notifBackdrop') closeDrawer();
    });

    root.querySelectorAll('[data-notif-pane]').forEach(btn => {
      btn.addEventListener('click', () => {
        notifState.activePane = btn.dataset.notifPane;
        renderDrawer();
      });
    });

    const bodyEl = document.getElementById('notifDrawerBody');
    if (bodyEl) {
      bodyEl.addEventListener('click', (e) => {
        const alBtn = e.target.closest('button[data-notif-al]');
        if (alBtn) {
          const item = radar.alerts[Number(alBtn.dataset.notifAl)];
          closeDrawer();
          if (item && typeof item.run === 'function') item.run();
          return;
        }
        const actBtn = e.target.closest('button[data-notif-act]');
        if (actBtn) {
          closeDrawer();
          if (window.KookieGuide && typeof window.KookieGuide.executeAction === 'function') {
            window.KookieGuide.executeAction(actBtn.dataset.notifAct);
          }
        }
      });

      bodyEl.addEventListener('change', (e) => {
        const chk = e.target.closest('input[data-notif-chk]');
        if (!chk) return;
        const map = loadChecks();
        map[chk.dataset.notifChk] = chk.checked;
        saveChecks(map);
        updateTopbarBadge();
        const nowDone = allItems.filter(it => Boolean(map[it.id])).length;
        if (chk.checked && nowDone === allItems.length && totalCount > 0) {
          if (typeof KookieApp.celebratePetals === 'function') KookieApp.celebratePetals();
          KookieApp.showToast('Sugohaesseoyo! Semua ritual harian Kookie Store selesai 100% 🌼');
        }
        if (KookieApp.state.activeTab === 'panduan') KookieApp.renderActiveTab();
        renderDrawer();
      });
    }

    const btnPanduan = document.getElementById('btnNotifOpenPanduan');
    if (btnPanduan) {
      btnPanduan.addEventListener('click', () => {
        closeDrawer();
        KookieApp.switchTab('panduan');
      });
    }

    const btnReset = document.getElementById('btnNotifResetRitual');
    if (btnReset) {
      btnReset.addEventListener('click', () => {
        saveChecks({});
        updateTopbarBadge();
        if (KookieApp.state.activeTab === 'panduan') KookieApp.renderActiveTab();
        renderDrawer();
      });
    }

    if (window.lucide) lucide.createIcons();
  }

  window.KookieNotif = {
    openDrawer,
    closeDrawer,
    updateTopbarBadge,
    maybeShowDailyBanner,
    buildLiveRadar
  };
})();
