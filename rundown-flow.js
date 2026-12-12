/**
 * KOOKIE STORE HUB v3.8 — RUNDOWN ALUR TRANSAKSI TERHUBUNG (ORDER -> STOCK -> REPLACE -> RENEWAL -> REFUND)
 * - Klik baris transaksi di mana saja -> buka Slide-Over Drawer / Bottom Sheet Rundown lengkap
 * - Sub-tab "Alur & Jejak (Replace & Renewal)" di menu Transaksi
 * - Otomatis merangkai data lama (via Customer/WA + Produk + Email + Ref Kode) & data baru (via [Ref: KODE])
 */

(function () {
  const flowState = {
    filter: 'CHAINED', // 'CHAINED' | 'REPLACE' | 'RENEWAL' | 'ACTIVE' | 'REFUND' | 'ALL'
    produk: 'ALL',
    search: '',
    page: 1,
    pageSize: 30
  };

  const SUB_KATS = new Set(['order', 'renewal', 'replace', 'refund customer']);
  const STOCK_KATS = new Set(['stock', 'refund supplier']);
  const PAIR_KATS = new Set(['settlement qris', 'pindah kantong jago', 'transfer antar kas']);

  function extractRefCodes(catatan) {
    const s = String(catatan || '');
    const matches = s.match(/\b(?:ORD|STK|REP|RNW|RFC|RFS|NSK|IBU|HIB|STL|JGO|TRF|OPS|BCA)-\d+(?:-[A-Z0-9]+)?\b/gi);
    return matches ? Array.from(new Set(matches.map(m => m.toUpperCase()))) : [];
  }

  function normCustKey(tx) {
    const wa = KookieApp.cleanPhone(tx.no_wa);
    if (wa) return 'wa:' + wa;
    const nm = String(tx.nama_pihak || '').trim().toLowerCase();
    return nm ? 'nm:' + nm : '';
  }

  function cmpChrono(a, b) {
    const c = String(a.tanggal || '').localeCompare(String(b.tanggal || ''));
    return c !== 0 ? c : (Number(a.id) - Number(b.id));
  }

  function addDaysISO(iso, days) {
    if (!iso) return '';
    const d = new Date(iso + 'T00:00:00');
    if (isNaN(d.getTime())) return '';
    d.setDate(d.getDate() + days);
    return KookieApp.toISODate(d);
  }

  function getChainForTx(txOrId) {
    const allTxs = KookieApp.store.transaksi || [];
    const target = typeof txOrId === 'object' && txOrId !== null
      ? txOrId
      : allTxs.find(x => Number(x.id) === Number(txOrId));
    if (!target) return null;

    const katTarget = String(target.kategori_transaksi || '').toLowerCase();

    // Kasus A: Transaksi pasangan internal (Settlement QRIS, Pindah Kantong Jago, Transfer Antar Kas)
    if (PAIR_KATS.has(katTarget)) {
      const basePrefix = String(target.kode || '').replace(/-(?:A1|A2|B1|B2|OUT|IN)$/i, '').toLowerCase();
      const siblings = allTxs.filter(t => {
        if (Number(t.id) === Number(target.id)) return true;
        const tk = String(t.kategori_transaksi || '').toLowerCase();
        if (tk !== katTarget) return false;
        const tBase = String(t.kode || '').replace(/-(?:A1|A2|B1|B2|OUT|IN)$/i, '').toLowerCase();
        if (basePrefix && tBase === basePrefix) return true;
        return String(t.tanggal || '') === String(target.tanggal || '') &&
          Math.abs((Number(t.nominal) || 0) - (Number(target.nominal) || 0)) === 0;
      }).sort(cmpChrono);

      return buildChainSummary(siblings, target, 'pair');
    }

    // Kasus B: Kuliner Ibu / Operasional / Titipan BCA -> tampilkan transaksi terkait pada tanggal/pihak sama
    if (!SUB_KATS.has(katTarget) && !STOCK_KATS.has(katTarget)) {
      const related = allTxs.filter(t => {
        if (Number(t.id) === Number(target.id)) return true;
        return String(t.kategori_transaksi || '').toLowerCase() === katTarget &&
          String(t.tanggal || '') === String(target.tanggal || '');
      }).sort(cmpChrono);
      return buildChainSummary(related, target, 'general');
    }

    // Kasus C: Rantai Langganan (Order -> Stock -> Replace -> Renewal -> Refund)
    const txByCode = {};
    allTxs.forEach(t => {
      const c = String(t.kode || '').trim().toUpperCase();
      if (c) txByCode[c] = t;
    });

    const prodLow = String(target.nama_produk || '').trim().toLowerCase();
    const isNetflix = prodLow === 'netflix';
    const chainMap = {};
    const addToChain = (t) => {
      if (t && t.id != null) chainMap[String(t.id)] = t;
    };
    addToChain(target);

    // 1. Jika yang diklik adalah Stock/Refund Supplier, cari dulu customer Order/Renewal/Replace yang terhubung lewat Ref atau Email+Produk
    const seedEmails = new Set();
    const seedCustKeys = new Set();
    const seedNames = new Set();

    const absorbSeed = (t) => {
      const em = String(t.email_akun || '').trim().toLowerCase();
      if (em) seedEmails.add(em);
      const kl = String(t.kategori_transaksi || '').toLowerCase();
      if (SUB_KATS.has(kl)) {
        const ck = normCustKey(t);
        if (ck) seedCustKeys.add(ck);
        const nm = String(t.nama_pihak || '').trim().toLowerCase();
        if (nm) seedNames.add(nm);
      }
    };
    absorbSeed(target);

    // Ikuti referensi kode eksplisit (maju & mundur) hingga stabil
    for (let pass = 0; pass < 3; pass++) {
      const currentList = Object.values(chainMap);
      const currentCodes = new Set(currentList.map(t => String(t.kode || '').trim().toUpperCase()).filter(Boolean));

      currentList.forEach(t => {
        extractRefCodes(t.catatan).forEach(code => {
          if (txByCode[code]) {
            addToChain(txByCode[code]);
            absorbSeed(txByCode[code]);
          }
        });
      });

      allTxs.forEach(t => {
        const refs = extractRefCodes(t.catatan);
        if (refs.some(r => currentCodes.has(r))) {
          addToChain(t);
          absorbSeed(t);
        }
      });
    }

    // Jika awalnya klik Stock supplier tanpa ref kode, cari Order/Renewal/Replace dengan email + produk sama (khusus Non-Netflix)
    if (STOCK_KATS.has(katTarget) && !isNetflix && seedEmails.size > 0 && seedCustKeys.size === 0) {
      allTxs.forEach(t => {
        const kl = String(t.kategori_transaksi || '').toLowerCase();
        if (!SUB_KATS.has(kl)) return;
        const tp = String(t.nama_produk || '').trim().toLowerCase();
        const te = String(t.email_akun || '').trim().toLowerCase();
        if (tp === prodLow && te && seedEmails.has(te)) {
          addToChain(t);
          absorbSeed(t);
        }
      });
    }

    // 2. Tarik semua transaksi customer (Order / Renewal / Replace / Refund Customer) dengan customer & produk sama
    if (seedCustKeys.size > 0 || seedNames.size > 0) {
      allTxs.forEach(t => {
        const kl = String(t.kategori_transaksi || '').toLowerCase();
        if (!SUB_KATS.has(kl)) return;
        if (prodLow && String(t.nama_produk || '').trim().toLowerCase() !== prodLow) return;
        const ck = normCustKey(t);
        const nm = String(t.nama_pihak || '').trim().toLowerCase();
        if ((ck && seedCustKeys.has(ck)) || (nm && seedNames.has(nm))) {
          addToChain(t);
          absorbSeed(t);
        }
      });
    }

    // 3. Untuk produk Non-Netflix (bukan Akun Induk Sendiri), sertakan Stock & Refund Supplier pada email + produk yang sama dalam rentang waktu rantai
    const subItems = Object.values(chainMap).filter(t => SUB_KATS.has(String(t.kategori_transaksi || '').toLowerCase()));
    if (!isNetflix && seedEmails.size > 0 && subItems.length > 0) {
      const dates = subItems.map(t => t.tanggal).filter(Boolean).sort();
      const minDate = dates.length ? addDaysISO(dates[0], -10) : '';
      const maxExp = subItems.map(t => t.tgl_expired || t.tanggal).filter(Boolean).sort().pop() || '';
      const maxDate = maxExp ? addDaysISO(maxExp, 14) : '';

      allTxs.forEach(t => {
        const kl = String(t.kategori_transaksi || '').toLowerCase();
        if (!STOCK_KATS.has(kl)) return;
        const tp = String(t.nama_produk || '').trim().toLowerCase();
        const te = String(t.email_akun || '').trim().toLowerCase();
        if (tp !== prodLow || !te || !seedEmails.has(te)) return;
        if (KookieApp.findOwnedMaster(t.nama_produk, t.email_akun)) return;
        if (minDate && t.tanggal && t.tanggal < minDate) return;
        if (maxDate && t.tanggal && t.tanggal > maxDate) return;
        addToChain(t);
      });
    }

    const sorted = Object.values(chainMap).sort(cmpChrono);
    return buildChainSummary(sorted, target, 'subscription');
  }

  function buildChainSummary(items, focusTx, mode) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let countOrder = 0, countStock = 0, countReplace = 0, countRenewal = 0, countRefundCust = 0, countRefundSupp = 0;
    let totalCustomerNet = 0;
    let totalModalNet = 0;

    let customerName = focusTx.nama_pihak || '-';
    let customerWa = KookieApp.cleanPhone(focusTx.no_wa);
    let produk = focusTx.nama_produk || '-';
    let latestSubTx = null;
    let latestExp = '';
    let latestStatus = 'Selesai';
    let latestSisaHari = null;

    // Lacak perpindahan akun untuk setiap langkah Replace
    let lastEmail = '';
    let lastProfile = '';
    const steps = items.map(t => {
      const kl = String(t.kategori_transaksi || '').toLowerCase();
      const nom = Number(t.nominal) || 0;
      let transition = null;

      if (kl === 'order') {
        countOrder++;
        totalCustomerNet += nom;
      } else if (kl === 'renewal') {
        countRenewal++;
        totalCustomerNet += nom;
      } else if (kl === 'replace') {
        countReplace++;
        if (lastEmail || lastProfile) {
          const fromTxt = `${lastEmail || '-'}${lastProfile && lastProfile !== '-' ? ' (' + lastProfile + ')' : ''}`;
          const toTxt = `${t.email_akun || '-'}${t.profile && t.profile !== '-' ? ' (' + t.profile + ')' : ''}`;
          if (fromTxt !== toTxt) transition = { from: fromTxt, to: toTxt };
        }
      } else if (kl === 'refund customer') {
        countRefundCust++;
        totalCustomerNet -= nom;
      } else if (kl === 'stock') {
        countStock++;
        totalModalNet += nom;
      } else if (kl === 'refund supplier') {
        countRefundSupp++;
        totalModalNet -= nom;
      }

      if (SUB_KATS.has(kl)) {
        if (t.nama_pihak) customerName = t.nama_pihak;
        if (t.no_wa) customerWa = KookieApp.cleanPhone(t.no_wa);
        if (t.nama_produk && t.nama_produk !== '-') produk = t.nama_produk;
        if (kl !== 'refund customer') {
          latestSubTx = t;
          if (t.email_akun) lastEmail = t.email_akun;
          if (t.profile && t.profile !== '-') lastProfile = t.profile;
        }
      }

      return { tx: t, kl, transition };
    });

    if (mode === 'subscription' && latestSubTx) {
      const lastItem = items[items.length - 1];
      const lastKl = String(lastItem.kategori_transaksi || '').toLowerCase();
      if (lastKl === 'refund customer') {
        latestStatus = 'Di-Refund';
      } else if (latestSubTx.tgl_expired) {
        latestExp = latestSubTx.tgl_expired;
        const dExp = new Date(latestExp + 'T00:00:00');
        if (!isNaN(dExp.getTime())) {
          latestSisaHari = Math.round((dExp.getTime() - today.getTime()) / 86400000);
          if (latestSisaHari > 3) latestStatus = 'Aktif';
          else if (latestSisaHari >= 0) latestStatus = 'Akan Kedaluwarsa';
          else latestStatus = 'Kedaluwarsa';
        }
      }
    }

    const labaEstimasi = totalCustomerNet - totalModalNet;
    return {
      mode,
      focusTx,
      steps,
      items,
      customerName,
      customerWa,
      produk,
      latestSubTx: latestSubTx || focusTx,
      latestExp,
      latestStatus,
      latestSisaHari,
      counts: { countOrder, countStock, countReplace, countRenewal, countRefundCust, countRefundSupp },
      totalCustomerNet,
      totalModalNet,
      labaEstimasi
    };
  }

  function getAllSubscriptionChains() {
    const allTxs = KookieApp.store.transaksi || [];
    const subTxs = allTxs.filter(t => SUB_KATS.has(String(t.kategori_transaksi || '').toLowerCase()));
    const visited = new Set();
    const chains = [];

    // Mulai dari transaksi paling baru agar setiap rantai dibangun sekali saja
    subTxs.forEach(t => {
      if (visited.has(String(t.id))) return;
      const chain = getChainForTx(t);
      if (!chain) return;
      chain.items.forEach(item => visited.add(String(item.id)));
      chains.push(chain);
    });

    // Urutkan: tanggal aktivitas terakhir paling baru di atas
    chains.sort((a, b) => {
      const la = a.items[a.items.length - 1];
      const lb = b.items[b.items.length - 1];
      return cmpChrono(lb, la);
    });
    return chains;
  }

  function stepMeta(kl) {
    if (kl === 'order') return { label: 'ORDER', cls: 'sage', icon: 'shopping-bag' };
    if (kl === 'renewal') return { label: 'RENEWAL', cls: 'teal', icon: 'refresh-cw' };
    if (kl === 'replace') return { label: 'REPLACE', cls: 'butter', icon: 'repeat' };
    if (kl === 'stock') return { label: 'STOCK', cls: 'terracotta', icon: 'package' };
    if (kl === 'refund customer' || kl === 'refund supplier') return { label: 'REFUND', cls: 'coral', icon: 'undo-2' };
    if (kl === 'settlement qris' || kl === 'pindah kantong jago' || kl === 'transfer antar kas') return { label: 'TRANSFER', cls: 'butter', icon: 'arrow-right-left' };
    return { label: kl.toUpperCase() || 'TRX', cls: 'maroon', icon: 'receipt-text' };
  }

  // ==================== 1. SLIDE-OVER DRAWER RUNDOWN ALUR ====================

  function openRundownDrawer(txIdOrObj) {
    const chain = getChainForTx(txIdOrObj);
    if (!chain) return;

    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;
    const focus = chain.focusTx;
    const latest = chain.latestSubTx || focus;
    const c = chain.counts;
    const isSubMode = chain.mode === 'subscription';
    const isNetflix = String(chain.produk || '').toUpperCase() === 'NETFLIX';
    const isOwnedOther = !isNetflix && Boolean(KookieApp.findOwnedMaster(chain.produk, latest.email_akun));

    const statusCls = chain.latestStatus === 'Aktif'
      ? 'sage'
      : (chain.latestStatus === 'Akan Kedaluwarsa' ? 'butter' : 'terracotta');
    const sisaTxt = chain.latestSisaHari !== null
      ? (chain.latestSisaHari >= 0 ? (chain.latestSisaHari === 0 ? 'Hari ini' : `Sisa ${chain.latestSisaHari}h`) : `Lewat ${Math.abs(chain.latestSisaHari)}h`)
      : '';

    const summaryPills = [];
    if (c.countOrder) summaryPills.push(`${c.countOrder} Order`);
    if (c.countStock) summaryPills.push(`${c.countStock} Stock`);
    if (c.countReplace) summaryPills.push(`${c.countReplace} Replace`);
    if (c.countRenewal) summaryPills.push(`${c.countRenewal} Renewal`);
    if (c.countRefundCust + c.countRefundSupp) summaryPills.push(`${c.countRefundCust + c.countRefundSupp} Refund`);

    const timelineHtml = chain.steps.map((st, idx) => {
      const t = st.tx;
      const meta = stepMeta(st.kl);
      const isFocused = Number(t.id) === Number(focus.id);
      const isIn = t.arus_kas === 'Masuk';
      const isPiutang = KookieApp.isPiutangMethod(t.metode_bayar);

      return `
        <div class="rd-step ${isFocused ? 'is-focus' : ''}" data-rd-txid="${t.id}">
          <div class="rd-rail">
            <div class="rd-dot ${meta.cls}">
              <i data-lucide="${meta.icon}"></i>
            </div>
            ${idx < chain.steps.length - 1 ? '<div class="rd-line"></div>' : ''}
          </div>
          <div class="rd-card">
            <div class="rd-card-top">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span class="badge-pill ${meta.cls === 'teal' ? 'sage' : (meta.cls === 'coral' ? 'terracotta' : meta.cls)}">${esc(meta.label)}</span>
                <strong style="font-size:0.82rem;">${esc(t.kode)}</strong>
                ${isFocused ? '<span class="badge-pill maroon">Dipilih</span>' : ''}
                ${isPiutang ? '<span class="badge-pill terracotta">Belum Bayar</span>' : ''}
              </div>
              <span class="muted" style="font-size:0.74rem;">${esc(t.tanggal || '-')}</span>
            </div>

            ${st.transition ? `
              <div class="rd-transition">
                <span class="sensitive-value">${esc(st.transition.from)}</span>
                <i data-lucide="arrow-right"></i>
                <strong class="sensitive-value">${esc(st.transition.to)}</strong>
              </div>
            ` : ''}

            <div class="rd-body">
              <div>
                ${st.kl === 'stock' || st.kl === 'refund supplier'
                  ? `<small class="muted">Supplier:</small> <b>${esc(t.nama_pihak || '-')}</b>`
                  : `<b>${esc(t.nama_produk || '-')}</b>${t.jenis_akun && t.jenis_akun !== '-' ? ` &bull; ${esc(t.jenis_akun)}` : ''}${t.durasi && t.durasi !== '-' ? ` &bull; ${esc(t.durasi)}` : ''}`}
              </div>
              ${t.email_akun ? `
                <div class="muted sensitive-value" style="font-size:0.74rem;">
                  Akun: <b>${esc(t.email_akun)}</b>${t.profile && t.profile !== '-' ? ` &bull; Profil: <b>${esc(t.profile)}</b>` : ''}${t.pin && t.pin !== '-' ? ` (PIN ${esc(t.pin)})` : ''}
                </div>
              ` : ''}
              <div class="rd-meta-row">
                <span>
                  <small class="muted">Metode:</small> ${esc(t.metode_bayar || '-')}
                  ${t.tgl_expired ? ` &bull; <small class="muted">Exp:</small> <b>${esc(t.tgl_expired)}</b>` : ''}
                </span>
                <span class="font-bold ${isIn ? 'text-sage' : 'text-terracotta'} sensitive-value">
                  ${isIn ? '+' : '-'}${fmt(t.nominal)}
                </span>
              </div>
              ${t.catatan ? `<div class="rd-note"><i data-lucide="sticky-note"></i> ${esc(t.catatan)}</div>` : ''}
            </div>

            <div class="rd-card-foot">
              <button type="button" class="btn-chip" data-rd-act="edit" data-txid="${t.id}"><i data-lucide="pencil"></i> Edit</button>
              ${isPiutang ? `<button type="button" class="btn-chip sage" data-rd-act="lunasi" data-txid="${t.id}"><i data-lucide="check-circle-2"></i> Lunasi</button>` : ''}
            </div>
          </div>
        </div>
      `;
    }).join('');

    const root = document.getElementById('drawerRoot') || document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="drawer-backdrop" id="rdBackdrop">
        <aside class="drawer-panel" role="dialog" aria-label="Rundown Alur Transaksi">
          <div class="drawer-head">
            <div>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span class="badge-pill maroon">${esc(chain.produk)}</span>
                ${isSubMode ? `<span class="badge-pill ${statusCls}">${esc(chain.latestStatus)}${sisaTxt ? ' • ' + esc(sisaTxt) : ''}</span>` : ''}
              </div>
              <h3 class="drawer-title">${esc(chain.customerName)}</h3>
              <p class="drawer-sub">
                ${chain.customerWa ? esc(chain.customerWa) + ' &bull; ' : ''}
                ${summaryPills.join(' &bull; ') || (chain.items.length + ' transaksi terhubung')}
              </p>
            </div>
            <button type="button" class="icon-btn" id="btnCloseRd" title="Tutup Rundown"><i data-lucide="x"></i></button>
          </div>

          ${isSubMode ? `
            <div class="rd-kpi-strip">
              <div class="rd-kpi">
                <span>Bayar Customer</span>
                <strong class="text-sage sensitive-value">${fmt(chain.totalCustomerNet)}</strong>
              </div>
              <div class="rd-kpi">
                <span>Modal Supplier</span>
                <strong class="text-terracotta sensitive-value">${c.countStock ? fmt(chain.totalModalNet) : (isNetflix || isOwnedOther ? 'Akun Induk' : 'Rp 0')}</strong>
              </div>
              <div class="rd-kpi">
                <span>${c.countStock ? 'Laba Bersih' : 'Total Langkah'}</span>
                <strong class="${c.countStock ? (chain.labaEstimasi >= 0 ? 'text-sage' : 'text-terracotta') : 'text-maroon'} sensitive-value">
                  ${c.countStock ? fmt(chain.labaEstimasi) : (chain.items.length + ' Tahap')}
                </strong>
              </div>
            </div>
          ` : ''}

          <div class="drawer-body" id="rdTimelineBody">
            <div class="rd-section-label">
              <i data-lucide="git-branch"></i>
              <span>Rundown Kronologis (${chain.steps.length} langkah)</span>
            </div>
            <div class="rd-timeline">
              ${timelineHtml}
            </div>
          </div>

          <div class="drawer-foot">
            ${isSubMode ? `
              <button type="button" class="btn-chip butter" id="btnRdReplace">
                <i data-lucide="repeat"></i><span>+ Replace</span>
              </button>
              <button type="button" class="btn-chip maroon" id="btnRdRenew">
                <i data-lucide="refresh-cw"></i><span>+ Renew</span>
              </button>
              ${(!isNetflix && !isOwnedOther) ? `
                <button type="button" class="btn-chip terracotta" id="btnRdStock">
                  <i data-lucide="package-plus"></i><span>+ Stok</span>
                </button>
              ` : ''}
              ${chain.customerWa ? `
                <a href="https://wa.me/${esc(chain.customerWa)}" target="_blank" rel="noopener" class="btn-chip sage">
                  <i data-lucide="message-circle"></i><span>WA</span>
                </a>
              ` : ''}
            ` : ''}
            <button type="button" class="btn-chip" id="btnRdCopy">
              <i data-lucide="copy"></i><span>Salin Rundown</span>
            </button>
          </div>
        </aside>
      </div>
    `;

    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnCloseRd').addEventListener('click', close);
    document.getElementById('rdBackdrop').addEventListener('click', (e) => {
      if (e.target.id === 'rdBackdrop') close();
    });

    const onEsc = (e) => {
      if (e.key === 'Escape') {
        close();
        document.removeEventListener('keydown', onEsc);
      }
    };
    document.addEventListener('keydown', onEsc);

    // Delegasi tombol Edit / Lunasi per kartu di dalam Rundown
    document.getElementById('rdTimelineBody').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-rd-act]');
      if (!btn) return;
      const txObj = (KookieApp.store.transaksi || []).find(x => Number(x.id) === Number(btn.dataset.txid));
      if (!txObj) return;
      close();
      if (btn.dataset.rdAct === 'edit' && window.KookieTx && window.KookieTx.openEdit) {
        window.KookieTx.openEdit(txObj);
      } else if (btn.dataset.rdAct === 'lunasi' && window.KookieTx && window.KookieTx.openLunasi) {
        window.KookieTx.openLunasi(txObj);
      }
    });

    const btnRep = document.getElementById('btnRdReplace');
    if (btnRep) {
      btnRep.addEventListener('click', () => {
        close();
        const oldRef = `${latest.email_akun || '-'}${latest.profile && latest.profile !== '-' ? ' (' + latest.profile + ')' : ''}`;
        window.KookieTx && window.KookieTx.openCreate({
          kategori_transaksi: 'Replace',
          nama_pihak: chain.customerName,
          no_wa: chain.customerWa,
          nama_produk: chain.produk,
          jenis_akun: latest.jenis_akun || 'Sharing Copper',
          durasi: latest.durasi && latest.durasi !== '-' ? latest.durasi : '1 Bulan',
          tgl_expired: latest.tgl_expired || '',
          nominal: 0,
          arus_kas: 'Keluar',
          metode_bayar: 'Bank Jago',
          catatan: `Ganti akun dari ${oldRef} [Ref: ${latest.kode}]`
        });
      });
    }

    const btnRnw = document.getElementById('btnRdRenew');
    if (btnRnw) {
      btnRnw.addEventListener('click', () => {
        close();
        window.KookieTx && window.KookieTx.openCreate({
          kategori_transaksi: 'Renewal',
          nama_pihak: chain.customerName,
          no_wa: chain.customerWa,
          nama_produk: chain.produk,
          jenis_akun: latest.jenis_akun || 'Sharing',
          durasi: latest.durasi && latest.durasi !== '-' ? latest.durasi : '1 Bulan',
          email_akun: latest.email_akun || '',
          password: latest.password || '',
          profile: latest.profile && latest.profile !== '-' ? latest.profile : '',
          pin: latest.pin && latest.pin !== '-' ? latest.pin : '',
          metode_bayar: 'QRIS Kookies Store (Transit)',
          catatan: `Renewal [Ref: ${latest.kode}]`
        });
      });
    }

    const btnStk = document.getElementById('btnRdStock');
    if (btnStk) {
      btnStk.addEventListener('click', () => {
        close();
        window.KookieTx && window.KookieTx.openCreate({
          kategori_transaksi: 'Stock',
          nama_produk: chain.produk,
          durasi: latest.durasi && latest.durasi !== '-' ? latest.durasi : '1 Bulan',
          email_akun: latest.email_akun || '',
          password: latest.password || '',
          metode_bayar: 'Jago - Kantong Kookies Store',
          catatan: `Stok untuk ${chain.customerName} [Ref: ${latest.kode}]`
        });
      });
    }

    document.getElementById('btnRdCopy').addEventListener('click', () => {
      const lines = [
        `*RUNDOWN ALUR — ${chain.customerName} (${chain.produk})*`,
        ...chain.steps.map((s, i) => {
          const t = s.tx;
          return `${i + 1}. [${t.tanggal}] ${t.kategori_transaksi} (${t.kode}) • ${KookieApp.formatRupiah(t.nominal)}${t.email_akun ? ' • ' + t.email_akun : ''}${t.profile && t.profile !== '-' ? ' (' + t.profile + ')' : ''}`;
        })
      ];
      navigator.clipboard.writeText(lines.join('\n'))
        .then(() => KookieApp.showToast('Ringkasan rundown berhasil disalin!'))
        .catch(() => KookieApp.showToast('Gagal menyalin rundown.'));
    });

    if (window.lucide) lucide.createIcons();
  }

  // ==================== 2. TAMPILAN MENU "ALUR & JEJAK (REPLACE & RENEWAL)" ====================

  function renderAlurListInto(hostEl, onBackToTable) {
    if (!hostEl) return;
    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;
    const dd = KookieApp.store.pengaturan.dropdowns || {};

    const allChains = getAllSubscriptionChains();
    const countChained = allChains.filter(ch => ch.items.length > 1).length;
    const countReplace = allChains.filter(ch => ch.counts.countReplace > 0).length;
    const countRenewal = allChains.filter(ch => ch.counts.countRenewal > 0).length;
    const countActive = allChains.filter(ch => ch.latestStatus === 'Aktif' || ch.latestStatus === 'Akan Kedaluwarsa').length;
    const countRefund = allChains.filter(ch => ch.counts.countRefundCust + ch.counts.countRefundSupp > 0).length;

    const q = String(flowState.search || '').trim().toLowerCase();
    const filtered = allChains.filter(ch => {
      if (flowState.filter === 'CHAINED' && ch.items.length <= 1) return false;
      if (flowState.filter === 'REPLACE' && ch.counts.countReplace === 0) return false;
      if (flowState.filter === 'RENEWAL' && ch.counts.countRenewal === 0) return false;
      if (flowState.filter === 'ACTIVE' && ch.latestStatus !== 'Aktif' && ch.latestStatus !== 'Akan Kedaluwarsa') return false;
      if (flowState.filter === 'REFUND' && (ch.counts.countRefundCust + ch.counts.countRefundSupp) === 0) return false;

      if (flowState.produk !== 'ALL' && String(ch.produk || '').toLowerCase() !== flowState.produk.toLowerCase()) return false;
      if (q) {
        const hay = (ch.customerName + ' ' + ch.customerWa + ' ' + ch.produk + ' ' + ch.items.map(x => `${x.kode} ${x.email_akun} ${x.profile} ${x.catatan}`).join(' ')).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / flowState.pageSize));
    if (flowState.page > totalPages) flowState.page = totalPages;
    const start = (flowState.page - 1) * flowState.pageSize;
    const pageChains = filtered.slice(start, start + flowState.pageSize);

    const prodOpts = `<option value="ALL">Semua Produk</option>` +
      (dd.produk || []).map(p => `<option value="${esc(p)}" ${flowState.produk === p ? 'selected' : ''}>${esc(p)}</option>`).join('');

    const pillBtn = (key, label, cnt) => `
      <button type="button" class="flow-pill ${flowState.filter === key ? 'active' : ''}" data-fl-filter="${key}">
        ${label} <span>${cnt}</span>
      </button>
    `;

    hostEl.innerHTML = `
      <div class="clay-card">
        <div class="section-head">
          <div>
            <h3 class="section-title">Alur &amp; Jejak Pelanggan (Order &rarr; Stock &rarr; Replace &rarr; Renewal)</h3>
            <p class="section-sub">Klik kartu atau tombol <b>Lihat Rundown</b> untuk membuka jejak lengkap &amp; tombol aksi cepat</p>
          </div>
          <span class="badge-pill maroon">${filtered.length.toLocaleString('id-ID')} rantai</span>
        </div>

        <div class="flow-pills-row">
          ${pillBtn('CHAINED', 'Berantai (>1 tahap)', countChained)}
          ${pillBtn('REPLACE', 'Pernah Replace', countReplace)}
          ${pillBtn('RENEWAL', 'Langganan Berulang', countRenewal)}
          ${pillBtn('ACTIVE', 'Sedang Aktif', countActive)}
          ${pillBtn('REFUND', 'Ada Refund', countRefund)}
          ${pillBtn('ALL', 'Semua Order', allChains.length)}
        </div>

        <div class="filter-bar">
          <div class="search-wrap">
            <i data-lucide="search"></i>
            <input id="flSearch" type="text" value="${esc(flowState.search)}" placeholder="Cari nama customer, WA, kode ORD/REP/RNW, email akun, atau profil..." />
          </div>
          <select id="flProd" class="clay-select">${prodOpts}</select>
        </div>

        <div class="flow-cards-list" id="flCardsList">
          ${pageChains.map(ch => {
            const latest = ch.latestSubTx || ch.items[ch.items.length - 1];
            const stCls = ch.latestStatus === 'Aktif' ? 'sage' : (ch.latestStatus === 'Akan Kedaluwarsa' ? 'butter' : 'terracotta');
            const trailHtml = ch.steps.slice(-6).map(s => {
              const m = stepMeta(s.kl);
              return `<span class="trail-node ${m.cls}" title="${esc(s.tx.tanggal)} • ${esc(s.tx.kode)}">${esc(m.label)} <small>${esc(s.tx.kode)}</small></span>`;
            }).join('<span class="trail-arrow">&rarr;</span>');

            return `
              <div class="flow-chain-card" data-fl-open="${latest.id}">
                <div class="flow-chain-top">
                  <div>
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                      <strong style="font-size:0.9rem;">${esc(ch.customerName)}</strong>
                      <span class="badge-pill maroon">${esc(ch.produk)}</span>
                      <span class="badge-pill ${stCls}">${esc(ch.latestStatus)}${ch.latestExp ? ' • ' + esc(ch.latestExp) : ''}</span>
                    </div>
                    <div class="muted" style="font-size:0.74rem;margin-top:2px;">
                      ${latest.email_akun ? `<span class="sensitive-value">${esc(latest.email_akun)}${latest.profile && latest.profile !== '-' ? ' (' + esc(latest.profile) + ')' : ''}</span> &bull; ` : ''}
                      Total bayar: <b class="text-sage sensitive-value">${fmt(ch.totalCustomerNet)}</b>
                      ${ch.counts.countStock ? ` &bull; Modal: <b class="text-terracotta sensitive-value">${fmt(ch.totalModalNet)}</b> &bull; Laba: <b class="sensitive-value">${fmt(ch.labaEstimasi)}</b>` : ''}
                    </div>
                  </div>
                  <button type="button" class="btn-chip maroon" data-fl-open="${latest.id}">
                    <i data-lucide="git-branch"></i><span>Lihat Rundown (${ch.items.length})</span>
                  </button>
                </div>

                <div class="flow-trail-strip">
                  ${ch.steps.length > 6 ? `<span class="muted" style="font-size:0.7rem;">+${ch.steps.length - 6} awal &rarr;</span>` : ''}
                  ${trailHtml}
                </div>
              </div>
            `;
          }).join('') || '<div class="empty-cell">Belum ada rantai transaksi yang cocok dengan filter ini.</div>'}
        </div>

        ${filtered.length > flowState.pageSize ? `
          <div class="pagination-bar">
            <span class="muted">Halaman <b>${flowState.page}</b> dari <b>${totalPages}</b> (Menampilkan ${pageChains.length} rantai)</span>
            <div class="controls-row">
              <button type="button" class="btn-pill" id="flPrev" ${flowState.page <= 1 ? 'disabled' : ''}>&larr; Sebelumnya</button>
              <button type="button" class="btn-pill" id="flNext" ${flowState.page >= totalPages ? 'disabled' : ''}>Berikutnya &rarr;</button>
            </div>
          </div>
        ` : ''}
      </div>
    `;

    hostEl.querySelectorAll('[data-fl-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        flowState.filter = btn.dataset.flFilter;
        flowState.page = 1;
        renderAlurListInto(hostEl, onBackToTable);
      });
    });

    const flProd = document.getElementById('flProd');
    if (flProd) {
      flProd.addEventListener('change', (e) => {
        flowState.produk = e.target.value;
        flowState.page = 1;
        renderAlurListInto(hostEl, onBackToTable);
      });
    }

    let tmr;
    const flSearch = document.getElementById('flSearch');
    if (flSearch) {
      flSearch.addEventListener('input', (e) => {
        clearTimeout(tmr);
        const val = e.target.value;
        tmr = setTimeout(() => {
          flowState.search = val;
          flowState.page = 1;
          if (typeof KookieApp.preserveFocusRender === 'function') {
            KookieApp.preserveFocusRender('flSearch', () => renderAlurListInto(hostEl, onBackToTable));
          } else {
            renderAlurListInto(hostEl, onBackToTable);
          }
        }, 220);
      });
    }

    const flPrev = document.getElementById('flPrev');
    const flNext = document.getElementById('flNext');
    if (flPrev) flPrev.addEventListener('click', () => { if (flowState.page > 1) { flowState.page--; renderAlurListInto(hostEl, onBackToTable); } });
    if (flNext) flNext.addEventListener('click', () => { if (flowState.page < totalPages) { flowState.page++; renderAlurListInto(hostEl, onBackToTable); } });

    const cardsList = document.getElementById('flCardsList');
    if (cardsList) {
      cardsList.addEventListener('click', (e) => {
        const trigger = e.target.closest('[data-fl-open]');
        if (!trigger) return;
        openRundownDrawer(Number(trigger.dataset.flOpen));
      });
    }

    if (window.lucide) lucide.createIcons();
  }

  window.KookieFlow = {
    getChainForTx,
    getAllSubscriptionChains,
    openRundownDrawer,
    renderAlurListInto,
    setFilter(f) {
      flowState.filter = f || 'CHAINED';
      flowState.page = 1;
    }
  };
})();
