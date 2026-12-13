/**
 * KOOKIE STORE HUB v4.6.0 — UNIFIED CROSS-FEATURE HUB (DD-MM-YYYY + GARANSI + 3 PILAR KAS) & RUNDOWN ALUR (O(N) INDEXED)
 * 1. Slide-Over Drawer Rundown Alur (Order -> Stock -> Replace -> Renewal -> Refund) + Aksi Langsung Lengkap
 * 2. Slide-Over Drawer Profil Kontak (Customer / Supplier) — bisa dibuka dari klik nama di mana saja
 * 3. Slide-Over Drawer Akun Induk (Netflix 5 Profil + Akun Sendiri) — bisa dibuka dari klik email di mana saja
 * 4. Global Command Palette (Ctrl+K / Cari Cepat) — cari lintas fitur & jalankan aksi cepat 1-klik
 * 5. Menu "Alur & Jejak" dengan Sort Profesional + Cache O(N) anti-lag
 */

(function () {
  const flowState = {
    filter: 'CHAINED', // 'CHAINED' | 'REPLACE' | 'RENEWAL' | 'ACTIVE' | 'REFUND' | 'ALL'
    produk: 'ALL',
    sortBy: 'latest_desc', // 'latest_desc' | 'steps_desc' | 'nominal_desc' | 'exp_asc' | 'nama_asc'
    search: '',
    page: 1,
    pageSize: 30
  };

  const SUB_KATS = new Set(['order', 'renewal', 'replace', 'refund customer']);
  const STOCK_KATS = new Set(['stock', 'refund supplier']);
  const PAIR_KATS = new Set(['settlement qris', 'pindah kantong jago', 'transfer antar kas']);
  const IGNORED_CRM_KATS = new Set([
    'settlement qris', 'pindah kantong jago', 'transfer antar kas',
    'titipan bca', 'arus luar bisnis', 'deposit customer', 'deposit supplier', 'operasional', 'jualan ibu intan', 'hutang ibu intan'
  ]);

  let _indexCache = { version: -1, data: null };
  let _chainsCache = { version: -1, list: null };
  let _drawerEscHandler = null;
  let _drawerStack = [];

  function clearDrawerEsc() {
    if (_drawerEscHandler) {
      document.removeEventListener('keydown', _drawerEscHandler);
      _drawerEscHandler = null;
    }
  }

  function closeDrawerAll() {
    clearDrawerEsc();
    _drawerStack = [];
    const root = document.getElementById('drawerRoot') || document.getElementById('modalRoot');
    if (root) root.innerHTML = '';
  }

  function bindDrawerShell(backdropId, closeBtnId, backBtnId) {
    clearDrawerEsc();
    const closeBtn = document.getElementById(closeBtnId);
    if (closeBtn) closeBtn.addEventListener('click', closeDrawerAll);

    const backdrop = document.getElementById(backdropId);
    if (backdrop) {
      backdrop.addEventListener('click', (e) => {
        if (e.target.id === backdropId) closeDrawerAll();
      });
    }

    const backBtn = backBtnId ? document.getElementById(backBtnId) : null;
    if (backBtn) {
      backBtn.addEventListener('click', () => {
        const prev = _drawerStack.pop();
        if (!prev) return closeDrawerAll();
        if (prev.type === 'rundown') openRundownDrawer(prev.arg, { fromBack: true });
        else if (prev.type === 'contact') openContactDrawer(prev.arg, { fromBack: true });
        else if (prev.type === 'master') openMasterDrawer(prev.produk, prev.email, { fromBack: true });
      });
    }

    _drawerEscHandler = (e) => {
      if (e.key === 'Escape') closeDrawerAll();
    };
    document.addEventListener('keydown', _drawerEscHandler);
  }

  function pushDrawerHistory(currentEntry, opts) {
    if (opts && opts.fromBack) return;
    if (opts && opts.prevEntry) {
      _drawerStack.push(opts.prevEntry);
      if (_drawerStack.length > 8) _drawerStack.shift();
    } else if (!opts || !opts.keepStack) {
      _drawerStack = [];
    }
  }

  function extractRefCodes(catatan) {
    const s = String(catatan || '');
    const matches = s.match(/\b(?:ORD|STK|REP|RNW|RFC|RFS|DPC|DPS|NSK|IBU|HIB|STL|JGO|TRF|OPS|BCA|NON)-\d+(?:-[A-Z0-9]+)?\b/gi);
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

  // ==================== INDEX O(N) CACHED ====================

  function getTxIndex() {
    const ver = (KookieApp.state && KookieApp.state.dataVersion) || 0;
    if (_indexCache.version === ver && _indexCache.data) return _indexCache.data;

    const allTxs = KookieApp.store.transaksi || [];
    const byId = {};
    const byCode = {};
    const referencedBy = {}; // targetCode -> [tx...]
    const subByCustProd = {}; // (wa:xxx|prod) & (nm:xxx|prod) -> [tx...]
    const subByEmailProd = {}; // (email|prod) -> [tx...]
    const stockByEmailProd = {}; // (email|prod) -> [tx...]

    allTxs.forEach(t => {
      if (t.id != null) byId[String(t.id)] = t;
      const code = String(t.kode || '').trim().toUpperCase();
      if (code) byCode[code] = t;

      const refs = extractRefCodes(t.catatan);
      refs.forEach(r => {
        if (!referencedBy[r]) referencedBy[r] = [];
        referencedBy[r].push(t);
      });

      const kl = String(t.kategori_transaksi || '').toLowerCase();
      const pr = String(t.nama_produk || '').trim().toLowerCase();
      const em = String(t.email_akun || '').trim().toLowerCase();

      if (SUB_KATS.has(kl)) {
        const wa = KookieApp.cleanPhone(t.no_wa);
        const nm = String(t.nama_pihak || '').trim().toLowerCase();
        if (wa) {
          const k = `wa:${wa}|${pr}`;
          if (!subByCustProd[k]) subByCustProd[k] = [];
          subByCustProd[k].push(t);
        }
        if (nm) {
          const k = `nm:${nm}|${pr}`;
          if (!subByCustProd[k]) subByCustProd[k] = [];
          subByCustProd[k].push(t);
        }
        if (em) {
          const k = `${em}|${pr}`;
          if (!subByEmailProd[k]) subByEmailProd[k] = [];
          subByEmailProd[k].push(t);
        }
      } else if (STOCK_KATS.has(kl) && em) {
        const k = `${em}|${pr}`;
        if (!stockByEmailProd[k]) stockByEmailProd[k] = [];
        stockByEmailProd[k].push(t);
      }
    });

    _indexCache = {
      version: ver,
      data: { allTxs, byId, byCode, referencedBy, subByCustProd, subByEmailProd, stockByEmailProd }
    };
    return _indexCache.data;
  }

  function getChainForTx(txOrId) {
    const idx = getTxIndex();
    const target = typeof txOrId === 'object' && txOrId !== null
      ? txOrId
      : idx.byId[String(txOrId)];
    if (!target) return null;

    const katTarget = String(target.kategori_transaksi || '').toLowerCase();

    // Kasus A: Transaksi pasangan internal (Settlement QRIS, Pindah Kantong Jago, Transfer Antar Kas)
    if (PAIR_KATS.has(katTarget)) {
      const basePrefix = String(target.kode || '').replace(/-(?:A1|A2|B1|B2|OUT|IN)$/i, '').toLowerCase();
      const siblings = idx.allTxs.filter(t => {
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

    // Kasus B: Kuliner Ibu / Operasional / Titipan BCA
    if (!SUB_KATS.has(katTarget) && !STOCK_KATS.has(katTarget)) {
      const related = idx.allTxs.filter(t => {
        if (Number(t.id) === Number(target.id)) return true;
        return String(t.kategori_transaksi || '').toLowerCase() === katTarget &&
          String(t.tanggal || '') === String(target.tanggal || '');
      }).sort(cmpChrono);
      return buildChainSummary(related, target, 'general');
    }

    // Kasus C: Rantai Langganan O(1) lookup via index
    const prodLow = String(target.nama_produk || '').trim().toLowerCase();
    const isNetflix = prodLow === 'netflix';
    const chainMap = {};
    const queue = [];
    const seenCustKeys = new Set();
    const seedEmails = new Set();

    const enqueue = (t) => {
      if (!t || t.id == null) return;
      const idStr = String(t.id);
      if (chainMap[idStr]) return;
      chainMap[idStr] = t;
      queue.push(t);
    };
    enqueue(target);

    while (queue.length > 0) {
      const cur = queue.shift();
      const curCode = String(cur.kode || '').trim().toUpperCase();
      const curKl = String(cur.kategori_transaksi || '').toLowerCase();
      const curEm = String(cur.email_akun || '').trim().toLowerCase();
      if (curEm) seedEmails.add(curEm);

      // 1. Ikuti referensi maju (catatan cur -> kode lain)
      extractRefCodes(cur.catatan).forEach(code => {
        if (idx.byCode[code]) enqueue(idx.byCode[code]);
      });

      // 2. Ikuti referensi mundur (transaksi lain yang mereferensikan curCode)
      if (curCode && idx.referencedBy[curCode]) {
        idx.referencedBy[curCode].forEach(enqueue);
      }

      // 3. Jika SUB_KATS -> tarik semua SUB_KATS untuk customer (WA / Nama) & produk sama
      if (SUB_KATS.has(curKl)) {
        const wa = KookieApp.cleanPhone(cur.no_wa);
        const nm = String(cur.nama_pihak || '').trim().toLowerCase();
        if (wa) {
          const k = `wa:${wa}|${prodLow}`;
          if (!seenCustKeys.has(k)) {
            seenCustKeys.add(k);
            (idx.subByCustProd[k] || []).forEach(enqueue);
          }
        }
        if (nm) {
          const k = `nm:${nm}|${prodLow}`;
          if (!seenCustKeys.has(k)) {
            seenCustKeys.add(k);
            (idx.subByCustProd[k] || []).forEach(enqueue);
          }
        }
      } else if (STOCK_KATS.has(curKl) && !isNetflix && curEm && seenCustKeys.size === 0) {
        // Jika awalnya klik Stock supplier tanpa ref kode
        (idx.subByEmailProd[`${curEm}|${prodLow}`] || []).forEach(enqueue);
      }
    }

    // 4. Tarik Stock & Refund Supplier terkait (produk Non-Netflix & bukan Akun Sendiri)
    const subItems = Object.values(chainMap).filter(t => SUB_KATS.has(String(t.kategori_transaksi || '').toLowerCase()));
    if (!isNetflix && seedEmails.size > 0 && subItems.length > 0) {
      const dates = subItems.map(t => t.tanggal).filter(Boolean).sort();
      const minDate = dates.length ? addDaysISO(dates[0], -10) : '';
      const maxExp = subItems.map(t => t.tgl_expired || t.tanggal).filter(Boolean).sort().pop() || '';
      const maxDate = maxExp ? addDaysISO(maxExp, 14) : '';

      seedEmails.forEach(em => {
        const stocks = idx.stockByEmailProd[`${em}|${prodLow}`] || [];
        stocks.forEach(st => {
          if (minDate && st.tanggal && st.tanggal < minDate) return;
          if (maxDate && st.tanggal && st.tanggal > maxDate) return;
          chainMap[String(st.id)] = st;
        });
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
      } else if (kl === 'operasional') {
        totalModalNet += nom;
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

    const lastActivityDate = items.length ? String(items[items.length - 1].tanggal || '') : '';
    const lastActivityId = items.length ? Number(items[items.length - 1].id) : 0;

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
      lastActivityDate,
      lastActivityId,
      counts: { countOrder, countStock, countReplace, countRenewal, countRefundCust, countRefundSupp },
      totalCustomerNet,
      totalModalNet,
      labaEstimasi: totalCustomerNet - totalModalNet
    };
  }

  function getAllSubscriptionChains() {
    const ver = (KookieApp.state && KookieApp.state.dataVersion) || 0;
    if (_chainsCache.version === ver && _chainsCache.list) return _chainsCache.list;

    const allTxs = KookieApp.store.transaksi || [];
    const subTxs = allTxs.filter(t => SUB_KATS.has(String(t.kategori_transaksi || '').toLowerCase()));
    const visited = new Set();
    const chains = [];

    subTxs.forEach(t => {
      if (visited.has(String(t.id))) return;
      const chain = getChainForTx(t);
      if (!chain) return;
      chain.items.forEach(item => visited.add(String(item.id)));
      chains.push(chain);
    });

    chains.sort((a, b) => {
      const c = b.lastActivityDate.localeCompare(a.lastActivityDate);
      return c !== 0 ? c : (b.lastActivityId - a.lastActivityId);
    });

    _chainsCache = { version: ver, list: chains };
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

  // ==================== 1. DRAWER RUNDOWN ALUR (CROSS-LINKED) ====================

  function openRundownDrawer(txIdOrObj, opts = {}) {
    const chain = getChainForTx(txIdOrObj);
    if (!chain) return;

    const currentEntry = { type: 'rundown', arg: Number(chain.focusTx.id) };
    pushDrawerHistory(currentEntry, opts);

    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;
    const focus = chain.focusTx;
    const latest = chain.latestSubTx || focus;
    const c = chain.counts;
    const isSubMode = chain.mode === 'subscription';
    const isNetflix = String(chain.produk || '').toUpperCase() === 'NETFLIX';
    const ownedMaster = latest.email_akun ? KookieApp.findOwnedMaster(chain.produk, latest.email_akun) : null;
    const isOwnedOther = !isNetflix && Boolean(ownedMaster);
    const hasPiutang = chain.items.some(x => KookieApp.isPiutangMethod(x.metode_bayar));
    const unpaidTx = hasPiutang ? chain.items.find(x => KookieApp.isPiutangMethod(x.metode_bayar)) : null;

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
      const stepMaster = t.email_akun ? KookieApp.findOwnedMaster(t.nama_produk, t.email_akun) : null;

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
              <span class="muted" style="font-size:0.74rem;">${esc(KookieApp.formatDateID(t.tanggal))}</span>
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
                  ? `<small class="muted">Supplier:</small> <button type="button" class="entity-link" data-open-contact="${esc(t.nama_pihak || '')}" data-contact-wa="${esc(t.no_wa || '')}">${esc(t.nama_pihak || '-')}</button>`
                  : `<b>${esc(t.nama_produk || '-')}</b>${t.jenis_akun && t.jenis_akun !== '-' ? ` &bull; ${esc(t.jenis_akun)}` : ''}${t.durasi && t.durasi !== '-' ? ` &bull; ${esc(t.durasi)}` : ''}`}
              </div>
              ${t.email_akun ? `
                <div class="muted sensitive-value" style="font-size:0.74rem;">
                  Akun: ${stepMaster
                    ? `<button type="button" class="entity-link" data-open-master-prod="${esc(t.nama_produk)}" data-open-master-email="${esc(t.email_akun)}">${esc(t.email_akun)}</button>`
                    : `<b>${esc(t.email_akun)}</b>`}${t.profile && t.profile !== '-' ? ` &bull; Profil: <b>${esc(t.profile)}</b>` : ''}${t.pin && t.pin !== '-' ? ` (PIN ${esc(t.pin)})` : ''}
                </div>
              ` : ''}
              <div class="rd-meta-row">
                <span>
                  <small class="muted">Metode:</small> ${esc(t.metode_bayar || '-')}
                  ${t.tgl_expired ? ` &bull; <small class="muted">Exp:</small> <b>${esc(KookieApp.formatDateID(t.tgl_expired))}</b>` : ''}
                </span>
                <span class="font-bold ${isIn ? 'text-sage' : 'text-terracotta'} sensitive-value">
                  ${isIn ? '+' : '-'}${fmt(t.nominal)}
                </span>
              </div>
              ${t.catatan ? `<div class="rd-note"><i data-lucide="sticky-note"></i> ${esc(t.catatan)}</div>` : ''}
            </div>

            <div class="rd-card-foot">
              ${SUB_KATS.has(st.kl) && st.kl !== 'refund customer' ? `<button type="button" class="btn-chip sage" data-rd-act="wa" data-txid="${t.id}"><i data-lucide="copy"></i> WA</button>` : ''}
              <button type="button" class="btn-chip" data-rd-act="edit" data-txid="${t.id}"><i data-lucide="pencil"></i> Edit</button>
              <button type="button" class="btn-chip terracotta" data-rd-act="delete" data-txid="${t.id}" title="Hapus Transaksi"><i data-lucide="trash-2"></i> Hapus</button>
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
                ${_drawerStack.length ? `<button type="button" class="btn-chip" id="btnBackRd"><i data-lucide="arrow-left"></i> Kembali</button>` : ''}
                <span class="badge-pill maroon">${esc(chain.produk)}</span>
                ${isSubMode ? `<span class="badge-pill ${statusCls}">${esc(chain.latestStatus)}${sisaTxt ? ' • ' + esc(sisaTxt) : ''}</span>` : ''}
                ${(() => {
                  const prLow = String(chain.produk || '').toLowerCase();
                  if (prLow.includes('youtube') && latest.email_akun) {
                    const yti = KookieApp.getYoutubeEmailFamilyInfo(latest.email_akun);
                    return `<span class="badge-pill ${yti.limitReached ? 'terracotta' : 'sage'}">${yti.limitReached ? '⚠ YT Limit Family 2/2 (Wajib Email Baru)' : 'YT Family 1/2'}</span>`;
                  }
                  const badges = [];
                  if (prLow.includes('canva') && c.countReplace > 0) {
                    badges.push(`<span class="badge-pill ${c.countReplace >= 3 ? 'terracotta' : 'butter'}">${c.countReplace >= 3 ? '⚠ Back Free ' + c.countReplace + '×' : 'Re-invite ' + c.countReplace + '×'}</span>`);
                  }
                  const wiTop = KookieApp.getWarrantyInfo(latest);
                  if (wiTop.applicable && !wiTop.isWaived) {
                    badges.push(`<span class="badge-pill ${wiTop.isDone ? 'sage' : 'butter'}">${wiTop.isDone ? '✓ SS Login OK' : '⚠ Belum SS Login'}</span>`);
                  }
                  return badges.join(' ');
                })()}
              </div>
              <h3 class="drawer-title">
                <button type="button" class="drawer-title-link" id="btnRdOpenContact" title="Lihat Profil & Semua Transaksi Kontak Ini">
                  ${esc(chain.customerName)} <i data-lucide="external-link"></i>
                </button>
              </h3>
              <p class="drawer-sub">
                ${chain.customerWa ? esc(chain.customerWa) + ' &bull; ' : ''}
                ${summaryPills.join(' &bull; ') || (chain.items.length + ' transaksi terhubung')}
                ${ownedMaster ? ` &bull; <button type="button" class="entity-link" id="btnRdOpenMaster" style="font-size:0.74rem;">Buka Induk (${esc(latest.email_akun)})</button>` : ''}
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
            ${(() => {
              const wi = isSubMode ? KookieApp.getWarrantyInfo(latest) : { applicable: false };
              if (!wi.applicable) return '';
              const waSsLink = chain.customerWa
                ? `https://wa.me/${esc(chain.customerWa)}?text=${encodeURIComponent(KookieApp.buildRequestSsWaText(latest))}`
                : '';
              return `
                <div class="warranty-check-bar ${wi.isDone ? 'is-done' : (wi.isWaived ? 'is-waived' : 'is-pending')}">
                  <div class="wc-top">
                    <div>
                      <strong><i data-lucide="${wi.isDone ? 'shield-check' : (wi.isWaived ? 'shield' : 'shield-alert')}"></i> Syarat Garansi (SS Login):</strong>
                      <span>${wi.isDone ? `Sudah diterima${wi.checkedAt ? ' (' + esc(KookieApp.formatDateID(wi.checkedAt)) + ')' : ''} — Garansi aktif` : (wi.isWaived ? 'Tanpa syarat SS (bebas)' : 'Belum ada bukti SS Login — garansi supplier bisa tidak aktif!')}</span>
                    </div>
                  </div>
                  <div class="wc-actions">
                    <button type="button" class="btn-chip ${wi.isDone ? 'sage' : ''}" data-rd-ss="done"><i data-lucide="check"></i> Sudah SS</button>
                    <button type="button" class="btn-chip ${wi.isPending ? 'butter' : ''}" data-rd-ss="pending"><i data-lucide="clock"></i> Belum SS</button>
                    <button type="button" class="btn-chip" data-rd-ss="waived">Tanpa Syarat</button>
                    ${waSsLink && wi.isPending ? `<a href="${waSsLink}" target="_blank" rel="noopener" class="btn-chip sage"><i data-lucide="message-circle"></i> Minta SS via WA</a>` : ''}
                  </div>
                </div>
              `;
            })()}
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
              ${unpaidTx ? `<button type="button" class="btn-chip sage" id="btnRdLunasi"><i data-lucide="check-circle-2"></i><span>Lunasi</span></button>` : ''}
              <button type="button" class="btn-chip butter" id="btnRdReplace"><i data-lucide="repeat"></i><span>+ Replace</span></button>
              <button type="button" class="btn-chip maroon" id="btnRdRenew"><i data-lucide="refresh-cw"></i><span>+ Renew</span></button>
              ${(isNetflix && ownedMaster && latest.profile && latest.profile !== '-') ? `<button type="button" class="btn-chip terracotta" id="btnRdQuickPin"><i data-lucide="key-round"></i><span>Ganti PIN</span></button>` : ''}
              ${!isNetflix ? `<button type="button" class="btn-chip terracotta" id="btnRdStock" title="${isOwnedOther ? 'Catat Stok / Perpanjang Akun Induk' : 'Catat Belanja Stok Supplier'}"><i data-lucide="package-plus"></i><span>+ Stok</span></button>` : ''}
              <button type="button" class="btn-chip terracotta" id="btnRdRefund"><i data-lucide="undo-2"></i><span>Refund</span></button>
              ${chain.customerWa ? `<a href="https://wa.me/${esc(chain.customerWa)}" target="_blank" rel="noopener" class="btn-chip sage"><i data-lucide="message-circle"></i><span>WA</span></a>` : ''}
            ` : ''}
            <button type="button" class="btn-chip" id="btnRdCopy"><i data-lucide="copy"></i><span>Salin Rundown</span></button>
          </div>
        </aside>
      </div>
    `;

    bindDrawerShell('rdBackdrop', 'btnCloseRd', 'btnBackRd');

    const btnOpenContact = document.getElementById('btnRdOpenContact');
    if (btnOpenContact) {
      btnOpenContact.addEventListener('click', () => {
        openContactDrawer({ nama: chain.customerName, no_wa: chain.customerWa }, { prevEntry: currentEntry });
      });
    }

    const btnOpenMaster = document.getElementById('btnRdOpenMaster');
    if (btnOpenMaster) {
      btnOpenMaster.addEventListener('click', () => {
        openMasterDrawer(chain.produk, latest.email_akun, { prevEntry: currentEntry });
      });
    }

    document.getElementById('rdTimelineBody').addEventListener('click', async (e) => {
      const ssSetBtn = e.target.closest('[data-rd-ss]');
      if (ssSetBtn) {
        const nextSt = ssSetBtn.dataset.rdSs;
        try {
          await KookieApp.setWarrantyStatus(latest.id, nextSt);
          KookieApp.showToast(
            nextSt === 'done'
              ? 'Syarat Garansi (SS Login) ditandai SUDAH OK ✓'
              : (nextSt === 'waived' ? 'Ditandai Tanpa Syarat SS.' : 'Status dikembalikan ke Belum SS Login.')
          );
          openRundownDrawer(focusTx, { skipHistory: true });
        } catch (err) {
          KookieApp.showToast('Gagal menyimpan status garansi: ' + err.message);
        }
        return;
      }
      const contactBtn = e.target.closest('[data-open-contact]');
      if (contactBtn) {
        openContactDrawer({ nama: contactBtn.dataset.openContact, no_wa: contactBtn.dataset.contactWa || '' }, { prevEntry: currentEntry });
        return;
      }
      const masterBtn = e.target.closest('[data-open-master-email]');
      if (masterBtn) {
        openMasterDrawer(masterBtn.dataset.openMasterProd, masterBtn.dataset.openMasterEmail, { prevEntry: currentEntry });
        return;
      }
      const btn = e.target.closest('button[data-rd-act]');
      if (!btn) return;
      const txObj = (KookieApp.store.transaksi || []).find(x => Number(x.id) === Number(btn.dataset.txid));
      if (!txObj) return;
      if (btn.dataset.rdAct === 'wa' && window.KookieTx && window.KookieTx.copyFormatWA) {
        window.KookieTx.copyFormatWA(txObj);
        return;
      }
      closeDrawerAll();
      if (btn.dataset.rdAct === 'edit' && window.KookieTx && window.KookieTx.openEdit) {
        window.KookieTx.openEdit(txObj);
      } else if (btn.dataset.rdAct === 'delete' && window.KookieTx && window.KookieTx.deleteTx) {
        window.KookieTx.deleteTx(txObj);
      } else if (btn.dataset.rdAct === 'lunasi' && window.KookieTx && window.KookieTx.openLunasi) {
        window.KookieTx.openLunasi(txObj);
      }
    });

    const btnLunasi = document.getElementById('btnRdLunasi');
    if (btnLunasi && unpaidTx) {
      btnLunasi.addEventListener('click', () => {
        closeDrawerAll();
        window.KookieTx && window.KookieTx.openLunasi(unpaidTx);
      });
    }

    const btnPin = document.getElementById('btnRdQuickPin');
    if (btnPin) {
      btnPin.addEventListener('click', () => {
        closeDrawerAll();
        window.KookieMonitor && window.KookieMonitor.openQuickPin(latest.email_akun, latest.profile);
      });
    }

    const btnRep = document.getElementById('btnRdReplace');
    if (btnRep) {
      btnRep.addEventListener('click', () => {
        closeDrawerAll();
        const oldRef = `${latest.email_akun || '-'}${latest.profile && latest.profile !== '-' ? ' (' + latest.profile + ')' : ''}`;
        const prLow = String(chain.produk || '').toLowerCase();
        const yti = (prLow.includes('youtube') && latest.email_akun) ? KookieApp.getYoutubeEmailFamilyInfo(latest.email_akun) : null;
        window.KookieTx && window.KookieTx.openCreate({
          kategori_transaksi: 'Replace',
          nama_pihak: chain.customerName,
          no_wa: chain.customerWa,
          nama_produk: chain.produk,
          jenis_akun: latest.jenis_akun || 'Sharing Copper',
          durasi: latest.durasi && latest.durasi !== '-' ? latest.durasi : '1 Bulan',
          email_akun: isNetflix ? '' : (latest.email_akun || ''),
          sourceEmail: latest.email_akun || '',
          ytLimitReached: Boolean(yti && yti.limitReached),
          tgl_expired: latest.tgl_expired || '',
          nominal: 0,
          arus_kas: 'Keluar',
          metode_bayar: 'Bank Jago',
          catatan: prLow.includes('canva')
            ? `Re-invite Canva #${c.countReplace + 1} (back free) [Ref: ${latest.kode}]`
            : (yti && yti.limitReached
                ? `Ganti akun Google baru (limit family 2/2 dari ${latest.email_akun || '-'}) [Ref: ${latest.kode}]`
                : `Ganti akun dari ${oldRef} [Ref: ${latest.kode}]`)
        });
      });
    }

    const btnRnw = document.getElementById('btnRdRenew');
    if (btnRnw) {
      btnRnw.addEventListener('click', () => {
        closeDrawerAll();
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
        closeDrawerAll();
        const mItem = (ownedMaster && ownedMaster.item) ? ownedMaster.item : null;
        const anchor = mItem && mItem.tgl_exp_induk ? mItem.tgl_exp_induk : '';
        const durDef = isOwnedOther ? '1 Bulan' : (latest.durasi && latest.durasi !== '-' ? latest.durasi : '1 Bulan');
        const prefillObj = {
          kategori_transaksi: 'Stock',
          nama_produk: chain.produk,
          durasi: durDef,
          email_akun: latest.email_akun || '',
          password: isOwnedOther ? '' : (latest.password || ''),
          metode_bayar: 'Jago - Kantong Kookies Store',
          catatan: isOwnedOther
            ? `Perpanjang akun sendiri ${chain.produk} ${latest.email_akun || ''} [Ref: ${latest.kode}]`
            : `Stok untuk ${chain.customerName} [Ref: ${latest.kode}]`
        };
        if (mItem) {
          prefillObj.nama_pihak = `${chain.produk} Induk (Perpanjangan)`;
          if (Number(mItem.modal_siklus) > 0) prefillObj.nominal = Number(mItem.modal_siklus);
          if (anchor) {
            prefillObj.anchorMulai = anchor;
            prefillObj.tgl_expired = KookieApp.calcExpiredDate(anchor, durDef);
          }
        }
        window.KookieTx && window.KookieTx.openCreate(prefillObj);
      });
    }

    const btnRef = document.getElementById('btnRdRefund');
    if (btnRef) {
      btnRef.addEventListener('click', () => {
        closeDrawerAll();
        window.KookieTx && window.KookieTx.openCreate({
          kategori_transaksi: 'Refund Customer',
          nama_pihak: chain.customerName,
          no_wa: chain.customerWa,
          nama_produk: chain.produk,
          email_akun: latest.email_akun || '',
          nominal: Number(latest.nominal) || 0,
          arus_kas: 'Keluar',
          metode_bayar: 'Bank Jago',
          catatan: `Refund${latest.profile && latest.profile !== '-' ? ' (' + latest.profile + ')' : ''} [Ref: ${latest.kode}]`
        });
      });
    }

    document.getElementById('btnRdCopy').addEventListener('click', () => {
      const lines = [
        `*RUNDOWN ALUR — ${chain.customerName} (${chain.produk})*`,
        ...chain.steps.map((s, i) => {
          const t = s.tx;
          return `${i + 1}. [${KookieApp.formatDateID(t.tanggal)}] ${t.kategori_transaksi} (${t.kode}) • ${KookieApp.formatRupiah(t.nominal)}${t.email_akun ? ' • ' + t.email_akun : ''}${t.profile && t.profile !== '-' ? ' (' + t.profile + ')' : ''}`;
        })
      ];
      navigator.clipboard.writeText(lines.join('\n'))
        .then(() => KookieApp.showToast('Ringkasan rundown berhasil disalin!'))
        .catch(() => KookieApp.showToast('Gagal menyalin rundown.'));
    });

    if (window.lucide) lucide.createIcons();
  }

  // ==================== 2. DRAWER PROFIL KONTAK (KLIK NAMA DI MANA SAJA) ====================

  function openContactDrawer(identifier, opts = {}) {
    if (!identifier) return;
    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;
    const kontakList = KookieApp.store.kontak || [];
    const allTxs = KookieApp.store.transaksi || [];

    let targetName = '';
    let targetWa = '';
    let kontakRec = null;

    if (typeof identifier === 'object') {
      if (identifier.id != null) {
        kontakRec = kontakList.find(k => Number(k.id) === Number(identifier.id)) || null;
      }
      targetName = String((kontakRec && kontakRec.nama) || identifier.nama || '').trim();
      targetWa = KookieApp.cleanPhone((kontakRec && kontakRec.no_wa) || identifier.no_wa || '');
    } else {
      targetName = String(identifier).trim();
    }

    if (!kontakRec) {
      kontakRec = kontakList.find(k =>
        (targetWa && KookieApp.cleanPhone(k.no_wa) === targetWa) ||
        (targetName && String(k.nama || '').trim().toLowerCase() === targetName.toLowerCase())
      ) || null;
      if (kontakRec) {
        targetName = kontakRec.nama;
        targetWa = KookieApp.cleanPhone(kontakRec.no_wa) || targetWa;
      }
    }

    if (!targetName && !targetWa) return;
    const currentEntry = { type: 'contact', arg: { id: kontakRec ? kontakRec.id : null, nama: targetName, no_wa: targetWa } };
    pushDrawerHistory(currentEntry, opts);

    const nameLow = targetName.toLowerCase();
    const myTxs = allTxs.filter(t => {
      const tWa = KookieApp.cleanPhone(t.no_wa);
      const tNm = String(t.nama_pihak || '').trim().toLowerCase();
      if (targetWa && tWa && tWa === targetWa) return true;
      return Boolean(nameLow && tNm === nameLow);
    });

    let totalNominal = 0;
    let totalTrx = 0;
    myTxs.forEach(t => {
      const kl = String(t.kategori_transaksi || '').toLowerCase();
      if (IGNORED_CRM_KATS.has(kl)) return;
      const nom = Number(t.nominal) || 0;
      if (kl === 'refund customer' || kl === 'refund supplier') totalNominal -= nom;
      else if (kl !== 'replace') {
        totalNominal += nom;
        if (!KookieApp.isSecondProfileTx(t)) totalTrx++;
      }
    });
    totalNominal = Math.max(0, totalNominal);

    const allSlots = KookieApp.getLatestAccountSlots();
    const myActiveSlots = allSlots.filter(s => {
      if (s.status === 'Kedaluwarsa') return false;
      const sWa = KookieApp.cleanPhone(s.no_wa);
      const sNm = String(s.nama_pihak || '').trim().toLowerCase();
      return (targetWa && sWa && sWa === targetWa) || (nameLow && sNm === nameLow);
    });

    const tipe = (kontakRec && kontakRec.tipe) || (myTxs.some(t => String(t.kategori_transaksi || '').toLowerCase() === 'stock') ? 'Supplier' : 'Customer');
    const tierInfo = tipe === 'Customer' ? KookieApp.getCustomerTier(totalTrx, totalNominal) : null;
    const tipeCls = tipe === 'Customer' ? 'sage' : (tipe === 'Supplier' ? 'maroon' : 'butter');

    const root = document.getElementById('drawerRoot') || document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="drawer-backdrop" id="cnBackdrop">
        <aside class="drawer-panel" role="dialog" aria-label="Profil Kontak">
          <div class="drawer-head">
            <div>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                ${_drawerStack.length ? `<button type="button" class="btn-chip" id="btnBackCn"><i data-lucide="arrow-left"></i> Kembali</button>` : ''}
                <span class="badge-pill ${tipeCls}">${esc(tipe)}</span>
                ${tierInfo ? `<span class="badge-pill ${esc(tierInfo.cls)}" title="${esc(tierInfo.nextHint)}">${esc(tierInfo.label)}</span>` : ''}
                ${(() => {
                  const depBal = KookieApp.getPartyDepositBalance(tipe === 'Supplier' ? 'supplier' : 'customer', targetName, targetWa);
                  if (depBal > 0) return `<span class="badge-pill sage sensitive-value">Deposit: ${fmt(depBal)}</span>`;
                  return '';
                })()}
              </div>
              <h3 class="drawer-title">${esc(targetName || targetWa)}</h3>
              <p class="drawer-sub">
                ${targetWa ? esc(targetWa) : 'Nomor WA belum tersimpan'}
                ${kontakRec && kontakRec.catatan ? ` &bull; ${esc(kontakRec.catatan)}` : ''}
                ${tierInfo ? `<br/><span style="color:var(--maroon);font-weight:600;">${esc(tierInfo.nextHint)}</span>` : ''}
              </p>
            </div>
            <button type="button" class="icon-btn" id="btnCloseCn" title="Tutup"><i data-lucide="x"></i></button>
          </div>

          <div class="rd-kpi-strip">
            <div class="rd-kpi">
              <span>Nominal Bersih</span>
              <strong class="text-sage sensitive-value">${fmt(totalNominal)}</strong>
            </div>
            <div class="rd-kpi">
              <span>Total Transaksi</span>
              <strong>${totalTrx}x</strong>
            </div>
            <div class="rd-kpi">
              <span>Slot Aktif</span>
              <strong class="text-maroon">${myActiveSlots.length} Akun</strong>
            </div>
          </div>

          <div class="drawer-body" id="cnDrawerBody">
            ${myActiveSlots.length ? `
              <div class="rd-section-label"><i data-lucide="tv-minimal-play"></i><span>Langganan Aktif (${myActiveSlots.length})</span></div>
              <div class="mini-cards-stack" style="margin-bottom:14px;">
                ${myActiveSlots.map(s => {
                  const stCls = s.status === 'Aktif' ? 'sage' : 'butter';
                  const hasMaster = s.email_akun ? KookieApp.findOwnedMaster(s.nama_produk, s.email_akun) : null;
                  return `
                    <div class="mini-entity-card">
                      <div class="mini-ec-top">
                        <div>
                          <b>${esc(s.nama_produk)}</b> <small class="muted">${esc(s.jenis_akun || '')} ${s.durasi && s.durasi !== '-' ? '&bull; ' + esc(s.durasi) : ''}</small>
                          ${s.isUnpaid ? ' <span class="badge-pill terracotta">Belum Bayar</span>' : ''}
                        </div>
                        <span class="badge-pill ${stCls}">Sisa ${s.sisaHari}h</span>
                      </div>
                      <div class="muted sensitive-value" style="font-size:0.74rem;">
                        ${hasMaster
                          ? `<button type="button" class="entity-link" data-cn-master-prod="${esc(s.nama_produk)}" data-cn-master-email="${esc(s.email_akun)}">${esc(s.email_akun)}</button>`
                          : esc(s.email_akun || '-')}
                        ${s.profile && s.profile !== '-' ? ` &bull; <b>${esc(s.profile)}</b> (PIN ${esc(s.pin || '-')})` : ''}
                        &bull; Exp <b>${esc(KookieApp.formatDateID(s.tgl_expired))}</b>
                      </div>
                      <div class="mini-ec-actions">
                        <button type="button" class="btn-chip" data-cn-rd="${s.id}"><i data-lucide="git-branch"></i> Rundown</button>
                        ${s.isUnpaid ? `<button type="button" class="btn-chip sage" data-cn-lunasi="${s.id}"><i data-lucide="check-circle-2"></i> Lunasi</button>` : ''}
                        <button type="button" class="btn-chip butter" data-cn-replace="${s.id}"><i data-lucide="repeat"></i> Ganti</button>
                        <button type="button" class="btn-chip maroon" data-cn-renew="${s.id}">Renew</button>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : ''}

            <div class="rd-section-label"><i data-lucide="history"></i><span>Riwayat Transaksi (${myTxs.length})</span></div>
            <div class="mini-cards-stack">
              ${myTxs.slice(0, 40).map(t => {
                const isIn = t.arus_kas === 'Masuk';
                const m = stepMeta(String(t.kategori_transaksi || '').toLowerCase());
                return `
                  <div class="mini-tx-row" data-cn-rd="${t.id}" title="Klik untuk buka Rundown Alur">
                    <div>
                      <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                        <span class="badge-pill ${m.cls === 'teal' ? 'sage' : (m.cls === 'coral' ? 'terracotta' : m.cls)}">${esc(t.kategori_transaksi)}</span>
                        <b style="font-size:0.78rem;">${esc(t.kode)}</b>
                        <small class="muted">${esc(KookieApp.formatDateID(t.tanggal))}</small>
                      </div>
                      <div class="muted" style="font-size:0.73rem;margin-top:2px;">
                        ${esc(t.nama_produk || '-')}${t.email_akun ? ` &bull; <span class="sensitive-value">${esc(t.email_akun)}</span>` : ''}
                      </div>
                    </div>
                    <div class="font-bold ${isIn ? 'text-sage' : 'text-terracotta'} sensitive-value" style="white-space:nowrap;font-size:0.8rem;">
                      ${isIn ? '+' : '-'}${fmt(t.nominal)}
                    </div>
                  </div>
                `;
              }).join('') || '<div class="muted" style="font-size:0.8rem;padding:10px 0;">Belum ada riwayat transaksi untuk kontak ini.</div>'}
            </div>
          </div>

          <div class="drawer-foot">
            <button type="button" class="btn-chip maroon" id="btnCnNewTx">
              <i data-lucide="plus"></i><span>${tipe === 'Supplier' ? '+ Belanja Stok' : '+ Order Baru'}</span>
            </button>
            ${targetWa ? `<a href="https://wa.me/${esc(targetWa)}" target="_blank" rel="noopener" class="btn-chip sage"><i data-lucide="message-circle"></i><span>Chat WA</span></a>` : ''}
            ${kontakRec ? `<button type="button" class="btn-chip" id="btnCnEdit"><i data-lucide="pencil"></i><span>Edit Kontak</span></button><button type="button" class="btn-chip terracotta" id="btnCnDelete"><i data-lucide="trash-2"></i><span>Hapus</span></button>` : ''}
            <button type="button" class="btn-chip" id="btnCnFilterTx"><i data-lucide="search"></i><span>Filter di Transaksi</span></button>
          </div>
        </aside>
      </div>
    `;

    bindDrawerShell('cnBackdrop', 'btnCloseCn', 'btnBackCn');

    document.getElementById('cnDrawerBody').addEventListener('click', (e) => {
      const mBtn = e.target.closest('[data-cn-master-email]');
      if (mBtn) {
        openMasterDrawer(mBtn.dataset.cnMasterProd, mBtn.dataset.cnMasterEmail, { prevEntry: currentEntry });
        return;
      }
      const lunBtn = e.target.closest('[data-cn-lunasi]');
      if (lunBtn) {
        const txObj = allTxs.find(x => Number(x.id) === Number(lunBtn.dataset.cnLunasi));
        if (txObj && window.KookieTx) { closeDrawerAll(); window.KookieTx.openLunasi(txObj); }
        return;
      }
      const repBtn = e.target.closest('[data-cn-replace]');
      if (repBtn) {
        const s = myActiveSlots.find(x => Number(x.id) === Number(repBtn.dataset.cnReplace));
        if (s && window.KookieTx) {
          closeDrawerAll();
          const oldRef = `${s.email_akun || '-'}${s.profile && s.profile !== '-' ? ' (' + s.profile + ')' : ''}`;
          window.KookieTx.openCreate({
            kategori_transaksi: 'Replace',
            nama_pihak: s.nama_pihak, no_wa: s.no_wa, nama_produk: s.nama_produk,
            jenis_akun: s.jenis_akun || 'Sharing Copper', durasi: s.durasi || '1 Bulan',
            tgl_expired: s.tgl_expired || '', nominal: 0, arus_kas: 'Keluar',
            metode_bayar: 'Bank Jago', catatan: `Ganti akun dari ${oldRef} [Ref: ${s.kode}]`
          });
        }
        return;
      }
      const rnwBtn = e.target.closest('[data-cn-renew]');
      if (rnwBtn) {
        const s = myActiveSlots.find(x => Number(x.id) === Number(rnwBtn.dataset.cnRenew));
        if (s && window.KookieTx) {
          closeDrawerAll();
          window.KookieTx.openCreate({
            kategori_transaksi: 'Renewal',
            nama_pihak: s.nama_pihak, no_wa: s.no_wa, nama_produk: s.nama_produk,
            jenis_akun: s.jenis_akun, durasi: s.durasi || '1 Bulan',
            email_akun: s.email_akun, password: s.password,
            profile: s.profile !== '-' ? s.profile : '', pin: s.pin !== '-' ? s.pin : '',
            metode_bayar: 'QRIS Kookies Store (Transit)', catatan: `Renewal [Ref: ${s.kode}]`
          });
        }
        return;
      }
      const rdEl = e.target.closest('[data-cn-rd]');
      if (rdEl) {
        openRundownDrawer(Number(rdEl.dataset.cnRd), { prevEntry: currentEntry });
      }
    });

    document.getElementById('btnCnNewTx').addEventListener('click', () => {
      closeDrawerAll();
      window.KookieTx && window.KookieTx.openCreate({
        kategori_transaksi: tipe === 'Supplier' ? 'Stock' : 'Order',
        nama_pihak: targetName,
        no_wa: targetWa
      });
    });

    const btnEdit = document.getElementById('btnCnEdit');
    if (btnEdit && kontakRec) {
      btnEdit.addEventListener('click', () => {
        closeDrawerAll();
        window.KookieMonitor && window.KookieMonitor.openKontakEdit(kontakRec);
      });
    }
    const btnDelCn = document.getElementById('btnCnDelete');
    if (btnDelCn && kontakRec) {
      btnDelCn.addEventListener('click', async () => {
        closeDrawerAll();
        if (window.KookieMonitor && window.KookieMonitor.deleteKontak) {
          await window.KookieMonitor.deleteKontak(kontakRec);
        }
      });
    }

    document.getElementById('btnCnFilterTx').addEventListener('click', () => {
      closeDrawerAll();
      window.KookieTx && window.KookieTx.openFiltered({ search: targetName || targetWa });
    });

    if (window.lucide) lucide.createIcons();
  }

  // ==================== 3. DRAWER AKUN INDUK (KLIK EMAIL INDUK DI MANA SAJA) ====================

  function openMasterDrawer(produk, email, opts = {}) {
    const found = KookieApp.findOwnedMaster(produk, email);
    if (!found || !found.item) {
      // Fallback: filter transaksi ke email tsb
      window.KookieTx && window.KookieTx.openFiltered({ search: email });
      return;
    }

    const currentEntry = { type: 'master', produk, email };
    pushDrawerHistory(currentEntry, opts);

    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;
    const m = found.item;
    const isNf = found.type === 'netflix';
    const prodLabel = isNf ? 'NETFLIX' : String(m.produk || produk || '').toUpperCase();
    const ek = String(m.email_akun || '').trim().toLowerCase();
    const pk = prodLabel.toLowerCase();
    const allSlots = KookieApp.getLatestAccountSlots();
    const allTxs = KookieApp.store.transaksi || [];

    const slotsForM = allSlots.filter(s =>
      String(s.email_akun || '').trim().toLowerCase() === ek &&
      String(s.nama_produk || '').trim().toLowerCase() === pk
    );
    const activeSlots = slotsForM.filter(s => s.status !== 'Kedaluwarsa');
    const needPinSlots = slotsForM.filter(s => s.needsPinReset);

    const fin = KookieApp.computeMasterFinancials(m, isNf);
    const { modal, omzetSiklus, omzetTotal, modalTotal, bepPct, isBep, labaCash } = fin;
    const masterStocks = allTxs.filter(t => {
      if (String(t.email_akun || '').trim().toLowerCase() !== ek) return false;
      if (!isNf && String(t.nama_produk || '').trim().toLowerCase() !== pk) return false;
      const k = String(t.kategori_transaksi || '').toLowerCase();
      return k === 'stock' || k === 'refund supplier';
    }).sort((a, b) => String(b.tanggal || '').localeCompare(String(a.tanggal || '')) || (Number(b.id) - Number(a.id)));
    const dueInfo = KookieApp.getMasterDueInfo(m.tgl_exp_induk, 7);
    const meta = (KookieApp.store.masterMeta && KookieApp.store.masterMeta[ek]) || {};
    const caraBayar = String(meta.cara_bayar || m.cara_bayar || m.catatan || '').trim();

    let bodyContent = '';
    if (isNf) {
      const profCards = [1, 2, 3, 4, 5].map(i => {
        const pName = String(m['profil_' + i] || `Profil ${i}`).trim();
        const pPin = String(m['pin_' + i] || '-').trim();
        const pActive = activeSlots.filter(s => String(s.profile || '').trim().toLowerCase() === pName.toLowerCase());
        const pExpired = needPinSlots.filter(s => String(s.profile || '').trim().toLowerCase() === pName.toLowerCase());
        return `
          <div class="mini-entity-card">
            <div class="mini-ec-top">
              <div style="display:flex;align-items:center;gap:6px;">
                <span class="prof-pill p-${i}">${i}</span>
                <b>${esc(pName)}</b>
                <button type="button" class="pin-edit-chip" data-ms-pin="${esc(pName)}">PIN ${esc(pPin)} <i data-lucide="pencil"></i></button>
              </div>
              ${pActive.length === 0
                ? `<button type="button" class="btn-chip maroon" data-ms-fill="${esc(pName)}" data-ms-fill-pin="${esc(pPin)}"><i data-lucide="plus"></i> Isi Slot</button>`
                : `<span class="badge-pill ${pActive.some(u => String(u.jenis_akun || '').toLowerCase() === 'private') ? 'maroon' : 'sage'}">${pActive.length} user</span>`}
            </div>
            ${pExpired.map(u => `
              <div class="mini-user-row is-exp">
                <button type="button" class="entity-link" data-ms-contact="${esc(u.nama_pihak)}" data-ms-wa="${esc(u.no_wa || '')}">${esc(u.nama_pihak)}</button>
                <span class="badge-pill terracotta">EXPIRED ${Math.abs(u.sisaHari)}h • Ganti PIN!</span>
              </div>
            `).join('')}
            ${pActive.map(u => `
              <div class="mini-user-row">
                <div>
                  <button type="button" class="entity-link" data-ms-contact="${esc(u.nama_pihak)}" data-ms-wa="${esc(u.no_wa || '')}">${esc(u.nama_pihak)}</button>
                  <small class="muted">${esc(u.jenis_akun || '')} &bull; Exp ${esc(KookieApp.formatDateID(u.tgl_expired))}</small>
                  ${u.isUnpaid ? ' <span class="badge-pill terracotta">Belum Bayar</span>' : ''}
                </div>
                <button type="button" class="btn-chip" data-ms-rd="${u.id}"><i data-lucide="git-branch"></i></button>
              </div>
            `).join('') || (pExpired.length === 0 ? '<small class="text-sage">Slot kosong — siap dijual</small>' : '')}
          </div>
        `;
      }).join('');
      bodyContent = `<div class="rd-section-label"><i data-lucide="layers"></i><span>5 Profil &amp; PIN</span></div><div class="mini-cards-stack">${profCards}</div>`;
    } else {
      bodyContent = `
        <div class="rd-section-label"><i data-lucide="users"></i><span>User Aktif (${activeSlots.length}/${Number(m.max_user) || 5})</span></div>
        <div class="mini-cards-stack">
          ${activeSlots.map(u => `
            <div class="mini-tx-row" data-ms-rd="${u.id}">
              <div>
                <button type="button" class="entity-link" data-ms-contact="${esc(u.nama_pihak)}" data-ms-wa="${esc(u.no_wa || '')}">${esc(u.nama_pihak)}</button>
                <div class="muted" style="font-size:0.72rem;">${esc(u.jenis_akun || '')} &bull; Exp ${esc(KookieApp.formatDateID(u.tgl_expired))} (Sisa ${u.sisaHari}h)</div>
              </div>
              <button type="button" class="btn-chip" data-ms-rd="${u.id}"><i data-lucide="git-branch"></i> Rundown</button>
            </div>
          `).join('') || '<div class="muted" style="font-size:0.8rem;padding:8px 0;">Belum ada user aktif di akun ini.</div>'}
        </div>
      `;
    }

    const root = document.getElementById('drawerRoot') || document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="drawer-backdrop" id="msBackdrop">
        <aside class="drawer-panel" role="dialog" aria-label="Detail Akun Induk">
          <div class="drawer-head">
            <div>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                ${_drawerStack.length ? `<button type="button" class="btn-chip" id="btnBackMs"><i data-lucide="arrow-left"></i> Kembali</button>` : ''}
                <span class="badge-pill maroon">${esc(prodLabel)} Induk</span>
                ${dueInfo.badgeText ? `<span class="badge-pill ${dueInfo.badgeClass}">${esc(dueInfo.badgeText)}</span>` : ''}
                ${caraBayar ? `<span class="badge-pill pay-badge"><i data-lucide="credit-card"></i> ${esc(caraBayar)}</span>` : ''}
              </div>
              <h3 class="drawer-title sensitive-value" style="font-size:1rem;word-break:break-all;">${esc(m.email_akun)}</h3>
              <p class="drawer-sub">
                Siklus: <b>${esc(KookieApp.formatDateID(m.tgl_mulai_siklus))}</b> &rarr; <b>${esc(KookieApp.formatDateID(m.tgl_exp_induk))}</b>
                ${m.asal_nomor ? ` &bull; Asal No: <b class="sensitive-value">${esc(m.asal_nomor)}</b>${m.sumber_nomor ? ' (' + esc(m.sumber_nomor) + ')' : ''}` : ''}
              </p>
            </div>
            <button type="button" class="icon-btn" id="btnCloseMs" title="Tutup"><i data-lucide="x"></i></button>
          </div>

          <div class="rd-kpi-strip">
            <div class="rd-kpi">
              <span>BEP Siklus Prorata (${bepPct}%)</span>
              <strong class="${isBep ? 'text-sage' : 'text-terracotta'} sensitive-value">${isBep ? 'Untung +' + fmt(omzetSiklus - modal) : 'Kurang ' + fmt(modal - omzetSiklus)}</strong>
            </div>
            <div class="rd-kpi">
              <span>User Aktif</span>
              <strong>${activeSlots.length} User</strong>
            </div>
            <div class="rd-kpi">
              <span>Laba Cash Total</span>
              <strong class="text-maroon sensitive-value">${fmt(labaCash)}</strong>
            </div>
          </div>

          <div class="drawer-body" id="msDrawerBody">
            ${bodyContent}
            ${(modal > 0 && !KookieApp.findMasterCycleStock(m, isNf)) ? `
              <div class="alert-banner" style="margin-top:14px;background:var(--terracotta-soft);border-color:#E7B7A8;color:#8F321B;padding:9px 11px;">
                <div style="font-size:0.76rem;">
                  <strong>Belum Tercatat di Buku Transaksi:</strong> Siklus aktif (<b>${esc(KookieApp.formatDateID(m.tgl_mulai_siklus))} &rarr; ${esc(KookieApp.formatDateID(m.tgl_exp_induk))}</b>) belum punya baris <code>Stock</code> di Buku Transaksi.
                </div>
                <button type="button" class="btn-chip terracotta" id="btnMsRecordCycleTx"><i data-lucide="plus"></i> Catat ke Transaksi</button>
              </div>
            ` : ''}
            <div class="rd-section-label" style="margin-top:16px;">
              <i data-lucide="history"></i>
              <span>Riwayat Perpanjangan &amp; Stok Induk (${masterStocks.length})</span>
            </div>
            <div class="mini-cards-stack">
              ${masterStocks.map(st => {
                const isRf = String(st.kategori_transaksi || '').toLowerCase() === 'refund supplier';
                return `
                  <div class="mini-tx-row">
                    <div style="min-width:0;flex:1;">
                      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                        <span class="badge-pill ${isRf ? 'sage' : 'terracotta'}" style="font-size:0.64rem;padding:1px 6px;">${esc(st.kategori_transaksi)}</span>
                        <b>${esc(st.kode)}</b>
                        <small class="muted">${esc(KookieApp.formatDateID(st.tanggal))}</small>
                      </div>
                      <div class="muted" style="font-size:0.73rem;margin-top:2px;">
                        ${esc(st.metode_bayar || '-')}${st.tgl_expired ? ` &bull; Exp: <b>${esc(KookieApp.formatDateID(st.tgl_expired))}</b>` : ''}
                      </div>
                      ${st.catatan ? `<div class="muted" style="font-size:0.71rem;margin-top:2px;">${esc(st.catatan)}</div>` : ''}
                    </div>
                    <div style="display:flex;align-items:center;gap:5px;flex-shrink:0;">
                      <b class="${isRf ? 'text-sage' : 'text-terracotta'} sensitive-value" style="font-size:0.78rem;">${isRf ? '+' : '-'}${fmt(st.nominal)}</b>
                      <button type="button" class="btn-chip" data-ms-tx-edit="${st.id}" title="Edit"><i data-lucide="pencil"></i></button>
                      <button type="button" class="btn-chip terracotta" data-ms-tx-del="${st.id}" title="Hapus"><i data-lucide="trash-2"></i></button>
                    </div>
                  </div>
                `;
              }).join('') || '<div class="muted" style="font-size:0.78rem;padding:6px 0;">Belum ada riwayat Stock / Perpanjangan untuk akun induk ini.</div>'}
            </div>
          </div>

          <div class="drawer-foot">
            <button type="button" class="btn-chip sage" id="btnMsRenew"><i data-lucide="calendar-plus"></i><span>Perpanjang Induk</span></button>
            <button type="button" class="btn-chip" id="btnMsEdit"><i data-lucide="pencil"></i><span>Edit Induk</span></button>
            <button type="button" class="btn-chip" id="btnMsOpenMonitor"><i data-lucide="tv-minimal-play"></i><span>Buka di Monitor</span></button>
          </div>
        </aside>
      </div>
    `;

    bindDrawerShell('msBackdrop', 'btnCloseMs', 'btnBackMs');

    document.getElementById('msDrawerBody').addEventListener('click', async (e) => {
      const edStBtn = e.target.closest('[data-ms-tx-edit]');
      if (edStBtn) {
        const tx = (KookieApp.store.transaksi || []).find(x => Number(x.id) === Number(edStBtn.dataset.msTxEdit));
        if (tx && window.KookieTx) {
          closeDrawerAll();
          window.KookieTx.openEdit(tx);
        }
        return;
      }
      const dlStBtn = e.target.closest('[data-ms-tx-del]');
      if (dlStBtn) {
        const tx = (KookieApp.store.transaksi || []).find(x => Number(x.id) === Number(dlStBtn.dataset.msTxDel));
        if (tx && window.KookieTx) {
          closeDrawerAll();
          await window.KookieTx.deleteTx(tx);
        }
        return;
      }
      const pinBtn = e.target.closest('[data-ms-pin]');
      if (pinBtn) {
        closeDrawerAll();
        window.KookieMonitor && window.KookieMonitor.openQuickPin(m.email_akun, pinBtn.dataset.msPin);
        return;
      }
      const fillBtn = e.target.closest('[data-ms-fill]');
      if (fillBtn) {
        closeDrawerAll();
        window.KookieTx && window.KookieTx.openCreate({
          kategori_transaksi: 'Order',
          nama_produk: 'NETFLIX',
          email_akun: m.email_akun,
          password: 'OTP (Send Code)',
          profile: fillBtn.dataset.msFill,
          pin: fillBtn.dataset.msFillPin,
          metode_bayar: 'QRIS Kookies Store (Transit)'
        });
        return;
      }
      const cBtn = e.target.closest('[data-ms-contact]');
      if (cBtn) {
        openContactDrawer({ nama: cBtn.dataset.msContact, no_wa: cBtn.dataset.msWa || '' }, { prevEntry: currentEntry });
        return;
      }
      const rdBtn = e.target.closest('[data-ms-rd]');
      if (rdBtn) {
        openRundownDrawer(Number(rdBtn.dataset.msRd), { prevEntry: currentEntry });
      }
    });

    const btnMsRecCyc = document.getElementById('btnMsRecordCycleTx');
    if (btnMsRecCyc) {
      btnMsRecCyc.addEventListener('click', () => {
        closeDrawerAll();
        window.KookieTx && window.KookieTx.openCreate({
          kategori_transaksi: 'Stock',
          tanggal: m.tgl_mulai_siklus || KookieApp.todayISO(),
          nama_pihak: isNf ? 'Netflix Induk (Perpanjangan Bulanan)' : `${prodLabel} Induk`,
          nama_produk: prodLabel,
          durasi: '1 Bulan',
          email_akun: m.email_akun,
          password: '',
          nominal: modal,
          arus_kas: 'Keluar',
          metode_bayar: 'Jago - Kantong Kookies Store',
          tgl_expired: m.tgl_exp_induk || '',
          skipCycleShift: true,
          catatan: `Catat stok/perpanjang ${prodLabel} ${m.email_akun} (Siklus ${KookieApp.formatDateID(m.tgl_mulai_siklus)} -> ${KookieApp.formatDateID(m.tgl_exp_induk)})`
        });
      });
    }

    document.getElementById('btnMsRenew').addEventListener('click', () => {
      closeDrawerAll();
      const anchor = m.tgl_exp_induk || KookieApp.todayISO();
      const nextExp = KookieApp.calcExpiredDate(anchor, '1 Bulan');
      window.KookieTx && window.KookieTx.openCreate({
        kategori_transaksi: 'Stock',
        nama_pihak: `${prodLabel} Induk (Perpanjangan Bulanan)`,
        nama_produk: prodLabel,
        durasi: '1 Bulan',
        email_akun: m.email_akun,
        password: '',
        nominal: modal,
        arus_kas: 'Keluar',
        metode_bayar: 'Jago - Kantong Kookies Store',
        anchorMulai: m.tgl_exp_induk || '',
        tgl_expired: nextExp,
        catatan: `Perpanjang siklus ${m.email_akun} (jatuh tempo ${KookieApp.formatDateID(anchor)} -> ${KookieApp.formatDateID(nextExp)})`
      });
    });

    document.getElementById('btnMsEdit').addEventListener('click', () => {
      closeDrawerAll();
      window.KookieMonitor && window.KookieMonitor.openMasterEdit(found.type, m.email_akun, prodLabel);
    });

    document.getElementById('btnMsOpenMonitor').addEventListener('click', () => {
      closeDrawerAll();
      window.KookieMonitor && window.KookieMonitor.openWithFilter({
        subTab: isNf ? 'netflix' : 'akun-sendiri',
        search: m.email_akun
      });
    });

    if (window.lucide) lucide.createIcons();
  }

  // ==================== 4. GLOBAL COMMAND PALETTE (CTRL+K / CARI CEPAT) ====================

  function openCommandPalette() {
    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;
    const root = document.getElementById('modalRoot');

    root.innerHTML = `
      <div class="modal-backdrop cmd-backdrop" id="cmdBackdrop">
        <div class="cmd-card" role="dialog" aria-label="Cari Cepat Lintas Fitur">
          <div class="cmd-input-wrap">
            <i data-lucide="search"></i>
            <input id="cmdInput" type="text" autocomplete="off" placeholder="Cari customer, email akun induk, kode ORD/REP/STK, atau aksi cepat..." />
            <kbd class="kbd-hint">ESC</kbd>
          </div>
          <div class="cmd-results" id="cmdResults"></div>
          <div class="cmd-foot">
            <span>Klik item langsung buka Drawer / Aksi tanpa pindah tab</span>
            <span>Shortcut: <b>Ctrl + K</b></span>
          </div>
        </div>
      </div>
    `;

    const close = () => {
      document.removeEventListener('keydown', onCmdEsc);
      root.innerHTML = '';
    };
    const onCmdEsc = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onCmdEsc);
    document.getElementById('cmdBackdrop').addEventListener('click', (e) => {
      if (e.target.id === 'cmdBackdrop') close();
    });

    const dNow = KookieApp.computeAnalytics({ tahun: 'ALL', bulan: 'ALL' });
    const quickActions = [
      { id: 'act-order', label: 'Tambah Order Baru', sub: 'Buka Form Transaksi Cerdas + Visual Slot Picker', icon: 'plus', run: () => window.KookieTx && window.KookieTx.openCreate({ kategori_transaksi: 'Order' }) },
      { id: 'act-ppob', label: 'Catat Penjualan PPOB (Pulsa / Data / Listrik)', sub: 'Mode Sekali Putus + Modal E-Wallet & Admin 1-Klik', icon: 'zap', run: () => window.KookieTx && window.KookieTx.openCreate({ kategori_transaksi: 'Order', nama_produk: 'PULSA' }) },
      { id: 'act-stock', label: 'Catat Belanja Stok Supplier', sub: 'Mode Dual-Expiry / Perpanjang Induk', icon: 'package-plus', run: () => window.KookieTx && window.KookieTx.openCreate({ kategori_transaksi: 'Stock', metode_bayar: 'Jago - Kantong Kookies Store' }) },
      { id: 'act-qris-kk', label: `Cairkan QRIS Kookie (${fmt(dNow.highlights.saldoTransitKookie)})`, sub: 'Settlement QRIS Kookies Store → Bank Jago + MDR', icon: 'arrow-right-left', run: () => window.KookieKas && window.KookieKas.openSettlementModal('kookie', dNow.highlights.saldoTransitKookie) },
      { id: 'act-qris-ib', label: `Cairkan QRIS Ibu (${fmt(dNow.highlights.saldoTransitIbu)})`, sub: 'Settlement QRIS Nasi Kuning → BSI Intan + MDR', icon: 'arrow-right-left', run: () => window.KookieKas && window.KookieKas.openSettlementModal('ibu', dNow.highlights.saldoTransitIbu) },
      { id: 'act-jago-tb', label: 'Tutup Buku Bank Jago (Bagi 3 Kantong)', sub: 'Bagi Kantong Utama → Modal Putar & Tabungan', icon: 'split', run: () => window.KookieJago && window.KookieJago.openTutupBukuModal() },
      { id: 'act-jago-mv', label: 'Pindah Antar Kantong Bank Jago', sub: 'Transfer bebas antar 3 kantong Jago', icon: 'wallet', run: () => window.KookieJago && window.KookieJago.openTransferModal() },
      { id: 'act-bsi-mv', label: `Pindah Dana BSI Intan → Bank Jago (${fmt(dNow.ibuIntan.selisihUangKookieDiBsi)})`, sub: 'Transfer dana Kookie di BSI Intan tanpa ubah P&L', icon: 'repeat', run: () => window.KookieKas && window.KookieKas.openTransferBsiToJagoModal(dNow.ibuIntan, dNow.highlights.saldoBsiIntan) },
      { id: 'act-alur', label: 'Buka Alur & Jejak (Replace / Renewal)', sub: 'Lihat semua pelanggan berantai', icon: 'git-branch', run: () => window.KookieTx && window.KookieTx.openAlurView('CHAINED') },
      { id: 'act-piutang', label: `Cek Piutang Belum Bayar (${dNow.piutang.jumlahTrx})`, sub: 'Daftar tagihan customer belum transfer', icon: 'clock', run: () => window.KookieTx && window.KookieTx.openPiutangList() },
      { id: 'act-po', label: 'Buka Menu Deposit & Menunggu Akun (PO)', sub: 'Antrean PO kirim akun, Deposit Customer & Deposit Supplier', icon: 'hourglass', run: () => window.KookieDepositPo && window.KookieDepositPo.open('po') },
      { id: 'act-dep-supp-combo', label: 'Catat Transfer Stok + Sisa Deposit Supplier', sub: 'Simpan stok durasi pendek & sisa transfer ke deposit supplier', icon: 'split', run: () => window.KookieDepositPo && window.KookieDepositPo.openStockPlusDepositModal() },
      { id: 'act-notif', label: 'Buka Pusat Perhatian & Ritual Harian', sub: 'Radar live tanggungan hari ini & checklist ritual', icon: 'bell', run: () => window.KookieNotif && window.KookieNotif.openDrawer() },
      { id: 'act-gaji', label: 'Catat Gaji Bulanan (Bank BPR → Seabank)', sub: 'Gaji bersih BPR, Tab. Lebaran 2×250rb & kirim Seabank', icon: 'banknote', run: () => window.KookiePribadi && window.KookiePribadi.openGajiBulananModal() },
      { id: 'act-pribadi', label: 'Buka Kas Pribadi, Gaji & Titipan BCA', sub: 'BCA, Seabank Intan, BPR, Seabank, BSI Geri & Bank Jatim', icon: 'landmark', run: () => KookieApp.switchTab('kas-pribadi') },
      { id: 'act-panduan', label: 'Buka Panduan Pemakaian Interaktif', sub: 'Checklist harian, 6 alur kerja, peta fitur & FAQ', icon: 'book-open', run: () => KookieApp.switchTab('panduan') }
    ];

    const resEl = document.getElementById('cmdResults');
    const inp = document.getElementById('cmdInput');

    const renderCmd = () => {
      const q = inp.value.trim().toLowerCase();
      let html = '';

      // 1. Aksi Cepat
      const matchActs = q
        ? quickActions.filter(a => (a.label + ' ' + a.sub).toLowerCase().includes(q))
        : quickActions.slice(0, 6);

      if (matchActs.length) {
        html += `<div class="cmd-group-title">Aksi Cepat 1-Klik</div>` +
          matchActs.map(a => `
            <button type="button" class="cmd-item" data-cmd-act="${a.id}">
              <span class="cmd-ico"><i data-lucide="${a.icon}"></i></span>
              <div class="cmd-text"><b>${esc(a.label)}</b><small>${esc(a.sub)}</small></div>
            </button>
          `).join('');
      }

      if (q) {
        // 2. Kontak (Customer & Supplier)
        const matchKontak = (KookieApp.store.kontak || []).filter(k =>
          (k.nama + ' ' + (k.no_wa || '') + ' ' + (k.catatan || '')).toLowerCase().includes(q)
        ).slice(0, 6);
        if (matchKontak.length) {
          html += `<div class="cmd-group-title">Kontak (Customer &amp; Supplier)</div>` +
            matchKontak.map(k => `
              <button type="button" class="cmd-item" data-cmd-contact-id="${k.id}">
                <span class="cmd-ico sage"><i data-lucide="user"></i></span>
                <div class="cmd-text"><b>${esc(k.nama)}</b><small>${esc(k.tipe)} ${k.no_wa ? '&bull; ' + esc(k.no_wa) : ''}</small></div>
                <span class="badge-pill">Profil &rarr;</span>
              </button>
            `).join('');
        }

        // 3. Akun Induk (Netflix & Akun Sendiri)
        const nfMatches = (KookieApp.store.masterNetflix || [])
          .filter(m => (m.email_akun + ' ' + [1,2,3,4,5].map(i => m['profil_' + i] || '').join(' ')).toLowerCase().includes(q))
          .slice(0, 5)
          .map(m => ({ prod: 'NETFLIX', email: m.email_akun, sub: `Netflix Induk • Exp ${KookieApp.formatDateID(m.tgl_exp_induk)}` }));
        const lainMatches = (KookieApp.store.masterLain || [])
          .filter(m => `${m.produk} ${m.email_akun} ${m.asal_nomor || ''}`.toLowerCase().includes(q))
          .slice(0, 4)
          .map(m => ({ prod: m.produk, email: m.email_akun, sub: `${m.produk} Induk • Exp ${KookieApp.formatDateID(m.tgl_exp_induk)}` }));
        const allMasters = [...nfMatches, ...lainMatches];

        if (allMasters.length) {
          html += `<div class="cmd-group-title">Akun Induk</div>` +
            allMasters.map(m => `
              <button type="button" class="cmd-item" data-cmd-master-prod="${esc(m.prod)}" data-cmd-master-email="${esc(m.email)}">
                <span class="cmd-ico maroon"><i data-lucide="tv-minimal-play"></i></span>
                <div class="cmd-text"><b class="sensitive-value">${esc(m.email)}</b><small>${esc(m.sub)}</small></div>
                <span class="badge-pill maroon">Induk &rarr;</span>
              </button>
            `).join('');
        }

        // 4. Transaksi
        const txMatches = (KookieApp.store.transaksi || []).filter(t =>
          `${t.kode} ${t.nama_pihak} ${t.nama_produk} ${t.email_akun} ${t.profile} ${t.catatan}`.toLowerCase().includes(q)
        ).slice(0, 8);
        if (txMatches.length) {
          html += `<div class="cmd-group-title">Transaksi (Buka Rundown Alur)</div>` +
            txMatches.map(t => `
              <button type="button" class="cmd-item" data-cmd-tx="${t.id}">
                <span class="cmd-ico butter"><i data-lucide="git-branch"></i></span>
                <div class="cmd-text">
                  <b>${esc(t.kode)} &bull; ${esc(t.nama_pihak || '-')} (${esc(t.nama_produk || '-')})</b>
                  <small>${esc(KookieApp.formatDateID(t.tanggal))} &bull; ${esc(t.kategori_transaksi)} &bull; <span class="sensitive-value">${fmt(t.nominal)}</span></small>
                </div>
                <span class="badge-pill butter">Rundown &rarr;</span>
              </button>
            `).join('');
        }
      }

      resEl.innerHTML = html || '<div class="empty-cell">Tidak ada hasil yang cocok. Coba kata kunci lain.</div>';
      if (window.lucide) lucide.createIcons();
    };

    resEl.addEventListener('click', (e) => {
      const btn = e.target.closest('button.cmd-item');
      if (!btn) return;
      close();
      if (btn.dataset.cmdAct) {
        const foundAct = quickActions.find(a => a.id === btn.dataset.cmdAct);
        if (foundAct) foundAct.run();
      } else if (btn.dataset.cmdContactId) {
        openContactDrawer({ id: Number(btn.dataset.cmdContactId) });
      } else if (btn.dataset.cmdMasterEmail) {
        openMasterDrawer(btn.dataset.cmdMasterProd, btn.dataset.cmdMasterEmail);
      } else if (btn.dataset.cmdTx) {
        openRundownDrawer(Number(btn.dataset.cmdTx));
      }
    });

    inp.addEventListener('input', renderCmd);
    renderCmd();
    inp.focus();
  }

  // ==================== 5. MENU "ALUR & JEJAK (REPLACE & RENEWAL)" + SORT ====================

  function renderAlurListInto(hostEl, onBackToTable) {
    if (!hostEl) return;
    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;
    const dd = KookieApp.store.pengaturan.dropdowns || {};

    const allChains = getAllSubscriptionChains();
    const countChained = allChains.filter(ch => ch.items.length > 1).length;
    const countReplace = allChains.filter(ch => ch.counts.countReplace > 0).length;
    const countRenewal = allChains.filter(ch => ch.counts.countRenewal > 0).length;
    const countActive = allChains.filter(ch => ch.latestStatus === 'Aktif').length;
    const countExpiring = allChains.filter(ch => ch.latestStatus === 'Akan Kedaluwarsa').length;
    const countExpired = allChains.filter(ch => ch.latestStatus === 'Kedaluwarsa').length;
    const countRefund = allChains.filter(ch => ch.counts.countRefundCust + ch.counts.countRefundSupp > 0).length;

    const q = String(flowState.search || '').trim().toLowerCase();
    const filtered = allChains.filter(ch => {
      if (flowState.filter === 'CHAINED' && ch.items.length <= 1) return false;
      if (flowState.filter === 'REPLACE' && ch.counts.countReplace === 0) return false;
      if (flowState.filter === 'RENEWAL' && ch.counts.countRenewal === 0) return false;
      if (flowState.filter === 'ACTIVE' && ch.latestStatus !== 'Aktif') return false;
      if (flowState.filter === 'EXPIRING' && ch.latestStatus !== 'Akan Kedaluwarsa') return false;
      if (flowState.filter === 'EXPIRED' && ch.latestStatus !== 'Kedaluwarsa') return false;
      if (flowState.filter === 'REFUND' && (ch.counts.countRefundCust + ch.counts.countRefundSupp) === 0) return false;

      if (flowState.produk !== 'ALL' && String(ch.produk || '').toLowerCase() !== flowState.produk.toLowerCase()) return false;
      if (q) {
        const hay = (ch.customerName + ' ' + ch.customerWa + ' ' + ch.produk + ' ' + ch.items.map(x => `${x.kode} ${x.email_akun} ${x.profile} ${x.catatan}`).join(' ')).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // Sort rantai sesuai pilihan user
    filtered.sort((a, b) => {
      switch (flowState.sortBy) {
        case 'steps_desc':
          return (b.items.length - a.items.length) || b.lastActivityDate.localeCompare(a.lastActivityDate);
        case 'nominal_desc':
          return (b.totalCustomerNet - a.totalCustomerNet) || b.lastActivityDate.localeCompare(a.lastActivityDate);
        case 'exp_asc': {
          const ea = a.latestExp || '9999-12-31';
          const eb = b.latestExp || '9999-12-31';
          return ea.localeCompare(eb);
        }
        case 'nama_asc':
          return String(a.customerName || '').localeCompare(String(b.customerName || ''), 'id', { sensitivity: 'base' });
        case 'latest_desc':
        default: {
          const c = b.lastActivityDate.localeCompare(a.lastActivityDate);
          return c !== 0 ? c : (b.lastActivityId - a.lastActivityId);
        }
      }
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / flowState.pageSize));
    if (flowState.page > totalPages) flowState.page = totalPages;
    const start = (flowState.page - 1) * flowState.pageSize;
    const pageChains = filtered.slice(start, start + flowState.pageSize);

    const hasActiveFilter = flowState.filter !== 'CHAINED' || flowState.produk !== 'ALL' || Boolean(q) || flowState.sortBy !== 'latest_desc';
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
            <p class="section-sub">Klik kartu untuk Rundown Alur &bull; Klik nama untuk Profil Kontak &bull; Klik email untuk Detail Akun Induk</p>
          </div>
          <span class="badge-pill maroon">${filtered.length.toLocaleString('id-ID')} rantai</span>
        </div>

        <div class="flow-pills-row">
          ${pillBtn('CHAINED', 'Berantai (>1 tahap)', countChained)}
          ${pillBtn('REPLACE', 'Pernah Replace', countReplace)}
          ${pillBtn('RENEWAL', 'Langganan Berulang', countRenewal)}
          ${pillBtn('ACTIVE', 'Aktif', countActive)}
          ${pillBtn('EXPIRING', 'Akan Kedaluwarsa', countExpiring)}
          ${pillBtn('EXPIRED', 'Kedaluwarsa', countExpired)}
          ${pillBtn('REFUND', 'Ada Refund', countRefund)}
          ${pillBtn('ALL', 'Semua Order', allChains.length)}
        </div>

        <div class="filter-bar">
          <div class="search-wrap">
            <i data-lucide="search"></i>
            <input id="flSearch" type="text" value="${esc(flowState.search)}" placeholder="Cari nama customer, WA, kode ORD/REP/RNW, email akun, atau profil..." />
          </div>
          <select id="flProd" class="clay-select">${prodOpts}</select>
          <select id="flSort" class="clay-select" aria-label="Urutkan Alur">
            <option value="latest_desc" ${flowState.sortBy === 'latest_desc' ? 'selected' : ''}>Urut: Aktivitas Terbaru</option>
            <option value="steps_desc" ${flowState.sortBy === 'steps_desc' ? 'selected' : ''}>Urut: Tahap Terbanyak</option>
            <option value="nominal_desc" ${flowState.sortBy === 'nominal_desc' ? 'selected' : ''}>Urut: Total Bayar Tertinggi</option>
            <option value="exp_asc" ${flowState.sortBy === 'exp_asc' ? 'selected' : ''}>Urut: Expired Terdekat</option>
            <option value="nama_asc" ${flowState.sortBy === 'nama_asc' ? 'selected' : ''}>Urut: Nama A–Z</option>
          </select>
          ${hasActiveFilter ? `<button type="button" id="flReset" class="btn-chip terracotta"><i data-lucide="rotate-ccw"></i> Reset</button>` : ''}
        </div>

        <div class="flow-cards-list" id="flCardsList">
          ${pageChains.map(ch => {
            const latest = ch.latestSubTx || ch.items[ch.items.length - 1];
            const stCls = ch.latestStatus === 'Aktif' ? 'sage' : (ch.latestStatus === 'Akan Kedaluwarsa' ? 'butter' : 'terracotta');
            const hasMaster = latest.email_akun ? KookieApp.findOwnedMaster(ch.produk, latest.email_akun) : null;
            const trailHtml = ch.steps.slice(-6).map(s => {
              const m = stepMeta(s.kl);
              return `<span class="trail-node ${m.cls}" title="${esc(KookieApp.formatDateID(s.tx.tanggal))} • ${esc(s.tx.kode)}">${esc(m.label)} <small>${esc(s.tx.kode)}</small></span>`;
            }).join('<span class="trail-arrow">&rarr;</span>');

            return `
              <div class="flow-chain-card" data-fl-open="${latest.id}">
                <div class="flow-chain-top">
                  <div>
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                      <button type="button" class="entity-link" style="font-size:0.9rem;" data-fl-contact="${esc(ch.customerName)}" data-fl-wa="${esc(ch.customerWa || '')}">${esc(ch.customerName)}</button>
                      <span class="badge-pill maroon">${esc(ch.produk)}</span>
                      <span class="badge-pill ${stCls}">${esc(ch.latestStatus)}${ch.latestExp ? ' • ' + esc(KookieApp.formatDateID(ch.latestExp)) : ''}</span>
                    </div>
                    <div class="muted" style="font-size:0.74rem;margin-top:2px;">
                      ${latest.email_akun ? (hasMaster
                        ? `<button type="button" class="entity-link sensitive-value" data-fl-master-prod="${esc(ch.produk)}" data-fl-master-email="${esc(latest.email_akun)}">${esc(latest.email_akun)}</button>${latest.profile && latest.profile !== '-' ? ' (' + esc(latest.profile) + ')' : ''} &bull; `
                        : `<span class="sensitive-value">${esc(latest.email_akun)}${latest.profile && latest.profile !== '-' ? ' (' + esc(latest.profile) + ')' : ''}</span> &bull; `) : ''}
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
    if (flProd) flProd.addEventListener('change', (e) => { flowState.produk = e.target.value; flowState.page = 1; renderAlurListInto(hostEl, onBackToTable); });

    const flSort = document.getElementById('flSort');
    if (flSort) flSort.addEventListener('change', (e) => { flowState.sortBy = e.target.value; flowState.page = 1; renderAlurListInto(hostEl, onBackToTable); });

    const flReset = document.getElementById('flReset');
    if (flReset) {
      flReset.addEventListener('click', () => {
        flowState.filter = 'CHAINED';
        flowState.produk = 'ALL';
        flowState.sortBy = 'latest_desc';
        flowState.search = '';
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
          KookieApp.preserveFocusRender('flSearch', () => renderAlurListInto(hostEl, onBackToTable));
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
        const cBtn = e.target.closest('[data-fl-contact]');
        if (cBtn) {
          e.stopPropagation();
          openContactDrawer({ nama: cBtn.dataset.flContact, no_wa: cBtn.dataset.flWa || '' });
          return;
        }
        const mBtn = e.target.closest('[data-fl-master-email]');
        if (mBtn) {
          e.stopPropagation();
          openMasterDrawer(mBtn.dataset.flMasterProd, mBtn.dataset.flMasterEmail);
          return;
        }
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
    openContactDrawer,
    openMasterDrawer,
    openCommandPalette,
    renderAlurListInto,
    setFilter(f) {
      flowState.filter = f || 'CHAINED';
      flowState.page = 1;
    }
  };
})();
