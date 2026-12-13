/**
 * KOOKIE STORE HUB v4.4 — KAS PRIBADI & ADVANCED FINANCIAL PLANNER
 * Terisolasi 100% dari Omzet/Laba Kookie Store dan Hak Bersih Kuliner Ibu Intan.
 * 5 Sub-Tab Lengkap dengan Akses Edit Penuh:
 * 1. Ringkasan & Net Worth (Net Worth, Monthly/Annual Summary, Gaji BPR->Seabank, Simulasi Gaji & Kookie)
 * 2. Budget & Checker (Model 2 Pokok/Invest/Pribadi/Darurat/Sodakoh + Spending/Bills Budget vs Realisasi %)
 * 3. Aset, Sinking & Emas (Sinking Fund, Invest/Savings, Financial Goals + FV, Engine Emas, Asset Non-Cash)
 * 4. Utang, CC & Titipan BCA (Titipan BCA, Credit Card Tracker, Utang/Cicilan/PayLater, Piutang Pribadi)
 * 5. Mutasi & Setup Pos (Mutasi Lengkap + Editor Tambah/Rename/Hapus Kategori Income, Bills, Spending)
 */

(function () {
  const NAMA_BULAN = [
    '', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  const FLOW_TYPES = [
    'Income', 'Bills', 'Spending', 'Invest/Saving',
    'Sinking Fund', 'Financial Goals', 'Credit Card',
    'Utang/Cicilan', 'Piutang'
  ];

  const pribadiState = {
    subTab: 'ringkasan', // 'ringkasan' | 'budget' | 'aset' | 'utang' | 'mutasi'
    tahun: new Date().getFullYear(),
    bulan: new Date().getMonth() + 1,
    rekening: 'ALL',
    flowFilter: 'ALL',
    setupCatTab: 'Spending', // 'Income' | 'Bills' | 'Spending'
    search: '',
    sortCol: 'tanggal',
    sortDir: 'desc',
    page: 1,
    pageSize: 50,
    showAll: false
  };

  function getPlanner() {
    if (!KookieApp.store.personalPlanner) {
      KookieApp.store.personalPlanner = KookieApp.getDefaultPersonalPlanner();
    }
    return KookieApp.store.personalPlanner;
  }

  async function savePlanner(nextPlanner, msg = 'Pengaturan Financial Planner tersimpan!') {
    KookieApp.state.pauseRealtime = true;
    try {
      await KookieApp.savePengaturanKey('personal_planner', nextPlanner);
      KookieApp.showToast(msg);
      renderKasPribadi();
    } catch (err) {
      KookieApp.showToast('Gagal menyimpan planner: ' + err.message);
    } finally {
      KookieApp.state.pauseRealtime = false;
    }
  }

  function uid(prefix) {
    return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  }

  function monthsBetween(fromIso, toIso) {
    if (!toIso) return 0;
    const d1 = fromIso ? new Date(fromIso + 'T00:00:00') : new Date();
    const d2 = new Date(toIso + 'T00:00:00');
    if (isNaN(d1.getTime()) || isNaN(d2.getTime())) return 0;
    const diff = (d2.getFullYear() - d1.getFullYear()) * 12 + (d2.getMonth() - d1.getMonth());
    return Math.max(0, diff);
  }

  function calcFutureValue(presentTarget, inflasiPct, months) {
    const tgt = Number(presentTarget) || 0;
    if (tgt <= 0 || months <= 0) return tgt;
    const r = (Number(inflasiPct) || 0) / 100;
    const years = months / 12;
    return Math.round(tgt * Math.pow(1 + r, years));
  }

  function calcMonthlyGoalSave(fv, currentSaldo, returnPct, months) {
    const gap = Math.max(0, (Number(fv) || 0) - (Number(currentSaldo) || 0));
    if (gap <= 0 || months <= 0) return 0;
    const rm = ((Number(returnPct) || 0) / 100) / 12;
    if (rm <= 0) return Math.round(gap / months);
    const factor = (Math.pow(1 + rm, months) - 1) / rm;
    return factor > 0 ? Math.round(gap / factor) : Math.round(gap / months);
  }

  function rekBadgeForPribadi(rek) {
    const low = String(rek || '').toLowerCase();
    if (low === 'bca') return ' <span class="badge-pill maroon">Titipan &amp; Bebas</span>';
    if (low.includes('seabank intan')) return ' <span class="badge-pill sage">Dana Darurat</span>';
    if (low.includes('tabungan lebaran')) return ' <span class="badge-pill butter">Setoran BPR</span>';
    if (low.includes('bank bpr')) return ' <span class="badge-pill maroon">Gaji (Endap 30rb)</span>';
    if (low === 'seabank') return ' <span class="badge-pill sage">Tagihan &amp; Bulanan</span>';
    if (low.includes('bsi geri')) return ' <span class="badge-pill butter">Tarik Tunai</span>';
    if (low.includes('bank jatim')) return ' <span class="badge-pill maroon">Honor &amp; Usaha Lain</span>';
    if (low === 'tunai') return ' <span class="badge-pill">Dompet Fisik</span>';
    return '';
  }

  // Klasifikasi transaksi Arus Luar Bisnis (lama maupun baru) ke (flowType, posName)
  function classifyPersonalTx(t, planner) {
    const rawJenis = String(t.jenis_akun || '').trim();
    const rawProd = String(t.nama_produk || '').trim();
    const arusLow = String(t.arus_kas || '').toLowerCase();

    if (FLOW_TYPES.some(ft => ft.toLowerCase() === rawJenis.toLowerCase())) {
      const matched = FLOW_TYPES.find(ft => ft.toLowerCase() === rawJenis.toLowerCase());
      return { flowType: matched, posName: (rawProd && rawProd !== '-') ? rawProd : (t.nama_pihak || '-') };
    }

    const hay = `${t.nama_pihak || ''} ${t.catatan || ''} ${rawProd}`.toLowerCase();
    if (arusLow === 'masuk') {
      if (hay.includes('gaji')) return { flowType: 'Income', posName: 'Gaji' };
      if (hay.includes('bonus')) return { flowType: 'Income', posName: 'Bonus' };
      if (hay.includes('honor') || hay.includes('usaha')) return { flowType: 'Income', posName: 'Hasil Usaha' };
      return { flowType: 'Income', posName: (rawProd && rawProd !== '-') ? rawProd : 'Lainnya' };
    }

    // Deteksi otomatis kata kunci dari data lama agar langsung masuk pos Budget!
    const kwMap = [
      ['Bills', 'Wifi indihome', ['wifi', 'indihome', 'biznet', 'internet']],
      ['Bills', 'Token Listrik', ['token listrik', 'token']],
      ['Bills', 'Listrik', ['listrik', 'pln']],
      ['Bills', 'Pulsa/Kuota', ['pulsa', 'kuota', 'paket data', 'telkomsel', 'xl', 'im3']],
      ['Bills', 'BPJS', ['bpjs']],
      ['Bills', 'Tabungan Rutin BPR', ['tabungan lebaran', 'tabungan bpr', 'tabungan rutin']],
      ['Bills', 'Admin Bank', ['admin bpr', 'admin bank', 'biaya admin']],
      ['Spending', 'Makan/minum', ['makan', 'minum', 'mamin']],
      ['Spending', 'Jajan', ['jajan', 'kopi', 'snack']],
      ['Spending', 'BBM', ['bbm', 'bensin', 'pertalite', 'pertamax']],
      ['Spending', 'Transport', ['transport', 'servis', 'service', 'grab', 'gojek', 'parkir', 'tol']],
      ['Spending', 'Belanja Pribadi', ['make up', 'makeup', 'skincare', 'belanja pribadi', 'fashion']],
      ['Spending', 'Obat-Obatan & Vitamin', ['obat', 'vitamin', 'pembalut', 'apotek']],
      ['Spending', 'Infaq / Sedekah', ['infaq', 'sedekah', 'sodakoh', 'masjid']],
      ['Spending', 'Kebutuhan Harian', ['alfamart', 'indomaret', 'sabun', 'kebutuhan harian']],
      ['Utang/Cicilan', 'PayLater', ['paylater', 'spay', 'cicilan']]
    ];
    for (let i = 0; i < kwMap.length; i++) {
      const [ft, pos, kws] = kwMap[i];
      if (kws.some(w => hay.includes(w))) return { flowType: ft, posName: pos };
    }
    return { flowType: 'Spending', posName: (rawProd && rawProd !== '-') ? rawProd : 'Kebutuhan Harian' };
  }

  function computePersonalStats(d, planner) {
    const allTxs = KookieApp.store.transaksi || [];
    const filterY = pribadiState.tahun;
    const filterM = pribadiState.bulan;
    const yearForAnnual = filterY === 'ALL' ? new Date().getFullYear() : Number(filterY);

    const monthSum = {
      income: 0, bills: 0, spending: 0, invest: 0, sinking: 0, goals: 0, ccSpend: 0, ccPay: 0, cicilanPaid: 0, piutangNet: 0
    };
    const annualSum = {
      income: 0, bills: 0, spending: 0, invest: 0, sinking: 0, goals: 0, cicilanPaid: 0
    };

    const spentByPos = {}; // lower(posName) -> amount in selected period
    const sfFlow = {};     // lower(name) -> { in, out } all-time from tx
    const invFlow = {};    // lower(name) -> { in, out } all-time from tx
    const fgFlow = {};     // lower(name) -> { in, out } all-time from tx
    const ccFlow = {};     // lower(name) -> { spend, pay } all-time from tx

    allTxs.forEach(t => {
      if (KookieApp.isPiutangMethod(t.metode_bayar) || KookieApp.isArchiveMethod(t.metode_bayar)) return;
      const katLow = String(t.kategori_transaksi || '').toLowerCase();
      if (katLow !== 'arus luar bisnis') return;

      const tgl = String(t.tanggal || '');
      const y = tgl.length >= 4 ? Number(tgl.slice(0, 4)) : 0;
      const m = tgl.length >= 7 ? Number(tgl.slice(5, 7)) : 0;
      const inPeriod = (filterY === 'ALL' || y === Number(filterY)) && (filterM === 'ALL' || m === Number(filterM));
      const inAnnual = (filterY === 'ALL') || (y === yearForAnnual);

      const nom = Number(t.nominal) || 0;
      const isIn = String(t.arus_kas || '').toLowerCase() === 'masuk';
      const { flowType, posName } = classifyPersonalTx(t, planner);
      const posLow = String(posName || '').trim().toLowerCase();

      // Akumulasi all-time untuk Sinking Fund, Invest, Goals & Credit Card
      if (flowType === 'Sinking Fund' && posLow) {
        if (!sfFlow[posLow]) sfFlow[posLow] = { in: 0, out: 0 };
        if (isIn) sfFlow[posLow].out += nom; else sfFlow[posLow].in += nom;
      } else if (flowType === 'Invest/Saving' && posLow) {
        if (!invFlow[posLow]) invFlow[posLow] = { in: 0, out: 0 };
        if (isIn) invFlow[posLow].out += nom; else invFlow[posLow].in += nom;
      } else if (flowType === 'Financial Goals' && posLow) {
        if (!fgFlow[posLow]) fgFlow[posLow] = { in: 0, out: 0 };
        if (isIn) fgFlow[posLow].out += nom; else fgFlow[posLow].in += nom;
      } else if (flowType === 'Credit Card' && posLow) {
        if (!ccFlow[posLow]) ccFlow[posLow] = { spend: 0, pay: 0 };
        // Catatan CC: kalau metode_bayar '-' atau sama dengan nama CC -> gesek CC (spending); kalau keluar dari bank -> bayar tagihan CC
        const metLow = String(t.metode_bayar || '').trim().toLowerCase();
        const isCcPay = !isIn && metLow && metLow !== '-' && metLow !== posLow && !metLow.includes('credit card');
        if (isCcPay) ccFlow[posLow].pay += nom;
        else ccFlow[posLow].spend += nom;
      }

      if (inPeriod) {
        if (flowType === 'Income' || (isIn && flowType !== 'Piutang' && flowType !== 'Sinking Fund' && flowType !== 'Invest/Saving' && flowType !== 'Financial Goals')) {
          monthSum.income += nom;
        } else if (flowType === 'Bills') {
          monthSum.bills += nom;
          spentByPos[posLow] = (spentByPos[posLow] || 0) + nom;
        } else if (flowType === 'Spending') {
          monthSum.spending += nom;
          spentByPos[posLow] = (spentByPos[posLow] || 0) + nom;
        } else if (flowType === 'Invest/Saving') {
          if (!isIn) monthSum.invest += nom;
          spentByPos[posLow] = (spentByPos[posLow] || 0) + (!isIn ? nom : 0);
        } else if (flowType === 'Sinking Fund') {
          if (!isIn) monthSum.sinking += nom;
        } else if (flowType === 'Financial Goals') {
          if (!isIn) monthSum.goals += nom;
        } else if (flowType === 'Utang/Cicilan') {
          if (!isIn) monthSum.cicilanPaid += nom;
          spentByPos[posLow] = (spentByPos[posLow] || 0) + (!isIn ? nom : 0);
        } else if (flowType === 'Piutang') {
          monthSum.piutangNet += (isIn ? -nom : nom);
        } else if (flowType === 'Credit Card') {
          const metLow = String(t.metode_bayar || '').trim().toLowerCase();
          const isCcPay = !isIn && metLow && metLow !== '-' && metLow !== posLow;
          if (isCcPay) monthSum.ccPay += nom; else monthSum.ccSpend += nom;
        }
      }

      if (inAnnual) {
        if (flowType === 'Income') annualSum.income += nom;
        else if (flowType === 'Bills') annualSum.bills += nom;
        else if (flowType === 'Spending') annualSum.spending += nom;
        else if (flowType === 'Invest/Saving' && !isIn) annualSum.invest += nom;
        else if (flowType === 'Sinking Fund' && !isIn) annualSum.sinking += nom;
        else if (flowType === 'Financial Goals' && !isIn) annualSum.goals += nom;
        else if (flowType === 'Utang/Cicilan' && !isIn) annualSum.cicilanPaid += nom;
      }
    });

    // Hitung Transfer Antar Kas untuk Tabungan Rutin BPR agar otomatis masuk realisasi pos 'Tabungan Rutin BPR'!
    allTxs.forEach(t => {
      if (String(t.kategori_transaksi || '').toLowerCase() !== 'transfer antar kas') return;
      if (String(t.arus_kas || '').toLowerCase() !== 'masuk') return;
      if (!String(t.metode_bayar || '').toLowerCase().includes('tabungan lebaran')) return;
      const tgl = String(t.tanggal || '');
      const y = tgl.length >= 4 ? Number(tgl.slice(0, 4)) : 0;
      const m = tgl.length >= 7 ? Number(tgl.slice(5, 7)) : 0;
      if ((filterY === 'ALL' || y === Number(filterY)) && (filterM === 'ALL' || m === Number(filterM))) {
        const nom = Number(t.nominal) || 0;
        spentByPos['tabungan rutin bpr'] = (spentByPos['tabungan rutin bpr'] || 0) + nom;
        monthSum.invest += nom;
      }
    });

    // Hitung Sinking Funds, Invest/Savings, Financial Goals, Emas, Asset Non-Cash, CC, Utang & Piutang
    const sinkingComputed = (planner.sinking_funds || []).map(sf => {
      const fl = sfFlow[String(sf.name || '').trim().toLowerCase()] || { in: 0, out: 0 };
      const progress = (Number(sf.saldo_awal) || 0) + fl.in;
      const used = (Number(sf.terpakai) || 0) + fl.out;
      const left = Math.max(0, progress - used);
      const months = monthsBetween(KookieApp.todayISO(), sf.deadline);
      const remaining = Math.max(0, (Number(sf.target) || 0) - left);
      const targetPerBulan = months > 0 ? Math.round(remaining / months) : remaining;
      const pct = (Number(sf.target) || 0) > 0 ? Math.min(100, Math.round((left / Number(sf.target)) * 100)) : 0;
      return { ...sf, progress, used, left, months, targetPerBulan, pct };
    });

    const investComputed = (planner.invest_savings || []).map(iv => {
      const fl = invFlow[String(iv.name || '').trim().toLowerCase()] || { in: 0, out: 0 };
      const progress = (Number(iv.saldo_awal) || 0) + fl.in;
      const used = (Number(iv.terpakai) || 0) + fl.out;
      const left = Math.max(0, progress - used);
      return { ...iv, progress, used, left };
    });

    const goalsComputed = (planner.financial_goals || []).map(fg => {
      const fl = fgFlow[String(fg.name || '').trim().toLowerCase()] || { in: 0, out: 0 };
      const progress = (Number(fg.saldo_awal) || 0) + fl.in;
      const used = (Number(fg.terpakai) || 0) + fl.out;
      const left = Math.max(0, progress - used);
      const totalMonths = monthsBetween(fg.start_date || KookieApp.todayISO(), fg.deadline);
      const remMonths = monthsBetween(KookieApp.todayISO(), fg.deadline);
      const fv = calcFutureValue(fg.target, fg.inflasi_pct, totalMonths || remMonths);
      const monthlySave = calcMonthlyGoalSave(fv, left, fg.return_pct, remMonths);
      const pct = fv > 0 ? Math.min(100, Math.round((left / fv) * 100)) : 0;
      return { ...fg, progress, used, left, remMonths, fv, monthlySave, pct };
    });

    // Emas
    const emasCfg = planner.emas || { harga_beli_per_gram: 2278000, harga_buyback_per_gram: 2143000, holdings: [] };
    let totalGramEmas = 0, totalModalEmas = 0;
    (emasCfg.holdings || []).forEach(h => {
      totalGramEmas += Number(h.gram) || 0;
      totalModalEmas += Number(h.harga_beli_total) || 0;
    });
    const buybackPerGr = Number(emasCfg.harga_buyback_per_gram) || 0;
    const nilaiEmasSekarang = Math.round(totalGramEmas * buybackPerGr);
    const rerataModalEmas = totalGramEmas > 0 ? Math.round(totalModalEmas / totalGramEmas) : 0;
    const potensiLabaEmas = nilaiEmasSekarang - totalModalEmas;

    // Asset Non-Cash
    const totalAssetNonCash = (planner.assets_non_cash || []).reduce((s, a) => s + (Number(a.nilai) || 0), 0);

    // Credit Cards
    const ccComputed = (planner.credit_cards || []).map(cc => {
      const fl = ccFlow[String(cc.name || '').trim().toLowerCase()] || { spend: 0, pay: 0 };
      const limit = Number(cc.limit) || 0;
      const spending = fl.spend;
      const payment = fl.pay;
      const sisaTagihan = Math.max(0, (Number(cc.sisa_tagihan_awal) || 0) + spending - payment);
      const utilPct = limit > 0 ? Math.round((sisaTagihan / limit) * 100) : 0;
      return { ...cc, limit, spending, payment, sisaTagihan, utilPct };
    });
    const totalTagihanCC = ccComputed.reduce((s, c) => s + c.sisaTagihan, 0);

    // Utang / Cicilan & Piutang Pribadi
    const totalUtangUnpaid = (planner.utang_cicilan || []).reduce((s, u) => s + Math.max(0, (Number(u.total) || 0) - (Number(u.paid) || 0)), 0);
    const totalPiutangUnpaid = (planner.piutang_pribadi || []).reduce((s, p) => s + Math.max(0, (Number(p.total) || 0) - (Number(p.paid) || 0)), 0);

    // Net Worth Pribadi (Saldo Rekening Pribadi dikurangi Wajib Mengendap BCA titipan orang tua + Aset + Emas + Piutang - Utang - CC)
    const rawSaldoRekPribadi = (d.kasPribadi || []).reduce((s, r) => s + r.saldoAkhir, 0);
    const wajibEndapBca = (d.titipanBca && d.titipanBca.wajibMengendap) || 0;
    const saldoCashPribadiMurni = rawSaldoRekPribadi - wajibEndapBca;

    const totalSinking = sinkingComputed.reduce((s, x) => s + x.left, 0);
    const totalInvest = investComputed.reduce((s, x) => s + x.left, 0);
    const totalGoals = goalsComputed.reduce((s, x) => s + x.left, 0);
    const totalBucketAlokasi = totalSinking + totalInvest + totalGoals;

    const totalCashDanAsset = saldoCashPribadiMurni + nilaiEmasSekarang + totalAssetNonCash + totalPiutangUnpaid;
    const totalKewajiban = totalUtangUnpaid + totalTagihanCC;
    const netWorth = totalCashDanAsset - totalKewajiban;

    // Saldo Awal Checker (ala Loka Journey): apakah dana di rekening pribadi cukup menutup semua bucket tabungan?
    const danaBebasSiapPakai = saldoCashPribadiMurni - totalBucketAlokasi;

    return {
      monthSum,
      annualSum,
      yearForAnnual,
      spentByPos,
      sinkingComputed,
      investComputed,
      goalsComputed,
      emas: {
        ...emasCfg,
        totalGram: Math.round(totalGramEmas * 1000) / 1000,
        totalModal: totalModalEmas,
        rerataModal: rerataModalEmas,
        nilaiSekarang: nilaiEmasSekarang,
        potensiLaba: potensiLabaEmas
      },
      totalAssetNonCash,
      ccComputed,
      totalTagihanCC,
      totalUtangUnpaid,
      totalPiutangUnpaid,
      rawSaldoRekPribadi,
      wajibEndapBca,
      saldoCashPribadiMurni,
      totalSinking,
      totalInvest,
      totalGoals,
      totalBucketAlokasi,
      danaBebasSiapPakai,
      totalCashDanAsset,
      totalKewajiban,
      netWorth
    };
  }

  function sortMutasi(list, col, dir) {
    const mult = dir === 'asc' ? 1 : -1;
    const cmpStr = (a, b) => String(a || '').localeCompare(String(b || ''), 'id', { sensitivity: 'base' });
    const cmpDate = (a, b) => {
      const c = String(a.tanggal || '').localeCompare(String(b.tanggal || ''));
      return c !== 0 ? c : (Number(a.id) - Number(b.id));
    };
    list.sort((a, b) => {
      switch (col) {
        case 'kode': return cmpStr(a.kode, b.kode) * mult;
        case 'kategori': return (cmpStr(a.kategori_transaksi, b.kategori_transaksi) * mult) || -cmpDate(a, b);
        case 'pihak': return (cmpStr(a.nama_pihak, b.nama_pihak) * mult) || -cmpDate(a, b);
        case 'rekening': return (cmpStr(a.metode_bayar, b.metode_bayar) * mult) || -cmpDate(a, b);
        case 'masuk': return (((a.arus_kas === 'Masuk' ? Number(a.nominal) : -1) - (b.arus_kas === 'Masuk' ? Number(b.nominal) : -1)) * mult) || -cmpDate(a, b);
        case 'keluar': return (((a.arus_kas === 'Keluar' ? Number(a.nominal) : -1) - (b.arus_kas === 'Keluar' ? Number(b.nominal) : -1)) * mult) || -cmpDate(a, b);
        case 'tanggal':
        default:
          return cmpDate(a, b) * mult;
      }
    });
  }

  // ==================== RENDER UTAMA KAS PRIBADI v4.4 ====================

  function renderKasPribadi() {
    const container = document.getElementById('view-kas-pribadi');
    if (!container) return;

    const d = KookieApp.computeAnalytics({ tahun: pribadiState.tahun, bulan: pribadiState.bulan });
    const planner = getPlanner();
    const ps = computePersonalStats(d, planner);
    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;
    const fDate = (v) => KookieApp.formatDateID(v);

    const bulanOpts = `<option value="ALL" ${pribadiState.bulan === 'ALL' ? 'selected' : ''}>Semua Bulan</option>` +
      NAMA_BULAN.slice(1).map((n, i) => `<option value="${i + 1}" ${Number(pribadiState.bulan) === i + 1 ? 'selected' : ''}>${n}</option>`).join('');
    const tahunOpts = `<option value="ALL" ${pribadiState.tahun === 'ALL' ? 'selected' : ''}>Semua Tahun</option>` +
      d.periode.daftarTahun.map(y => `<option value="${y}" ${Number(pribadiState.tahun) === y ? 'selected' : ''}>${y}</option>`).join('');

    const periodeLabel = pribadiState.tahun === 'ALL'
      ? 'Seluruh Waktu'
      : (pribadiState.bulan === 'ALL' ? `Tahun ${pribadiState.tahun}` : `${NAMA_BULAN[Number(pribadiState.bulan)]} ${pribadiState.tahun}`);

    let bodyHtml = '';
    if (pribadiState.subTab === 'ringkasan') bodyHtml = buildRingkasanTab(d, planner, ps, esc, fmt, periodeLabel);
    else if (pribadiState.subTab === 'budget') bodyHtml = buildBudgetTab(d, planner, ps, esc, fmt, periodeLabel);
    else if (pribadiState.subTab === 'aset') bodyHtml = buildAsetTab(d, planner, ps, esc, fmt, fDate);
    else if (pribadiState.subTab === 'utang') bodyHtml = buildUtangTab(d, planner, ps, esc, fmt, fDate);
    else bodyHtml = buildMutasiSetupTab(d, planner, ps, esc, fmt, fDate, periodeLabel);

    container.innerHTML = `
      <div class="section-bar">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <div class="dash-greeting">Kas Pribadi &amp; Financial Planner</div>
            <span class="seoul-chip">🌸 v4.4 Editable</span>
          </div>
          <p class="dash-meta">Terisolasi 100% dari Kookie Store &amp; Kas Ibu &bull; Periode: <b>${esc(periodeLabel)}</b></p>
        </div>
        <div class="controls-row">
          <select id="prbGlobalBulan" class="clay-select" aria-label="Filter Bulan">${bulanOpts}</select>
          <select id="prbGlobalTahun" class="clay-select" aria-label="Filter Tahun">${tahunOpts}</select>
          <button type="button" id="btnPrbQuickTx" class="btn-primary sm">
            <i data-lucide="plus"></i><span>Catat Pribadi</span>
          </button>
          <button type="button" id="btnPrbQuickGaji" class="btn-pill butter">
            <i data-lucide="banknote"></i><span>Gaji BPR</span>
          </button>
          <button type="button" id="btnPrbQuickTrf" class="btn-pill">
            <i data-lucide="arrow-right-left"></i><span>Transfer</span>
          </button>
        </div>
      </div>

      <div class="planner-tabs-wrap">
        <div class="subtab-pills" style="flex-wrap:wrap;">
          <button type="button" class="subtab-btn ${pribadiState.subTab === 'ringkasan' ? 'active' : ''}" data-p4-tab="ringkasan">
            <i data-lucide="pie-chart"></i><span>Ringkasan &amp; Net Worth</span>
          </button>
          <button type="button" class="subtab-btn ${pribadiState.subTab === 'budget' ? 'active' : ''}" data-p4-tab="budget">
            <i data-lucide="target"></i><span>Budget &amp; Checker</span>
          </button>
          <button type="button" class="subtab-btn ${pribadiState.subTab === 'aset' ? 'active' : ''}" data-p4-tab="aset">
            <i data-lucide="gem"></i><span>Aset, Sinking &amp; Emas</span>
          </button>
          <button type="button" class="subtab-btn ${pribadiState.subTab === 'utang' ? 'active' : ''}" data-p4-tab="utang">
            <i data-lucide="credit-card"></i><span>Utang, CC &amp; Titipan BCA</span>
          </button>
          <button type="button" class="subtab-btn ${pribadiState.subTab === 'mutasi' ? 'active' : ''}" data-p4-tab="mutasi">
            <i data-lucide="sliders-horizontal"></i><span>Mutasi &amp; Setup Pos</span>
          </button>
        </div>
      </div>

      <div id="prbTabHost">${bodyHtml}</div>
    `;

    bindKasPribadiEvents(container, d, planner, ps);
    if (window.lucide) lucide.createIcons();
    if (typeof KookieApp.scheduleTableScrollSync === 'function') KookieApp.scheduleTableScrollSync();
  }

  // ==================== SUB-TAB 1: RINGKASAN & NET WORTH ====================

  function buildRingkasanTab(d, planner, ps, esc, fmt, periodeLabel) {
    const ms = ps.monthSum;
    const an = ps.annualSum;
    const sisaBulan = ms.income - ms.bills - ms.spending - ms.invest - ms.sinking - ms.goals - ms.cicilanPaid - ms.ccPay;
    const kSim = planner.kookie_sim || { penghasilan: 1324110, allocations: [] };
    const salBase = Number(planner.salary_base) || 2388323;

    return `
      <!-- NET WORTH HERO -->
      <div class="networth-hero">
        <div class="networth-hero-top">
          <div>
            <div style="font-size:0.74rem;opacity:0.86;letter-spacing:0.04em;text-transform:uppercase;font-weight:700;">Kekayaan Bersih Pribadi (Net Worth)</div>
            <div class="networth-main-num sensitive-value">${fmt(ps.netWorth)}</div>
            <div style="font-size:0.74rem;opacity:0.84;margin-top:3px;">
              Sudah mengeluarkan <b>Wajib Mengendap Titipan BCA (${fmt(ps.wajibEndapBca)})</b> agar kekayaan pribadimu murni &amp; akurat.
            </div>
          </div>
          <div style="text-align:right;">
            <span class="badge-pill ${ps.danaBebasSiapPakai >= 0 ? 'sage' : 'terracotta'}" style="font-size:0.75rem;">
              Saldo Checker: ${ps.danaBebasSiapPakai >= 0 ? 'Balanced ✓' : 'Kurang ' + fmt(Math.abs(ps.danaBebasSiapPakai))}
            </span>
            <div style="font-size:0.72rem;opacity:0.85;margin-top:4px;">Dana Bebas di Luar Tabungan: <b class="sensitive-value">${fmt(ps.danaBebasSiapPakai)}</b></div>
          </div>
        </div>
        <div class="networth-grid-4">
          <div class="nw-mini">
            <span>Cash Rekening Pribadi (Net)</span>
            <strong class="sensitive-value">${fmt(ps.saldoCashPribadiMurni)}</strong>
          </div>
          <div class="nw-mini">
            <span>Emas (${ps.emas.totalGram}g) + Aset Lain</span>
            <strong class="sensitive-value">${fmt(ps.emas.nilaiSekarang + ps.totalAssetNonCash)}</strong>
          </div>
          <div class="nw-mini">
            <span>Piutang Pribadi (Unpaid)</span>
            <strong class="sensitive-value">${fmt(ps.totalPiutangUnpaid)}</strong>
          </div>
          <div class="nw-mini">
            <span>Utang / Cicilan + Kartu Kredit</span>
            <strong class="sensitive-value" style="color:#FFC0B0;">-${fmt(ps.totalKewajiban)}</strong>
          </div>
        </div>
      </div>

      <!-- MONTHLY & ANNUAL SUMMARY -->
      <div class="global-grid-2">
        <div class="clay-card">
          <div class="section-head">
            <div>
              <h3 class="section-title">Monthly Financial Summary (${esc(periodeLabel)})</h3>
              <p class="section-sub">Ringkasan arus kas pribadi pada periode terpilih</p>
            </div>
            <span class="badge-pill ${sisaBulan >= 0 ? 'sage' : 'terracotta'} sensitive-value">Sisa: ${fmt(sisaBulan)}</span>
          </div>
          <div class="table-scroll">
            <table class="clay-table dense">
              <tbody>
                <tr><td class="font-bold">Total Income</td><td class="num font-bold text-sage sensitive-value">+${fmt(ms.income)}</td></tr>
                <tr><td>Bills Paid (Tagihan Rutin)</td><td class="num text-terracotta sensitive-value">-${fmt(ms.bills)}</td></tr>
                <tr><td>Total Spending (Harian)</td><td class="num text-terracotta sensitive-value">-${fmt(ms.spending)}</td></tr>
                <tr><td>Monthly Invest / Savings (termasuk BPR)</td><td class="num text-maroon sensitive-value">${fmt(ms.invest)}</td></tr>
                <tr><td>Sinking Fund Saved</td><td class="num sensitive-value">${fmt(ms.sinking)}</td></tr>
                <tr><td>Financial Goals Saved</td><td class="num sensitive-value">${fmt(ms.goals)}</td></tr>
                <tr><td>Cicilan / Utang &amp; CC Paid</td><td class="num text-terracotta sensitive-value">-${fmt(ms.cicilanPaid + ms.ccPay)}</td></tr>
                <tr class="total-row"><td>Sisa Uang Periode Ini</td><td class="num ${sisaBulan >= 0 ? 'text-sage' : 'text-terracotta'} sensitive-value">${fmt(sisaBulan)}</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="clay-card">
          <div class="section-head">
            <div>
              <h3 class="section-title">Annual Summary (${ps.yearForAnnual}) &amp; Alokasi Aset</h3>
              <p class="section-sub">Akumulasi tahunan &amp; total bucket tabungan tersimpan</p>
            </div>
            <button type="button" class="btn-chip" data-p4-jump="aset">Kelola Aset &rarr;</button>
          </div>
          <div class="table-scroll">
            <table class="clay-table dense">
              <tbody>
                <tr><td class="font-bold">Total Income (${ps.yearForAnnual})</td><td class="num font-bold text-sage sensitive-value">+${fmt(an.income)}</td></tr>
                <tr><td>Total Bills + Spending (${ps.yearForAnnual})</td><td class="num text-terracotta sensitive-value">-${fmt(an.bills + an.spending)}</td></tr>
                <tr><td>Total Cicilan / Utang Dibayar (${ps.yearForAnnual})</td><td class="num text-terracotta sensitive-value">-${fmt(an.cicilanPaid)}</td></tr>
                <tr class="subhead-row"><td colspan="2">POSISI BUCKET TABUNGAN &amp; INVESTASI SAAT INI</td></tr>
                <tr><td>Total Sinking Fund (Sisa)</td><td class="num font-bold sensitive-value">${fmt(ps.totalSinking)}</td></tr>
                <tr><td>Total Invest / Savings (Sisa)</td><td class="num font-bold sensitive-value">${fmt(ps.totalInvest)}</td></tr>
                <tr><td>Total Financial Goals (Sisa)</td><td class="num font-bold sensitive-value">${fmt(ps.totalGoals)}</td></tr>
                <tr class="total-row"><td>Total Emas (Nilai Buyback) + Aset Non-Cash</td><td class="num text-maroon sensitive-value">${fmt(ps.emas.nilaiSekarang + ps.totalAssetNonCash)}</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- POSISI SALDO REKENING PRIBADI -->
      <div class="clay-card" style="margin-bottom:14px;">
        <div class="section-head">
          <div>
            <h3 class="section-title">Posisi Saldo Rekening Pribadi &amp; Titipan</h3>
            <p class="section-sub">Klik baris rekening untuk melihat mutasinya &bull; Tambah rekening baru (mis. Uang Brankas / E-Wallet) lewat menu Pengaturan</p>
          </div>
          <button type="button" class="btn-chip" id="btnP4GoSettings"><i data-lucide="sliders-horizontal"></i> Tambah Rekening / Saldo Awal</button>
        </div>
        <div class="table-scroll">
          <table class="clay-table dense">
            <thead>
              <tr>
                <th>Rekening</th>
                <th class="num">Saldo Awal</th>
                <th class="num">Masuk (${esc(periodeLabel)})</th>
                <th class="num">Keluar (${esc(periodeLabel)})</th>
                <th class="num">Saldo Akhir Real</th>
              </tr>
            </thead>
            <tbody id="p4RekBody">
              ${(d.kasPribadi || []).map(r => `
                <tr class="tx-clickable ${r.rekening.toLowerCase() === 'bca' ? 'highlight-bca' : ''}" data-p4-rek="${esc(r.rekening)}">
                  <td class="font-bold">${esc(r.rekening)}${rekBadgeForPribadi(r.rekening)}</td>
                  <td class="num sensitive-value">${fmt(r.saldoAwal)}</td>
                  <td class="num text-sage sensitive-value">${r.masukPeriode ? '+' + fmt(r.masukPeriode) : '-'}</td>
                  <td class="num text-terracotta sensitive-value">${r.keluarPeriode ? '-' + fmt(r.keluarPeriode) : '-'}</td>
                  <td class="num font-bold sensitive-value">${fmt(r.saldoAkhir)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- SIMULASI PEMBAGIAN GAJI & PENGHASILAN KOOKIE (FULL EDIT) -->
      <div class="global-grid-2">
        <div class="clay-card">
          <div class="section-head">
            <div>
              <h3 class="section-title">Simulasi Pembagian Gaji (Model 2)</h3>
              <p class="section-sub">Dasar Gaji Bersih: <b class="sensitive-value">${fmt(salBase)}</b></p>
            </div>
            <button type="button" class="btn-chip maroon" id="btnEditSalSim"><i data-lucide="pencil"></i> Edit Gaji &amp; %</button>
          </div>
          <div class="table-scroll">
            <table class="clay-table dense">
              <thead><tr><th>Kelompok</th><th class="num">Porsi</th><th class="num">Plafon / Bulan</th></tr></thead>
              <tbody>
                ${(planner.salary_groups || []).map(g => `
                  <tr>
                    <td class="font-bold">${esc(g.label)}</td>
                    <td class="num"><span class="badge-pill">${g.pct}%</span></td>
                    <td class="num font-bold sensitive-value">${fmt(Math.round(salBase * (Number(g.pct) || 0) / 100))}</td>
                  </tr>
                `).join('')}
                <tr class="total-row">
                  <td>Total</td>
                  <td class="num">${(planner.salary_groups || []).reduce((s, g) => s + (Number(g.pct) || 0), 0)}%</td>
                  <td class="num text-maroon sensitive-value">${fmt(salBase)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="clay-card">
          <div class="section-head">
            <div>
              <h3 class="section-title">Simulasi Pembagian Uang Kookie</h3>
              <p class="section-sub">Basis Simulasi: <b class="sensitive-value">${fmt(kSim.penghasilan)}</b> (Laba Kookie periode ini: <b class="sensitive-value">${fmt(d.kpi.labaBersih)}</b>)</p>
            </div>
            <div class="controls-row">
              <button type="button" class="btn-chip sage" id="btnSyncKookieLaba" title="Pakai Laba Bersih Kookie periode ini sebagai angka simulasi"><i data-lucide="refresh-cw"></i> Tarik Laba</button>
              <button type="button" class="btn-chip maroon" id="btnEditKookieSim"><i data-lucide="pencil"></i> Edit</button>
            </div>
          </div>
          <div class="table-scroll">
            <table class="clay-table dense">
              <thead><tr><th>Alokasi Kookie</th><th class="num">Porsi</th><th class="num">Nominal</th></tr></thead>
              <tbody>
                ${(kSim.allocations || []).map(a => `
                  <tr>
                    <td class="font-bold">${esc(a.label)}</td>
                    <td class="num"><span class="badge-pill butter">${a.pct}%</span></td>
                    <td class="num font-bold sensitive-value">${fmt(Math.round((Number(kSim.penghasilan) || 0) * (Number(a.pct) || 0) / 100))}</td>
                  </tr>
                `).join('')}
                <tr class="total-row">
                  <td>Total</td>
                  <td class="num">${(kSim.allocations || []).reduce((s, a) => s + (Number(a.pct) || 0), 0)}%</td>
                  <td class="num text-maroon sensitive-value">${fmt(kSim.penghasilan)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  // ==================== SUB-TAB 2: BUDGET & CHECKER ====================

  function buildBudgetTab(d, planner, ps, esc, fmt, periodeLabel) {
    const salBase = Number(planner.salary_base) || 2388323;
    const budgets = planner.budgets || {};
    const allPos = [
      ...(planner.categories.Bills || []).map(name => ({ name, flowType: 'Bills' })),
      ...(planner.categories.Spending || []).map(name => ({ name, flowType: 'Spending' }))
    ];
    // Pastikan semua kunci di budgets tetap tampil meski belum di categories
    const seenLow = new Set(allPos.map(x => x.name.toLowerCase()));
    Object.keys(budgets).forEach(k => {
      if (!seenLow.has(k.toLowerCase())) {
        allPos.push({ name: k, flowType: 'Spending' });
        seenLow.add(k.toLowerCase());
      }
    });

    const rows = allPos.map(item => {
      const cfg = budgets[item.name] || { budget: 0, group: 'Pokok' };
      const budget = Number(cfg.budget) || 0;
      const group = cfg.group || 'Pokok';
      const spent = ps.spentByPos[item.name.toLowerCase()] || 0;
      const sisa = budget - spent;
      const pct = budget > 0 ? Math.round((spent / budget) * 100) : (spent > 0 ? 100 : 0);
      return { ...item, budget, group, spent, sisa, pct };
    });

    // Ringkasan Checker per Kelompok Gaji (Pokok, Invest, Dana Pribadi, Dana Darurat, Sodakoh)
    const groupSummary = (planner.salary_groups || []).map(g => {
      const plafon = Math.round(salBase * (Number(g.pct) || 0) / 100);
      const myRows = rows.filter(r => String(r.group).toLowerCase() === String(g.id).toLowerCase());
      const totalAnggaranPos = myRows.reduce((s, r) => s + r.budget, 0);
      const totalTerpakai = myRows.reduce((s, r) => s + r.spent, 0);
      return { ...g, plafon, totalAnggaranPos, totalTerpakai, selisihPlafon: plafon - totalAnggaranPos, sisaReal: totalAnggaranPos - totalTerpakai };
    });

    const grandBudget = rows.reduce((s, r) => s + r.budget, 0);
    const grandSpent = rows.reduce((s, r) => s + r.spent, 0);

    return `
      <!-- CHECKER MODEL 2 PER KELOMPOK GAJI -->
      <div class="clay-card" style="margin-bottom:14px;">
        <div class="section-head">
          <div>
            <h3 class="section-title">Checker Budget vs Realisasi per Kelompok Gaji (${esc(periodeLabel)})</h3>
            <p class="section-sub">Plafon dari Gaji Bersih <b class="sensitive-value">${fmt(salBase)}</b> &bull; Klik <b>Edit Gaji &amp; %</b> untuk ubah persentase</p>
          </div>
          <div class="controls-row">
            <button type="button" class="btn-chip maroon" id="btnEditSalSim2"><i data-lucide="pencil"></i> Edit Gaji &amp; %</button>
            <button type="button" class="btn-chip sage" id="btnBulkEditBudgets"><i data-lucide="edit-3"></i> Edit Semua Budget</button>
          </div>
        </div>
        <div class="table-scroll">
          <table class="clay-table dense">
            <thead>
              <tr>
                <th>Kelompok</th>
                <th class="num">Porsi</th>
                <th class="num">Plafon Gaji</th>
                <th class="num">Total Budget Pos</th>
                <th class="num">Terpakai (${esc(periodeLabel)})</th>
                <th class="num">Sisa Anggaran</th>
                <th class="num">Checker Plafon</th>
              </tr>
            </thead>
            <tbody>
              ${groupSummary.map(g => `
                <tr>
                  <td class="font-bold">${esc(g.label)}</td>
                  <td class="num"><span class="badge-pill">${g.pct}%</span></td>
                  <td class="num sensitive-value">${fmt(g.plafon)}</td>
                  <td class="num font-bold sensitive-value">${fmt(g.totalAnggaranPos)}</td>
                  <td class="num text-terracotta font-bold sensitive-value">${fmt(g.totalTerpakai)}</td>
                  <td class="num font-bold ${g.sisaReal >= 0 ? 'text-sage' : 'text-terracotta'} sensitive-value">${fmt(g.sisaReal)}</td>
                  <td class="num"><span class="badge-pill ${g.selisihPlafon >= 0 ? 'sage' : 'terracotta'} sensitive-value">${g.selisihPlafon >= 0 ? 'Sisa ' + fmt(g.selisihPlafon) : 'Over ' + fmt(Math.abs(g.selisihPlafon))}</span></td>
                </tr>
              `).join('')}
              <tr class="total-row">
                <td colspan="2">Total Keseluruhan</td>
                <td class="num sensitive-value">${fmt(salBase)}</td>
                <td class="num sensitive-value">${fmt(grandBudget)}</td>
                <td class="num text-terracotta sensitive-value">${fmt(grandSpent)}</td>
                <td class="num ${(grandBudget - grandSpent) >= 0 ? 'text-sage' : 'text-terracotta'} sensitive-value">${fmt(grandBudget - grandSpent)}</td>
                <td class="num"><span class="badge-pill ${(salBase - grandBudget) >= 0 ? 'sage' : 'terracotta'} sensitive-value">${fmt(salBase - grandBudget)}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- TABEL RINCIAN SPENDING & BILLS (BUDGET VS REALISASI %) -->
      <div class="clay-card">
        <div class="section-head">
          <div>
            <h3 class="section-title">Rincian Pos Bills &amp; Spending — Budget vs Realisasi (%)</h3>
            <p class="section-sub">Klik <b>+ Catat</b> untuk input pengeluaran ke pos tsb, atau klik <b>&#9998;</b> untuk ubah budget &amp; kelompoknya</p>
          </div>
          <button type="button" class="btn-chip" data-p4-jump="mutasi"><i data-lucide="plus"></i> Tambah Pos Kategori</button>
        </div>
        <div class="table-scroll">
          <table class="clay-table dense sticky-actions">
            <thead>
              <tr>
                <th>Pos Pengeluaran / Tagihan</th>
                <th>Tipe &amp; Kelompok</th>
                <th class="num">Budget</th>
                <th>Progres %</th>
                <th class="num">Terpakai</th>
                <th class="num">Sisa</th>
                <th class="num">Aksi</th>
              </tr>
            </thead>
            <tbody id="p4BudgetBody">
              ${rows.map(r => {
                const barCls = r.pct > 100 ? 'over' : (r.pct >= 80 ? 'warn' : '');
                const pctBadge = r.pct > 100 ? 'terracotta' : (r.pct >= 80 ? 'butter' : 'sage');
                return `
                  <tr style="${r.pct > 100 && r.budget > 0 ? 'background:#FFF5F2;' : ''}">
                    <td class="font-bold">${esc(r.name)}</td>
                    <td>
                      <span class="badge-pill ${r.flowType === 'Bills' ? 'maroon' : ''}">${esc(r.flowType)}</span>
                      <span class="badge-pill butter">${esc(r.group)}</span>
                    </td>
                    <td class="num font-bold sensitive-value">${fmt(r.budget)}</td>
                    <td>
                      <div class="budget-bar-wrap">
                        <div class="budget-bar-track"><div class="budget-bar-fill ${barCls}" style="width:${Math.min(100, r.pct)}%;"></div></div>
                        <span class="badge-pill ${pctBadge}">${r.pct}%</span>
                      </div>
                    </td>
                    <td class="num text-terracotta font-bold sensitive-value">${fmt(r.spent)}</td>
                    <td class="num font-bold ${r.sisa >= 0 ? 'text-sage' : 'text-terracotta'} sensitive-value">${fmt(r.sisa)}</td>
                    <td class="num" style="white-space:nowrap;">
                      <button type="button" class="btn-chip sage" data-p4-log-pos="${esc(r.name)}" data-p4-log-flow="${esc(r.flowType)}"><i data-lucide="plus"></i> Catat</button>
                      <button type="button" class="btn-chip" data-p4-edit-bgt="${esc(r.name)}" title="Edit Budget Pos"><i data-lucide="pencil"></i></button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // ==================== SUB-TAB 3: ASET, SINKING FUND, INVEST, GOALS & EMAS ====================

  function buildAsetTab(d, planner, ps, esc, fmt, fDate) {
    const em = ps.emas;
    return `
      <!-- 1. SINKING FUND -->
      <div class="clay-card" style="margin-bottom:14px;">
        <div class="section-head">
          <div>
            <h3 class="section-title">1. Sinking Fund Recap (${ps.sinkingComputed.length} target)</h3>
            <p class="section-sub">Target nabung per bulan otomatis menyesuaikan sisa target &amp; deadline</p>
          </div>
          <button type="button" class="btn-chip maroon" data-p4-add="sinking"><i data-lucide="plus"></i> Tambah Sinking Fund</button>
        </div>
        <div class="table-scroll">
          <table class="clay-table dense sticky-actions">
            <thead>
              <tr>
                <th>Item &amp; Instrumen</th>
                <th class="num">Target</th>
                <th>Deadline</th>
                <th class="num">Target / Bln</th>
                <th class="num">Progress</th>
                <th class="num">Terpakai</th>
                <th class="num">Sisa</th>
                <th class="num">Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${ps.sinkingComputed.map(sf => `
                <tr>
                  <td>
                    <div class="font-bold">${esc(sf.name)}</div>
                    <small class="muted">${esc(sf.instrumen || '-')}${sf.notes ? ' &bull; ' + esc(sf.notes) : ''}</small>
                  </td>
                  <td class="num sensitive-value">${fmt(sf.target)}</td>
                  <td>${sf.deadline ? `${esc(fDate(sf.deadline))}<div class="muted" style="font-size:0.7rem;">${sf.months} bln</div>` : '<span class="muted">-</span>'}</td>
                  <td class="num font-bold text-maroon sensitive-value">${fmt(sf.targetPerBulan)}</td>
                  <td class="num text-sage sensitive-value">${fmt(sf.progress)} <small class="muted">(${sf.pct}%)</small></td>
                  <td class="num text-terracotta sensitive-value">${fmt(sf.used)}</td>
                  <td class="num font-bold sensitive-value">${fmt(sf.left)}</td>
                  <td class="num" style="white-space:nowrap;">
                    <button type="button" class="btn-chip sage" data-p4-bucket-tx="Sinking Fund" data-p4-bucket-name="${esc(sf.name)}" data-p4-bucket-dir="setor">+ Setor</button>
                    <button type="button" class="btn-chip butter" data-p4-bucket-tx="Sinking Fund" data-p4-bucket-name="${esc(sf.name)}" data-p4-bucket-dir="pakai">Pakai</button>
                    <button type="button" class="btn-chip" data-p4-edit="sinking" data-p4-id="${esc(sf.id)}"><i data-lucide="pencil"></i></button>
                    <button type="button" class="btn-chip terracotta" data-p4-del="sinking" data-p4-id="${esc(sf.id)}"><i data-lucide="trash-2"></i></button>
                  </td>
                </tr>
              `).join('') || '<tr><td colspan="8" class="empty-cell">Belum ada target Sinking Fund.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>

      <!-- 2. INVEST / SAVINGS & 3. FINANCIAL GOALS -->
      <div class="global-grid-2">
        <div class="clay-card">
          <div class="section-head">
            <div>
              <h3 class="section-title">2. Invest / Savings Recap</h3>
              <p class="section-sub">Tabungan jangka pendek, dana darurat &amp; uang dingin</p>
            </div>
            <button type="button" class="btn-chip maroon" data-p4-add="invest"><i data-lucide="plus"></i> Tambah</button>
          </div>
          <div class="table-scroll">
            <table class="clay-table dense sticky-actions">
              <thead><tr><th>Pos</th><th class="num">Progress</th><th class="num">Terpakai</th><th class="num">Sisa</th><th class="num">Aksi</th></tr></thead>
              <tbody>
                ${ps.investComputed.map(iv => `
                  <tr>
                    <td><div class="font-bold">${esc(iv.name)}</div><small class="muted">${esc(iv.instrumen || '-')}</small></td>
                    <td class="num text-sage sensitive-value">${fmt(iv.progress)}</td>
                    <td class="num text-terracotta sensitive-value">${fmt(iv.used)}</td>
                    <td class="num font-bold sensitive-value">${fmt(iv.left)}</td>
                    <td class="num" style="white-space:nowrap;">
                      <button type="button" class="btn-chip sage" data-p4-bucket-tx="Invest/Saving" data-p4-bucket-name="${esc(iv.name)}" data-p4-bucket-dir="setor">+ Setor</button>
                      <button type="button" class="btn-chip" data-p4-edit="invest" data-p4-id="${esc(iv.id)}"><i data-lucide="pencil"></i></button>
                      <button type="button" class="btn-chip terracotta" data-p4-del="invest" data-p4-id="${esc(iv.id)}"><i data-lucide="trash-2"></i></button>
                    </td>
                  </tr>
                `).join('') || '<tr><td colspan="5" class="empty-cell">Belum ada pos Invest/Savings.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>

        <div class="clay-card">
          <div class="section-head">
            <div>
              <h3 class="section-title">3. Financial Goals (Kalkulator Inflasi &amp; FV)</h3>
              <p class="section-sub">Target jangka panjang + hitung otomatis Future Value &amp; nabung/bulan</p>
            </div>
            <button type="button" class="btn-chip maroon" data-p4-add="goal"><i data-lucide="plus"></i> Tambah Goal</button>
          </div>
          <div class="table-scroll">
            <table class="clay-table dense sticky-actions">
              <thead><tr><th>Goal</th><th class="num">Est. FV</th><th class="num">Nabung/Bln</th><th class="num">Sisa Dana</th><th class="num">Aksi</th></tr></thead>
              <tbody>
                ${ps.goalsComputed.map(fg => `
                  <tr>
                    <td>
                      <div class="font-bold">${esc(fg.name)}</div>
                      <small class="muted">${esc(fg.instrumen || '-')} &bull; Inflasi ${fg.inflasi_pct}% / Return ${fg.return_pct}%${fg.deadline ? ' &bull; ' + esc(fDate(fg.deadline)) : ''}</small>
                    </td>
                    <td class="num sensitive-value">${fmt(fg.fv)}</td>
                    <td class="num font-bold text-maroon sensitive-value">${fmt(fg.monthlySave)}</td>
                    <td class="num font-bold text-sage sensitive-value">${fmt(fg.left)} <small class="muted">(${fg.pct}%)</small></td>
                    <td class="num" style="white-space:nowrap;">
                      <button type="button" class="btn-chip sage" data-p4-bucket-tx="Financial Goals" data-p4-bucket-name="${esc(fg.name)}" data-p4-bucket-dir="setor">+ Setor</button>
                      <button type="button" class="btn-chip" data-p4-edit="goal" data-p4-id="${esc(fg.id)}"><i data-lucide="pencil"></i></button>
                      <button type="button" class="btn-chip terracotta" data-p4-del="goal" data-p4-id="${esc(fg.id)}"><i data-lucide="trash-2"></i></button>
                    </td>
                  </tr>
                `).join('') || '<tr><td colspan="5" class="empty-cell">Belum ada Financial Goals.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- 4. PORTOFOLIO EMAS (ENGINE EMAS) & 5. ASSET NON-CASH -->
      <div class="global-grid-2">
        <div class="clay-card">
          <div class="section-head">
            <div>
              <h3 class="section-title">4. Portofolio Emas (Engine Emas)</h3>
              <p class="section-sub">Total: <b>${em.totalGram} gram</b> &bull; Nilai Buyback: <b class="text-sage sensitive-value">${fmt(em.nilaiSekarang)}</b></p>
            </div>
            <div class="controls-row">
              <button type="button" class="btn-chip butter" id="btnEditHargaEmas"><i data-lucide="sliders-horizontal"></i> Update Harga</button>
              <button type="button" class="btn-chip maroon" data-p4-add="emas"><i data-lucide="plus"></i> Tambah Emas</button>
            </div>
          </div>

          <div class="gold-hero-strip">
            <span>Harga Beli/gr: <b class="sensitive-value">${fmt(em.harga_beli_per_gram)}</b> &bull; Buyback/gr: <b class="sensitive-value">${fmt(em.harga_buyback_per_gram)}</b></span>
            <span>Potensi Untung/Rugi: <strong class="${em.potensiLaba >= 0 ? 'text-sage' : 'text-terracotta'} sensitive-value">${em.potensiLaba >= 0 ? '+' : ''}${fmt(em.potensiLaba)}</strong></span>
          </div>

          <div class="table-scroll">
            <table class="clay-table dense sticky-actions">
              <thead><tr><th>Label / Tgl</th><th class="num">Gram</th><th class="num">Modal Beli</th><th class="num">Nilai Kini</th><th class="num">Aksi</th></tr></thead>
              <tbody>
                ${(em.holdings || []).map(h => {
                  const valNow = Math.round((Number(h.gram) || 0) * (Number(em.harga_buyback_per_gram) || 0));
                  return `
                    <tr>
                      <td><div class="font-bold">${esc(h.label)}</div><small class="muted">${esc(fDate(h.tanggal))}${h.notes ? ' &bull; ' + esc(h.notes) : ''}</small></td>
                      <td class="num font-bold">${h.gram}g</td>
                      <td class="num sensitive-value">${fmt(h.harga_beli_total)}</td>
                      <td class="num font-bold text-sage sensitive-value">${fmt(valNow)}</td>
                      <td class="num" style="white-space:nowrap;">
                        <button type="button" class="btn-chip" data-p4-edit="emas" data-p4-id="${esc(h.id)}"><i data-lucide="pencil"></i></button>
                        <button type="button" class="btn-chip terracotta" data-p4-del="emas" data-p4-id="${esc(h.id)}"><i data-lucide="trash-2"></i></button>
                      </td>
                    </tr>
                  `;
                }).join('') || '<tr><td colspan="5" class="empty-cell">Belum ada kepemilikan emas. Klik <b>+ Tambah Emas</b> jika mulai menabung emas.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>

        <div class="clay-card">
          <div class="section-head">
            <div>
              <h3 class="section-title">5. Asset Lainnya (Non-Cash)</h3>
              <p class="section-sub">Total Estimasi Nilai: <b class="text-maroon sensitive-value">${fmt(ps.totalAssetNonCash)}</b></p>
            </div>
            <button type="button" class="btn-chip maroon" data-p4-add="asset"><i data-lucide="plus"></i> Tambah Aset</button>
          </div>
          <div class="table-scroll">
            <table class="clay-table dense sticky-actions">
              <thead><tr><th>Nama Aset</th><th>Kategori</th><th class="num">Nilai Estimasi</th><th class="num">Aksi</th></tr></thead>
              <tbody>
                ${(planner.assets_non_cash || []).map(a => `
                  <tr>
                    <td><div class="font-bold">${esc(a.name)}</div>${a.notes ? `<small class="muted">${esc(a.notes)}</small>` : ''}</td>
                    <td><span class="badge-pill">${esc(a.kategori || 'Barang')}</span></td>
                    <td class="num font-bold sensitive-value">${fmt(a.nilai)}</td>
                    <td class="num" style="white-space:nowrap;">
                      <button type="button" class="btn-chip" data-p4-edit="asset" data-p4-id="${esc(a.id)}"><i data-lucide="pencil"></i></button>
                      <button type="button" class="btn-chip terracotta" data-p4-del="asset" data-p4-id="${esc(a.id)}"><i data-lucide="trash-2"></i></button>
                    </td>
                  </tr>
                `).join('') || '<tr><td colspan="4" class="empty-cell">Belum ada data aset non-cash.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  // ==================== SUB-TAB 4: UTANG, CREDIT CARD, PIUTANG & TITIPAN BCA ====================

  function buildUtangTab(d, planner, ps, esc, fmt, fDate) {
    const bca = d.titipanBca || {};
    return `
      <!-- 1. TITIPAN BCA & DANA DARURAT -->
      <div class="clay-card" style="margin-bottom:14px;">
        <div class="section-head">
          <div>
            <h3 class="section-title">1. Brankas Titipan BCA (Kakung &amp; Ibu)</h3>
            <p class="section-sub">Kakung (${fmt(bca.kakung)}) + Ibu (${fmt(bca.ibuDariKakung)}) + Mutasi Titipan (${fmt(bca.mutasiTransaksi)})</p>
          </div>
          <div class="controls-row">
            <button type="button" id="btnP4TitipanIn" class="btn-chip sage"><i data-lucide="plus"></i> Titipan Masuk</button>
            <button type="button" id="btnP4TitipanOut" class="btn-chip terracotta"><i data-lucide="minus"></i> Ambil / Biaya Titipan</button>
            <button type="button" id="btnP4DaruratIn" class="btn-chip maroon"><i data-lucide="piggy-bank"></i> + Setor Seabank Intan</button>
          </div>
        </div>
        <div class="bca-lock-bar" style="margin-top:0;">
          <span>Saldo BCA Real: <strong class="sensitive-value">${fmt(bca.saldoBcaTotal)}</strong> &bull; Wajib Mengendap: <strong class="text-maroon sensitive-value">${fmt(bca.wajibMengendap)}</strong></span>
          <span>Dana Bebas BCA: <strong class="${bca.danaBebasBca >= 0 ? 'text-sage' : 'text-terracotta'} sensitive-value">${fmt(bca.danaBebasBca)}</strong></span>
        </div>
      </div>

      <!-- 2. CREDIT CARD TRACKER -->
      <div class="clay-card" style="margin-bottom:14px;">
        <div class="section-head">
          <div>
            <h3 class="section-title">2. Credit Card Tracker (${ps.ccComputed.length} kartu)</h3>
            <p class="section-sub">Total Sisa Tagihan Kartu Kredit: <b class="text-terracotta sensitive-value">${fmt(ps.totalTagihanCC)}</b></p>
          </div>
          <button type="button" class="btn-chip maroon" data-p4-add="cc"><i data-lucide="plus"></i> Tambah Kartu Kredit</button>
        </div>
        ${ps.ccComputed.length ? `
          <div class="cc-card-grid">
            ${ps.ccComputed.map(cc => `
              <div class="cc-card">
                <div class="section-head" style="margin-bottom:4px;">
                  <div>
                    <div class="font-bold" style="color:var(--maroon);">${esc(cc.name)}</div>
                    <small class="muted">Limit: <b class="sensitive-value">${fmt(cc.limit)}</b>${cc.notes ? ' &bull; ' + esc(cc.notes) : ''}</small>
                  </div>
                  <span class="badge-pill ${cc.utilPct >= 75 ? 'terracotta' : (cc.utilPct >= 40 ? 'butter' : 'sage')}">Pemakaian ${cc.utilPct}%</span>
                </div>
                <div class="budget-bar-track"><div class="budget-bar-fill ${cc.utilPct >= 75 ? 'over' : (cc.utilPct >= 40 ? 'warn' : '')}" style="width:${Math.min(100, cc.utilPct)}%;"></div></div>
                <div style="display:flex;justify-content:space-between;font-size:0.76rem;flex-wrap:wrap;gap:6px;">
                  <span>Spending: <b class="sensitive-value">${fmt(cc.spending)}</b></span>
                  <span>Payment: <b class="text-sage sensitive-value">${fmt(cc.payment)}</b></span>
                  <span>Sisa Tagihan: <b class="text-terracotta sensitive-value">${fmt(cc.sisaTagihan)}</b></span>
                </div>
                <div class="controls-row" style="justify-content:flex-end;margin-top:2px;">
                  <button type="button" class="btn-chip terracotta" data-p4-cc-tx="${esc(cc.name)}" data-p4-cc-mode="spend">+ Gesek</button>
                  <button type="button" class="btn-chip sage" data-p4-cc-tx="${esc(cc.name)}" data-p4-cc-mode="pay">+ Bayar Tagihan</button>
                  <button type="button" class="btn-chip" data-p4-edit="cc" data-p4-id="${esc(cc.id)}"><i data-lucide="pencil"></i></button>
                  <button type="button" class="btn-chip terracotta" data-p4-del="cc" data-p4-id="${esc(cc.id)}"><i data-lucide="trash-2"></i></button>
                </div>
              </div>
            `).join('')}
          </div>
        ` : '<div class="empty-cell">Belum ada Kartu Kredit terdaftar. Klik <b>+ Tambah Kartu Kredit</b> kapan saja bila diperlukan.</div>'}
      </div>

      <!-- 3. UTANG / CICILAN & 4. PIUTANG PRIBADI -->
      <div class="global-grid-2">
        <div class="clay-card">
          <div class="section-head">
            <div>
              <h3 class="section-title">3. Utang &amp; Cicilan / PayLater</h3>
              <p class="section-sub">Sisa Belum Lunas: <b class="text-terracotta sensitive-value">${fmt(ps.totalUtangUnpaid)}</b></p>
            </div>
            <button type="button" class="btn-chip maroon" data-p4-add="utang"><i data-lucide="plus"></i> Tambah Utang</button>
          </div>
          <div class="table-scroll">
            <table class="clay-table dense sticky-actions">
              <thead><tr><th>Item</th><th class="num">Total</th><th class="num">Paid</th><th class="num">Unpaid</th><th class="num">Aksi</th></tr></thead>
              <tbody>
                ${(planner.utang_cicilan || []).map(u => {
                  const unp = Math.max(0, (Number(u.total) || 0) - (Number(u.paid) || 0));
                  return `
                    <tr>
                      <td>
                        <div class="font-bold">${esc(u.item)}</div>
                        <small class="muted">${esc(u.pihak || '-')}${u.due_date ? ' &bull; Tempo ' + esc(fDate(u.due_date)) : ''}</small>
                      </td>
                      <td class="num sensitive-value">${fmt(u.total)}</td>
                      <td class="num text-sage sensitive-value">${fmt(u.paid)}</td>
                      <td class="num font-bold ${unp > 0 ? 'text-terracotta' : 'text-sage'} sensitive-value">${unp > 0 ? fmt(unp) : 'Lunas ✓'}</td>
                      <td class="num" style="white-space:nowrap;">
                        ${unp > 0 ? `<button type="button" class="btn-chip sage" data-p4-pay-debt="${esc(u.id)}">Bayar</button>` : ''}
                        <button type="button" class="btn-chip" data-p4-edit="utang" data-p4-id="${esc(u.id)}"><i data-lucide="pencil"></i></button>
                        <button type="button" class="btn-chip terracotta" data-p4-del="utang" data-p4-id="${esc(u.id)}"><i data-lucide="trash-2"></i></button>
                      </td>
                    </tr>
                  `;
                }).join('') || '<tr><td colspan="5" class="empty-cell">Tidak ada catatan utang / cicilan aktif.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>

        <div class="clay-card">
          <div class="section-head">
            <div>
              <h3 class="section-title">4. Piutang Pribadi (Talangan / Pinjaman)</h3>
              <p class="section-sub">Sisa Belum Kembali: <b class="text-maroon sensitive-value">${fmt(ps.totalPiutangUnpaid)}</b></p>
            </div>
            <button type="button" class="btn-chip maroon" data-p4-add="piutang"><i data-lucide="plus"></i> Tambah Piutang</button>
          </div>
          <div class="table-scroll">
            <table class="clay-table dense sticky-actions">
              <thead><tr><th>Item</th><th class="num">Total</th><th class="num">Paid</th><th class="num">Unpaid</th><th class="num">Aksi</th></tr></thead>
              <tbody>
                ${(planner.piutang_pribadi || []).map(p => {
                  const unp = Math.max(0, (Number(p.total) || 0) - (Number(p.paid) || 0));
                  return `
                    <tr>
                      <td>
                        <div class="font-bold">${esc(p.item)}</div>
                        <small class="muted">${esc(p.pihak || '-')}${p.tanggal ? ' &bull; ' + esc(fDate(p.tanggal)) : ''}</small>
                      </td>
                      <td class="num sensitive-value">${fmt(p.total)}</td>
                      <td class="num text-sage sensitive-value">${fmt(p.paid)}</td>
                      <td class="num font-bold ${unp > 0 ? 'text-maroon' : 'text-sage'} sensitive-value">${unp > 0 ? fmt(unp) : 'Lunas ✓'}</td>
                      <td class="num" style="white-space:nowrap;">
                        ${unp > 0 ? `<button type="button" class="btn-chip sage" data-p4-recv-piutang="${esc(p.id)}">Terima</button>` : ''}
                        <button type="button" class="btn-chip" data-p4-edit="piutang" data-p4-id="${esc(p.id)}"><i data-lucide="pencil"></i></button>
                        <button type="button" class="btn-chip terracotta" data-p4-del="piutang" data-p4-id="${esc(p.id)}"><i data-lucide="trash-2"></i></button>
                      </td>
                    </tr>
                  `;
                }).join('') || '<tr><td colspan="5" class="empty-cell">Tidak ada catatan piutang pribadi.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  // ==================== SUB-TAB 5: MUTASI & SETUP POS KATEGORI ====================

  function buildMutasiSetupTab(d, planner, ps, esc, fmt, fDate, periodeLabel) {
    const pribadiRekSet = new Set((d.kasPribadi || []).map(r => r.rekening.toLowerCase()));
    const qSearch = String(pribadiState.search || '').trim().toLowerCase();

    const mutasiList = (KookieApp.store.transaksi || []).filter(t => {
      if (KookieApp.isNonCashMethod(t.metode_bayar)) return false;
      const katLow = String(t.kategori_transaksi || '').toLowerCase();
      const rekLow = String(t.metode_bayar || '').trim().toLowerCase();
      const isPersonalRow = katLow === 'arus luar bisnis' || katLow === 'titipan bca' || (pribadiRekSet.has(rekLow) && (katLow === 'transfer antar kas' || katLow === 'operasional'));
      if (!isPersonalRow) return false;

      const tgl = String(t.tanggal || '');
      const y = tgl.length >= 4 ? Number(tgl.slice(0, 4)) : 0;
      const m = tgl.length >= 7 ? Number(tgl.slice(5, 7)) : 0;
      if (pribadiState.tahun !== 'ALL' && y !== Number(pribadiState.tahun)) return false;
      if (pribadiState.bulan !== 'ALL' && m !== Number(pribadiState.bulan)) return false;
      if (pribadiState.rekening !== 'ALL' && rekLow !== pribadiState.rekening.toLowerCase()) return false;

      if (pribadiState.flowFilter !== 'ALL') {
        if (pribadiState.flowFilter === 'Titipan BCA' && katLow !== 'titipan bca') return false;
        else if (pribadiState.flowFilter === 'Transfer Antar Kas' && katLow !== 'transfer antar kas') return false;
        else if (pribadiState.flowFilter !== 'Titipan BCA' && pribadiState.flowFilter !== 'Transfer Antar Kas') {
          if (katLow !== 'arus luar bisnis') return false;
          const cl = classifyPersonalTx(t, planner);
          if (cl.flowType !== pribadiState.flowFilter) return false;
        }
      }

      if (qSearch) {
        const hay = `${t.kode} ${t.nama_pihak} ${t.nama_produk} ${t.jenis_akun} ${t.kategori_transaksi} ${t.metode_bayar} ${t.catatan}`.toLowerCase();
        if (!hay.includes(qSearch)) return false;
      }
      return true;
    });

    sortMutasi(mutasiList, pribadiState.sortCol, pribadiState.sortDir);
    const totalPages = Math.max(1, Math.ceil(mutasiList.length / pribadiState.pageSize));
    if (pribadiState.page > totalPages) pribadiState.page = totalPages;
    const startIdx = pribadiState.showAll ? 0 : (pribadiState.page - 1) * pribadiState.pageSize;
    const visibleTxs = pribadiState.showAll ? mutasiList : mutasiList.slice(startIdx, startIdx + pribadiState.pageSize);

    const rekOpts = `<option value="ALL">Semua Rekening Pribadi</option>` +
      (d.kasPribadi || []).map(r => `<option value="${esc(r.rekening)}" ${pribadiState.rekening.toLowerCase() === r.rekening.toLowerCase() ? 'selected' : ''}>${esc(r.rekening)}</option>`).join('');

    const flowOpts = `<option value="ALL">Semua Jenis Pos</option>` +
      [...FLOW_TYPES, 'Titipan BCA', 'Transfer Antar Kas'].map(ft =>
        `<option value="${esc(ft)}" ${pribadiState.flowFilter === ft ? 'selected' : ''}>${esc(ft)}</option>`
      ).join('');

    const catTab = pribadiState.setupCatTab;
    const catList = (planner.categories && planner.categories[catTab]) || [];

    return `
      <!-- SETUP KATEGORI PRIBADI (EDITABLE) -->
      <div class="clay-card" style="margin-bottom:14px;">
        <div class="section-head">
          <div>
            <h3 class="section-title">Setup Kategori Pos Pribadi (Full Edit)</h3>
            <p class="section-sub">Tambah, ganti istilah (&#9998;), atau hapus pos untuk Income, Bills &amp; Spending pribadimu</p>
          </div>
          <div class="subtab-pills">
            ${['Income', 'Bills', 'Spending'].map(ct => `
              <button type="button" class="subtab-btn ${catTab === ct ? 'active' : ''}" data-p4-cattab="${ct}">
                <span>${ct} (${((planner.categories && planner.categories[ct]) || []).length})</span>
              </button>
            `).join('')}
          </div>
        </div>

        <div class="controls-row" style="margin-bottom:10px;">
          <input id="inpNewPrbCat" type="text" placeholder="Tambah pos ${esc(catTab)} baru..." style="flex:1;padding:7px 10px;border:1px solid var(--border-strong);border-radius:8px;" />
          <button type="button" id="btnAddPrbCat" class="btn-primary sm">Tambah</button>
        </div>

        <div id="p4CatTags" class="tags-wrap">
          ${catList.map(item => `
            <span class="tag-chip">
              <span>${esc(item)}</span>
              <button type="button" class="tag-chip-edit" data-p4-ren-cat="${esc(item)}" title="Ganti istilah">&#9998;</button>
              <button type="button" data-p4-del-cat="${esc(item)}" title="Hapus">&times;</button>
            </span>
          `).join('')}
        </div>
      </div>

      <!-- TABEL MUTASI PRIBADI -->
      <div class="clay-card">
        <div class="section-head">
          <div>
            <h3 class="section-title">Mutasi Kas Pribadi (${mutasiList.length.toLocaleString('id-ID')} baris &bull; ${esc(periodeLabel)})</h3>
            <p class="section-sub">Klik baris untuk lihat Rundown / Edit transaksi</p>
          </div>
          <button type="button" id="btnP4ExportCsv" class="btn-pill"><i data-lucide="download"></i><span>Ekspor CSV</span></button>
        </div>

        <div class="filter-bar">
          <div class="search-wrap">
            <i data-lucide="search"></i>
            <input id="prbSearch" type="text" value="${esc(pribadiState.search)}" placeholder="Cari kode, pos, makan, wifi, listrik, gaji, honor, catatan..." />
          </div>
          <select id="prbRek" class="clay-select">${rekOpts}</select>
          <select id="prbFlow" class="clay-select">${flowOpts}</select>
          ${(pribadiState.rekening !== 'ALL' || pribadiState.flowFilter !== 'ALL' || qSearch)
            ? `<button type="button" id="prbReset" class="btn-chip terracotta"><i data-lucide="rotate-ccw"></i> Reset</button>`
            : ''}
        </div>

        <div class="table-scroll">
          <table class="clay-table dense" id="prbMutasiTable">
            <thead>
              <tr>
                ${KookieApp.sortTh('Tanggal', 'tanggal', pribadiState.sortCol, pribadiState.sortDir)}
                ${KookieApp.sortTh('Kode', 'kode', pribadiState.sortCol, pribadiState.sortDir)}
                <th>Jenis &amp; Pos</th>
                ${KookieApp.sortTh('Uraian', 'pihak', pribadiState.sortCol, pribadiState.sortDir)}
                ${KookieApp.sortTh('Rekening', 'rekening', pribadiState.sortCol, pribadiState.sortDir)}
                ${KookieApp.sortTh('Masuk', 'masuk', pribadiState.sortCol, pribadiState.sortDir, 'num')}
                ${KookieApp.sortTh('Keluar', 'keluar', pribadiState.sortCol, pribadiState.sortDir, 'num')}
                <th>Catatan</th>
                <th class="num">Aksi</th>
              </tr>
            </thead>
            <tbody id="prbMutasiBody">
              ${visibleTxs.map(t => {
                const kl = String(t.kategori_transaksi || '').toLowerCase();
                const cl = kl === 'arus luar bisnis' ? classifyPersonalTx(t, planner) : { flowType: t.kategori_transaksi, posName: '-' };
                const bCls = kl === 'titipan bca' ? 'maroon' : (kl === 'transfer antar kas' ? 'butter' : (t.arus_kas === 'Masuk' ? 'sage' : 'terracotta'));
                return `
                  <tr class="tx-clickable" data-open-rd="${t.id}" title="Klik untuk lihat Rundown / Edit">
                    <td>${esc(fDate(t.tanggal))}</td>
                    <td class="font-bold">${esc(t.kode)}</td>
                    <td>
                      <span class="badge-pill ${bCls}">${esc(cl.flowType)}</span>
                      ${cl.posName && cl.posName !== '-' ? `<div class="muted" style="font-size:0.72rem;margin-top:2px;"><b>${esc(cl.posName)}</b></div>` : ''}
                    </td>
                    <td class="font-bold">${esc(t.nama_pihak || '-')}</td>
                    <td>${esc(t.metode_bayar)}</td>
                    <td class="num text-sage font-bold sensitive-value">${t.arus_kas === 'Masuk' ? fmt(t.nominal) : '-'}</td>
                    <td class="num text-terracotta font-bold sensitive-value">${t.arus_kas === 'Keluar' ? fmt(t.nominal) : '-'}</td>
                    <td class="muted">${esc(t.catatan || '-')}</td>
                    <td class="num" style="white-space:nowrap;">
                      <button type="button" class="btn-chip" data-p4-tx-edit="${t.id}" title="Edit Transaksi"><i data-lucide="pencil"></i></button>
                      <button type="button" class="btn-chip terracotta" data-p4-tx-del="${t.id}" title="Hapus Transaksi"><i data-lucide="trash-2"></i></button>
                    </td>
                  </tr>
                `;
              }).join('') || '<tr><td colspan="9" class="empty-cell">Belum ada mutasi pribadi pada filter ini.</td></tr>'}
            </tbody>
          </table>
        </div>

        ${mutasiList.length > pribadiState.pageSize ? `
          <div class="pagination-bar">
            <span class="muted">${pribadiState.showAll ? `Semua ${mutasiList.length} baris` : `Halaman ${pribadiState.page} / ${totalPages}`}</span>
            <div class="controls-row">
              ${!pribadiState.showAll ? `
                <button type="button" class="btn-pill" id="prbPrev" ${pribadiState.page <= 1 ? 'disabled' : ''}>&larr; Sebelumnya</button>
                <button type="button" class="btn-pill" id="prbNext" ${pribadiState.page >= totalPages ? 'disabled' : ''}>Berikutnya &rarr;</button>
              ` : ''}
              <button type="button" class="btn-pill" id="prbToggleAll">${pribadiState.showAll ? 'Per 50 Baris' : `Tampilkan Semua (${mutasiList.length})`}</button>
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }

  // ==================== EVENT BINDING KAS PRIBADI v4.4 ====================

  function bindKasPribadiEvents(container, d, planner, ps) {
    document.getElementById('prbGlobalBulan').addEventListener('change', (e) => {
      pribadiState.bulan = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value);
      pribadiState.page = 1;
      renderKasPribadi();
    });
    document.getElementById('prbGlobalTahun').addEventListener('change', (e) => {
      pribadiState.tahun = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value);
      pribadiState.page = 1;
      renderKasPribadi();
    });

    document.getElementById('btnPrbQuickTx').addEventListener('click', () => openPersonalTxModal({}));
    document.getElementById('btnPrbQuickGaji').addEventListener('click', openGajiBulananModal);
    document.getElementById('btnPrbQuickTrf').addEventListener('click', () => openTransferPribadiModal({}));

    container.querySelectorAll('[data-p4-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        pribadiState.subTab = btn.dataset.p4Tab;
        pribadiState.page = 1;
        renderKasPribadi();
      });
    });

    const host = document.getElementById('prbTabHost');
    if (!host) return;

    host.addEventListener('click', async (e) => {
      const jumpBtn = e.target.closest('[data-p4-jump]');
      if (jumpBtn) {
        pribadiState.subTab = jumpBtn.dataset.p4Jump;
        renderKasPribadi();
        return;
      }

      const rekRow = e.target.closest('tr[data-p4-rek]');
      if (rekRow) {
        pribadiState.rekening = rekRow.dataset.p4Rek;
        pribadiState.subTab = 'mutasi';
        pribadiState.page = 1;
        renderKasPribadi();
        return;
      }

      if (e.target.closest('#btnP4GoSettings')) { KookieApp.switchTab('pengaturan'); return; }
      if (e.target.closest('#btnEditSalSim') || e.target.closest('#btnEditSalSim2')) { openEditSalarySimModal(); return; }
      if (e.target.closest('#btnEditKookieSim')) { openEditKookieSimModal(); return; }
      if (e.target.closest('#btnSyncKookieLaba')) {
        const next = JSON.parse(JSON.stringify(getPlanner()));
        next.kookie_sim.penghasilan = Math.max(0, Math.round(Number(d.kpi.labaBersih) || 0));
        await savePlanner(next, `Simulasi Kookie disinkronkan ke Laba Bersih (${KookieApp.formatRupiah(next.kookie_sim.penghasilan)})!`);
        return;
      }
      if (e.target.closest('#btnBulkEditBudgets')) { openBulkBudgetModal(); return; }
      if (e.target.closest('#btnEditHargaEmas')) { openEditGoldPriceModal(); return; }

      const logPosBtn = e.target.closest('[data-p4-log-pos]');
      if (logPosBtn) {
        openPersonalTxModal({ flowType: logPosBtn.dataset.p4LogFlow, posName: logPosBtn.dataset.p4LogPos });
        return;
      }
      const editBgtBtn = e.target.closest('[data-p4-edit-bgt]');
      if (editBgtBtn) {
        openSingleBudgetModal(editBgtBtn.dataset.p4EditBgt);
        return;
      }

      const bTx = e.target.closest('[data-p4-bucket-tx]');
      if (bTx) {
        const isPakai = bTx.dataset.p4BucketDir === 'pakai';
        openPersonalTxModal({
          flowType: bTx.dataset.p4BucketTx,
          posName: bTx.dataset.p4BucketName,
          arus_kas: isPakai ? 'Masuk' : 'Keluar',
          nama_pihak: `${isPakai ? 'Pakai/Tarik' : 'Setor'} ${bTx.dataset.p4BucketName}`
        });
        return;
      }

      const ccTx = e.target.closest('[data-p4-cc-tx]');
      if (ccTx) {
        const isPay = ccTx.dataset.p4CcMode === 'pay';
        openPersonalTxModal({
          flowType: 'Credit Card',
          posName: ccTx.dataset.p4CcTx,
          arus_kas: 'Keluar',
          metode_bayar: isPay ? 'Seabank' : '-',
          nama_pihak: isPay ? `Bayar Tagihan CC ${ccTx.dataset.p4CcTx}` : `Gesek CC ${ccTx.dataset.p4CcTx}`
        });
        return;
      }

      const addBtn = e.target.closest('[data-p4-add]');
      if (addBtn) { openPlannerItemModal(addBtn.dataset.p4Add, null); return; }

      const editBtn = e.target.closest('[data-p4-edit]');
      if (editBtn) { openPlannerItemModal(editBtn.dataset.p4Edit, editBtn.dataset.p4Id); return; }

      const delBtn = e.target.closest('[data-p4-del]');
      if (delBtn) {
        await deletePlannerItem(delBtn.dataset.p4Del, delBtn.dataset.p4Id);
        return;
      }

      const payDebtBtn = e.target.closest('[data-p4-pay-debt]');
      if (payDebtBtn) { openPayDebtOrPiutangModal('utang', payDebtBtn.dataset.p4PayDebt); return; }

      const recvPiuBtn = e.target.closest('[data-p4-recv-piutang]');
      if (recvPiuBtn) { openPayDebtOrPiutangModal('piutang', recvPiuBtn.dataset.p4RecvPiutang); return; }

      if (e.target.closest('#btnP4TitipanIn')) {
        window.KookieTx && window.KookieTx.openCreate({ kategori_transaksi: 'Titipan BCA', arus_kas: 'Masuk', metode_bayar: 'BCA', nama_pihak: 'Titipan BCA Masuk' });
        return;
      }
      if (e.target.closest('#btnP4TitipanOut')) {
        window.KookieTx && window.KookieTx.openCreate({ kategori_transaksi: 'Titipan BCA', arus_kas: 'Keluar', metode_bayar: 'BCA', nama_pihak: 'Ambil / Biaya Titipan BCA' });
        return;
      }
      if (e.target.closest('#btnP4DaruratIn')) {
        openTransferPribadiModal({ ke: 'Seabank Intan', catatan: 'Setor Tabungan Darurat ke Seabank Intan' });
        return;
      }

      const catTabBtn = e.target.closest('[data-p4-cattab]');
      if (catTabBtn) {
        pribadiState.setupCatTab = catTabBtn.dataset.p4Cattab;
        renderKasPribadi();
        return;
      }

      const renCatBtn = e.target.closest('[data-p4-ren-cat]');
      if (renCatBtn) {
        await renamePersonalCategory(pribadiState.setupCatTab, renCatBtn.dataset.p4RenCat);
        return;
      }

      const delCatBtn = e.target.closest('[data-p4-del-cat]');
      if (delCatBtn) {
        const target = delCatBtn.dataset.p4DelCat;
        if (!confirm(`Hapus pos "${target}" dari ${pribadiState.setupCatTab}?`)) return;
        const next = JSON.parse(JSON.stringify(getPlanner()));
        next.categories[pribadiState.setupCatTab] = (next.categories[pribadiState.setupCatTab] || []).filter(x => x !== target);
        delete next.budgets[target];
        await savePlanner(next, `Pos "${target}" dihapus.`);
        return;
      }

      const p4EdTx = e.target.closest('[data-p4-tx-edit]');
      if (p4EdTx) {
        const tx = (KookieApp.store.transaksi || []).find(x => Number(x.id) === Number(p4EdTx.dataset.p4TxEdit));
        if (tx) {
          if (String(tx.kategori_transaksi || '').toLowerCase() === 'arus luar bisnis') {
            const cl = classifyPersonalTx(tx, planner);
            openPersonalTxModal({
              tanggal: tx.tanggal,
              flowType: cl.flowType,
              posName: cl.posName !== '-' ? cl.posName : '',
              nominal: tx.nominal,
              arus_kas: tx.arus_kas,
              metode_bayar: tx.metode_bayar,
              nama_pihak: tx.nama_pihak,
              catatan: tx.catatan
            }, tx);
          } else if (window.KookieTx) {
            window.KookieTx.openEdit(tx);
          }
        }
        return;
      }
      const p4DelTx = e.target.closest('[data-p4-tx-del]');
      if (p4DelTx) {
        const tx = (KookieApp.store.transaksi || []).find(x => Number(x.id) === Number(p4DelTx.dataset.p4TxDel));
        if (tx && window.KookieTx) await window.KookieTx.deleteTx(tx);
        return;
      }

      const rdRow = e.target.closest('tr[data-open-rd]');
      if (rdRow && !e.target.closest('button, a') && window.KookieFlow) {
        window.KookieFlow.openRundownDrawer(Number(rdRow.dataset.openRd));
      }
    });

    // Mutasi & Setup specific inputs
    const btnAddCat = document.getElementById('btnAddPrbCat');
    const inpAddCat = document.getElementById('inpNewPrbCat');
    const doAddCat = async () => {
      const val = inpAddCat ? inpAddCat.value.trim() : '';
      if (!val) return;
      const next = JSON.parse(JSON.stringify(getPlanner()));
      const arr = next.categories[pribadiState.setupCatTab] || [];
      if (arr.some(x => x.toLowerCase() === val.toLowerCase())) {
        KookieApp.showToast(`Pos "${val}" sudah ada.`);
        return;
      }
      arr.push(val);
      next.categories[pribadiState.setupCatTab] = arr;
      await savePlanner(next, `Pos "${val}" ditambahkan ke ${pribadiState.setupCatTab}!`);
    };
    if (btnAddCat) btnAddCat.addEventListener('click', doAddCat);
    if (inpAddCat) inpAddCat.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); doAddCat(); } });

    const prbSearch = document.getElementById('prbSearch');
    if (prbSearch) {
      let tmr;
      prbSearch.addEventListener('input', (e) => {
        clearTimeout(tmr);
        const v = e.target.value;
        tmr = setTimeout(() => {
          pribadiState.search = v;
          pribadiState.page = 1;
          KookieApp.preserveFocusRender('prbSearch', renderKasPribadi);
        }, 220);
      });
    }
    const prbRek = document.getElementById('prbRek');
    if (prbRek) prbRek.addEventListener('change', (e) => { pribadiState.rekening = e.target.value; pribadiState.page = 1; renderKasPribadi(); });
    const prbFlow = document.getElementById('prbFlow');
    if (prbFlow) prbFlow.addEventListener('change', (e) => { pribadiState.flowFilter = e.target.value; pribadiState.page = 1; renderKasPribadi(); });
    const prbReset = document.getElementById('prbReset');
    if (prbReset) prbReset.addEventListener('click', () => { pribadiState.rekening = 'ALL'; pribadiState.flowFilter = 'ALL'; pribadiState.search = ''; pribadiState.page = 1; renderKasPribadi(); });
    const prbPrev = document.getElementById('prbPrev');
    const prbNext = document.getElementById('prbNext');
    const prbToggleAll = document.getElementById('prbToggleAll');
    if (prbPrev) prbPrev.addEventListener('click', () => { if (pribadiState.page > 1) { pribadiState.page--; renderKasPribadi(); } });
    if (prbNext) prbNext.addEventListener('click', () => { pribadiState.page++; renderKasPribadi(); });
    if (prbToggleAll) prbToggleAll.addEventListener('click', () => { pribadiState.showAll = !pribadiState.showAll; pribadiState.page = 1; renderKasPribadi(); });

    const mutTbl = document.getElementById('prbMutasiTable');
    if (mutTbl) {
      mutTbl.querySelector('thead').addEventListener('click', (e) => {
        const th = e.target.closest('th[data-sort-col]');
        if (!th) return;
        const col = th.dataset.sortCol;
        KookieApp.toggleSort(pribadiState, col, (col === 'tanggal' || col === 'masuk' || col === 'keluar') ? 'desc' : 'asc');
        pribadiState.page = 1;
        renderKasPribadi();
      });
    }

    const btnExpCsv = document.getElementById('btnP4ExportCsv');
    if (btnExpCsv) {
      btnExpCsv.addEventListener('click', () => {
        const pribadiRekSet = new Set((d.kasPribadi || []).map(r => r.rekening.toLowerCase()));
        const rows = (KookieApp.store.transaksi || []).filter(t => {
          const kl = String(t.kategori_transaksi || '').toLowerCase();
          return kl === 'arus luar bisnis' || kl === 'titipan bca' || pribadiRekSet.has(String(t.metode_bayar || '').toLowerCase());
        });
        KookieApp.downloadCsv(
          `Kas_Pribadi_Planner_${KookieApp.todayISO()}.csv`,
          ['Tanggal', 'Kode', 'Kategori', 'Jenis_Pos', 'Pos', 'Uraian', 'Rekening', 'Arus', 'Nominal', 'Catatan'],
          rows.map(t => [KookieApp.formatDateID(t.tanggal), t.kode, t.kategori_transaksi, t.jenis_akun, t.nama_produk, t.nama_pihak, t.metode_bayar, t.arus_kas, t.nominal, t.catatan])
        );
      });
    }
  }

  // ==================== MODAL: INPUT TRANSAKSI PRIBADI CERDAS ====================

  function openPersonalTxModal(prefill = {}, editTx = null) {
    const isEdit = Boolean(editTx);
    const esc = KookieApp.escapeHtml;
    const planner = getPlanner();
    const dd = KookieApp.store.pengaturan.dropdowns || {};
    const validReks = (dd.metode_bayar || []).filter(m => !KookieApp.isPiutangMethod(m) && !KookieApp.isArchiveMethod(m) && !KookieApp.isTransitAccount(m));

    const initFlow = prefill.flowType || 'Spending';
    const initArus = prefill.arus_kas || (initFlow === 'Income' ? 'Masuk' : 'Keluar');
    const initRek = prefill.metode_bayar !== undefined ? prefill.metode_bayar : (initFlow === 'Income' ? 'Bank Jatim' : 'Seabank');

    const getPosOptions = (flow) => {
      if (flow === 'Income') return planner.categories.Income || [];
      if (flow === 'Bills') return planner.categories.Bills || [];
      if (flow === 'Spending') return planner.categories.Spending || [];
      if (flow === 'Sinking Fund') return (planner.sinking_funds || []).map(x => x.name);
      if (flow === 'Invest/Saving') return (planner.invest_savings || []).map(x => x.name);
      if (flow === 'Financial Goals') return (planner.financial_goals || []).map(x => x.name);
      if (flow === 'Credit Card') return (planner.credit_cards || []).map(x => x.name);
      if (flow === 'Utang/Cicilan') return ['PayLater', ...(planner.utang_cicilan || []).map(x => x.item)];
      if (flow === 'Piutang') return (planner.piutang_pribadi || []).map(x => x.item);
      return [];
    };

    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="prbTxBackdrop">
        <div class="modal-card sm">
          <div class="modal-head">
            <h3>${isEdit ? 'Edit Catatan Pribadi (' + esc(editTx.kode) + ')' : 'Catat Transaksi Pribadi (Financial Planner)'}</h3>
            <button type="button" class="icon-btn" id="btnClosePrbTx"><i data-lucide="x"></i></button>
          </div>
          <div class="mode-banner">
            Tersimpan ke kategori <code>Arus Luar Bisnis</code> — <b>0% mengubah Omzet/Laba Kookie Store maupun Kas Ibu</b>, sekaligus otomatis mengisi Budget &amp; Net Worth.
          </div>
          <form id="formPrbTx">
            <div class="form-grid-2" style="margin-bottom:10px;">
              <div class="field-group">
                <label for="ptxTgl">Tanggal</label>
                <input id="ptxTgl" type="date" value="${prefill.tanggal || KookieApp.todayISO()}" required />
              </div>
              <div class="field-group">
                <label for="ptxFlow">Jenis Arus Planner</label>
                <select id="ptxFlow" required>
                  ${FLOW_TYPES.map(ft => `<option value="${esc(ft)}" ${ft === initFlow ? 'selected' : ''}>${esc(ft)}</option>`).join('')}
                </select>
              </div>
            </div>

            <div class="form-grid-2" style="margin-bottom:10px;">
              <div class="field-group">
                <label for="ptxPos">Pos / Kategori</label>
                <input id="ptxPos" type="text" list="dlPtxPos" value="${esc(prefill.posName || '')}" placeholder="Pilih atau ketik pos..." required />
                <datalist id="dlPtxPos"></datalist>
              </div>
              <div class="field-group">
                <label for="ptxNom">Nominal (Rp)</label>
                <input id="ptxNom" type="number" min="1" step="1" value="${prefill.nominal || ''}" placeholder="0" required />
              </div>
            </div>

            <div class="form-grid-2" style="margin-bottom:10px;">
              <div class="field-group">
                <label for="ptxArus">Arus Kas Rekening</label>
                <select id="ptxArus">
                  <option value="Keluar" ${initArus === 'Keluar' ? 'selected' : ''}>Keluar</option>
                  <option value="Masuk" ${initArus === 'Masuk' ? 'selected' : ''}>Masuk</option>
                </select>
              </div>
              <div class="field-group">
                <label for="ptxRek">Rekening / Dompet</label>
                <select id="ptxRek">
                  <option value="-" ${initRek === '-' ? 'selected' : ''}>- (Non-Rekening / Gesek CC)</option>
                  ${validReks.map(r => `<option value="${esc(r)}" ${r === initRek ? 'selected' : ''}>${esc(r)}</option>`).join('')}
                </select>
              </div>
            </div>

            <div class="field-group" style="margin-bottom:10px;">
              <label for="ptxUraian">Uraian / Keterangan Singkat</label>
              <input id="ptxUraian" type="text" value="${esc(prefill.nama_pihak || '')}" placeholder="Mis. Beli makan siang / Bayar IndiHome / Honor desain" required />
            </div>

            <div class="field-group">
              <label for="ptxCat">Catatan Tambahan (Opsional)</label>
              <input id="ptxCat" type="text" value="${esc(prefill.catatan || '')}" placeholder="Opsional" />
            </div>

            <div class="modal-foot">
              <button type="button" class="btn-pill" id="btnCancelPrbTx">Batal</button>
              <button type="submit" id="btnSavePrbTx" class="btn-primary">
                <i data-lucide="save"></i><span>${isEdit ? 'Simpan Perubahan' : 'Simpan Catatan Pribadi'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    `;

    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnClosePrbTx').addEventListener('click', close);
    document.getElementById('btnCancelPrbTx').addEventListener('click', close);
    document.getElementById('prbTxBackdrop').addEventListener('click', (e) => {
      if (e.target.id === 'prbTxBackdrop') KookieApp.nudgeModal('prbTxBackdrop');
    });

    const selFlow = document.getElementById('ptxFlow');
    const inpPos = document.getElementById('ptxPos');
    const dlPos = document.getElementById('dlPtxPos');
    const selArus = document.getElementById('ptxArus');
    const inpUraian = document.getElementById('ptxUraian');

    const syncPosDatalist = (flowChanged = false) => {
      const opts = Array.from(new Set(getPosOptions(selFlow.value)));
      dlPos.innerHTML = opts.map(o => `<option value="${esc(o)}"></option>`).join('');
      if (flowChanged) {
        selArus.value = selFlow.value === 'Income' ? 'Masuk' : 'Keluar';
        if (!inpPos.value && opts.length) inpPos.value = opts[0];
      }
    };
    selFlow.addEventListener('change', () => syncPosDatalist(true));
    inpPos.addEventListener('change', () => {
      if (!inpUraian.value.trim() && inpPos.value.trim()) inpUraian.value = inpPos.value.trim();
    });
    syncPosDatalist(false);
    if (!inpUraian.value.trim() && inpPos.value.trim()) inpUraian.value = inpPos.value.trim();

    document.getElementById('formPrbTx').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('btnSavePrbTx');
      btn.disabled = true;
      btn.textContent = 'Menyimpan...';

      const payload = {
        kode: isEdit ? editTx.kode : KookieApp.generateNextKode('Arus Luar Bisnis'),
        tanggal: document.getElementById('ptxTgl').value,
        kategori_transaksi: 'Arus Luar Bisnis',
        nama_pihak: inpUraian.value.trim(),
        no_wa: '',
        nama_produk: inpPos.value.trim() || '-',
        jenis_akun: selFlow.value,
        durasi: '-',
        email_akun: '',
        password: '',
        profile: '-',
        pin: '-',
        nominal: Math.round(Number(document.getElementById('ptxNom').value) || 0),
        arus_kas: selArus.value,
        metode_bayar: document.getElementById('ptxRek').value,
        tgl_expired: null,
        catatan: document.getElementById('ptxCat').value.trim()
      };

      try {
        KookieApp.state.pauseRealtime = true;
        if (isEdit) {
          const { error } = await KookieApp.sb.from('transaksi').update(payload).eq('id', editTx.id);
          if (error) throw error;
        } else {
          const { error } = await KookieApp.sb.from('transaksi').insert([payload]);
          if (error) throw error;
        }
        close();
        KookieApp.showToast(isEdit ? `Catatan ${payload.kode} diperbarui!` : `Tercatat: ${payload.nama_produk} (${KookieApp.formatRupiah(payload.nominal)})!`);
        await KookieApp.syncAllData(true);
      } catch (err) {
        KookieApp.showToast('Gagal menyimpan: ' + err.message);
        btn.disabled = false;
        btn.textContent = 'Simpan Catatan Pribadi';
      } finally {
        KookieApp.state.pauseRealtime = false;
      }
    });

    KookieApp.bindDatePreviews(root);
    if (window.lucide) lucide.createIcons();
  }

  // ==================== MODAL EDIT: SIMULASI GAJI & KOOKIE ====================

  function openEditSalarySimModal() {
    const esc = KookieApp.escapeHtml;
    const p = getPlanner();
    const groups = p.salary_groups || [];
    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="edSalBackdrop">
        <div class="modal-card sm">
          <div class="modal-head">
            <h3>Edit Dasar Gaji &amp; Porsi Anggaran (%)</h3>
            <button type="button" class="icon-btn" id="btnCloseEdSal"><i data-lucide="x"></i></button>
          </div>
          <form id="formEdSal">
            <div class="field-group" style="margin-bottom:12px;">
              <label for="edSalBase">Gaji Bersih Bulanan (Rp)</label>
              <input id="edSalBase" type="number" min="0" step="1" value="${Number(p.salary_base) || 0}" required />
            </div>
            <div style="font-size:0.78rem;font-weight:700;color:var(--maroon);margin-bottom:6px;">Pembagian Persentase (Total disarankan 100%)</div>
            ${groups.map((g, i) => `
              <div class="form-grid-2" style="margin-bottom:7px;">
                <div class="field-group"><input data-sg-lbl="${i}" type="text" value="${esc(g.label)}" required /></div>
                <div class="field-group"><input data-sg-pct="${i}" type="number" min="0" max="100" step="0.5" value="${Number(g.pct) || 0}" required /></div>
              </div>
            `).join('')}
            <div class="modal-foot">
              <button type="button" class="btn-pill" id="btnCancelEdSal">Batal</button>
              <button type="submit" class="btn-primary"><i data-lucide="save"></i><span>Simpan Simulasi Gaji</span></button>
            </div>
          </form>
        </div>
      </div>
    `;
    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnCloseEdSal').addEventListener('click', close);
    document.getElementById('btnCancelEdSal').addEventListener('click', close);
    document.getElementById('edSalBackdrop').addEventListener('click', (e) => { if (e.target.id === 'edSalBackdrop') KookieApp.nudgeModal('edSalBackdrop'); });

    document.getElementById('formEdSal').addEventListener('submit', async (e) => {
      e.preventDefault();
      const next = JSON.parse(JSON.stringify(getPlanner()));
      next.salary_base = Math.round(Number(document.getElementById('edSalBase').value) || 0);
      next.salary_groups = next.salary_groups.map((g, i) => ({
        id: g.id,
        label: document.querySelector(`[data-sg-lbl="${i}"]`).value.trim() || g.label,
        pct: Number(document.querySelector(`[data-sg-pct="${i}"]`).value) || 0
      }));
      close();
      await savePlanner(next, 'Dasar Gaji & persentase anggaran diperbarui!');
    });
    if (window.lucide) lucide.createIcons();
  }

  function openEditKookieSimModal() {
    const esc = KookieApp.escapeHtml;
    const p = getPlanner();
    const ks = p.kookie_sim || { penghasilan: 1324110, allocations: [] };
    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="edKsimBackdrop">
        <div class="modal-card sm">
          <div class="modal-head">
            <h3>Edit Simulasi Pembagian Uang Kookie</h3>
            <button type="button" class="icon-btn" id="btnCloseEdKsim"><i data-lucide="x"></i></button>
          </div>
          <form id="formEdKsim">
            <div class="field-group" style="margin-bottom:12px;">
              <label for="edKsimNom">Nominal Penghasilan Kookie (Rp)</label>
              <input id="edKsimNom" type="number" min="0" step="1" value="${Number(ks.penghasilan) || 0}" required />
            </div>
            <div style="font-size:0.78rem;font-weight:700;color:var(--maroon);margin-bottom:6px;">Pos Alokasi &amp; Persentase (%)</div>
            ${(ks.allocations || []).map((a, i) => `
              <div class="form-grid-2" style="margin-bottom:7px;">
                <div class="field-group"><input data-ka-lbl="${i}" type="text" value="${esc(a.label)}" required /></div>
                <div class="field-group"><input data-ka-pct="${i}" type="number" min="0" max="100" step="0.5" value="${Number(a.pct) || 0}" required /></div>
              </div>
            `).join('')}
            <div class="modal-foot">
              <button type="button" class="btn-pill" id="btnCancelEdKsim">Batal</button>
              <button type="submit" class="btn-primary"><i data-lucide="save"></i><span>Simpan Simulasi Kookie</span></button>
            </div>
          </form>
        </div>
      </div>
    `;
    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnCloseEdKsim').addEventListener('click', close);
    document.getElementById('btnCancelEdKsim').addEventListener('click', close);
    document.getElementById('edKsimBackdrop').addEventListener('click', (e) => { if (e.target.id === 'edKsimBackdrop') KookieApp.nudgeModal('edKsimBackdrop'); });

    document.getElementById('formEdKsim').addEventListener('submit', async (e) => {
      e.preventDefault();
      const next = JSON.parse(JSON.stringify(getPlanner()));
      next.kookie_sim.penghasilan = Math.round(Number(document.getElementById('edKsimNom').value) || 0);
      next.kookie_sim.allocations = (next.kookie_sim.allocations || []).map((a, i) => ({
        id: a.id,
        label: document.querySelector(`[data-ka-lbl="${i}"]`).value.trim() || a.label,
        pct: Number(document.querySelector(`[data-ka-pct="${i}"]`).value) || 0
      }));
      close();
      await savePlanner(next, 'Simulasi pembagian uang Kookie diperbarui!');
    });
    if (window.lucide) lucide.createIcons();
  }

  // ==================== MODAL EDIT: BUDGET SINGLE & BULK ====================

  function openSingleBudgetModal(posName) {
    const esc = KookieApp.escapeHtml;
    const p = getPlanner();
    const cur = (p.budgets && p.budgets[posName]) || { budget: 0, group: 'Pokok' };
    const grpOpts = (p.salary_groups || []).map(g =>
      `<option value="${esc(g.id)}" ${cur.group === g.id ? 'selected' : ''}>${esc(g.label)}</option>`
    ).join('') + `<option value="Lainnya" ${cur.group === 'Lainnya' ? 'selected' : ''}>Lainnya</option>`;

    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="edBgtBackdrop">
        <div class="modal-card sm">
          <div class="modal-head">
            <h3>Edit Budget — ${esc(posName)}</h3>
            <button type="button" class="icon-btn" id="btnCloseEdBgt"><i data-lucide="x"></i></button>
          </div>
          <form id="formEdBgt">
            <div class="field-group" style="margin-bottom:10px;">
              <label for="sbAmount">Anggaran Bulanan (Rp)</label>
              <input id="sbAmount" type="number" min="0" step="1" value="${Number(cur.budget) || 0}" required />
            </div>
            <div class="field-group">
              <label for="sbGroup">Kelompok Anggaran Gaji</label>
              <select id="sbGroup">${grpOpts}</select>
            </div>
            <div class="modal-foot">
              <button type="button" class="btn-pill" id="btnCancelEdBgt">Batal</button>
              <button type="submit" class="btn-primary"><i data-lucide="save"></i><span>Simpan Budget</span></button>
            </div>
          </form>
        </div>
      </div>
    `;
    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnCloseEdBgt').addEventListener('click', close);
    document.getElementById('btnCancelEdBgt').addEventListener('click', close);
    document.getElementById('edBgtBackdrop').addEventListener('click', (e) => { if (e.target.id === 'edBgtBackdrop') KookieApp.nudgeModal('edBgtBackdrop'); });
    document.getElementById('formEdBgt').addEventListener('submit', async (e) => {
      e.preventDefault();
      const next = JSON.parse(JSON.stringify(getPlanner()));
      next.budgets[posName] = {
        budget: Math.round(Number(document.getElementById('sbAmount').value) || 0),
        group: document.getElementById('sbGroup').value
      };
      close();
      await savePlanner(next, `Budget "${posName}" diperbarui!`);
    });
    if (window.lucide) lucide.createIcons();
  }

  function openBulkBudgetModal() {
    const esc = KookieApp.escapeHtml;
    const p = getPlanner();
    const allPos = Array.from(new Set([...(p.categories.Bills || []), ...(p.categories.Spending || []), ...Object.keys(p.budgets || {})]));
    const groups = p.salary_groups || [];

    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="bulkBgtBackdrop">
        <div class="modal-card">
          <div class="modal-head">
            <h3>Edit Semua Budget Bulanan</h3>
            <button type="button" class="icon-btn" id="btnCloseBulkBgt"><i data-lucide="x"></i></button>
          </div>
          <form id="formBulkBgt">
            <div style="max-height:55vh;overflow-y:auto;padding-right:4px;">
              ${allPos.map((name, i) => {
                const cur = (p.budgets && p.budgets[name]) || { budget: 0, group: 'Pokok' };
                return `
                  <div class="form-grid-3" style="margin-bottom:8px;align-items:center;">
                    <div class="font-bold" style="font-size:0.82rem;">${esc(name)}</div>
                    <div class="field-group"><input data-bb-val="${i}" data-bb-name="${esc(name)}" type="number" min="0" step="1" value="${Number(cur.budget) || 0}" /></div>
                    <div class="field-group">
                      <select data-bb-grp="${i}">
                        ${groups.map(g => `<option value="${esc(g.id)}" ${cur.group === g.id ? 'selected' : ''}>${esc(g.label)}</option>`).join('')}
                        <option value="Lainnya" ${cur.group === 'Lainnya' ? 'selected' : ''}>Lainnya</option>
                      </select>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
            <div class="modal-foot">
              <button type="button" class="btn-pill" id="btnCancelBulkBgt">Batal</button>
              <button type="submit" class="btn-primary"><i data-lucide="save"></i><span>Simpan Semua Budget</span></button>
            </div>
          </form>
        </div>
      </div>
    `;
    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnCloseBulkBgt').addEventListener('click', close);
    document.getElementById('btnCancelBulkBgt').addEventListener('click', close);
    document.getElementById('bulkBgtBackdrop').addEventListener('click', (e) => { if (e.target.id === 'bulkBgtBackdrop') KookieApp.nudgeModal('bulkBgtBackdrop'); });
    document.getElementById('formBulkBgt').addEventListener('submit', async (e) => {
      e.preventDefault();
      const next = JSON.parse(JSON.stringify(getPlanner()));
      const newBudgets = {};
      document.querySelectorAll('[data-bb-val]').forEach(inp => {
        const idx = inp.dataset.bbVal;
        const nm = inp.dataset.bbName;
        const val = Math.round(Number(inp.value) || 0);
        const grp = document.querySelector(`[data-bb-grp="${idx}"]`).value;
        if (val > 0 || (next.budgets && next.budgets[nm])) {
          newBudgets[nm] = { budget: val, group: grp };
        }
      });
      next.budgets = newBudgets;
      close();
      await savePlanner(next, 'Seluruh anggaran bulanan berhasil disimpan!');
    });
    if (window.lucide) lucide.createIcons();
  }

  // ==================== MODAL CRUD GENERIK: SINKING, INVEST, GOALS, EMAS, ASSET, CC, UTANG, PIUTANG ====================

  function openEditGoldPriceModal() {
    const p = getPlanner();
    const em = p.emas || {};
    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="goldPrBackdrop">
        <div class="modal-card sm">
          <div class="modal-head">
            <h3>Update Harga Emas per Gram</h3>
            <button type="button" class="icon-btn" id="btnCloseGoldPr"><i data-lucide="x"></i></button>
          </div>
          <form id="formGoldPr">
            <div class="field-group" style="margin-bottom:10px;">
              <label for="gpBeli">Harga Beli Emas / Gram (Rp)</label>
              <input id="gpBeli" type="number" min="0" step="1" value="${Number(em.harga_beli_per_gram) || 2278000}" required />
            </div>
            <div class="field-group">
              <label for="gpBuyback">Harga Buyback (Jual) / Gram (Rp)</label>
              <input id="gpBuyback" type="number" min="0" step="1" value="${Number(em.harga_buyback_per_gram) || 2143000}" required />
            </div>
            <div class="modal-foot">
              <button type="button" class="btn-pill" id="btnCancelGoldPr">Batal</button>
              <button type="submit" class="btn-primary"><i data-lucide="save"></i><span>Simpan Harga Emas</span></button>
            </div>
          </form>
        </div>
      </div>
    `;
    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnCloseGoldPr').addEventListener('click', close);
    document.getElementById('btnCancelGoldPr').addEventListener('click', close);
    document.getElementById('goldPrBackdrop').addEventListener('click', (e) => { if (e.target.id === 'goldPrBackdrop') KookieApp.nudgeModal('goldPrBackdrop'); });
    document.getElementById('formGoldPr').addEventListener('submit', async (e) => {
      e.preventDefault();
      const next = JSON.parse(JSON.stringify(getPlanner()));
      next.emas.harga_beli_per_gram = Math.round(Number(document.getElementById('gpBeli').value) || 0);
      next.emas.harga_buyback_per_gram = Math.round(Number(document.getElementById('gpBuyback').value) || 0);
      close();
      await savePlanner(next, 'Harga emas per gram diperbarui!');
    });
    if (window.lucide) lucide.createIcons();
  }

  function openPlannerItemModal(kind, editId) {
    const esc = KookieApp.escapeHtml;
    const p = getPlanner();
    const listMap = {
      sinking: p.sinking_funds,
      invest: p.invest_savings,
      goal: p.financial_goals,
      emas: (p.emas && p.emas.holdings) || [],
      asset: p.assets_non_cash,
      cc: p.credit_cards,
      utang: p.utang_cicilan,
      piutang: p.piutang_pribadi
    };
    const arr = listMap[kind] || [];
    const cur = editId ? (arr.find(x => String(x.id) === String(editId)) || {}) : {};
    const isEdit = Boolean(editId && cur.id);

    const titles = {
      sinking: 'Sinking Fund', invest: 'Invest / Savings', goal: 'Financial Goal',
      emas: 'Kepemilikan Emas', asset: 'Asset Non-Cash', cc: 'Kartu Kredit',
      utang: 'Utang / Cicilan', piutang: 'Piutang Pribadi'
    };

    let fieldsHtml = '';
    if (kind === 'sinking') {
      fieldsHtml = `
        <div class="form-grid-2" style="margin-bottom:10px;">
          <div class="field-group"><label for="piName">Nama Target</label><input id="piName" type="text" value="${esc(cur.name || '')}" placeholder="Mis. VGA / Motor / Liburan" required /></div>
          <div class="field-group"><label for="piInst">Instrumen / Rekening</label><input id="piInst" type="text" value="${esc(cur.instrumen || 'Seabank Intan')}" /></div>
        </div>
        <div class="form-grid-2" style="margin-bottom:10px;">
          <div class="field-group"><label for="piTarget">Target Nominal (Rp)</label><input id="piTarget" type="number" min="0" value="${Number(cur.target) || 0}" required /></div>
          <div class="field-group"><label for="piDead">Deadline Target</label><input id="piDead" type="date" value="${esc(cur.deadline || '')}" /></div>
        </div>
        <div class="form-grid-2" style="margin-bottom:10px;">
          <div class="field-group"><label for="piSaldo">Saldo Awal Terkumpul (Rp)</label><input id="piSaldo" type="number" min="0" value="${Number(cur.saldo_awal) || 0}" /></div>
          <div class="field-group"><label for="piUsed">Sudah Terpakai Awal (Rp)</label><input id="piUsed" type="number" min="0" value="${Number(cur.terpakai) || 0}" /></div>
        </div>
        <div class="field-group"><label for="piNotes">Catatan</label><input id="piNotes" type="text" value="${esc(cur.notes || '')}" /></div>
      `;
    } else if (kind === 'invest') {
      fieldsHtml = `
        <div class="form-grid-2" style="margin-bottom:10px;">
          <div class="field-group"><label for="piName">Nama Pos Tabungan/Invest</label><input id="piName" type="text" value="${esc(cur.name || '')}" placeholder="Mis. Dana Darurat / Reksadana" required /></div>
          <div class="field-group"><label for="piInst">Instrumen / Rekening</label><input id="piInst" type="text" value="${esc(cur.instrumen || 'Seabank Intan')}" /></div>
        </div>
        <div class="form-grid-2" style="margin-bottom:10px;">
          <div class="field-group"><label for="piSaldo">Saldo Awal (Rp)</label><input id="piSaldo" type="number" min="0" value="${Number(cur.saldo_awal) || 0}" /></div>
          <div class="field-group"><label for="piUsed">Terpakai Awal (Rp)</label><input id="piUsed" type="number" min="0" value="${Number(cur.terpakai) || 0}" /></div>
        </div>
        <div class="field-group"><label for="piNotes">Catatan</label><input id="piNotes" type="text" value="${esc(cur.notes || '')}" /></div>
      `;
    } else if (kind === 'goal') {
      fieldsHtml = `
        <div class="form-grid-2" style="margin-bottom:10px;">
          <div class="field-group"><label for="piName">Nama Financial Goal</label><input id="piName" type="text" value="${esc(cur.name || '')}" placeholder="Mis. Pendidikan Anak / Dana Pensiun" required /></div>
          <div class="field-group"><label for="piInst">Instrumen</label><input id="piInst" type="text" value="${esc(cur.instrumen || 'RDPU / Tabungan')}" /></div>
        </div>
        <div class="form-grid-3" style="margin-bottom:10px;">
          <div class="field-group"><label for="piTarget">Target Saat Ini (Rp)</label><input id="piTarget" type="number" min="0" value="${Number(cur.target) || 0}" required /></div>
          <div class="field-group"><label for="piStart">Mulai Nabung</label><input id="piStart" type="date" value="${esc(cur.start_date || KookieApp.todayISO())}" /></div>
          <div class="field-group"><label for="piDead">Deadline</label><input id="piDead" type="date" value="${esc(cur.deadline || '')}" /></div>
        </div>
        <div class="form-grid-3" style="margin-bottom:10px;">
          <div class="field-group"><label for="piInf">Inflasi (% / thn)</label><input id="piInf" type="number" step="0.1" value="${cur.inflasi_pct ?? 5}" /></div>
          <div class="field-group"><label for="piRet">Target Return (% / thn)</label><input id="piRet" type="number" step="0.1" value="${cur.return_pct ?? 6}" /></div>
          <div class="field-group"><label for="piSaldo">Saldo Awal (Rp)</label><input id="piSaldo" type="number" min="0" value="${Number(cur.saldo_awal) || 0}" /></div>
        </div>
        <div class="field-group"><label for="piNotes">Catatan</label><input id="piNotes" type="text" value="${esc(cur.notes || '')}" /></div>
      `;
    } else if (kind === 'emas') {
      fieldsHtml = `
        <div class="form-grid-2" style="margin-bottom:10px;">
          <div class="field-group"><label for="piName">Label Emas</label><input id="piName" type="text" value="${esc(cur.label || '')}" placeholder="Mis. Antam 1gr / Emas Digital" required /></div>
          <div class="field-group"><label for="piDate">Tanggal Beli</label><input id="piDate" type="date" value="${esc(cur.tanggal || KookieApp.todayISO())}" /></div>
        </div>
        <div class="form-grid-2" style="margin-bottom:10px;">
          <div class="field-group"><label for="piGram">Berat (Gram)</label><input id="piGram" type="number" min="0.001" step="0.001" value="${cur.gram || ''}" placeholder="Mis. 1 atau 0.5" required /></div>
          <div class="field-group"><label for="piModal">Total Harga Beli / Modal (Rp)</label><input id="piModal" type="number" min="0" step="1" value="${cur.harga_beli_total || ''}" required /></div>
        </div>
        <div class="field-group"><label for="piNotes">Catatan</label><input id="piNotes" type="text" value="${esc(cur.notes || '')}" /></div>
      `;
    } else if (kind === 'asset') {
      fieldsHtml = `
        <div class="form-grid-3" style="margin-bottom:10px;">
          <div class="field-group"><label for="piName">Nama Aset</label><input id="piName" type="text" value="${esc(cur.name || '')}" placeholder="Mis. Samsung A55 / Motor" required /></div>
          <div class="field-group"><label for="piKat">Kategori</label><input id="piKat" type="text" value="${esc(cur.kategori || 'Gadget')}" /></div>
          <div class="field-group"><label for="piVal">Nilai Estimasi (Rp)</label><input id="piVal" type="number" min="0" value="${Number(cur.nilai) || 0}" required /></div>
        </div>
        <div class="field-group"><label for="piNotes">Catatan</label><input id="piNotes" type="text" value="${esc(cur.notes || '')}" /></div>
      `;
    } else if (kind === 'cc') {
      fieldsHtml = `
        <div class="field-group" style="margin-bottom:10px;"><label for="piName">Nama Kartu Kredit</label><input id="piName" type="text" value="${esc(cur.name || '')}" placeholder="Mis. BCA Everyday / Mandiri" required /></div>
        <div class="form-grid-2" style="margin-bottom:10px;">
          <div class="field-group"><label for="piLimit">Limit Kartu (Rp)</label><input id="piLimit" type="number" min="0" value="${Number(cur.limit) || 0}" required /></div>
          <div class="field-group"><label for="piSisa">Sisa Tagihan Awal (Rp)</label><input id="piSisa" type="number" min="0" value="${Number(cur.sisa_tagihan_awal) || 0}" /></div>
        </div>
        <div class="field-group"><label for="piNotes">Catatan / Tgl Jatuh Tempo</label><input id="piNotes" type="text" value="${esc(cur.notes || '')}" /></div>
      `;
    } else if (kind === 'utang' || kind === 'piutang') {
      fieldsHtml = `
        <div class="form-grid-2" style="margin-bottom:10px;">
          <div class="field-group"><label for="piItem">Nama Item / Keperluan</label><input id="piItem" type="text" value="${esc(cur.item || '')}" placeholder="${kind === 'utang' ? 'Mis. PayLater Kursi' : 'Mis. Talangan Listrik'}" required /></div>
          <div class="field-group"><label for="piPihak">${kind === 'utang' ? 'Pihak / Pemberi Pinjaman' : 'Nama Peminjam'}</label><input id="piPihak" type="text" value="${esc(cur.pihak || '')}" /></div>
        </div>
        <div class="form-grid-3" style="margin-bottom:10px;">
          <div class="field-group"><label for="piTotal">Total (Rp)</label><input id="piTotal" type="number" min="0" value="${Number(cur.total) || 0}" required /></div>
          <div class="field-group"><label for="piPaid">Sudah Dibayar (Rp)</label><input id="piPaid" type="number" min="0" value="${Number(cur.paid) || 0}" /></div>
          <div class="field-group"><label for="piDate">${kind === 'utang' ? 'Jatuh Tempo' : 'Tanggal'}</label><input id="piDate" type="date" value="${esc(cur.due_date || cur.tanggal || '')}" /></div>
        </div>
        <div class="field-group"><label for="piNotes">Catatan</label><input id="piNotes" type="text" value="${esc(cur.notes || '')}" /></div>
      `;
    }

    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="piBackdrop">
        <div class="modal-card sm">
          <div class="modal-head">
            <h3>${isEdit ? 'Edit' : 'Tambah'} ${esc(titles[kind] || 'Item')}</h3>
            <button type="button" class="icon-btn" id="btnClosePi"><i data-lucide="x"></i></button>
          </div>
          <form id="formPi">
            ${fieldsHtml}
            <div class="modal-foot">
              <button type="button" class="btn-pill" id="btnCancelPi">Batal</button>
              <button type="submit" class="btn-primary"><i data-lucide="save"></i><span>Simpan</span></button>
            </div>
          </form>
        </div>
      </div>
    `;

    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnClosePi').addEventListener('click', close);
    document.getElementById('btnCancelPi').addEventListener('click', close);
    document.getElementById('piBackdrop').addEventListener('click', (e) => { if (e.target.id === 'piBackdrop') KookieApp.nudgeModal('piBackdrop'); });

    document.getElementById('formPi').addEventListener('submit', async (e) => {
      e.preventDefault();
      const next = JSON.parse(JSON.stringify(getPlanner()));
      const id = isEdit ? cur.id : uid(kind);
      let rec = null;

      if (kind === 'sinking') {
        rec = {
          id, name: document.getElementById('piName').value.trim(),
          instrumen: document.getElementById('piInst').value.trim(),
          target: Math.round(Number(document.getElementById('piTarget').value) || 0),
          deadline: document.getElementById('piDead').value || '',
          saldo_awal: Math.round(Number(document.getElementById('piSaldo').value) || 0),
          terpakai: Math.round(Number(document.getElementById('piUsed').value) || 0),
          notes: document.getElementById('piNotes').value.trim()
        };
      } else if (kind === 'invest') {
        rec = {
          id, name: document.getElementById('piName').value.trim(),
          instrumen: document.getElementById('piInst').value.trim(),
          saldo_awal: Math.round(Number(document.getElementById('piSaldo').value) || 0),
          terpakai: Math.round(Number(document.getElementById('piUsed').value) || 0),
          notes: document.getElementById('piNotes').value.trim()
        };
      } else if (kind === 'goal') {
        rec = {
          id, name: document.getElementById('piName').value.trim(),
          instrumen: document.getElementById('piInst').value.trim(),
          target: Math.round(Number(document.getElementById('piTarget').value) || 0),
          start_date: document.getElementById('piStart').value || '',
          deadline: document.getElementById('piDead').value || '',
          inflasi_pct: Number(document.getElementById('piInf').value) || 0,
          return_pct: Number(document.getElementById('piRet').value) || 0,
          saldo_awal: Math.round(Number(document.getElementById('piSaldo').value) || 0),
          terpakai: Number(cur.terpakai) || 0,
          notes: document.getElementById('piNotes').value.trim()
        };
      } else if (kind === 'emas') {
        rec = {
          id, label: document.getElementById('piName').value.trim(),
          tanggal: document.getElementById('piDate').value || KookieApp.todayISO(),
          gram: Number(document.getElementById('piGram').value) || 0,
          harga_beli_total: Math.round(Number(document.getElementById('piModal').value) || 0),
          notes: document.getElementById('piNotes').value.trim()
        };
      } else if (kind === 'asset') {
        rec = {
          id, name: document.getElementById('piName').value.trim(),
          kategori: document.getElementById('piKat').value.trim(),
          nilai: Math.round(Number(document.getElementById('piVal').value) || 0),
          notes: document.getElementById('piNotes').value.trim()
        };
      } else if (kind === 'cc') {
        rec = {
          id, name: document.getElementById('piName').value.trim(),
          limit: Math.round(Number(document.getElementById('piLimit').value) || 0),
          sisa_tagihan_awal: Math.round(Number(document.getElementById('piSisa').value) || 0),
          notes: document.getElementById('piNotes').value.trim()
        };
      } else if (kind === 'utang') {
        rec = {
          id, item: document.getElementById('piItem').value.trim(),
          pihak: document.getElementById('piPihak').value.trim(),
          total: Math.round(Number(document.getElementById('piTotal').value) || 0),
          paid: Math.round(Number(document.getElementById('piPaid').value) || 0),
          due_date: document.getElementById('piDate').value || '',
          notes: document.getElementById('piNotes').value.trim()
        };
      } else if (kind === 'piutang') {
        rec = {
          id, item: document.getElementById('piItem').value.trim(),
          pihak: document.getElementById('piPihak').value.trim(),
          total: Math.round(Number(document.getElementById('piTotal').value) || 0),
          paid: Math.round(Number(document.getElementById('piPaid').value) || 0),
          tanggal: document.getElementById('piDate').value || KookieApp.todayISO(),
          notes: document.getElementById('piNotes').value.trim()
        };
      }

      const targetArr = kind === 'emas' ? next.emas.holdings : ({
        sinking: next.sinking_funds, invest: next.invest_savings, goal: next.financial_goals,
        asset: next.assets_non_cash, cc: next.credit_cards, utang: next.utang_cicilan, piutang: next.piutang_pribadi
      }[kind]);

      if (isEdit) {
        const idx = targetArr.findIndex(x => String(x.id) === String(editId));
        if (idx !== -1) targetArr[idx] = rec; else targetArr.push(rec);
      } else {
        targetArr.push(rec);
      }
      close();
      await savePlanner(next, `${titles[kind]} berhasil disimpan!`);
    });

    KookieApp.bindDatePreviews(root);
    if (window.lucide) lucide.createIcons();
  }

  async function deletePlannerItem(kind, id) {
    if (!confirm('Hapus item ini dari Financial Planner?')) return;
    const next = JSON.parse(JSON.stringify(getPlanner()));
    const keyMap = {
      sinking: 'sinking_funds', invest: 'invest_savings', goal: 'financial_goals',
      asset: 'assets_non_cash', cc: 'credit_cards', utang: 'utang_cicilan', piutang: 'piutang_pribadi'
    };
    if (kind === 'emas') {
      next.emas.holdings = (next.emas.holdings || []).filter(x => String(x.id) !== String(id));
    } else if (keyMap[kind]) {
      next[keyMap[kind]] = (next[keyMap[kind]] || []).filter(x => String(x.id) !== String(id));
    }
    await savePlanner(next, 'Item berhasil dihapus.');
  }

  // ==================== MODAL: BAYAR CICILAN / TERIMA PIUTANG PRIBADI ====================

  function openPayDebtOrPiutangModal(kind, id) {
    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;
    const p = getPlanner();
    const list = kind === 'utang' ? (p.utang_cicilan || []) : (p.piutang_pribadi || []);
    const item = list.find(x => String(x.id) === String(id));
    if (!item) return;

    const sisa = Math.max(0, (Number(item.total) || 0) - (Number(item.paid) || 0));
    const dd = KookieApp.store.pengaturan.dropdowns || {};
    const validReks = (dd.metode_bayar || []).filter(m => !KookieApp.isPiutangMethod(m) && !KookieApp.isArchiveMethod(m) && !KookieApp.isTransitAccount(m));

    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="payDpBackdrop">
        <div class="modal-card sm">
          <div class="modal-head">
            <h3>${kind === 'utang' ? 'Bayar Utang / Cicilan' : 'Terima Pembayaran Piutang'}</h3>
            <button type="button" class="icon-btn" id="btnClosePayDp"><i data-lucide="x"></i></button>
          </div>
          <div class="mode-banner">
            Item: <strong>${esc(item.item)}</strong>${item.pihak ? ' (' + esc(item.pihak) + ')' : ''}<br/>
            Sisa saat ini: <strong>${fmt(sisa)}</strong>
          </div>
          <form id="formPayDp">
            <div class="form-grid-2" style="margin-bottom:10px;">
              <div class="field-group"><label for="pdpTgl">Tanggal</label><input id="pdpTgl" type="date" value="${KookieApp.todayISO()}" required /></div>
              <div class="field-group"><label for="pdpNom">Nominal (Rp)</label><input id="pdpNom" type="number" min="1" step="1" value="${sisa}" required /></div>
            </div>
            <label class="checkbox-row" style="margin-bottom:10px;padding:8px 10px;border-radius:10px;background:var(--sage-soft);font-size:0.78rem;">
              <input id="pdpLogTx" type="checkbox" checked />
              <span>Sekalian catat arus kas ${kind === 'utang' ? 'Keluar' : 'Masuk'} di rekening di bawah</span>
            </label>
            <div class="field-group">
              <label for="pdpRek">Rekening</label>
              <select id="pdpRek">
                ${validReks.map(r => `<option value="${esc(r)}" ${r === 'Seabank' ? 'selected' : ''}>${esc(r)}</option>`).join('')}
              </select>
            </div>
            <div class="modal-foot">
              <button type="button" class="btn-pill" id="btnCancelPayDp">Batal</button>
              <button type="submit" class="btn-primary sage"><i data-lucide="check-circle-2"></i><span>Simpan Pembayaran</span></button>
            </div>
          </form>
        </div>
      </div>
    `;

    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnClosePayDp').addEventListener('click', close);
    document.getElementById('btnCancelPayDp').addEventListener('click', close);
    document.getElementById('payDpBackdrop').addEventListener('click', (e) => { if (e.target.id === 'payDpBackdrop') KookieApp.nudgeModal('payDpBackdrop'); });

    document.getElementById('formPayDp').addEventListener('submit', async (e) => {
      e.preventDefault();
      const nom = Math.round(Number(document.getElementById('pdpNom').value) || 0);
      const tgl = document.getElementById('pdpTgl').value;
      const logTx = document.getElementById('pdpLogTx').checked;
      const rek = document.getElementById('pdpRek').value;

      const next = JSON.parse(JSON.stringify(getPlanner()));
      const arr = kind === 'utang' ? next.utang_cicilan : next.piutang_pribadi;
      const target = arr.find(x => String(x.id) === String(id));
      if (target) target.paid = (Number(target.paid) || 0) + nom;

      try {
        KookieApp.state.pauseRealtime = true;
        await KookieApp.savePengaturanKey('personal_planner', next);
        if (logTx && nom > 0) {
          const { error } = await KookieApp.sb.from('transaksi').insert([{
            kode: KookieApp.generateNextKode('Arus Luar Bisnis'),
            tanggal: tgl,
            kategori_transaksi: 'Arus Luar Bisnis',
            nama_pihak: `${kind === 'utang' ? 'Bayar' : 'Terima'} ${item.item}`,
            no_wa: '',
            nama_produk: item.item,
            jenis_akun: kind === 'utang' ? 'Utang/Cicilan' : 'Piutang',
            durasi: '-', email_akun: '', password: '', profile: '-', pin: '-',
            nominal: nom,
            arus_kas: kind === 'utang' ? 'Keluar' : 'Masuk',
            metode_bayar: rek,
            tgl_expired: null,
            catatan: item.pihak ? `Pihak: ${item.pihak}` : ''
          }]);
          if (error) throw error;
        }
        close();
        KookieApp.showToast(`Pembayaran ${fmt(nom)} tercatat!`);
        await KookieApp.syncAllData(true);
      } catch (err) {
        KookieApp.showToast('Gagal menyimpan: ' + err.message);
      } finally {
        KookieApp.state.pauseRealtime = false;
      }
    });

    KookieApp.bindDatePreviews(root);
    if (window.lucide) lucide.createIcons();
  }

  async function renamePersonalCategory(catTab, oldName) {
    const newName = prompt(`Ganti istilah pos ${catTab} "${oldName}" menjadi:`, oldName);
    if (!newName || newName.trim() === '' || newName.trim() === oldName) return;
    const cleanNew = newName.trim();
    const next = JSON.parse(JSON.stringify(getPlanner()));
    next.categories[catTab] = (next.categories[catTab] || []).map(x => (x === oldName ? cleanNew : x));
    if (next.budgets && next.budgets[oldName]) {
      next.budgets[cleanNew] = next.budgets[oldName];
      delete next.budgets[oldName];
    }
    try {
      KookieApp.state.pauseRealtime = true;
      await KookieApp.savePengaturanKey('personal_planner', next);
      await KookieApp.sb.from('transaksi').update({ nama_produk: cleanNew }).eq('kategori_transaksi', 'Arus Luar Bisnis').eq('nama_produk', oldName);
      KookieApp.showToast(`Pos "${oldName}" diganti jadi "${cleanNew}"!`);
      await KookieApp.syncAllData(true);
    } catch (err) {
      KookieApp.showToast('Gagal ganti istilah: ' + err.message);
    } finally {
      KookieApp.state.pauseRealtime = false;
    }
  }

  // ==================== MODAL 1-KLIK: CATAT GAJI BULANAN (BPR -> SEABANK) ====================

  function openGajiBulananModal() {
    const fmt = KookieApp.formatRupiah;
    const d = KookieApp.computeAnalytics({ tahun: 'ALL', bulan: 'ALL' });
    const p = getPlanner();
    const saldoBprNow = (d.highlights && d.highlights.saldoBankBpr) || 0;
    const defaultGaji = Number(p.salary_base) || 2388323;
    const today = KookieApp.todayISO();

    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="gajiBackdrop">
        <div class="modal-card">
          <div class="modal-head">
            <h3>Catat Paket Gaji Bulanan (Bank BPR &rarr; Seabank)</h3>
            <button type="button" class="icon-btn" id="btnCloseGaji"><i data-lucide="x"></i></button>
          </div>

          <div class="mode-banner">
            Saldo <b>Bank BPR</b> saat ini: <strong class="sensitive-value">${fmt(saldoBprNow)}</strong>.<br/>
            Tercatat sebagai <code>Arus Luar Bisnis</code> (Income: Gaji) &amp; <code>Transfer Antar Kas</code> — <b>0% mengubah Omzet/Laba Kookie Store maupun Kas Ibu</b>.
          </div>

          <form id="formGajiPaket">
            <div class="form-grid-2" style="margin-bottom:10px;">
              <div class="field-group">
                <label for="gjTgl">Tanggal Gajian</label>
                <input id="gjTgl" type="date" value="${today}" required />
              </div>
              <div class="field-group">
                <label for="gjNet">1. Gaji Bersih Masuk Bank BPR (Pot. JKK/JKM)</label>
                <input id="gjNet" type="number" min="0" step="1" value="${defaultGaji}" required />
              </div>
            </div>

            <div class="form-grid-3" style="margin-bottom:10px;">
              <div class="field-group">
                <label for="gjBunga">Penyesuaian / Bunga BPR (Rp)</label>
                <input id="gjBunga" type="number" min="0" step="1" value="33" />
              </div>
              <div class="field-group">
                <label for="gjAdmin">2. Biaya Admin Bank BPR (Rp)</label>
                <input id="gjAdmin" type="number" min="0" step="1" value="2000" />
              </div>
              <div class="field-group">
                <label for="gjLebaran">3. Tabungan Lebaran (2&times;250rb)</label>
                <input id="gjLebaran" type="number" min="0" step="1" value="500000" />
              </div>
            </div>

            <div class="form-grid-2" style="margin-bottom:10px;">
              <div class="field-group">
                <label for="gjKeSeabank">4. Kirim Gaji ke Seabank (Rp)</label>
                <input id="gjKeSeabank" type="number" min="0" step="1" value="1886356" />
              </div>
              <div class="field-group">
                <label for="gjCatatan">Catatan Periode</label>
                <input id="gjCatatan" type="text" value="Gaji kantoran (kotor 2.414.000 pot. JKK/JKM)" />
              </div>
            </div>

            <label class="checkbox-row" style="margin-bottom:10px;padding:8px 10px;border-radius:10px;background:var(--bg-soft);font-size:0.78rem;">
              <input id="gjTrackLebaran" type="checkbox" checked />
              <span>Lacak akumulasi setoran Tabungan Lebaran ke rekening terpisah <b>Tabungan Lebaran (BPR)</b></span>
            </label>

            <div id="gjPreview" class="bca-lock-bar" style="margin-top:0;margin-bottom:10px;"></div>

            <div class="modal-foot">
              <button type="button" class="btn-pill" id="btnCancelGaji">Batal</button>
              <button type="submit" id="btnSaveGaji" class="btn-primary">
                <i data-lucide="banknote"></i><span>Simpan Paket Gaji Sekarang</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    `;

    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnCloseGaji').addEventListener('click', close);
    document.getElementById('btnCancelGaji').addEventListener('click', close);
    document.getElementById('gajiBackdrop').addEventListener('click', (e) => { if (e.target.id === 'gajiBackdrop') KookieApp.nudgeModal('gajiBackdrop'); });

    const inpNet = document.getElementById('gjNet');
    const inpBunga = document.getElementById('gjBunga');
    const inpAdmin = document.getElementById('gjAdmin');
    const inpLeb = document.getElementById('gjLebaran');
    const inpSea = document.getElementById('gjKeSeabank');
    const prevEl = document.getElementById('gjPreview');

    const updatePreview = () => {
      const net = Number(inpNet.value) || 0;
      const bunga = Number(inpBunga.value) || 0;
      const adm = Number(inpAdmin.value) || 0;
      const leb = Number(inpLeb.value) || 0;
      const sea = Number(inpSea.value) || 0;
      const afterGaji = saldoBprNow + net + bunga - adm;
      const sisaBpr = afterGaji - leb - sea;
      prevEl.innerHTML = `
        <span>Saldo BPR setelah gaji &minus; admin: <strong>${fmt(afterGaji)}</strong></span>
        <span>Estimasi sisa mengendap di BPR: <strong class="${sisaBpr < 0 ? 'text-terracotta' : 'text-sage'}">${fmt(sisaBpr)}</strong></span>
      `;
    };
    [inpNet, inpBunga, inpAdmin, inpLeb, inpSea].forEach(el => el.addEventListener('input', updatePreview));
    updatePreview();

    document.getElementById('formGajiPaket').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('btnSaveGaji');
      btn.disabled = true;
      btn.textContent = 'Menyimpan paket gaji...';

      const tgl = document.getElementById('gjTgl').value;
      const net = Math.round(Number(inpNet.value) || 0);
      const bunga = Math.round(Number(inpBunga.value) || 0);
      const adm = Math.round(Number(inpAdmin.value) || 0);
      const leb = Math.round(Number(inpLeb.value) || 0);
      const sea = Math.round(Number(inpSea.value) || 0);
      const cat = document.getElementById('gjCatatan').value.trim();
      const trackLeb = document.getElementById('gjTrackLebaran').checked;

      const baseNon = KookieApp.generateNextKode('Arus Luar Bisnis');
      let nonNum = parseInt(baseNon.split('-')[1], 10) || 1;
      const nextNon = () => 'NON-' + String(nonNum++).padStart(4, '0');

      const baseTrf = KookieApp.generateNextKode('Transfer Antar Kas');
      let trfNum = parseInt(baseTrf.split('-')[1], 10) || 1;
      const nextTrf = () => 'TRF-' + String(trfNum++).padStart(4, '0');

      const mkRow = (kode, kat, pihak, prod, jenis, nom, arus, metode, note) => ({
        kode, tanggal: tgl, kategori_transaksi: kat, nama_pihak: pihak, no_wa: '',
        nama_produk: prod, jenis_akun: jenis, durasi: '-', email_akun: '', password: '',
        profile: '-', pin: '-', nominal: nom, arus_kas: arus, metode_bayar: metode,
        tgl_expired: null, catatan: note
      });

      const rows = [];
      if (net + bunga > 0) {
        rows.push(mkRow(nextNon(), 'Arus Luar Bisnis', 'Gaji Bersih Bulanan (Bank BPR)', 'Gaji', 'Income', net + bunga, 'Masuk', 'Bank BPR', cat + (bunga > 0 ? ` (+bunga/selisih ${bunga})` : '')));
      }
      if (adm > 0) {
        rows.push(mkRow(nextNon(), 'Arus Luar Bisnis', 'Biaya Admin Bank BPR', 'Admin Bank', 'Bills', adm, 'Keluar', 'Bank BPR', 'Admin bulanan rekening BPR'));
      }
      if (leb > 0) {
        if (trackLeb) {
          const k = nextTrf();
          rows.push(mkRow(k + '-OUT', 'Transfer Antar Kas', 'Setor Tabungan Lebaran (2×250rb)', '-', '-', leb, 'Keluar', 'Bank BPR', 'Setor ke rekening lain di BPR (Tabungan Lebaran)'));
          rows.push(mkRow(k + '-IN', 'Transfer Antar Kas', 'Terima Setoran Tabungan Lebaran', '-', '-', leb, 'Masuk', 'Tabungan Lebaran (BPR)', 'Dari Bank BPR (2×250rb)'));
        } else {
          rows.push(mkRow(nextNon(), 'Arus Luar Bisnis', 'Setor Tabungan Lebaran (2×250rb)', 'Tabungan Rutin BPR', 'Bills', leb, 'Keluar', 'Bank BPR', 'Setor ke rekening lain di BPR'));
        }
      }
      if (sea > 0) {
        const k = nextTrf();
        rows.push(mkRow(k + '-OUT', 'Transfer Antar Kas', 'Kirim Gaji ke Seabank', '-', '-', sea, 'Keluar', 'Bank BPR', 'Transfer gaji bulanan ke Seabank'));
        rows.push(mkRow(k + '-IN', 'Transfer Antar Kas', 'Terima Gaji dari Bank BPR', '-', '-', sea, 'Masuk', 'Seabank', 'Dana operasional bulanan'));
      }

      try {
        KookieApp.state.pauseRealtime = true;
        const { error } = await KookieApp.sb.from('transaksi').insert(rows);
        if (error) throw error;
        close();
        if (typeof KookieApp.celebratePetals === 'function') KookieApp.celebratePetals();
        KookieApp.showToast(`Paket gaji (${rows.length} baris) tersimpan rapi ke BPR & Seabank!`);
        await KookieApp.syncAllData(true);
      } catch (err) {
        KookieApp.showToast('Gagal menyimpan paket gaji: ' + err.message);
        btn.disabled = false;
        btn.textContent = 'Simpan Paket Gaji Sekarang';
      } finally {
        KookieApp.state.pauseRealtime = false;
      }
    });

    KookieApp.bindDatePreviews(root);
    if (window.lucide) lucide.createIcons();
  }

  // ==================== MODAL TRANSFER ANTAR REKENING PRIBADI ====================

  function openTransferPribadiModal(prefill = {}) {
    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;
    const d = KookieApp.computeAnalytics({ tahun: 'ALL', bulan: 'ALL' });
    const reks = (d.posisiKas || []).filter(r => !r.isTransit);
    const defDari = prefill.dari || 'Seabank';
    const defKe = prefill.ke || 'BSI Geri';
    const defCat = prefill.catatan || 'Pindah dana / tarik tunai uang bulanan';

    const opts = (sel) => reks.map(r =>
      `<option value="${esc(r.rekening)}" ${r.rekening === sel ? 'selected' : ''}>${esc(r.rekening)} (${fmt(r.saldoAkhir)})</option>`
    ).join('');

    const root = document.getElementById('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" id="trfPrbBackdrop">
        <div class="modal-card sm">
          <div class="modal-head">
            <h3>Transfer Antar Rekening / Tarik Tunai</h3>
            <button type="button" class="icon-btn" id="btnCloseTrfPrb"><i data-lucide="x"></i></button>
          </div>
          <div class="mode-banner">
            Tercatat sebagai <code>Transfer Antar Kas</code> — memindahkan saldo antar bank/tunai tanpa terhitung sebagai pengeluaran ganda.
          </div>
          <form id="formTrfPrb">
            <div class="field-group" style="margin-bottom:10px;">
              <label for="tpTgl">Tanggal</label>
              <input id="tpTgl" type="date" value="${KookieApp.todayISO()}" required />
            </div>
            <div class="field-group" style="margin-bottom:10px;">
              <label for="tpDari">Dari Rekening</label>
              <select id="tpDari" required>${opts(defDari)}</select>
            </div>
            <div class="field-group" style="margin-bottom:10px;">
              <label for="tpKe">Ke Rekening / Tunai</label>
              <select id="tpKe" required>${opts(defKe)}</select>
            </div>
            <div class="field-group" style="margin-bottom:10px;">
              <label for="tpNom">Nominal (Rp)</label>
              <input id="tpNom" type="number" min="1" step="1" placeholder="Mis. 500000" required />
            </div>
            <div class="field-group">
              <label for="tpCat">Catatan</label>
              <input id="tpCat" type="text" value="${esc(defCat)}" />
            </div>
            <div class="modal-foot">
              <button type="button" class="btn-pill" id="btnCancelTrfPrb">Batal</button>
              <button type="submit" id="btnSaveTrfPrb" class="btn-primary">
                <i data-lucide="arrow-right-left"></i><span>Proses Transfer</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    `;

    const close = () => { root.innerHTML = ''; };
    document.getElementById('btnCloseTrfPrb').addEventListener('click', close);
    document.getElementById('btnCancelTrfPrb').addEventListener('click', close);
    document.getElementById('trfPrbBackdrop').addEventListener('click', (e) => { if (e.target.id === 'trfPrbBackdrop') KookieApp.nudgeModal('trfPrbBackdrop'); });

    document.getElementById('formTrfPrb').addEventListener('submit', async (e) => {
      e.preventDefault();
      const tgl = document.getElementById('tpTgl').value;
      const dari = document.getElementById('tpDari').value;
      const ke = document.getElementById('tpKe').value;
      const nom = Math.round(Number(document.getElementById('tpNom').value) || 0);
      const cat = document.getElementById('tpCat').value.trim();

      if (dari === ke) { KookieApp.showToast('Rekening asal dan tujuan tidak boleh sama.'); return; }
      const btn = document.getElementById('btnSaveTrfPrb');
      btn.disabled = true;
      btn.textContent = 'Memproses...';

      const baseKode = KookieApp.generateNextKode('Transfer Antar Kas');
      const rows = [
        {
          kode: baseKode + '-OUT', tanggal: tgl, kategori_transaksi: 'Transfer Antar Kas',
          nama_pihak: `Transfer ke ${ke}`, no_wa: '', nama_produk: '-', jenis_akun: '-', durasi: '-',
          email_akun: '', password: '', profile: '-', pin: '-', nominal: nom, arus_kas: 'Keluar',
          metode_bayar: dari, tgl_expired: null, catatan: cat
        },
        {
          kode: baseKode + '-IN', tanggal: tgl, kategori_transaksi: 'Transfer Antar Kas',
          nama_pihak: `Terima dari ${dari}`, no_wa: '', nama_produk: '-', jenis_akun: '-', durasi: '-',
          email_akun: '', password: '', profile: '-', pin: '-', nominal: nom, arus_kas: 'Masuk',
          metode_bayar: ke, tgl_expired: null, catatan: cat
        }
      ];

      try {
        KookieApp.state.pauseRealtime = true;
        const { error } = await KookieApp.sb.from('transaksi').insert(rows);
        if (error) throw error;
        close();
        KookieApp.showToast(`${fmt(nom)} dipindahkan dari ${dari} ke ${ke}!`);
        await KookieApp.syncAllData(true);
      } catch (err) {
        KookieApp.showToast('Gagal transfer: ' + err.message);
        btn.disabled = false;
        btn.textContent = 'Proses Transfer';
      } finally {
        KookieApp.state.pauseRealtime = false;
      }
    });

    KookieApp.bindDatePreviews(root);
    if (window.lucide) lucide.createIcons();
  }

  window.KookiePribadi = {
    openGajiBulananModal,
    openTransferPribadiModal,
    openPersonalTxModal,
    openFiltered(opts = {}) {
      if (opts.subTab) pribadiState.subTab = opts.subTab;
      else if (opts.rekening && String(opts.rekening).toLowerCase() === 'bca') pribadiState.subTab = 'utang';
      else if (opts.rekening) pribadiState.subTab = 'mutasi';
      if (opts.tahun !== undefined) pribadiState.tahun = opts.tahun;
      if (opts.bulan !== undefined) pribadiState.bulan = opts.bulan;
      pribadiState.rekening = opts.rekening || 'ALL';
      pribadiState.search = opts.search || '';
      pribadiState.page = 1;
      KookieApp.switchTab('kas-pribadi');
    }
  };

  KookieApp.registerModule('kas-pribadi', renderKasPribadi);
})();
