/**
 * KOOKIE STORE HUB v4.6.0 — CORE ENGINE (3 PILAR KAS + DD-MM-YYYY + GARANSI CANVA/YT + NOTIF GLOBAL) (CACHED ANALYTICS + UNIVERSAL SORT + CROSS-LINK HUB)
 * Zero-lag tab switching, live 2-device sync, shared accounting & QRIS Transit logic.
 */

const STORAGE_KEYS = {
  SUPA_URL: 'kookie_supa_url',
  SUPA_KEY: 'kookie_supa_key',
  PRIVACY: 'kookie_privacy_mode',
  FLORAL: 'kookie_floral_mode',
  DASH_VIEW: 'kookie_dash_view'
};

const TAB_TITLES = {
  dashboard: 'Dashboard Global',
  transaksi: 'Buku Transaksi',
  'kas-kookie': 'Kas Kookie Store',
  'kas-ibu': 'Kas Ibu (Nasi Kuning)',
  'kas-pribadi': 'Kas Pribadi & Titipan',
  'deposit-po': 'Deposit & Menunggu Akun (PO)',
  akun: 'Monitor Akun & Slot',
  pelanggan: 'Kontak (Cust & Supp)',
  pengaturan: 'Pengaturan & Migrasi',
  panduan: 'Panduan Pemakaian'
};

const DEFAULT_SETTINGS = {
  saldo_awal: {
    'Bank Jago': 0,
    'Jago - Kantong Kookies Store': 0,
    'Jago - Kantong Tabungan': 0,
    'QRIS Kookies Store (Transit)': 0,
    'BSI Intan': 0,
    'QRIS Nasi Kuning (Transit)': 0,
    'Tunai Ibu': 0,
    'BCA': 0,
    'Seabank Intan': 0,
    'Tabungan Lebaran (BPR)': 0,
    'Bank BPR': 0,
    'Seabank': 0,
    'BSI Geri': 0,
    'Bank Jatim': 0,
    'Tunai': 0
  },
  parameter: {
    titipan_bca_kakung: 0,
    titipan_bca_ibu: 0,
    modal_putar: 0,
    alokasi_charity: 10,
    alokasi_owner: 30,
    alokasi_saving: 60,
    saldo_awal_ibu: 0
  },
  dropdowns: {
    kategori: [
      'Order', 'Stock', 'Replace', 'Renewal',
      'Refund Customer', 'Refund Supplier',
      'Deposit Customer', 'Deposit Supplier',
      'Jualan Ibu Intan', 'Hutang Ibu Intan',
      'Settlement QRIS', 'Pindah Kantong Jago', 'Transfer Antar Kas',
      'Operasional', 'Titipan BCA', 'Arus Luar Bisnis'
    ],
    produk: [
      'NETFLIX', 'VIDIO', 'WE TV', 'MAXSTREAM', 'VISION+',
      'CAPCUT', 'CANVA PRO', 'YOUTUBE', 'VIU', 'SPOTIFY',
      'CHAT GPT PRO', 'PULSA', 'PAKET DATA', 'TOKEN LISTRIK', 'TAGIHAN LISTRIK', 'TOP UP E-WALLET', 'TURNITIN', 'NOKOS', 'Naskun'
    ],
    jenis_akun: ['Private', 'Semi Private', 'Sharing Silver', 'Sharing Copper', 'Sharing', '-'],
    durasi: ['1 Hari', '3 Hari', '4 Hari', '7 Hari', '14 Hari', '1 Bulan', '2 Bulan', '3 Bulan', '6 Bulan', '1 Tahun'],
    metode_bayar: [
      'QRIS Kookies Store (Transit)',
      'Bank Jago',
      'Jago - Kantong Kookies Store',
      'Jago - Kantong Tabungan',
      'Piutang (Belum Bayar)',
      'Potong Deposit Customer',
      'Potong Deposit Supplier',
      'Arsip Lama (Non-Kas)',
      'QRIS Nasi Kuning (Transit)',
      'BSI Intan',
      'Tunai Ibu',
      'BCA',
      'Seabank Intan',
      'Tabungan Lebaran (BPR)',
      'Bank BPR',
      'Seabank',
      'BSI Geri',
      'Bank Jatim',
      'Tunai'
    ]
  }
};


const DEFAULT_PERSONAL_PLANNER = {
  salary_base: 2388323,
  salary_groups: [
    { id: 'Pokok', label: 'Pokok', pct: 60 },
    { id: 'Invest', label: 'Invest', pct: 21 },
    { id: 'Dana Pribadi', label: 'Dana Pribadi', pct: 13 },
    { id: 'Dana Darurat', label: 'Dana Darurat', pct: 5 },
    { id: 'Sodakoh', label: 'Sodakoh', pct: 1 }
  ],
  kookie_sim: {
    penghasilan: 1324110,
    allocations: [
      { id: 'modal', label: 'Modal Awal', pct: 70 },
      { id: 'darurat', label: 'Tabungan Dana Darurat', pct: 15 },
      { id: 'hiburan', label: 'Hiburan', pct: 7.5 },
      { id: 'invest', label: 'Invest', pct: 5 },
      { id: 'sodakoh', label: 'Sodakoh', pct: 2.5 }
    ]
  },
  categories: {
    Income: ['Gaji', 'Bonus', 'Hasil Usaha', 'Hasil Investasi', 'Hadiah/Gift', 'Komisi', 'Freelance', 'Bisnis', 'Refund'],
    Bills: ['Wifi indihome', 'Token Listrik', 'Listrik', 'Pulsa/Kuota', 'BPJS', 'Tabungan Rutin BPR', 'Iuran Warga', 'Admin Bank'],
    Spending: [
      'Makan/minum', 'Jajan', 'Transport', 'BBM', 'Belanja Pribadi',
      'Kebutuhan Harian', 'Hiburan & Lifestyle', 'Pendidikan', 'Kesehatan',
      'Obat-Obatan & Vitamin', 'Konsultasi/Pemeriksaan Medis', 'Infaq / Sedekah',
      'Buku/Alat Tulis', 'Seminar & Workshop'
    ]
  },
  budgets: {
    'Makan/minum': { budget: 500000, group: 'Pokok' },
    'Wifi indihome': { budget: 226440, group: 'Pokok' },
    'Token Listrik': { budget: 201000, group: 'Pokok' },
    'BBM': { budget: 200000, group: 'Pokok' },
    'Jajan': { budget: 100000, group: 'Pokok' },
    'Pulsa/Kuota': { budget: 86137, group: 'Pokok' },
    'Kebutuhan Harian': { budget: 71650, group: 'Pokok' },
    'Tabungan Rutin BPR': { budget: 500000, group: 'Invest' },
    'Belanja Pribadi': { budget: 180000, group: 'Dana Pribadi' },
    'Obat-Obatan & Vitamin': { budget: 58832, group: 'Dana Pribadi' },
    'Transport': { budget: 119416, group: 'Dana Darurat' },
    'Infaq / Sedekah': { budget: 23883, group: 'Sodakoh' }
  },
  sinking_funds: [
    { id: 'sf_vga', name: 'VGA', instrumen: 'Seabank', target: 0, deadline: '', saldo_awal: 0, terpakai: 0, notes: '' },
    { id: 'sf_kursi', name: 'Kursi', instrumen: 'Seabank', target: 0, deadline: '', saldo_awal: 0, terpakai: 0, notes: '' },
    { id: 'sf_motor', name: 'Motor', instrumen: 'Seabank Intan', target: 0, deadline: '', saldo_awal: 0, terpakai: 0, notes: '' },
    { id: 'sf_aqua', name: 'Aquarium', instrumen: 'Seabank', target: 0, deadline: '', saldo_awal: 0, terpakai: 0, notes: '' },
    { id: 'sf_iphone', name: 'Iphone', instrumen: 'Seabank Intan', target: 0, deadline: '', saldo_awal: 0, terpakai: 0, notes: '' },
    { id: 'sf_rumah', name: 'Rumah', instrumen: 'Seabank Intan', target: 0, deadline: '', saldo_awal: 0, terpakai: 0, notes: '' }
  ],
  invest_savings: [
    { id: 'inv_tab', name: 'Tabungan', instrumen: 'Tabungan Lebaran (BPR)', saldo_awal: 0, terpakai: 0, notes: '' },
    { id: 'inv_dd', name: 'Dana Darurat', instrumen: 'Seabank Intan', saldo_awal: 0, terpakai: 0, notes: '' },
    { id: 'inv_dingin', name: 'Uang Dingin', instrumen: 'Bank Jatim', saldo_awal: 0, terpakai: 0, notes: '' }
  ],
  financial_goals: [
    { id: 'fg_edu', name: 'Pendidikan Anak', instrumen: 'RDPU / Tabungan', target: 0, start_date: '', deadline: '', inflasi_pct: 5, return_pct: 6, saldo_awal: 0, terpakai: 0, notes: '' }
  ],
  assets_non_cash: [
    { id: 'as_a55', name: 'Samsung A55', kategori: 'Gadget', nilai: 0, notes: '' },
    { id: 'as_a06', name: 'Samsung A06', kategori: 'Gadget', nilai: 0, notes: '' }
  ],
  credit_cards: [],
  emas: {
    harga_beli_per_gram: 2278000,
    harga_buyback_per_gram: 2143000,
    holdings: []
  },
  piutang_pribadi: [],
  utang_cicilan: []
};


const DEFAULT_CRM_TIERS = {
  silver:   { label: 'Silver',   minTrx: 2, minSpend: 50000,  mode: 'OR' },
  gold:     { label: 'Gold',     minTrx: 0, minSpend: 200000, mode: 'SPEND' },
  platinum: { label: 'Platinum', minTrx: 3, minSpend: 500000, mode: 'AND' },
  member:   { label: 'Member' }
};

window.KookieApp = {
  sb: null,
  realtimeChannel: null,
  _realtimeTimer: null,
  modules: {},

  _cache: {
    slots: null,
    akunSummary: null,
    masterDue: null,
    pendingPo: null,
    depositSum: null
  },

  state: {
    activeTab: 'dashboard',
    userEmail: '',
    isLoaded: false,
    pauseRealtime: false,
    lastSyncAt: null,
    dataVersion: 0
  },

  invalidateCache() {
    this._cache.slots = null;
    this._cache.akunSummary = null;
    this._cache.masterDue = null;
    this._cache.pendingPo = null;
    this._cache.depositSum = null;
    this.state.dataVersion = (this.state.dataVersion || 0) + 1;
  },

  store: {
    transaksi: [],
    kontak: [],
    masterNetflix: [],
    masterLain: [],
    masterMeta: {},
    pinCleared: {},
    warrantyChecks: {},
    personalPlanner: JSON.parse(JSON.stringify(DEFAULT_PERSONAL_PLANNER)),
    crmTiers: JSON.parse(JSON.stringify(DEFAULT_CRM_TIERS)),
    pengaturan: JSON.parse(JSON.stringify(DEFAULT_SETTINGS))
  },

  getDefaultCrmTiers() {
    return JSON.parse(JSON.stringify(DEFAULT_CRM_TIERS));
  },

  mergeCrmTiers(saved) {
    const def = this.getDefaultCrmTiers();
    if (!saved || typeof saved !== 'object') return def;
    return {
      member:   Object.assign({}, def.member, saved.member || {}),
      silver:   Object.assign({}, def.silver, saved.silver || {}),
      gold:     Object.assign({}, def.gold, saved.gold || {}),
      platinum: Object.assign({}, def.platinum, saved.platinum || {})
    };
  },

  getCustomerTier(totalTrx, totalNominal) {
    const cfg = this.store.crmTiers || DEFAULT_CRM_TIERS;
    const trx = Number(totalTrx) || 0;
    const nom = Math.max(0, Number(totalNominal) || 0);

    const checkRule = (rule) => {
      if (!rule) return false;
      const minT = Number(rule.minTrx) || 0;
      const minS = Number(rule.minSpend) || 0;
      const mode = String(rule.mode || 'OR').toUpperCase();
      if (nom <= 0 && trx <= 0) return false;
      if (mode === 'SPEND') return minS > 0 && nom >= minS;
      if (mode === 'AND') {
        const okT = minT > 0 ? trx >= minT : true;
        const okS = minS > 0 ? nom >= minS : true;
        return okT && okS && (minT > 0 || minS > 0);
      }
      // OR
      return (minT > 0 && trx >= minT) || (minS > 0 && nom >= minS);
    };

    const nextHint = (nextRule, nextName) => {
      const needS = Math.max(0, (Number(nextRule.minSpend) || 0) - nom);
      const needT = Math.max(0, (Number(nextRule.minTrx) || 0) - trx);
      const mode = String(nextRule.mode || 'OR').toUpperCase();
      if (mode === 'SPEND') return `Kurang ${this.formatRupiah(needS)} untuk naik ke ${nextName}`;
      if (mode === 'AND') {
        const parts = [];
        if (needS > 0) parts.push(this.formatRupiah(needS));
        if (needT > 0) parts.push(`${needT}x transaksi`);
        return parts.length ? `Kurang ${parts.join(' & ')} untuk naik ke ${nextName}` : `Siap naik ke ${nextName}`;
      }
      const parts = [];
      if (needS > 0) parts.push(this.formatRupiah(needS));
      if (needT > 0) parts.push(`${needT}x transaksi`);
      return parts.length ? `Kurang ${parts.join(' atau ')} untuk naik ke ${nextName}` : `Siap naik ke ${nextName}`;
    };

    if (nom > 0 && checkRule(cfg.platinum)) {
      return { id: 'platinum', rank: 4, label: cfg.platinum.label || 'Platinum', cls: 'tier-platinum', nextHint: 'Tier Tertinggi (Prioritas Utama)' };
    }
    if (nom > 0 && checkRule(cfg.gold)) {
      return { id: 'gold', rank: 3, label: cfg.gold.label || 'Gold', cls: 'tier-gold', nextHint: nextHint(cfg.platinum, cfg.platinum.label || 'Platinum') };
    }
    if (nom > 0 && checkRule(cfg.silver)) {
      return { id: 'silver', rank: 2, label: cfg.silver.label || 'Silver', cls: 'tier-silver', nextHint: nextHint(cfg.gold, cfg.gold.label || 'Gold') };
    }
    return { id: 'member', rank: 1, label: (cfg.member && cfg.member.label) || 'Member', cls: 'tier-member', nextHint: nextHint(cfg.silver, cfg.silver.label || 'Silver') };
  },

  isSecondProfileTx(tx) {
    if (!tx) return false;
    const kode = String(tx.kode || '').trim().toUpperCase();
    const cat = String(tx.catatan || '').toLowerCase();
    return /-P[2-9]\d*$/i.test(kode) || /profil\s+[2-9]\d*\s*\(paket/i.test(cat);
  },

  getDefaultPersonalPlanner() {
    return JSON.parse(JSON.stringify(DEFAULT_PERSONAL_PLANNER));
  },

  mergePersonalPlanner(saved) {
    const def = this.getDefaultPersonalPlanner();
    if (!saved || typeof saved !== 'object') return def;
    const out = Object.assign({}, def, saved);
    out.salary_groups = Array.isArray(saved.salary_groups) ? saved.salary_groups : def.salary_groups;
    out.kookie_sim = Object.assign({}, def.kookie_sim, saved.kookie_sim || {});
    if (!Array.isArray(out.kookie_sim.allocations)) out.kookie_sim.allocations = def.kookie_sim.allocations;
    out.categories = Object.assign({}, def.categories, saved.categories || {});
    ['Income', 'Bills', 'Spending'].forEach(k => {
      if (!Array.isArray(out.categories[k])) out.categories[k] = def.categories[k];
    });
    out.budgets = (saved.budgets && typeof saved.budgets === 'object') ? saved.budgets : def.budgets;
    ['sinking_funds', 'invest_savings', 'financial_goals', 'assets_non_cash', 'credit_cards', 'piutang_pribadi', 'utang_cicilan'].forEach(k => {
      if (!Array.isArray(out[k])) out[k] = def[k];
    });
    out.emas = Object.assign({}, def.emas, saved.emas || {});
    if (!Array.isArray(out.emas.holdings)) out.emas.holdings = [];
    return out;
  },

  registerModule(tabName, renderFn) {
    this.modules[tabName] = renderFn;
  },

  getConfiguredDatabases() {
    const cfg = window.KOOKIE_CONFIG || {};
    const list = Array.isArray(cfg.databases) ? cfg.databases : [];
    return list.filter(db => {
      const u = String(db.url || '').trim();
      const k = String(db.publishableKey || db.key || '').trim();
      return u.startsWith('https://') && !u.includes('TEMPEL_') && k.length > 10 && !k.includes('TEMPEL_');
    }).map(db => ({
      id: db.id || db.label || db.url,
      label: db.label || db.url,
      url: String(db.url).trim().replace(/\/+$/, ''),
      publishableKey: String(db.publishableKey || db.key).trim()
    }));
  },

  getActivePreset() {
    const presets = this.getConfiguredDatabases();
    if (!presets.length) return null;
    const savedId = localStorage.getItem('kookie_supa_preset_id');
    return presets.find(p => p.id === savedId) || presets[0];
  },

  getSupaUrl() {
    const manual = (localStorage.getItem(STORAGE_KEYS.SUPA_URL) || '').trim().replace(/\/+$/, '');
    const preset = this.getActivePreset();
    if (preset && localStorage.getItem('kookie_manual_override') !== '1') {
      return preset.url;
    }
    return manual || (preset ? preset.url : '');
  },

  getSupaKey() {
    const manual = (localStorage.getItem(STORAGE_KEYS.SUPA_KEY) || '').trim();
    const preset = this.getActivePreset();
    if (preset && localStorage.getItem('kookie_manual_override') !== '1') {
      return preset.publishableKey;
    }
    return manual || (preset ? preset.publishableKey : '');
  },

  initClient(url, key) {
    if (!window.supabase || !window.supabase.createClient) {
      throw new Error('Library Supabase JS belum dimuat. Periksa koneksi internet.');
    }
    this.sb = window.supabase.createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true
      }
    });
    return this.sb;
  },

  // ==================== DATA LOADER (AUTO PAGINATION > 1000 BARIS) ====================

  async fetchAllRows(table, orderCol = 'id', ascending = false, tieBreakerCol = null) {
    const batchSize = 1000;
    let all = [];
    let from = 0;

    while (true) {
      let query = this.sb.from(table).select('*').range(from, from + batchSize - 1);
      if (orderCol) query = query.order(orderCol, { ascending });
      if (tieBreakerCol && tieBreakerCol !== orderCol) {
        query = query.order(tieBreakerCol, { ascending: false });
      }
      const { data, error } = await query;
      if (error) throw error;
      if (!data || data.length === 0) break;
      all = all.concat(data);
      if (data.length < batchSize) break;
      from += batchSize;
    }
    return all;
  },

  async syncAllData(silent = false) {
    if (!this.sb) return;
    this.setSyncBadge('syncing', 'Menyinkronkan...');
    const loader = document.getElementById('globalLoadingBar');
    if (!silent && loader) loader.classList.remove('hidden');

    try {
      const [txRows, kontakRows, nfRows, setRows] = await Promise.all([
        this.fetchAllRows('transaksi', 'tanggal', false, 'id'),
        this.fetchAllRows('db_kontak', 'nama', true, 'id'),
        this.fetchAllRows('master_netflix', 'email_akun', true, 'id'),
        this.fetchAllRows('pengaturan', 'kunci', true)
      ]);

      // Urutkan transaksi: tanggal terbaru, lalu id terbesar
      txRows.sort((a, b) => {
        const cmp = String(b.tanggal || '').localeCompare(String(a.tanggal || ''));
        return cmp !== 0 ? cmp : (Number(b.id) - Number(a.id));
      });

      this.store.transaksi = txRows;
      this.store.kontak = kontakRows;
      this.store.masterNetflix = nfRows;

      // Gabungkan pengaturan dari DB dengan default agar aman
      const merged = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
      let loadedMasterLain = [];
      let loadedMasterMeta = {};
      let loadedPinCleared = {};
      let loadedWarrantyChecks = {};
      let loadedPersonalPlanner = null;
      let loadedCrmTiers = null;
      let hiddenMetodes = [];
      let hiddenProduks = [];
      setRows.forEach(row => {
        if (row.kunci === 'dropdowns' && row.nilai && typeof row.nilai === 'object') {
          if (Array.isArray(row.nilai._hidden_metode)) hiddenMetodes = row.nilai._hidden_metode;
          if (Array.isArray(row.nilai._hidden_produk)) hiddenProduks = row.nilai._hidden_produk;
        }
      });
      const hiddenMetLow = new Set(hiddenMetodes.map(x => String(x || '').trim().toLowerCase()));
      const hiddenProdLow = new Set(hiddenProduks.map(x => String(x || '').trim().toLowerCase()));

      setRows.forEach(row => {
        if (row.kunci && row.nilai != null) {
          if (row.kunci === 'saldo_awal' && typeof row.nilai === 'object') {
            merged.saldo_awal = Object.assign({}, merged.saldo_awal, row.nilai);
          } else if (row.kunci === 'parameter' && typeof row.nilai === 'object') {
            merged.parameter = Object.assign({}, merged.parameter, row.nilai);
          } else if (row.kunci === 'dropdowns' && typeof row.nilai === 'object') {
            merged.dropdowns = Object.assign({}, merged.dropdowns, row.nilai);
            const ensureIn = (arr, item, blockedSet) => {
              if (!Array.isArray(arr)) return;
              if (blockedSet && blockedSet.has(String(item).toLowerCase())) return;
              if (!arr.some(x => String(x || '').trim().toLowerCase() === String(item).toLowerCase())) arr.push(item);
            };
            ensureIn(merged.dropdowns.kategori, 'Refund Customer');
            ensureIn(merged.dropdowns.kategori, 'Refund Supplier');
            ensureIn(merged.dropdowns.kategori, 'Deposit Customer');
            ensureIn(merged.dropdowns.kategori, 'Deposit Supplier');
            ensureIn(merged.dropdowns.kategori, 'Pindah Kantong Jago');
            ensureIn(merged.dropdowns.kategori, 'Transfer Antar Kas');
            ensureIn(merged.dropdowns.kategori, 'Titipan BCA');
            ensureIn(merged.dropdowns.kategori, 'Arus Luar Bisnis');
            ensureIn(merged.dropdowns.metode_bayar, 'Jago - Kantong Kookies Store', hiddenMetLow);
            ensureIn(merged.dropdowns.metode_bayar, 'Jago - Kantong Tabungan', hiddenMetLow);
            ensureIn(merged.dropdowns.metode_bayar, 'Piutang (Belum Bayar)', hiddenMetLow);
            ensureIn(merged.dropdowns.metode_bayar, 'Potong Deposit Customer', hiddenMetLow);
            ensureIn(merged.dropdowns.metode_bayar, 'Potong Deposit Supplier', hiddenMetLow);
            ensureIn(merged.dropdowns.metode_bayar, 'Arsip Lama (Non-Kas)', hiddenMetLow);
            ensureIn(merged.dropdowns.metode_bayar, 'Seabank Intan', hiddenMetLow);
            ensureIn(merged.dropdowns.metode_bayar, 'Tabungan Lebaran (BPR)', hiddenMetLow);
            ensureIn(merged.dropdowns.metode_bayar, 'Bank BPR', hiddenMetLow);
            ensureIn(merged.dropdowns.metode_bayar, 'Bank Jatim', hiddenMetLow);
            ensureIn(merged.dropdowns.produk, 'VIDIO', hiddenProdLow);
            ensureIn(merged.dropdowns.produk, 'WE TV', hiddenProdLow);
            ensureIn(merged.dropdowns.produk, 'MAXSTREAM', hiddenProdLow);
            ensureIn(merged.dropdowns.produk, 'VISION+', hiddenProdLow);
            ensureIn(merged.dropdowns.produk, 'PULSA', hiddenProdLow);
            ensureIn(merged.dropdowns.produk, 'PAKET DATA', hiddenProdLow);
            ensureIn(merged.dropdowns.produk, 'TOKEN LISTRIK', hiddenProdLow);
            ensureIn(merged.dropdowns.produk, 'TAGIHAN LISTRIK', hiddenProdLow);
            ensureIn(merged.dropdowns.produk, 'TOP UP E-WALLET', hiddenProdLow);
          } else if (row.kunci === 'master_lain' && Array.isArray(row.nilai)) {
            loadedMasterLain = row.nilai;
          } else if (row.kunci === 'master_meta' && typeof row.nilai === 'object' && !Array.isArray(row.nilai)) {
            loadedMasterMeta = row.nilai;
          } else if (row.kunci === 'pin_cleared' && typeof row.nilai === 'object' && !Array.isArray(row.nilai)) {
            loadedPinCleared = row.nilai;
          } else if (row.kunci === 'warranty_checks' && typeof row.nilai === 'object' && !Array.isArray(row.nilai)) {
            loadedWarrantyChecks = row.nilai;
          } else if (row.kunci === 'personal_planner' && typeof row.nilai === 'object' && !Array.isArray(row.nilai)) {
            loadedPersonalPlanner = row.nilai;
          } else if (row.kunci === 'crm_tiers' && typeof row.nilai === 'object' && !Array.isArray(row.nilai)) {
            loadedCrmTiers = row.nilai;
          }
        }
      });
      if (hiddenMetLow.size > 0 && merged.saldo_awal) {
        Object.keys(merged.saldo_awal).forEach(k => {
          if (hiddenMetLow.has(k.trim().toLowerCase())) delete merged.saldo_awal[k];
        });
      }
      this.store.pengaturan = merged;
      this.store.masterLain = loadedMasterLain;
      this.store.masterMeta = loadedMasterMeta;
      this.store.pinCleared = loadedPinCleared;
      this.store.warrantyChecks = loadedWarrantyChecks;
      this.store.personalPlanner = this.mergePersonalPlanner(loadedPersonalPlanner);
      this.store.crmTiers = this.mergeCrmTiers(loadedCrmTiers);
      this.state.isLoaded = true;
      this.state.lastSyncAt = new Date();
      this.invalidateCache();

      this.setSyncBadge('live', 'Live Sync');
      this.updateNavBadges();
      this.renderActiveTab();
      if (window.KookieNotif && typeof window.KookieNotif.maybeShowDailyBanner === 'function') {
        window.KookieNotif.maybeShowDailyBanner();
      }
    } catch (err) {
      console.error('Sync error:', err);
      this.setSyncBadge('offline', 'Gagal Sync');
      this.showToast('Gagal memuat data Supabase: ' + (err.message || err));
    } finally {
      if (loader) loader.classList.add('hidden');
    }
  },

  setupRealtime() {
    if (!this.sb) return;
    if (this.realtimeChannel) {
      this.sb.removeChannel(this.realtimeChannel);
      this.realtimeChannel = null;
    }

    const triggerDebouncedRefresh = () => {
      if (this.state.pauseRealtime) return;
      clearTimeout(this._realtimeTimer);
      this._realtimeTimer = setTimeout(() => {
        this.syncAllData(true);
      }, 350);
    };

    this.realtimeChannel = this.sb
      .channel('kookie-realtime-all')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'transaksi' }, triggerDebouncedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'db_kontak' }, triggerDebouncedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'master_netflix' }, triggerDebouncedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pengaturan' }, triggerDebouncedRefresh)
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          this.setSyncBadge('live', 'Live Sync');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          this.setSyncBadge('offline', 'Reconnect...');
        }
      });
  },

  setSyncBadge(mode, text) {
    const badge = document.getElementById('syncStatusBadge');
    const txt = document.getElementById('syncStatusText');
    if (!badge || !txt) return;
    badge.className = 'sync-badge' + (mode === 'syncing' ? ' syncing' : mode === 'offline' ? ' offline' : '');
    txt.textContent = text;
  },

  // ==================== AUTO-SIMPAN KONTAK BARU (ANTI-DUPLIKAT) ====================

  async upsertContactIfNew({ nama, no_wa, tipe = 'Customer', catatan = '' }) {
    const cleanName = String(nama || '').trim();
    const cleanWa = this.cleanPhone(no_wa);
    if (!cleanName) return null;

    // 1. Cek kecocokan Nama + Tipe dulu
    const byNameTipe = this.store.kontak.find(
      k => k.nama.trim().toLowerCase() === cleanName.toLowerCase() && k.tipe === tipe
    );
    // 2. Cek kecocokan Nomor WA di seluruh kontak (db_kontak bisa punya unique constraint pada no_wa)
    const byWa = cleanWa
      ? this.store.kontak.find(k => this.cleanPhone(k.no_wa) === cleanWa)
      : null;

    if (byNameTipe) {
      const existingWa = this.cleanPhone(byNameTipe.no_wa);
      if (cleanWa && !existingWa) {
        if (byWa && Number(byWa.id) !== Number(byNameTipe.id)) {
          this.showToast(`Info Kontak: No WA ${cleanWa} sudah dipakai "${byWa.nama}" (${byWa.tipe}).`);
        } else {
          const { error } = await this.sb
            .from('db_kontak')
            .update({ no_wa: cleanWa })
            .eq('id', byNameTipe.id);
          if (!error) byNameTipe.no_wa = cleanWa;
        }
      }
      return byNameTipe;
    }

    if (byWa) {
      if (byWa.tipe !== tipe) {
        this.showToast(`Info Kontak: No WA ${cleanWa} sudah terdaftar sebagai "${byWa.nama}" (${byWa.tipe}). Ubah tipenya di menu Kontak jika perlu.`, { duration: 6000 });
      }
      return byWa;
    }

    const payload = {
      tipe: ['Customer', 'Supplier', 'Internal'].includes(tipe) ? tipe : 'Customer',
      nama: cleanName,
      no_wa: cleanWa || '',
      catatan: catatan || ''
    };

    const { data, error } = await this.sb.from('db_kontak').insert([payload]).select().single();
    if (!error && data) {
      this.store.kontak.push(data);
      this.store.kontak.sort((a, b) => a.nama.localeCompare(b.nama));
      return data;
    }
    if (error) {
      // Fallback: jika gagal karena constraint unik no_wa kosong '', coba simpan ulang atau kabari user
      console.warn('upsertContactIfNew error:', error);
      this.showToast(`Kontak "${cleanName}" gagal auto-simpan: ${error.message}`, { duration: 5500 });
    }
    return null;
  },

  // ==================== SHARED ANALYTICS ENGINE ====================

  isIbuAccount(rekening) {
    const low = String(rekening || '').toLowerCase();
    return low.includes('bsi intan') || low.includes('bsi i') || low.includes('nasi kuning') || low.includes('tunai ibu');
  },

  isKookieAccount(rekening) {
    const low = String(rekening || '').toLowerCase().trim();
    if (!low || this.isIbuAccount(low)) return false;
    return low.includes('jago') || low.includes('kookie') || low.includes('gopay');
  },

  isPribadiAccount(rekening) {
    const low = String(rekening || '').toLowerCase().trim();
    if (!low) return false;
    return !this.isIbuAccount(low) && !this.isKookieAccount(low);
  },

  isPribadiLockedAccount(rekening) {
    const low = String(rekening || '').toLowerCase().trim();
    return low === 'bca' || low.includes('seabank intan') || low.includes('tabungan lebaran');
  },

  getAccountUnit(rekening) {
    if (this.isIbuAccount(rekening)) return 'Ibu';
    if (this.isKookieAccount(rekening)) return 'Kookie';
    return 'Pribadi';
  },

  isTransitAccount(rekening) {
    return String(rekening || '').toLowerCase().includes('transit');
  },

  isPiutangMethod(metode) {
    const low = String(metode || '').toLowerCase();
    return low.includes('piutang') || low.includes('belum bayar');
  },

  isArchiveMethod(metode) {
    const low = String(metode || '').toLowerCase();
    return low.includes('arsip lama') || low.includes('non-kas') || low.includes('non kas');
  },

  isDepositCustomerMethod(metode) {
    const low = String(metode || '').toLowerCase();
    return low.includes('potong deposit customer') || low === 'deposit customer';
  },

  isDepositSupplierMethod(metode) {
    const low = String(metode || '').toLowerCase();
    return low.includes('potong deposit supplier') || low === 'deposit supplier';
  },

  isNonCashMethod(metode) {
    return this.isPiutangMethod(metode) || this.isArchiveMethod(metode) ||
      this.isDepositCustomerMethod(metode) || this.isDepositSupplierMethod(metode);
  },

  isOneTimeProduct(produk) {
    const p = String(produk || '').trim().toLowerCase();
    if (!p || p === '-') return false;
    return [
      'pulsa', 'paket data', 'paketdata', 'kuota',
      'token listrik', 'tagihan listrik', 'listrik', 'pln',
      'top up', 'topup', 'e-wallet', 'ewallet',
      'nokos', 'turnitin', 'preset', 'ppob'
    ].some(kw => p.includes(kw));
  },

  extractRefCodes(catatan) {
    const s = String(catatan || '');
    const matches = s.match(/\b(?:ORD|STK|REP|RNW|RFC|RFS|DPC|DPS|NSK|IBU|HIB|STL|JGO|TRF|OPS|BCA|NON)-\d+(?:-[A-Z0-9]+)?\b/gi);
    return matches ? Array.from(new Set(matches.map(m => m.toUpperCase()))) : [];
  },

  async savePengaturanKey(kunci, nilai) {
    const { error } = await this.sb
      .from('pengaturan')
      .upsert([{ kunci, nilai }], { onConflict: 'kunci' });
    if (error) throw error;
    if (kunci === 'master_lain') this.store.masterLain = nilai;
    if (kunci === 'master_meta') this.store.masterMeta = nilai;
    if (kunci === 'pin_cleared') this.store.pinCleared = nilai;
    if (kunci === 'warranty_checks') this.store.warrantyChecks = nilai;
    if (kunci === 'personal_planner') this.store.personalPlanner = this.mergePersonalPlanner(nilai);
    if (kunci === 'crm_tiers') this.store.crmTiers = this.mergeCrmTiers(nilai);
    if (kunci === 'saldo_awal') this.store.pengaturan.saldo_awal = nilai;
    if (kunci === 'parameter') this.store.pengaturan.parameter = nilai;
    if (kunci === 'dropdowns') this.store.pengaturan.dropdowns = nilai;
    this.invalidateCache();
  },

  /**
   * Checklist Syarat Garansi (SS Login) — disimpan di pengaturan.warranty_checks tanpa ALTER TABLE
   */
  getWarrantyInfo(tx) {
    if (!tx) return { applicable: false, status: 'na', isDone: false, isPending: false, isWaived: false, label: '', cls: '', checkedAt: '', note: '' };
    const kl = String(tx.kategori_transaksi || '').toLowerCase();
    const isSub = (kl === 'order' || kl === 'renewal' || kl === 'replace') && !this.isOneTimeProduct(tx.nama_produk);
    if (!isSub) {
      return { applicable: false, status: 'na', isDone: false, isPending: false, isWaived: false, label: '', cls: '', checkedAt: '', note: '' };
    }
    const map = this.store.warrantyChecks || {};
    const rec = map[String(tx.id)];
    let status = '';
    if (rec && (rec.status === 'done' || rec.status === 'pending' || rec.status === 'waived')) {
      status = rec.status;
    } else {
      // Default: Netflix milik sendiri tidak wajib SS ke supplier; produk supplier & akun lain default Wajib SS (pending)
      const isOwnedNf = String(tx.nama_produk || '').trim().toUpperCase() === 'NETFLIX' && Boolean(this.findOwnedMaster('NETFLIX', tx.email_akun));
      status = isOwnedNf ? 'waived' : 'pending';
    }
    return {
      applicable: true,
      status,
      isDone: status === 'done',
      isPending: status === 'pending',
      isWaived: status === 'waived',
      label: status === 'done' ? 'SS OK' : (status === 'waived' ? 'Tanpa SS' : 'Belum SS'),
      cls: status === 'done' ? 'sage' : (status === 'waived' ? '' : 'butter'),
      checkedAt: (rec && rec.checked_at) || '',
      note: (rec && rec.note) || ''
    };
  },

  async setWarrantyStatus(txId, status, note = '') {
    const idKey = String(txId || '').trim();
    if (!idKey) return;
    const valid = ['done', 'pending', 'waived'].includes(status) ? status : 'pending';
    const nextMap = Object.assign({}, this.store.warrantyChecks || {});
    nextMap[idKey] = {
      status: valid,
      checked_at: valid === 'pending' ? '' : this.todayISO(),
      note: String(note || (nextMap[idKey] && nextMap[idKey].note) || '').trim()
    };
    await this.savePengaturanKey('warranty_checks', nextMap);
    this.renderActiveTab();
  },

  async toggleWarrantyQuick(txId) {
    const tx = (this.store.transaksi || []).find(x => String(x.id) === String(txId));
    if (!tx) return;
    const cur = this.getWarrantyInfo(tx);
    const nextStatus = cur.isDone ? 'pending' : 'done';
    try {
      await this.setWarrantyStatus(tx.id, nextStatus);
      this.showToast(
        nextStatus === 'done'
          ? `Syarat garansi ${tx.kode} (${tx.nama_pihak || '-'}) ditandai SUDAH SS Login ✓`
          : `Status SS Login ${tx.kode} dikembalikan ke Belum SS.`
      );
    } catch (err) {
      this.showToast('Gagal menyimpan status SS Login: ' + err.message);
    }
  },

  buildRequestSsWaText(tx) {
    const nama = (tx && tx.nama_pihak) ? tx.nama_pihak : 'Kak';
    const prod = (tx && tx.nama_produk) ? tx.nama_produk : 'layanan premium';
    const email = (tx && tx.email_akun) ? `\nAkun: ${tx.email_akun}` : '';
    return `Halo kak ${nama}, izin mengingatkan untuk kirim *screenshot (SS) bukti berhasil login* akun *${prod}* ya kak agar *garansi aktif* sepenuhnya.${email}\nTerima kasih banyak kak! 🙏`;
  },

  /**
   * Cek apakah siklus aktif Akun Induk (Netflix / Akun Sendiri) sudah punya baris Stock di tabel transaksi
   */
  findMasterCycleStock(m, isNf = false) {
    if (!m || !m.email_akun) return null;
    const ek = String(m.email_akun || '').trim().toLowerCase();
    const pk = isNf ? 'netflix' : String(m.produk || '').trim().toLowerCase();
    const txs = this.store.transaksi || [];

    const parseMs = (iso) => iso ? new Date(String(iso).trim() + 'T00:00:00').getTime() : NaN;
    const startMs = parseMs(m.tgl_mulai_siklus);
    const expStr = String(m.tgl_exp_induk || '').trim();

    const stocks = txs.filter(t => {
      if (String(t.kategori_transaksi || '').toLowerCase() !== 'stock') return false;
      if (String(t.email_akun || '').trim().toLowerCase() !== ek) return false;
      if (!isNf && String(t.nama_produk || '').trim().toLowerCase() !== pk) return false;
      return true;
    }).sort((a, b) => String(b.tanggal || '').localeCompare(String(a.tanggal || '')) || (Number(b.id) - Number(a.id)));

    if (!stocks.length) return null;

    // 1. Cocok tepat pada tgl_expired induk
    if (expStr) {
      const exactExp = stocks.find(st => String(st.tgl_expired || '').trim() === expStr);
      if (exactExp) return exactExp;
    }
    // 2. Cocok di rentang tanggal mulai siklus (±5 hari) atau setelah mulai siklus
    if (!isNaN(startMs)) {
      const DAY_MS = 86400000;
      const inCycle = stocks.find(st => {
        const tMs = parseMs(st.tanggal);
        return !isNaN(tMs) && tMs >= (startMs - 5 * DAY_MS);
      });
      if (inCycle) return inCycle;
      return null;
    }
    return stocks[0];
  },

  findOwnedMaster(produk, email) {
    const prodUp = String(produk || '').trim().toUpperCase();
    const emLow = String(email || '').trim().toLowerCase();
    if (!emLow) return null;
    if (prodUp === 'NETFLIX') {
      const m = (this.store.masterNetflix || []).find(x => String(x.email_akun || '').trim().toLowerCase() === emLow);
      return m ? { type: 'netflix', item: m } : null;
    }
    const ml = (this.store.masterLain || []).find(x =>
      String(x.produk || '').trim().toUpperCase() === prodUp &&
      String(x.email_akun || '').trim().toLowerCase() === emLow
    );
    return ml ? { type: 'lain', item: ml } : null;
  },

  getMasterDueInfo(expIso, graceDays = 7) {
    if (!expIso) return { sisaHari: null, inGrace: false, overdueBeyondGrace: false, badgeText: '', badgeClass: '' };
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const exp = new Date(expIso + 'T00:00:00');
    if (isNaN(exp.getTime())) return { sisaHari: null, inGrace: false, overdueBeyondGrace: false, badgeText: '', badgeClass: '' };
    const sisaHari = Math.round((exp.getTime() - today.getTime()) / 86400000);
    if (sisaHari < 0 && sisaHari >= -graceDays) {
      const lewat = Math.abs(sisaHari);
      const sisaTenggang = graceDays - lewat;
      return {
        sisaHari,
        inGrace: true,
        overdueBeyondGrace: false,
        badgeText: `Masa Tenggang (Lewat ${lewat}h • Sisa ${sisaTenggang}h)`,
        badgeClass: 'butter'
      };
    }
    if (sisaHari < -graceDays) {
      return {
        sisaHari,
        inGrace: false,
        overdueBeyondGrace: true,
        badgeText: `Lewat Tenggang (${Math.abs(sisaHari)}h)!`,
        badgeClass: 'terracotta'
      };
    }
    if (sisaHari <= 3) {
      return {
        sisaHari,
        inGrace: false,
        overdueBeyondGrace: false,
        badgeText: sisaHari === 0 ? 'Jatuh Tempo HARI INI' : `Jatuh Tempo ${sisaHari}h lagi`,
        badgeClass: 'butter'
      };
    }
    return { sisaHari, inGrace: false, overdueBeyondGrace: false, badgeText: '', badgeClass: '' };
  },

  computeAnalytics({ tahun, bulan } = {}) {
    const now = new Date();
    const filterTahun = tahun === 'ALL' ? 'ALL' : (tahun ? Number(tahun) : now.getFullYear());
    const filterBulan = bulan === 'ALL' ? 'ALL' : (bulan ? Number(bulan) : (now.getMonth() + 1));

    const txs = this.store.transaksi || [];
    const set = this.store.pengaturan || DEFAULT_SETTINGS;
    const saldoAwalObj = set.saldo_awal || {};
    const param = set.parameter || {};

    // Daftar tahun tersedia
    const tahunSet = new Set([now.getFullYear()]);
    txs.forEach(t => {
      if (t.tanggal && t.tanggal.length >= 4) {
        const y = Number(t.tanggal.slice(0, 4));
        if (y > 2000) tahunSet.add(y);
      }
    });
    const daftarTahun = Array.from(tahunSet).sort((a, b) => b - a);

    // Map posisi kas semua rekening
    const kasMap = {};
    const ensureRek = (name) => {
      const clean = String(name || '').trim();
      if (!clean) return null;
      const key = clean.toLowerCase();
      if (!kasMap[key]) {
        kasMap[key] = {
          rekening: clean,
          unit: this.getAccountUnit(clean),
          isTransit: this.isTransitAccount(clean),
          saldoAwal: 0,
          masukPeriode: 0,
          keluarPeriode: 0,
          masukTotal: 0,
          keluarTotal: 0,
          saldoAkhir: 0
        };
      }
      return kasMap[key];
    };

    Object.keys(saldoAwalObj).forEach(rek => {
      const item = ensureRek(rek);
      const val = Number(saldoAwalObj[rek]) || 0;
      item.saldoAwal = val;
      item.saldoAkhir = val;
    });

    let omzetKotor = 0;
    let refundCustomer = 0;
    let modalKotor = 0;
    let refundSupplier = 0;
    let operasional = 0;
    let jumlahOrder = 0;

    let piutangTotal = 0;
    let piutangPeriode = 0;
    const piutangItems = [];

    let ibuMasukPeriode = 0;
    let ibuKeluarPeriode = 0;
    let ibuMasukTotal = 0;
    let ibuKeluarTotal = 0;

    let titipanBcaMutasi = 0;
    let pribadiMasukPeriode = 0;
    let pribadiKeluarPeriode = 0;
    let ibuNonBisnisMutasiTotal = 0;
    const seabankBills = { listrik: 0, paylater: 0, wifi: 0 };

    const produkMap = {};
    const harianMap = {};

    txs.forEach(t => {
      const tgl = String(t.tanggal || '');
      const y = tgl.length >= 4 ? Number(tgl.slice(0, 4)) : 0;
      const m = tgl.length >= 7 ? Number(tgl.slice(5, 7)) : 0;
      const inPeriod = (filterTahun === 'ALL' || y === filterTahun) && (filterBulan === 'ALL' || m === filterBulan);

      const katLow = String(t.kategori_transaksi || '').toLowerCase();
      const arusLow = String(t.arus_kas || '').toLowerCase();
      const nom = Number(t.nominal) || 0;
      const isPiutang = this.isPiutangMethod(t.metode_bayar);
      const isArchive = this.isArchiveMethod(t.metode_bayar);
      const isPotongDeposit = this.isDepositCustomerMethod(t.metode_bayar) || this.isDepositSupplierMethod(t.metode_bayar);

      // 1. Piutang, Arsip Lama, dan Potong Deposit dipisahkan dari rekening bank agar saldo m-banking tetap 100% akurat
      if (isArchive || isPotongDeposit) {
        // Sengaja tidak mengubah saldo rekening bank (uang sudah masuk/keluar saat Deposit dicatat)
      } else if (isPiutang) {
        if (arusLow === 'masuk') {
          piutangTotal += nom;
          if (inPeriod) piutangPeriode += nom;
          piutangItems.push(t);
        }
      } else if (t.metode_bayar && t.metode_bayar !== '-') {
        const rekObj = ensureRek(t.metode_bayar);
        if (rekObj) {
          if (arusLow === 'masuk') {
            rekObj.masukTotal += nom;
            rekObj.saldoAkhir += nom;
            if (inPeriod) rekObj.masukPeriode += nom;
          } else if (arusLow === 'keluar') {
            rekObj.keluarTotal += nom;
            rekObj.saldoAkhir -= nom;
            if (inPeriod) rekObj.keluarPeriode += nom;
          }
        }
      }

      // 2. Arus kas kuliner Ibu Intan (terpisah dari P&L Kookie)
      if (katLow === 'jualan ibu intan') {
        ibuMasukTotal += nom;
        if (inPeriod) ibuMasukPeriode += nom;
      } else if (katLow === 'hutang ibu intan') {
        ibuKeluarTotal += nom;
        if (inPeriod) ibuKeluarPeriode += nom;
      }

      // 3. Mutasi Titipan BCA & Arus Luar Bisnis (Pribadi)
      if (katLow === 'titipan bca') {
        titipanBcaMutasi += (arusLow === 'keluar' ? -nom : nom);
      } else if (katLow === 'arus luar bisnis') {
        if (this.isIbuAccount(t.metode_bayar)) {
          ibuNonBisnisMutasiTotal += (arusLow === 'keluar' ? -nom : nom);
        }
        if (inPeriod) {
          if (arusLow === 'masuk') pribadiMasukPeriode += nom;
          else if (arusLow === 'keluar') {
            pribadiKeluarPeriode += nom;
            const noteAll = `${t.nama_pihak || ''} ${t.catatan || ''} ${t.nama_produk || ''}`.toLowerCase();
            if (noteAll.includes('listrik') || noteAll.includes('pln') || noteAll.includes('token')) seabankBills.listrik += nom;
            if (noteAll.includes('paylater') || noteAll.includes('spay') || noteAll.includes('cicilan')) seabankBills.paylater += nom;
            if (noteAll.includes('wifi') || noteAll.includes('indihome') || noteAll.includes('biznet') || noteAll.includes('internet')) seabankBills.wifi += nom;
          }
        }
      }

      // 4. Metrik Kookie Store (Settlement QRIS & Ibu Intan tidak dihitung sebagai omzet/biaya Kookie)
      if (inPeriod) {
        const dayKey = tgl || 'Tanpa Tanggal';
        if (!harianMap[dayKey]) harianMap[dayKey] = { tanggal: dayKey, order: 0, stock: 0 };

        if (katLow === 'order' || katLow === 'renewal') {
          omzetKotor += nom;
          jumlahOrder += 1;
          harianMap[dayKey].order += nom;

          const pName = t.nama_produk || 'Lainnya';
          if (!produkMap[pName]) produkMap[pName] = { produk: pName, qty: 0, omzet: 0, modal: 0 };
          produkMap[pName].qty += 1;
          produkMap[pName].omzet += nom;
        } else if (katLow === 'refund customer') {
          refundCustomer += nom;
          harianMap[dayKey].order -= nom;

          if (t.nama_produk && t.nama_produk !== '-') {
            const pName = t.nama_produk;
            if (!produkMap[pName]) produkMap[pName] = { produk: pName, qty: 0, omzet: 0, modal: 0 };
            produkMap[pName].omzet -= nom;
          }
        } else if (katLow === 'stock') {
          modalKotor += nom;
          harianMap[dayKey].stock += nom;

          const pName = t.nama_produk || 'Lainnya';
          if (!produkMap[pName]) produkMap[pName] = { produk: pName, qty: 0, omzet: 0, modal: 0 };
          produkMap[pName].modal += nom;
        } else if (katLow === 'refund supplier') {
          refundSupplier += nom;
          harianMap[dayKey].stock -= nom;

          if (t.nama_produk && t.nama_produk !== '-') {
            const pName = t.nama_produk;
            if (!produkMap[pName]) produkMap[pName] = { produk: pName, qty: 0, omzet: 0, modal: 0 };
            produkMap[pName].modal -= nom;
          }
        } else if (katLow === 'operasional') {
          operasional += nom;
        }
      }
    });

    const omzetKookie = omzetKotor - refundCustomer;
    const modalStock = modalKotor - refundSupplier;
    const labaBersih = omzetKookie - modalStock - operasional;
    const marginPct = omzetKookie > 0 ? Math.round((labaBersih / omzetKookie) * 1000) / 10 : 0;
    const aov = jumlahOrder > 0 ? Math.round(omzetKookie / jumlahOrder) : 0;

    const modalPutar = Number(param.modal_putar) || 0;
    const cPct = Number(param.alokasi_charity ?? 10);
    const oPct = Number(param.alokasi_owner ?? 30);
    const sPct = Number(param.alokasi_saving ?? 60);
    const saldoKeuntunganAkhir = labaBersih - modalPutar;

    const saldoAwalIbu = Number(param.saldo_awal_ibu) || 0;
    const hakBersihIbu = saldoAwalIbu + ibuMasukTotal - ibuKeluarTotal;

    const kakung = Number(param.titipan_bca_kakung) || 0;
    const ibuDariKakung = Number(param.titipan_bca_ibu) || 0;
    const wajibMengendapBca = kakung + ibuDariKakung + titipanBcaMutasi;

    const posisiKas = Object.values(kasMap);
    const findSaldo = (name) => {
      const f = kasMap[name.toLowerCase()];
      return f ? f.saldoAkhir : 0;
    };

    const saldoBcaTotal = findSaldo('BCA');
    const saldoSeabankIntan = findSaldo('Seabank Intan');
    const saldoTabunganLebaran = findSaldo('Tabungan Lebaran (BPR)');
    const saldoBankBpr = findSaldo('Bank BPR');
    const saldoSeabank = findSaldo('Seabank');
    const saldoBsiGeri = findSaldo('BSI Geri');
    const saldoBankJatim = findSaldo('Bank Jatim');
    const saldoTunai = findSaldo('Tunai');
    const saldoBsiIntan = findSaldo('BSI Intan');
    const saldoTransitIbu = findSaldo('QRIS Nasi Kuning (Transit)');
    const saldoTunaiIbu = findSaldo('Tunai Ibu');
    const saldoBankJago = findSaldo('Bank Jago');
    const saldoJagoModal = findSaldo('Jago - Kantong Kookies Store');
    const saldoJagoTabungan = findSaldo('Jago - Kantong Tabungan');
    const saldoTransitKookie = findSaldo('QRIS Kookies Store (Transit)');

    // Monitor akun & jatuh tempo akun induk ringkas
    const akunSummary = this.computeAkunSummary();
    const indukSummary = this.computeMasterDueSummary();

    return {
      periode: { tahun: filterTahun, bulan: filterBulan, daftarTahun },
      totalTransaksi: txs.length,
      kpi: { omzetKookie, omzetKotor, refundCustomer, modalStock, modalKotor, refundSupplier, operasional, labaBersih, marginPct, jumlahOrder, aov },
      piutang: { totalNominal: piutangTotal, periodeNominal: piutangPeriode, jumlahTrx: piutangItems.length, items: piutangItems },
      alokasi: {
        modalPutar,
        saldoKeuntunganAkhir,
        charityPct: cPct,
        ownerPct: oPct,
        savingPct: sPct,
        charityNominal: Math.round(saldoKeuntunganAkhir * (cPct / 100)),
        ownerNominal: Math.round(saldoKeuntunganAkhir * (oPct / 100)),
        savingNominal: Math.round(saldoKeuntunganAkhir * (sPct / 100))
      },
      posisiKas,
      kasKookie: posisiKas.filter(k => k.unit === 'Kookie'),
      kasIbu: posisiKas.filter(k => k.unit === 'Ibu'),
      kasPribadi: posisiKas.filter(k => k.unit === 'Pribadi'),
      highlights: {
        saldoBankJago,
        saldoJagoModal,
        saldoJagoTabungan,
        saldoJagoTotal: saldoBankJago + saldoJagoModal + saldoJagoTabungan,
        saldoTransitKookie,
        saldoBsiIntan,
        saldoTransitIbu,
        saldoTunaiIbu,
        saldoBcaTotal,
        saldoSeabankIntan,
        saldoTabunganLebaran,
        saldoBankBpr,
        saldoSeabank,
        saldoBsiGeri,
        saldoBankJatim,
        saldoTunai
      },
      pribadi: {
        masukPeriode: pribadiMasukPeriode,
        keluarPeriode: pribadiKeluarPeriode,
        seabankBills,
        totalDarurat: saldoSeabankIntan + saldoTabunganLebaran,
        totalOperasionalPribadi: saldoBankBpr + saldoSeabank + saldoBsiGeri + saldoBankJatim + saldoTunai
      },
      jagoPockets: {
        utama: saldoBankJago,
        modal: saldoJagoModal,
        tabungan: saldoJagoTabungan,
        total: saldoBankJago + saldoJagoModal + saldoJagoTabungan
      },
      ibuIntan: {
        saldoAwal: saldoAwalIbu,
        masukPeriode: ibuMasukPeriode,
        keluarPeriode: ibuKeluarPeriode,
        masukTotal: ibuMasukTotal,
        keluarTotal: ibuKeluarTotal,
        hakBersihIbu,
        nonBisnisDiBsi: ibuNonBisnisMutasiTotal,
        totalKasKantongIbu: saldoBsiIntan + saldoTransitIbu + saldoTunaiIbu,
        selisihUangKookieDiBsi: (saldoBsiIntan + saldoTransitIbu + saldoTunaiIbu) - hakBersihIbu - ibuNonBisnisMutasiTotal
      },
      titipanBca: {
        kakung,
        ibuDariKakung,
        mutasiTransaksi: titipanBcaMutasi,
        wajibMengendap: wajibMengendapBca,
        saldoBcaTotal,
        danaBebasBca: saldoBcaTotal - wajibMengendapBca
      },
      topProduk: Object.values(produkMap)
        .map(p => ({ ...p, laba: p.omzet - p.modal, margin: p.omzet > 0 ? Math.round(((p.omzet - p.modal) / p.omzet) * 1000) / 10 : 0 }))
        .sort((a, b) => b.omzet - a.omzet),
      trenHarian: Object.values(harianMap).sort((a, b) => a.tanggal.localeCompare(b.tanggal)),
      ringkasanAkun: akunSummary,
      ringkasanInduk: indukSummary,
      pendingPo: this.computePendingPoSummary(),
      deposits: this.computeDepositSummary()
    };
  },

  computePendingPoSummary() {
    if (this._cache.pendingPo) return this._cache.pendingPo;
    const txs = this.store.transaksi || [];
    // Ambil Order / Renewal yang belum punya Email Akun ATAU belum punya Tgl Expired (dan bukan Naskun / Refund / Pelunasan DP duplikat)
    const items = [];
    let totalNominal = 0;

    txs.forEach(t => {
      const kl = String(t.kategori_transaksi || '').toLowerCase();
      if (kl !== 'order' && kl !== 'renewal') return;
      const prLow = String(t.nama_produk || '').trim().toLowerCase();
      if (prLow === 'naskun' || prLow === 'jualan ibu intan' || this.isOneTimeProduct(t.nama_produk)) return;
      const catLow = String(t.catatan || '').toLowerCase();
      if (catLow.includes('pelunasan dp')) return;
      const hasEmail = Boolean(String(t.email_akun || '').trim());
      const hasExp = Boolean(String(t.tgl_expired || '').trim());
      if (!hasEmail || !hasExp) {
        items.push(t);
        totalNominal += Number(t.nominal) || 0;
      }
    });

    items.sort((a, b) => String(a.tanggal || '').localeCompare(String(b.tanggal || '')) || (Number(a.id) - Number(b.id)));
    this._cache.pendingPo = { count: items.length, totalNominal, items };
    return this._cache.pendingPo;
  },

  computeDepositSummary() {
    if (this._cache.depositSum) return this._cache.depositSum;
    const txs = this.store.transaksi || [];
    const custMap = {};
    const suppMap = {};
    const customerHistory = [];
    const supplierHistory = [];

    const touchParty = (map, tx) => {
      const wa = this.cleanPhone(tx.no_wa);
      const nm = String(tx.nama_pihak || '').trim() || 'Tanpa Nama';
      const key = wa ? ('wa:' + wa) : ('nm:' + nm.toLowerCase());
      if (!map[key]) {
        map[key] = { key, nama: nm, no_wa: wa, totalIn: 0, totalUsed: 0, totalOut: 0, saldo: 0, lastDate: '' };
      }
      const p = map[key];
      if (!p.no_wa && wa) p.no_wa = wa;
      if (tx.tanggal && (!p.lastDate || tx.tanggal > p.lastDate)) p.lastDate = tx.tanggal;
      return p;
    };

    txs.forEach(t => {
      const kl = String(t.kategori_transaksi || '').toLowerCase();
      const arusLow = String(t.arus_kas || '').toLowerCase();
      const nom = Number(t.nominal) || 0;

      // Customer Deposit
      if (kl === 'deposit customer') {
        const p = touchParty(custMap, t);
        if (arusLow === 'masuk') p.totalIn += nom;
        else p.totalOut += nom;
        customerHistory.push(t);
      } else if (this.isDepositCustomerMethod(t.metode_bayar) && (kl === 'order' || kl === 'renewal')) {
        const p = touchParty(custMap, t);
        p.totalUsed += nom;
        customerHistory.push(t);
      }

      // Supplier Deposit
      if (kl === 'deposit supplier') {
        const p = touchParty(suppMap, t);
        if (arusLow === 'keluar') p.totalIn += nom; // kita setor ke supplier -> saldo kita di supplier bertambah
        else p.totalOut += nom; // supplier kembalikan ke bank kita -> saldo di supplier berkurang
        supplierHistory.push(t);
      } else if (this.isDepositSupplierMethod(t.metode_bayar) && kl === 'stock') {
        const p = touchParty(suppMap, t);
        p.totalUsed += nom;
        supplierHistory.push(t);
      }
    });

    const finalize = (map) => Object.values(map).map(p => {
      p.saldo = p.totalIn - p.totalUsed - p.totalOut;
      return p;
    }).sort((a, b) => (b.saldo - a.saldo) || a.nama.localeCompare(b.nama));

    const customerList = finalize(custMap);
    const supplierList = finalize(suppMap);

    this._cache.depositSum = {
      customerList,
      supplierList,
      customerHistory,
      supplierHistory,
      totalCustomerIn: customerList.reduce((s, x) => s + x.totalIn, 0),
      totalCustomerUsed: customerList.reduce((s, x) => s + x.totalUsed, 0),
      totalCustomerOut: customerList.reduce((s, x) => s + x.totalOut, 0),
      totalCustomerSaldo: customerList.reduce((s, x) => s + Math.max(0, x.saldo), 0),
      totalSupplierIn: supplierList.reduce((s, x) => s + x.totalIn, 0),
      totalSupplierUsed: supplierList.reduce((s, x) => s + x.totalUsed, 0),
      totalSupplierOut: supplierList.reduce((s, x) => s + x.totalOut, 0),
      totalSupplierSaldo: supplierList.reduce((s, x) => s + Math.max(0, x.saldo), 0)
    };
    return this._cache.depositSum;
  },

  getPartyDepositBalance(type, nama, noWa = '') {
    const dep = this.computeDepositSummary();
    const list = type === 'supplier' ? dep.supplierList : dep.customerList;
    const wa = this.cleanPhone(noWa);
    const nmLow = String(nama || '').trim().toLowerCase();
    const found = list.find(p => (wa && p.no_wa && p.no_wa === wa) || (nmLow && p.nama.toLowerCase() === nmLow));
    return found ? found.saldo : 0;
  },

  computeMasterDueSummary() {
    if (this._cache.masterDue) return this._cache.masterDue;
    const items = [];
    let jatuhTempoSegera = 0;
    let masaTenggang = 0;
    let lewatTenggang = 0;

    const inspectMaster = (m, type, produk) => {
      if (!m || m.status_induk === 'Nonaktif' || !m.tgl_exp_induk) return;
      const due = this.getMasterDueInfo(m.tgl_exp_induk, 7);
      if (due.sisaHari === null) return;
      if (due.overdueBeyondGrace) {
        lewatTenggang++;
        items.push({ type, produk, email_akun: m.email_akun, tgl_exp_induk: m.tgl_exp_induk, due });
      } else if (due.inGrace) {
        masaTenggang++;
        items.push({ type, produk, email_akun: m.email_akun, tgl_exp_induk: m.tgl_exp_induk, due });
      } else if (due.sisaHari <= 3) {
        jatuhTempoSegera++;
        items.push({ type, produk, email_akun: m.email_akun, tgl_exp_induk: m.tgl_exp_induk, due });
      }
    };

    (this.store.masterNetflix || []).forEach(m => inspectMaster(m, 'netflix', 'NETFLIX'));
    (this.store.masterLain || []).forEach(m => inspectMaster(m, 'lain', m.produk || 'LAINNYA'));

    items.sort((a, b) => (a.due.sisaHari ?? 999) - (b.due.sisaHari ?? 999));
    this._cache.masterDue = {
      totalPerluPerhatian: items.length,
      jatuhTempoSegera,
      masaTenggang,
      lewatTenggang,
      items
    };
    return this._cache.masterDue;
  },

  computeAkunSummary() {
    if (this._cache.akunSummary) return this._cache.akunSummary;
    const slots = this.getLatestAccountSlots();
    let aktif = 0, akanKedaluwarsa = 0, kedaluwarsa = 0, wajibReorderSupplier = 0, bertahapSupplier = 0, expiredBelumBeres = 0;
    const warrantyAlerts = [];
    slots.forEach(s => {
      if (s.status === 'Aktif') aktif++;
      else if (s.status === 'Akan Kedaluwarsa') akanKedaluwarsa++;
      else kedaluwarsa++;

      if (s.needsReorder) wajibReorderSupplier++;
      if (s.isPartialSupplier && s.status !== 'Kedaluwarsa') bertahapSupplier++;
      if (s.needsPinReset) expiredBelumBeres++;
      if (s.status !== 'Kedaluwarsa' && (s.ytLimitReached || (s.isCanva && s.reinviteCount >= 2))) {
        warrantyAlerts.push(s);
      }
    });
    this._cache.akunSummary = {
      aktif,
      akanKedaluwarsa,
      kedaluwarsa,
      wajibReorderSupplier,
      bertahapSupplier,
      expiredBelumBeres,
      warrantyAlertCount: warrantyAlerts.length,
      warrantyAlerts,
      total: slots.length,
      items: slots
    };
    return this._cache.akunSummary;
  },

  getYoutubeEmailFamilyInfo(email, excludeTxId = null) {
    const em = String(email || '').trim().toLowerCase();
    if (!em) return { email: '', replaceCount12m: 0, familyUsed: 1, limitReached: false, remainingReinvites: 1 };
    const txs = this.store.transaksi || [];
    const cutoffDate = new Date();
    cutoffDate.setHours(0, 0, 0, 0);
    cutoffDate.setDate(cutoffDate.getDate() - 365);
    const cutoffISO = this.toISODate(cutoffDate);

    let hasInitialSub12m = false;
    let replaceCount12m = 0;
    txs.forEach(t => {
      if (excludeTxId !== null && Number(t.id) === Number(excludeTxId)) return;
      const pr = String(t.nama_produk || '').toLowerCase();
      if (!pr.includes('youtube')) return;
      if (t.tanggal && String(t.tanggal) < cutoffISO) return;
      const tEm = String(t.email_akun || '').trim().toLowerCase();
      if (tEm !== em) return;
      const katLow = String(t.kategori_transaksi || '').toLowerCase();
      if (katLow === 'order' || katLow === 'renewal') hasInitialSub12m = true;
      else if (katLow === 'replace') replaceCount12m++;
    });

    // Email baru yang pertama kali masuk via Replace baru terhitung Family 1/2 (bukan langsung 2/2)
    const totalJoins = (hasInitialSub12m ? 1 : 0) + replaceCount12m;
    const familyUsed = Math.max(1, totalJoins);
    return {
      email: em,
      replaceCount12m,
      familyUsed,
      limitReached: totalJoins >= 2,
      remainingReinvites: Math.max(0, 2 - familyUsed)
    };
  },

  /**
   * Hitung BEP Siklus (Prorata Lintas Siklus) & Laba Total (Kumulatif Cash) untuk Akun Induk (Netflix & Akun Sendiri)
   */
  computeMasterFinancials(m, isNf = false) {
    const allTxs = this.store.transaksi || [];
    const ek = String((m && m.email_akun) || '').trim().toLowerCase();
    const pk = isNf ? 'netflix' : String((m && m.produk) || '').trim().toLowerCase();
    const modal = Number(m && m.modal_siklus) || (isNf ? 186000 : 0);

    const parseMs = (iso) => {
      if (!iso) return NaN;
      const d = new Date(String(iso).trim() + 'T00:00:00');
      return d.getTime();
    };
    const DAY_MS = 86400000;
    const cycStartMs = parseMs(m && m.tgl_mulai_siklus);
    let cycEndMs = parseMs(m && m.tgl_exp_induk);
    if (!isNaN(cycStartMs) && (isNaN(cycEndMs) || cycEndMs <= cycStartMs)) {
      cycEndMs = cycStartMs + 30 * DAY_MS;
    }

    let omzetSiklus = 0;
    let omzetSiklusCash = 0;
    let omzetTotal = 0;
    let modalTotal = 0;
    let stockCount = 0;

    allTxs.forEach(t => {
      if (String(t.email_akun || '').trim().toLowerCase() !== ek) return;
      if (!isNf && String(t.nama_produk || '').trim().toLowerCase() !== pk) return;
      const k = String(t.kategori_transaksi || '').toLowerCase();
      const nom = Number(t.nominal) || 0;

      if (k === 'order' || k === 'renewal') {
        omzetTotal += nom;
        if (isNaN(cycStartMs)) {
          omzetSiklus += nom;
          omzetSiklusCash += nom;
        } else {
          if (String(t.tanggal || '') >= String(m.tgl_mulai_siklus || '')) {
            omzetSiklusCash += nom;
          }
          const subStartMs = parseMs(t.tanggal);
          const subEndMs = parseMs(t.tgl_expired);
          if (!isNaN(subStartMs) && !isNaN(subEndMs) && subEndMs > subStartMs) {
            const subDays = Math.max(1, Math.round((subEndMs - subStartMs) / DAY_MS));
            const ovStart = Math.max(subStartMs, cycStartMs);
            const ovEnd = Math.min(subEndMs, cycEndMs);
            const ovDays = Math.max(0, Math.round((ovEnd - ovStart) / DAY_MS));
            if (ovDays > 0) {
              omzetSiklus += Math.round(nom * (ovDays / subDays));
            }
          } else if (String(t.tanggal || '') >= String(m.tgl_mulai_siklus || '')) {
            omzetSiklus += nom;
          }
        }
      } else if (k === 'refund customer') {
        omzetTotal -= nom;
        if (isNaN(cycStartMs) || String(t.tanggal || '') >= String(m.tgl_mulai_siklus || '')) {
          omzetSiklus -= nom;
          omzetSiklusCash -= nom;
        }
      } else if (k === 'stock') {
        modalTotal += nom;
        stockCount++;
      } else if (k === 'refund supplier') {
        modalTotal -= nom;
      }
    });

    const selisihBep = omzetSiklus - modal;
    const isBep = selisihBep >= 0;
    const kurangBep = Math.max(0, modal - omzetSiklus);
    const bepPct = modal > 0 ? Math.round((omzetSiklus / modal) * 100) : 100;
    const effectiveModalTotal = modalTotal > 0 ? modalTotal : modal;
    const labaCash = omzetTotal - effectiveModalTotal;

    return {
      modal,
      omzetSiklus,
      omzetSiklusCash,
      omzetTotal,
      modalTotal: effectiveModalTotal,
      stockCount,
      selisihBep,
      isBep,
      kurangBep,
      bepPct,
      labaCash,
      isTotalBep: labaCash >= 0
    };
  },

  getLatestAccountSlots() {
    if (this._cache.slots) return this._cache.slots;
    const txs = this.store.transaksi || [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const pinCleared = this.store.pinCleared || {};
    const masterNfSet = new Set((this.store.masterNetflix || []).filter(m => m.status_induk !== 'Nonaktif').map(m => String(m.email_akun || '').trim().toLowerCase()));
    const masterLainSet = new Set((this.store.masterLain || []).filter(m => m.status_induk !== 'Nonaktif').map(m => `${String(m.produk || '').trim().toLowerCase()}|${String(m.email_akun || '').trim().toLowerCase()}`));

    const stockByEmailProd = {};
    const refundSuppByEmailProd = {};
    const replacesByCustProd = {};
    const refundCustByCustProd = {};
    const txByCode = {};

    txs.forEach(t => {
      const code = String(t.kode || '').trim().toUpperCase();
      if (code) txByCode[code] = t;

      const katLow = String(t.kategori_transaksi || '').toLowerCase();
      const em = String(t.email_akun || '').trim().toLowerCase();
      const pr = String(t.nama_produk || '').trim().toLowerCase();
      const cust = String(t.nama_pihak || '').trim().toLowerCase();

      if (katLow === 'stock' && pr !== 'netflix' && em) {
        const skey = `${em}|${pr}`;
        if (!stockByEmailProd[skey]) stockByEmailProd[skey] = [];
        stockByEmailProd[skey].push(t);
      }

      if (katLow === 'refund supplier' && pr !== 'netflix' && em) {
        const skey = `${em}|${pr}`;
        if (!refundSuppByEmailProd[skey]) refundSuppByEmailProd[skey] = [];
        refundSuppByEmailProd[skey].push(t);
      }

      if (katLow === 'replace' && cust) {
        const rkey = `${cust}|${pr}`;
        if (!replacesByCustProd[rkey]) replacesByCustProd[rkey] = [];
        replacesByCustProd[rkey].push(t);
      }

      if (katLow === 'refund customer' && cust) {
        const rkey = `${cust}|${pr}`;
        if (!refundCustByCustProd[rkey]) refundCustByCustProd[rkey] = [];
        refundCustByCustProd[rkey].push(t);
      }
    });

    const shiftISODays = (iso, days) => {
      if (!iso) return '';
      const d = new Date(iso + 'T00:00:00');
      if (isNaN(d.getTime())) return '';
      d.setDate(d.getDate() + days);
      return this.toISODate(d);
    };

    const traceChainBack = (startTx) => {
      const chain = [startTx];
      const visited = new Set([String(startTx.id)]);
      let frontier = [startTx];
      for (let hop = 0; hop < 8 && frontier.length > 0; hop++) {
        const nextF = [];
        frontier.forEach(cur => {
          const refs = this.extractRefCodes(cur.catatan);
          refs.forEach(rc => {
            const target = txByCode[rc];
            if (target && !visited.has(String(target.id))) {
              visited.add(String(target.id));
              chain.push(target);
              nextF.push(target);
            }
          });
        });
        frontier = nextF;
      }
      return chain;
    };

    const doesReplaceTargetSlot = (rep, t, isNetflix, em, prof) => {
      if (Number(rep.id) === Number(t.id)) return false;
      const sameOrNewerDate = String(rep.tanggal || '') > String(t.tanggal || '') ||
        (String(rep.tanggal || '') === String(t.tanggal || '') && Number(rep.id) > Number(t.id));
      if (!sameOrNewerDate) return false;

      const repEm = String(rep.email_akun || '').trim().toLowerCase();
      const repProf = String(rep.profile || '-').trim().toLowerCase();
      const differentAccount = repEm !== em || (isNetflix && repProf !== prof);
      if (!differentAccount) return false;

      const tCode = String(t.kode || '').trim().toUpperCase();
      const repCat = String(rep.catatan || '');
      const repCatLow = repCat.toLowerCase();
      const repRefs = this.extractRefCodes(repCat);

      if (repRefs.length > 0) {
        if (tCode && repRefs.includes(tCode)) return true;
        const refMatched = repRefs.some(rc => {
          const refTx = txByCode[rc];
          if (!refTx) return false;
          const rEm = String(refTx.email_akun || '').trim().toLowerCase();
          const rProf = String(refTx.profile || '-').trim().toLowerCase();
          return rEm === em && (!isNetflix || rProf === prof);
        });
        if (refMatched) return true;
        return false;
      }

      const fromMatch = repCatLow.match(/dari\s+([^\s(|\[]+)/i);
      if (fromMatch && fromMatch[1] && fromMatch[1] !== '-') {
        const mentionedEmail = fromMatch[1].trim().toLowerCase();
        if (mentionedEmail !== em) return false;
        if (isNetflix && prof && prof !== '-' && repCatLow.includes('(') && !repCatLow.includes(`(${prof})`)) {
          return false;
        }
        return true;
      }

      if (rep.tgl_expired && t.tgl_expired && String(rep.tgl_expired) !== String(t.tgl_expired)) {
        return false;
      }
      // Jangan matikan profil ke-2 (-P2) oleh Replace tanpa referensi kode/email eksplisit
      if (isNetflix && this.isSecondProfileTx(t)) return false;
      return true;
    };

    const latestMap = {};
    txs.forEach(t => {
      const katLow = String(t.kategori_transaksi || '').toLowerCase();
      if (katLow !== 'order' && katLow !== 'renewal' && katLow !== 'replace') return;
      if (this.isOneTimeProduct(t.nama_produk)) return;
      if (!t.email_akun && !t.tgl_expired) return;

      const isNetflix = String(t.nama_produk || '').toUpperCase() === 'NETFLIX';
      const cust = String(t.nama_pihak || '').trim().toLowerCase();
      const pr = String(t.nama_produk || '').trim().toLowerCase();
      const em = String(t.email_akun || '').trim().toLowerCase();
      const prof = String(t.profile || '-').trim().toLowerCase();

      if (katLow === 'replace') {
        const rkey = `${cust}|${pr}`;
        if (!replacesByCustProd[rkey]) replacesByCustProd[rkey] = [];
        if (!replacesByCustProd[rkey].some(x => Number(x.id) === Number(t.id))) {
          replacesByCustProd[rkey].push(t);
        }
      }

      const key = isNetflix
        ? `${em}|${prof}|${cust}|${pr}`
        : `${em}|${cust}|${pr}`;

      if (!latestMap[key]) {
        const custReps = replacesByCustProd[`${cust}|${pr}`] || [];
        const newerReplace = custReps.find(rep => doesReplaceTargetSlot(rep, t, isNetflix, em, prof));

        const custRefunds = refundCustByCustProd[`${cust}|${pr}`] || [];
        const newerRefund = custRefunds.find(rf => {
          const sameOrNewer = String(rf.tanggal || '') > String(t.tanggal || '') ||
            (String(rf.tanggal || '') === String(t.tanggal || '') && Number(rf.id) > Number(t.id));
          const rfEm = String(rf.email_akun || '').trim().toLowerCase();
          const emailMatches = !rfEm || !em || rfEm === em;
          return sameOrNewer && emailMatches;
        });

        let sisaHari = -999;
        let status = 'Kedaluwarsa';
        let wasReplaced = false;
        let wasRefunded = false;

        if (newerRefund) {
          wasRefunded = true;
          status = 'Kedaluwarsa';
        } else if (newerReplace) {
          wasReplaced = true;
          status = 'Kedaluwarsa';
        } else if (t.tgl_expired) {
          const exp = new Date(t.tgl_expired + 'T00:00:00');
          if (!isNaN(exp.getTime())) {
            sisaHari = Math.round((exp.getTime() - today.getTime()) / 86400000);
            if (sisaHari > 3) status = 'Aktif';
            else if (sisaHari >= 0) status = 'Akan Kedaluwarsa';
            else status = 'Kedaluwarsa';
          }
        }

        const isOwnedMasterLain = !isNetflix && Boolean(em && masterLainSet.has(`${pr}|${em}`));
        const isOwnedMasterNf = isNetflix && Boolean(em && masterNfSet.has(em));
        const isCleared = Boolean(pinCleared[String(t.id)]);
        const needsPinReset = (isOwnedMasterNf || isOwnedMasterLain) &&
          status === 'Kedaluwarsa' &&
          !wasReplaced && !wasRefunded && !isCleared &&
          sisaHari < 0 && sisaHari >= -14;

        const linkedChain = traceChainBack(t);
        const relatedEmails = new Set();
        if (em) relatedEmails.add(em);
        let earliestCycleDate = t.tanggal || '';
        linkedChain.forEach(lt => {
          const lPr = String(lt.nama_produk || '').trim().toLowerCase();
          const lEm = String(lt.email_akun || '').trim().toLowerCase();
          if (lEm && lPr === pr) relatedEmails.add(lEm);
          const lKat = String(lt.kategori_transaksi || '').toLowerCase();
          if ((lKat === 'order' || lKat === 'renewal') && lt.tanggal && (!earliestCycleDate || lt.tanggal < earliestCycleDate)) {
            earliestCycleDate = lt.tanggal;
          }
          const fm = String(lt.catatan || '').match(/dari\s+([^\s(|\[]+@[^\s(|\[]+)/i);
          if (fm && fm[1]) relatedEmails.add(fm[1].trim().toLowerCase());
        });

        const isCanva = pr.includes('canva');
        const isYoutube = pr.includes('youtube');

        let reinviteCount = 0;
        if (custReps.length > 0) {
          const cycleExp = t.tgl_expired || '';
          reinviteCount = custReps.filter(rep => {
            if (cycleExp && rep.tgl_expired) return String(rep.tgl_expired) === String(cycleExp);
            return !earliestCycleDate || !rep.tanggal || String(rep.tanggal) >= String(earliestCycleDate);
          }).length;
        }

        const ytInfo = isYoutube ? this.getYoutubeEmailFamilyInfo(em) : { replaceCount12m: 0, familyUsed: 1, limitReached: false, remainingReinvites: 1 };

        let supplierExp = '';
        let supplierSisaHari = -999;
        let supplierLastName = '';
        let supplierLastDurasi = '';
        let supplierStockCount = 0;
        let supplierTotalModal = 0;
        let supplierStatus = isOwnedMasterLain ? 'Akun Sendiri' : '-';
        let supplierBadge = isOwnedMasterLain ? 'sage' : '';
        let needsReorder = false;
        let isPartialSupplier = false;

        if (!isNetflix && !isOwnedMasterLain) {
          const seenStockIds = new Set();
          const allStocks = [];
          relatedEmails.forEach(relEm => {
            (stockByEmailProd[`${relEm}|${pr}`] || []).forEach(st => {
              if (!seenStockIds.has(String(st.id))) {
                seenStockIds.add(String(st.id));
                allStocks.push(st);
              }
            });
          });
          allStocks.sort((a, b) => String(b.tanggal || '').localeCompare(String(a.tanggal || '')) || (Number(b.id) - Number(a.id)));

          const cutoff = shiftISODays(earliestCycleDate || t.tanggal, -7);
          const cycleStocks = cutoff ? allStocks.filter(st => !st.tanggal || st.tanggal >= cutoff) : allStocks;
          const usedStocks = cycleStocks.length > 0 ? cycleStocks : allStocks;

          supplierStockCount = usedStocks.length;
          usedStocks.forEach((st, idx) => {
            supplierTotalModal += Number(st.nominal) || 0;
            if (idx === 0) {
              supplierLastName = st.nama_pihak || '';
              supplierLastDurasi = st.durasi || '';
            }
            if (st.tgl_expired && (!supplierExp || st.tgl_expired > supplierExp)) {
              supplierExp = st.tgl_expired;
            }
          });

          const seenRfIds = new Set();
          relatedEmails.forEach(relEm => {
            (refundSuppByEmailProd[`${relEm}|${pr}`] || []).forEach(rf => {
              if (seenRfIds.has(String(rf.id))) return;
              seenRfIds.add(String(rf.id));
              if (!cutoff || !rf.tanggal || rf.tanggal >= cutoff) {
                supplierTotalModal = Math.max(0, supplierTotalModal - (Number(rf.nominal) || 0));
              }
            });
          });

          if (supplierExp) {
            const sExpDate = new Date(supplierExp + 'T00:00:00');
            if (!isNaN(sExpDate.getTime())) {
              supplierSisaHari = Math.round((sExpDate.getTime() - today.getTime()) / 86400000);
            }
          }

          if (status === 'Kedaluwarsa') {
            supplierStatus = wasReplaced ? 'Digantikan Akun Baru' : (supplierStockCount > 0 ? 'Selesai' : '-');
            supplierBadge = '';
          } else if (!em) {
            supplierStatus = 'Tanpa Email';
            supplierBadge = '';
          } else if (supplierStockCount === 0) {
            supplierStatus = 'Belum Ada Stok';
            supplierBadge = 'terracotta';
            needsReorder = true;
          } else if (!supplierExp) {
            supplierStatus = 'Stok Tanpa Exp';
            supplierBadge = 'butter';
          } else if (t.tgl_expired && supplierExp >= t.tgl_expired) {
            supplierStatus = 'Terpenuhi Penuh';
            supplierBadge = 'sage';
          } else {
            isPartialSupplier = true;
            if (supplierSisaHari < 0) {
              supplierStatus = `Stok Supp Habis (${Math.abs(supplierSisaHari)}h)!`;
              supplierBadge = 'terracotta';
              needsReorder = true;
            } else if (supplierSisaHari <= 3) {
              supplierStatus = supplierSisaHari === 0 ? 'Re-order HARI INI' : `Re-order ${supplierSisaHari}h lagi`;
              supplierBadge = 'terracotta';
              needsReorder = true;
            } else {
              supplierStatus = `Bertahap (Sisa ${supplierSisaHari}h)`;
              supplierBadge = 'butter';
            }
          }
        }

        latestMap[key] = {
          ...t,
          sisaHari,
          status,
          wasReplaced,
          wasRefunded,
          isCleared,
          needsPinReset,
          isOwnedMasterLain,
          isCanva,
          isYoutube,
          reinviteCount,
          ytFamilyUsed: ytInfo.familyUsed,
          ytLimitReached: ytInfo.limitReached,
          ytRemainingReinvites: ytInfo.remainingReinvites,
          isUnpaid: this.isPiutangMethod(t.metode_bayar),
          replacedByEmail: newerReplace ? (newerReplace.email_akun || '') : '',
          replacedByProfile: newerReplace ? (newerReplace.profile || '') : '',
          supplierExp,
          supplierSisaHari,
          supplierLastName,
          supplierLastDurasi,
          supplierStockCount,
          supplierTotalModal,
          supplierStatus,
          supplierBadge,
          needsReorder,
          isPartialSupplier
        };
      }
    });

    const rank = { 'Akan Kedaluwarsa': 1, 'Aktif': 2, 'Kedaluwarsa': 3 };
    this._cache.slots = Object.values(latestMap).sort((a, b) => {
      if (a.needsReorder !== b.needsReorder) return a.needsReorder ? -1 : 1;
      if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
      return a.status === 'Kedaluwarsa' ? (b.sisaHari - a.sisaHari) : (a.sisaHari - b.sisaHari);
    });
    return this._cache.slots;
  },

  // ==================== HELPER UTILITIES ====================

  generateNextKode(kategori) {
    const prefixMap = {
      'order': 'ORD',
      'stock': 'STK',
      'replace': 'REP',
      'renewal': 'RNW',
      'refund customer': 'RFC',
      'refund supplier': 'RFS',
      'deposit customer': 'DPC',
      'deposit supplier': 'DPS',
      'jualan ibu intan': 'IBU',
      'hutang ibu intan': 'HIB',
      'settlement qris': 'STL',
      'pindah kantong jago': 'JGO',
      'transfer antar kas': 'TRF',
      'operasional': 'OPS',
      'titipan bca': 'BCA',
      'arus luar bisnis': 'NON'
    };
    const prefix = prefixMap[String(kategori || '').toLowerCase()] || 'TRX';
    const re = new RegExp('^' + prefix + '-(\\d+)(?:-[A-Z0-9]+)?$', 'i');
    let maxNum = 0;

    (this.store.transaksi || []).forEach(t => {
      const m = String(t.kode || '').trim().match(re);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    });
    return prefix + '-' + String(maxNum + 1).padStart(4, '0');
  },

  calcExpiredDate(tanggalISO, durasiStr) {
    if (!tanggalISO || !durasiStr || durasiStr === '-') return '';
    const d = new Date(tanggalISO + 'T00:00:00');
    if (isNaN(d.getTime())) return '';

    const low = String(durasiStr).toLowerCase().trim();
    const numMatch = low.match(/(\d+)/);
    const amount = numMatch ? parseInt(numMatch[1], 10) : 0;
    if (!amount) return '';

    if (low.includes('hari') || /\bhr\b/.test(low)) {
      d.setDate(d.getDate() + amount);
    } else if (low.includes('minggu') || /\bmgg\b/.test(low)) {
      d.setDate(d.getDate() + amount * 7);
    } else if (low.includes('bulan') || /\bbln\b/.test(low)) {
      d.setMonth(d.getMonth() + amount);
    } else if (low.includes('tahun') || /\bthn\b/.test(low)) {
      d.setFullYear(d.getFullYear() + amount);
    } else {
      return '';
    }
    return this.toISODate(d);
  },

  toISODate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  },

  todayISO() {
    return this.toISODate(new Date());
  },

  formatDateID(isoVal, fallback = '-') {
    if (!isoVal || isoVal === '-') return fallback;
    const s = String(isoVal).trim();
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[3]}-${m[2]}-${m[1]}`;
    return s;
  },

  todayID() {
    return this.formatDateID(this.todayISO());
  },

  bindDatePreviews(rootEl) {
    const scope = rootEl || document;
    scope.querySelectorAll('input[type="date"]').forEach(inp => {
      const grp = inp.closest('.field-group') || inp.parentElement;
      if (!grp) return;
      let pill = grp.querySelector('.date-id-preview[data-for="' + inp.id + '"]');
      if (!pill) {
        pill = document.createElement('span');
        pill.className = 'date-id-preview';
        pill.dataset.for = inp.id || '';
        const lbl = grp.querySelector('label');
        if (lbl) {
          lbl.classList.add('label-with-date');
          lbl.appendChild(pill);
        } else {
          inp.insertAdjacentElement('afterend', pill);
        }
      }
      const syncPill = () => {
        pill.textContent = inp.value ? this.formatDateID(inp.value) : 'DD-MM-YYYY';
      };
      syncPill();
      if (!inp.dataset.datePreviewBound) {
        inp.dataset.datePreviewBound = '1';
        inp.addEventListener('input', syncPill);
        inp.addEventListener('change', syncPill);
      }
    });
  },

  refreshDatePreviews(rootEl) {
    const scope = rootEl || document;
    scope.querySelectorAll('input[type="date"]').forEach(inp => {
      const grp = inp.closest('.field-group') || inp.parentElement;
      if (!grp) return;
      const pill = grp.querySelector('.date-id-preview[data-for="' + inp.id + '"]');
      if (pill) pill.textContent = inp.value ? this.formatDateID(inp.value) : 'DD-MM-YYYY';
    });
  },

  nudgeModal(backdropId) {
    const bd = typeof backdropId === 'string' ? document.getElementById(backdropId) : backdropId;
    if (!bd) return;
    const card = bd.querySelector('.modal-card');
    if (card) {
      card.classList.remove('modal-nudge');
      void card.offsetWidth;
      card.classList.add('modal-nudge');
      clearTimeout(card._nudgeTmr);
      card._nudgeTmr = setTimeout(() => card.classList.remove('modal-nudge'), 380);
    }
    const now = Date.now();
    if (!this._lastNudgeToast || now - this._lastNudgeToast > 3500) {
      this._lastNudgeToast = now;
      this.showToast('Klik Batal, ×, atau tekan Esc untuk menutup form (mencegah data hilang).', { duration: 2400 });
    }
  },

  enhanceTableScrolls(scopeEl) {
    const scope = scopeEl || document.querySelector('.content-area') || document;
    if (!scope) return;
    const wraps = scope.querySelectorAll('.table-scroll');
    wraps.forEach(wrap => {
      let topBar = wrap.previousElementSibling;
      if (!topBar || !topBar.classList.contains('table-top-scroll')) {
        topBar = document.createElement('div');
        topBar.className = 'table-top-scroll';
        topBar.setAttribute('aria-label', 'Geser tabel ke kanan/kiri');
        const inner = document.createElement('div');
        inner.className = 'table-top-scroll-inner';
        topBar.appendChild(inner);
        wrap.parentNode.insertBefore(topBar, wrap);

        let syncing = false;
        topBar.addEventListener('scroll', () => {
          if (syncing) return;
          syncing = true;
          wrap.scrollLeft = topBar.scrollLeft;
          requestAnimationFrame(() => { syncing = false; });
        });
        wrap.addEventListener('scroll', () => {
          if (syncing) return;
          syncing = true;
          topBar.scrollLeft = wrap.scrollLeft;
          requestAnimationFrame(() => { syncing = false; });
        });
      }

      if (!wrap.dataset.shiftWheelBound) {
        wrap.dataset.shiftWheelBound = '1';
        wrap.addEventListener('wheel', (e) => {
          if (e.shiftKey && Math.abs(e.deltaY) > 0 && wrap.scrollWidth > wrap.clientWidth + 2) {
            e.preventDefault();
            wrap.scrollLeft += e.deltaY;
          }
        }, { passive: false });
      }

      const inner = topBar.firstElementChild;
      const overflow = wrap.scrollWidth > wrap.clientWidth + 4;
      if (overflow) {
        inner.style.width = wrap.scrollWidth + 'px';
        topBar.style.display = 'block';
        topBar.scrollLeft = wrap.scrollLeft;
      } else {
        topBar.style.display = 'none';
      }
    });
  },

  scheduleTableScrollSync() {
    clearTimeout(this._tableScrollTmr);
    this._tableScrollTmr = setTimeout(() => {
      this.enhanceTableScrolls();
    }, 60);
  },

  cleanPhone(val) {
    let s = String(val || '').replace(/[^\d]/g, '');
    if (!s) return '';
    if (s.startsWith('0')) s = '62' + s.slice(1);
    else if (s.startsWith('8') && s.length >= 9) s = '62' + s;
    return s;
  },

  parseNum(val) {
    if (typeof val === 'number') return isNaN(val) ? 0 : val;
    if (!val) return 0;
    let s = String(val).trim();
    if (!s || s === '-' || s.startsWith('#')) return 0;
    const neg = s.startsWith('-') || (s.startsWith('(') && s.endsWith(')'));
    s = s.replace(/[Rp\s()\-]/gi, '');
    if (s.includes(',') && s.includes('.')) {
      // Deteksi format Indonesia 1.500.000,00 vs US 1,500,000.00
      if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
        s = s.replace(/\./g, '').replace(',', '.');
      } else {
        s = s.replace(/,/g, '');
      }
    } else if (s.includes(',')) {
      const parts = s.split(',');
      s = parts[parts.length - 1].length === 3 ? s.replace(/,/g, '') : s.replace(',', '.');
    } else if (s.includes('.')) {
      const parts = s.split('.');
      if (parts.length > 2 || parts[parts.length - 1].length === 3) {
        s = s.replace(/\./g, '');
      }
    }
    const n = parseFloat(s);
    if (isNaN(n)) return 0;
    return neg ? -Math.abs(n) : n;
  },

  parseDateSafe(val) {
    if (!val) return null;
    const s = String(val).trim();
    if (!s || s === '-') return null;

    // YYYY-MM-DD
    let m = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})$/);
    if (m) return `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}`;

    // DD-MM-YYYY atau DD/MM/YY
    m = s.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{2,4})$/);
    if (m) {
      let yr = Number(m[3]);
      if (yr < 100) yr += 2000;
      const a = Number(m[1]), b = Number(m[2]);
      // Asumsi default Indonesia DD-MM-YYYY (jika b > 12 berarti MM-DD)
      const day = b > 12 ? b : a;
      const mon = b > 12 ? a : b;
      if (mon >= 1 && mon <= 12 && day >= 1 && day <= 31) {
        return `${yr}-${String(mon).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      }
    }

    // 1-Nov-25 / 20 Jan 2026 / 5 Agu 2025
    const monMap = {
      jan: 1, feb: 2, mar: 3, apr: 4, may: 5, mei: 5, jun: 6,
      jul: 7, aug: 8, agu: 8, ags: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, des: 12
    };
    m = s.match(/^(\d{1,2})[-\s\/]+([a-zA-Z]+)[-\s\/]+(\d{2,4})$/);
    if (m) {
      const mon = monMap[m[2].slice(0, 3).toLowerCase()];
      if (mon) {
        let yr = Number(m[3]);
        if (yr < 100) yr += 2000;
        return `${yr}-${String(mon).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`;
      }
    }

    const parsed = new Date(s);
    if (!isNaN(parsed.getTime())) return this.toISODate(parsed);
    return null;
  },

  formatRupiah(num) {
    const val = Number(num) || 0;
    const prefix = val < 0 ? '-Rp ' : 'Rp ';
    return prefix + Math.abs(Math.round(val)).toLocaleString('id-ID');
  },

  escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
  },

  showToast(message, options = null) {
    const el = document.getElementById('toast');
    if (!el) return;
    clearTimeout(this._toastTimer);

    const actions = options && Array.isArray(options.actions) ? options.actions : [];
    const duration = (options && Number(options.duration)) || (actions.length ? 8500 : 3200);

    if (!actions.length) {
      el.className = 'toast';
      el.textContent = message;
    } else {
      el.className = 'toast toast-rich';
      el.innerHTML = '';
      const msgDiv = document.createElement('div');
      msgDiv.className = 'toast-msg';
      msgDiv.textContent = message;
      el.appendChild(msgDiv);

      const actWrap = document.createElement('div');
      actWrap.className = 'toast-actions';
      actions.forEach(act => {
        if (act.href) {
          const a = document.createElement('a');
          a.href = act.href;
          a.target = '_blank';
          a.rel = 'noopener';
          a.className = 'toast-btn ' + (act.variant || 'sage');
          a.textContent = act.label;
          a.addEventListener('click', () => el.classList.add('hidden'));
          actWrap.appendChild(a);
        } else {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'toast-btn ' + (act.variant || '');
          btn.textContent = act.label;
          btn.addEventListener('click', () => {
            el.classList.add('hidden');
            if (typeof act.onClick === 'function') act.onClick();
          });
          actWrap.appendChild(btn);
        }
      });
      const btnClose = document.createElement('button');
      btnClose.type = 'button';
      btnClose.className = 'toast-close';
      btnClose.innerHTML = '&times;';
      btnClose.title = 'Tutup';
      btnClose.addEventListener('click', () => el.classList.add('hidden'));
      actWrap.appendChild(btnClose);
      el.appendChild(actWrap);
    }

    el.classList.remove('hidden');
    this._toastTimer = setTimeout(() => el.classList.add('hidden'), duration);
  },

  suggestNominal(produk, jenisAkun, durasi) {
    const pr = String(produk || '').trim().toUpperCase();
    const jn = String(jenisAkun || '').trim().toLowerCase();
    const dr = String(durasi || '').trim().toLowerCase();
    if (!pr || !dr || dr === '-') return 0;

    const txs = this.store.transaksi || [];
    const exactScores = {};
    const fallbackScores = {};
    let exactLatest = 0;
    let fallbackLatest = 0;

    for (let i = 0; i < txs.length; i++) {
      const t = txs[i];
      const kl = String(t.kategori_transaksi || '').toLowerCase();
      if (kl !== 'order' && kl !== 'renewal') continue;
      const nom = Math.round(Number(t.nominal) || 0);
      if (nom <= 0) continue;
      if (String(t.nama_produk || '').trim().toUpperCase() !== pr) continue;
      if (String(t.durasi || '').trim().toLowerCase() !== dr) continue;

      const tJn = String(t.jenis_akun || '').trim().toLowerCase();
      const recencyBonus = Math.max(1, 5 - Math.floor(i / 60));
      if (!fallbackLatest) fallbackLatest = nom;
      fallbackScores[nom] = (fallbackScores[nom] || 0) + recencyBonus;

      if (jn && jn !== '-' && tJn === jn) {
        if (!exactLatest) exactLatest = nom;
        exactScores[nom] = (exactScores[nom] || 0) + recencyBonus;
      }
    }

    const pickTop = (scores, latest) => {
      let bestNom = latest;
      let bestScore = -1;
      Object.keys(scores).forEach(k => {
        if (scores[k] > bestScore) {
          bestScore = scores[k];
          bestNom = Number(k);
        }
      });
      return bestNom;
    };

    if (Object.keys(exactScores).length) return pickTop(exactScores, exactLatest);
    if (Object.keys(fallbackScores).length) return pickTop(fallbackScores, fallbackLatest);
    return 0;
  },

  preserveFocusRender(inputId, renderFn) {
    const active = document.activeElement;
    const shouldRestore = active && active.id === inputId;
    const selStart = shouldRestore ? active.selectionStart : null;
    const selEnd = shouldRestore ? active.selectionEnd : null;
    renderFn();
    if (shouldRestore) {
      const next = document.getElementById(inputId);
      if (next) {
        next.focus();
        try {
          if (selStart !== null && selEnd !== null) next.setSelectionRange(selStart, selEnd);
        } catch (_) {}
      }
    }
  },

  updateNavBadges() {
    if (!this.state.isLoaded) return;
    try {
      const akun = this.computeAkunSummary();
      const induk = this.computeMasterDueSummary();
      const piutangCount = (this.store.transaksi || []).filter(t => this.isPiutangMethod(t.metode_bayar) && String(t.arus_kas || '').toLowerCase() === 'masuk').length;
      const akunAlertCount = (akun.akanKedaluwarsa || 0) + (akun.expiredBelumBeres || 0) + (akun.wajibReorderSupplier || 0) + (induk.totalPerluPerhatian || 0);

      const applyBadge = (id, count, cls) => {
        const el = document.getElementById(id);
        if (!el) return;
        if (count > 0) {
          el.textContent = count > 99 ? '99+' : String(count);
          el.classList.remove('hidden');
          if (cls) el.dataset.tone = cls;
        } else {
          el.textContent = '';
          el.classList.add('hidden');
        }
      };

      const akunTone = ((akun.expiredBelumBeres || 0) + (akun.wajibReorderSupplier || 0) + (induk.lewatTenggang || 0)) > 0 ? 'terracotta' : 'butter';
      applyBadge('navBadgeAkun', akunAlertCount, akunTone);
      applyBadge('bnavBadgeAkun', akunAlertCount, akunTone);
      applyBadge('navBadgeTx', piutangCount, 'terracotta');
      applyBadge('bnavBadgeTx', piutangCount, 'terracotta');
      const poCount = (this.computePendingPoSummary() || {}).count || 0;
      applyBadge('navBadgeDepositPo', poCount, 'terracotta');
      applyBadge('bnavBadgeMore', poCount, 'terracotta');
      if (window.KookieNotif && typeof window.KookieNotif.updateTopbarBadge === 'function') {
        window.KookieNotif.updateTopbarBadge();
      }
    } catch (_) {}
  },

  celebratePetals() {
    if (!document.body.classList.contains('floral-on')) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const layer = document.getElementById('petalLayer');
    if (!layer) return;

    const palette = ['#F4B6C2', '#F9E0A2', '#B7CEAD', '#F6D1C1', '#FFF8E8'];
    const count = 16;
    for (let i = 0; i < count; i++) {
      const p = document.createElement('span');
      p.className = 'burst-petal';
      const angle = (Math.PI * 2 * i) / count + (Math.random() * 0.35 - 0.17);
      const dist = 70 + Math.random() * 140;
      const dx = Math.round(Math.cos(angle) * dist);
      const dy = Math.round(Math.sin(angle) * dist - 55);
      const rot = Math.round(Math.random() * 340 - 170);
      const size = 9 + Math.round(Math.random() * 7);
      p.style.setProperty('--dx', dx + 'px');
      p.style.setProperty('--dy', dy + 'px');
      p.style.setProperty('--rot', rot + 'deg');
      p.style.width = size + 'px';
      p.style.height = Math.round(size * 0.72) + 'px';
      p.style.background = palette[i % palette.length];
      p.style.left = (48 + (Math.random() * 16 - 8)) + '%';
      p.style.top = (62 + (Math.random() * 10 - 5)) + '%';
      p.style.animationDelay = (Math.random() * 0.12).toFixed(2) + 's';
      layer.appendChild(p);
      setTimeout(() => { if (p.parentNode) p.parentNode.removeChild(p); }, 1350);
    }
  },

  downloadCsv(filename, headers, rows) {
    const esc = (v) => {
      const s = String(v ?? '');
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = [headers.map(esc).join(',')]
      .concat(rows.map(r => r.map(esc).join(',')))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  },

  downloadJson(filename, obj) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  },

  // ==================== NAVIGASI INSTAN (0ms) ====================

  switchTab(tabName) {
    this.state.activeTab = tabName;
    document.querySelectorAll('.view-section').forEach(sec => {
      sec.classList.toggle('active', sec.id === 'view-' + tabName);
    });
    document.querySelectorAll('.nav-item, .bnav-item[data-tab]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    const titleEl = document.getElementById('pageTitle');
    if (titleEl) titleEl.textContent = TAB_TITLES[tabName] || 'Kookie Store';

    this.renderActiveTab();
  },

  sortTh(label, colKey, activeCol, activeDir, extraClass = '') {
    const isAct = activeCol === colKey;
    const dirCls = isAct ? (activeDir === 'asc' ? ' sorted-asc' : ' sorted-desc') : '';
    const arrow = isAct ? (activeDir === 'asc' ? '&#9650;' : '&#9660;') : '&#8693;';
    const cls = `sortable${dirCls}${extraClass ? ' ' + extraClass : ''}`;
    return `<th class="${cls}" data-sort-col="${this.escapeHtml(colKey)}" title="Klik untuk urutkan ${this.escapeHtml(label)}"><span>${label}</span><span class="sort-ind" aria-hidden="true">${arrow}</span></th>`;
  },

  toggleSort(stateObj, colKey, defaultDir = 'asc') {
    if (stateObj.sortCol === colKey) {
      stateObj.sortDir = stateObj.sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      stateObj.sortCol = colKey;
      stateObj.sortDir = defaultDir;
    }
  },

  renderActiveTab() {
    const fn = this.modules[this.state.activeTab];
    if (typeof fn === 'function') fn();
    this.scheduleTableScrollSync();
  },

  async logout(reason) {
    if (this.realtimeChannel && this.sb) {
      this.sb.removeChannel(this.realtimeChannel);
      this.realtimeChannel = null;
    }
    if (this.sb) {
      try { await this.sb.auth.signOut(); } catch (_) {}
    }
    this.state.isLoaded = false;
    this.state.userEmail = '';
    document.getElementById('appView').classList.add('hidden');
    document.getElementById('loginView').classList.remove('hidden');
    resetCaptchaState();
    if (reason) showLoginAlert(reason);
  }
};

// ==================== STATE CAPTCHA & BRUTE-FORCE PROTECTION ====================

const authSecurity = {
  captchaCode: '',
  turnstileSiteKey: '',
  turnstileWidgetId: null,
  turnstileToken: '',
  failCount: 0,
  lockUntil: 0,
  lockTimer: null
};

// ==================== BOOTSTRAP & EVENT BINDINGS ====================

document.addEventListener('DOMContentLoaded', () => {
  if (window.lucide) lucide.createIcons();
  initPrivacyMode();
  initFloralMode();
  initConnectionUI();
  initCaptchaUI();
  bindCoreEvents();
  bootstrapSupabaseSession();
});

function initConnectionUI() {
  const presets = KookieApp.getConfiguredDatabases();
  const autoBox = document.getElementById('autoConnBox');
  const autoLabel = document.getElementById('autoConnLabel');
  const selectBox = document.getElementById('selectConnBox');
  const selectEl = document.getElementById('dbPresetSelect');
  const manualDetails = document.getElementById('connDetails');
  const urlInp = document.getElementById('supaUrlInput');
  const keyInp = document.getElementById('supaKeyInput');

  const isManualOverride = localStorage.getItem('kookie_manual_override') === '1';

  if (presets.length === 1 && !isManualOverride) {
    const p = presets[0];
    autoLabel.textContent = p.label;
    autoBox.classList.remove('hidden');
    selectBox.classList.add('hidden');
    manualDetails.classList.add('hidden');
    urlInp.value = p.url;
    keyInp.value = p.publishableKey;
  } else if (presets.length > 1 && !isManualOverride) {
    const active = KookieApp.getActivePreset();
    selectEl.innerHTML = presets.map(p =>
      `<option value="${KookieApp.escapeHtml(p.id)}" ${active && p.id === active.id ? 'selected' : ''}>${KookieApp.escapeHtml(p.label)}</option>`
    ).join('');
    selectBox.classList.remove('hidden');
    autoBox.classList.add('hidden');
    manualDetails.classList.add('hidden');
    if (active) {
      urlInp.value = active.url;
      keyInp.value = active.publishableKey;
    }
  } else {
    autoBox.classList.add('hidden');
    selectBox.classList.add('hidden');
    manualDetails.classList.remove('hidden');
    const savedUrl = KookieApp.getSupaUrl();
    const savedKey = KookieApp.getSupaKey();
    if (savedUrl) urlInp.value = savedUrl;
    if (savedKey) keyInp.value = savedKey;
    if (!savedUrl || !savedKey) {
      manualDetails.setAttribute('open', '');
    } else {
      manualDetails.removeAttribute('open');
    }
  }
}

function initCaptchaUI() {
  const cfg = window.KOOKIE_CONFIG || {};
  const siteKey = String(cfg.turnstileSiteKey || '').trim();
  const visualBox = document.getElementById('captchaVisualBox');
  const visualInp = document.getElementById('captchaInput');
  const tsBox = document.getElementById('captchaTurnstileBox');

  if (siteKey) {
    authSecurity.turnstileSiteKey = siteKey;
    visualBox.classList.add('hidden');
    visualInp.removeAttribute('required');
    tsBox.classList.remove('hidden');
    loadCloudflareTurnstile(siteKey);
  } else {
    authSecurity.turnstileSiteKey = '';
    tsBox.classList.add('hidden');
    visualBox.classList.remove('hidden');
    visualInp.setAttribute('required', '');
    generateVisualCaptcha();
  }
}

function generateVisualCaptcha() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  authSecurity.captchaCode = code;

  const canvas = document.getElementById('captchaCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;

  // Background gradasi hangat
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#FFFDF9');
  grad.addColorStop(1, '#F3E9DD');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Garis gangguan melengkung
  const strokePalette = ['#C8B5A2', '#D9A79A', '#A8BA9F', '#D8C39A'];
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = strokePalette[i % strokePalette.length];
    ctx.lineWidth = 1.2 + Math.random();
    ctx.beginPath();
    ctx.moveTo(Math.random() * 30, Math.random() * h);
    ctx.bezierCurveTo(
      w * 0.35, Math.random() * h,
      w * 0.65, Math.random() * h,
      w - Math.random() * 20, Math.random() * h
    );
    ctx.stroke();
  }

  // Titik noise
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = strokePalette[i % strokePalette.length];
    ctx.beginPath();
    ctx.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Karakter terdistorsi
  const textPalette = ['#6E353B', '#2D2320', '#455F3A', '#8F321B', '#55262B'];
  for (let i = 0; i < code.length; i++) {
    ctx.save();
    const x = 26 + i * 36 + (Math.random() * 6 - 3);
    const y = 34 + (Math.random() * 10 - 5);
    const angle = (Math.random() - 0.5) * 0.48;
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.font = `700 ${25 + Math.floor(Math.random() * 5)}px "Plus Jakarta Sans", Georgia, sans-serif`;
    ctx.fillStyle = textPalette[i % textPalette.length];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(code[i], 0, 0);
    ctx.restore();
  }

  const inp = document.getElementById('captchaInput');
  if (inp) inp.value = '';
}

function loadCloudflareTurnstile(siteKey) {
  const renderWidget = () => {
    const container = document.getElementById('turnstileWidget');
    if (!container || !window.turnstile) return;
    container.innerHTML = '';
    authSecurity.turnstileToken = '';
    authSecurity.turnstileWidgetId = window.turnstile.render(container, {
      sitekey: siteKey,
      theme: 'light',
      callback: (token) => { authSecurity.turnstileToken = token; },
      'expired-callback': () => { authSecurity.turnstileToken = ''; },
      'error-callback': () => { authSecurity.turnstileToken = ''; }
    });
  };

  if (window.turnstile) {
    renderWidget();
    return;
  }

  const script = document.createElement('script');
  script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  script.async = true;
  script.defer = true;
  script.onload = renderWidget;
  document.head.appendChild(script);
}

function resetCaptchaState() {
  if (authSecurity.turnstileSiteKey) {
    authSecurity.turnstileToken = '';
    if (window.turnstile && authSecurity.turnstileWidgetId !== null) {
      try { window.turnstile.reset(authSecurity.turnstileWidgetId); } catch (_) {}
    }
  } else {
    generateVisualCaptcha();
  }
}

function registerLoginFailure() {
  authSecurity.failCount += 1;
  resetCaptchaState();

  if (authSecurity.failCount >= 5) {
    authSecurity.lockUntil = Date.now() + 30000;
    authSecurity.failCount = 0;
    startLockoutCountdown();
  }
}

function startLockoutCountdown() {
  const btn = document.getElementById('btnLoginSubmit');
  clearInterval(authSecurity.lockTimer);

  const tick = () => {
    const rem = Math.ceil((authSecurity.lockUntil - Date.now()) / 1000);
    if (rem <= 0) {
      clearInterval(authSecurity.lockTimer);
      authSecurity.lockUntil = 0;
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<span>Masuk ke Dashboard</span><i data-lucide="arrow-right"></i>';
        if (window.lucide) lucide.createIcons();
      }
      return;
    }
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<span>Terlalu banyak percobaan (${rem}d)</span>`;
    }
  };
  tick();
  authSecurity.lockTimer = setInterval(tick, 1000);
}

function bindCoreEvents() {
  const btnShowManual = document.getElementById('btnShowManualConn');
  if (btnShowManual) {
    btnShowManual.addEventListener('click', () => {
      const details = document.getElementById('connDetails');
      details.classList.toggle('hidden');
      if (!details.classList.contains('hidden')) {
        details.setAttribute('open', '');
      }
    });
  }

  const dbSelect = document.getElementById('dbPresetSelect');
  if (dbSelect) {
    dbSelect.addEventListener('change', (e) => {
      const id = e.target.value;
      localStorage.setItem('kookie_supa_preset_id', id);
      localStorage.removeItem('kookie_manual_override');
      const preset = KookieApp.getConfiguredDatabases().find(p => p.id === id);
      if (preset) {
        document.getElementById('supaUrlInput').value = preset.url;
        document.getElementById('supaKeyInput').value = preset.publishableKey;
      }
    });
  }

  const btnRefCap = document.getElementById('btnRefreshCaptcha');
  if (btnRefCap) btnRefCap.addEventListener('click', generateVisualCaptcha);
  const capCanvas = document.getElementById('captchaCanvas');
  if (capCanvas) capCanvas.addEventListener('click', generateVisualCaptcha);

  document.getElementById('btnTogglePass').addEventListener('click', () => {
    const inp = document.getElementById('passwordInput');
    inp.type = inp.type === 'password' ? 'text' : 'password';
  });

  document.getElementById('btnTestSupa').addEventListener('click', handleTestSupabase);
  document.getElementById('loginForm').addEventListener('submit', handleSupabaseLogin);

  document.querySelectorAll('.nav-item, .bnav-item[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => KookieApp.switchTab(btn.dataset.tab));
  });

  // Mobile "Lainnya" drawer
  const moreSheet = document.getElementById('mobileMoreSheet');
  document.getElementById('btnMobileMore').addEventListener('click', () => moreSheet.classList.remove('hidden'));
  document.getElementById('btnCloseMobileMore').addEventListener('click', () => moreSheet.classList.add('hidden'));
  moreSheet.addEventListener('click', (e) => { if (e.target === moreSheet) moreSheet.classList.add('hidden'); });
  document.querySelectorAll('[data-tab-jump]').forEach(btn => {
    btn.addEventListener('click', () => {
      moreSheet.classList.add('hidden');
      KookieApp.switchTab(btn.dataset.tabJump);
    });
  });

  // Tombol Pusat Notifikasi & Ritual Harian Global (Lonceng di Topbar)
  const btnNotifCenter = document.getElementById('btnNotifCenter');
  if (btnNotifCenter) {
    btnNotifCenter.addEventListener('click', () => {
      if (window.KookieNotif && typeof window.KookieNotif.openDrawer === 'function') {
        window.KookieNotif.openDrawer();
      }
    });
  }

  // Tombol Cari Cepat (Global Command Palette Ctrl+K)
  const btnQuickSearch = document.getElementById('btnQuickSearch');
  if (btnQuickSearch) {
    btnQuickSearch.addEventListener('click', () => {
      if (window.KookieFlow && typeof window.KookieFlow.openCommandPalette === 'function') {
        window.KookieFlow.openCommandPalette();
      }
    });
  }
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      if (!KookieApp.state.isLoaded) return;
      e.preventDefault();
      if (window.KookieFlow && typeof window.KookieFlow.openCommandPalette === 'function') {
        window.KookieFlow.openCommandPalette();
      }
      return;
    }

    if (e.key === 'Escape') {
      const moreSheetEl = document.getElementById('mobileMoreSheet');
      if (moreSheetEl && !moreSheetEl.classList.contains('hidden')) {
        e.preventDefault();
        moreSheetEl.classList.add('hidden');
        return;
      }

      const modalRoot = document.getElementById('modalRoot');
      if (modalRoot && modalRoot.children.length > 0 && !modalRoot.querySelector('#cmdBackdrop')) {
        e.preventDefault();
        const closeBtn = modalRoot.querySelector('.modal-head .icon-btn, [id^="btnClose"], [id^="btnCancel"]');
        if (closeBtn) closeBtn.click();
        else modalRoot.innerHTML = '';
      }
    }
  });

  // Tombol Quick +Transaksi di Topbar
  document.getElementById('btnQuickAdd').addEventListener('click', () => {
    if (window.KookieTx && typeof window.KookieTx.openCreate === 'function') {
      window.KookieTx.openCreate({});
    } else {
      KookieApp.switchTab('transaksi');
    }
  });

  document.getElementById('btnPrivacy').addEventListener('click', togglePrivacyMode);
  const btnFloral = document.getElementById('btnFloral');
  if (btnFloral) btnFloral.addEventListener('click', toggleFloralMode);

  document.getElementById('btnRefresh').addEventListener('click', async () => {
    KookieApp.showToast('Menyinkronkan dari Supabase...');
    await KookieApp.syncAllData(false);
    KookieApp.showToast('Semua data sudah terbaru!');
  });

  document.getElementById('btnLogoutDesktop').addEventListener('click', () => KookieApp.logout());
  document.getElementById('btnLogoutMobile').addEventListener('click', () => KookieApp.logout());
  const mobF = document.getElementById('btnMobSheetFloral');
  if (mobF) mobF.addEventListener('click', () => { toggleFloralMode(); });
  const mobP = document.getElementById('btnMobSheetPrivacy');
  if (mobP) mobP.addEventListener('click', () => { togglePrivacyMode(); });
  const mobL = document.getElementById('btnMobSheetLogout');
  if (mobL) mobL.addEventListener('click', () => {
    const ms = document.getElementById('mobileMoreSheet');
    if (ms) ms.classList.add('hidden');
    KookieApp.logout();
  });

  // Auto-reconnect Supabase Realtime & refresh saat kembali dari aplikasi lain (HP/PWA) atau jaringan pulih
  const handleResumeConnection = () => {
    if (!KookieApp.sb || !KookieApp.state.userEmail || KookieApp.state.pauseRealtime) return;
    const elapsed = KookieApp.state.lastSyncAt ? (Date.now() - KookieApp.state.lastSyncAt.getTime()) : 999999;
    const chState = KookieApp.realtimeChannel ? KookieApp.realtimeChannel.state : 'closed';
    if (chState !== 'joined' && chState !== 'joining') {
      KookieApp.setupRealtime();
    }
    if (elapsed > 15000) {
      KookieApp.syncAllData(true);
    }
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') handleResumeConnection();
  });
  window.addEventListener('online', () => {
    KookieApp.showToast('Koneksi internet kembali aktif, menyinkronkan data...');
    handleResumeConnection();
  });
  window.addEventListener('offline', () => {
    KookieApp.setSyncBadge('offline', 'Offline');
  });

  // Auto-sinkron Sticky Top Scrollbar untuk semua tabel lebar saat sub-tab/filter berubah atau layar di-resize
  window.addEventListener('resize', () => KookieApp.scheduleTableScrollSync());
  const contentAreaEl = document.querySelector('.content-area');
  if (contentAreaEl && window.MutationObserver) {
    const mo = new MutationObserver(() => KookieApp.scheduleTableScrollSync());
    mo.observe(contentAreaEl, { childList: true, subtree: true });
  }
}

async function bootstrapSupabaseSession() {
  const url = KookieApp.getSupaUrl();
  const key = KookieApp.getSupaKey();
  if (!url || !key) {
    document.getElementById('loginView').classList.remove('hidden');
    document.getElementById('appView').classList.add('hidden');
    return;
  }

  try {
    KookieApp.initClient(url, key);
    const { data, error } = await KookieApp.sb.auth.getSession();
    if (error || !data || !data.session) {
      document.getElementById('loginView').classList.remove('hidden');
      document.getElementById('appView').classList.add('hidden');
      return;
    }
    await enterApp(data.session.user.email || 'Admin');
  } catch (err) {
    document.getElementById('loginView').classList.remove('hidden');
    document.getElementById('appView').classList.add('hidden');
  }
}

async function handleTestSupabase() {
  const url = document.getElementById('supaUrlInput').value.trim().replace(/\/+$/, '');
  const key = document.getElementById('supaKeyInput').value.trim();
  const hint = document.getElementById('pingStatus');

  if (!url || !key) {
    hint.textContent = 'Isi Project URL dan Publishable Key terlebih dahulu.';
    hint.className = 'field-hint err';
    return;
  }
  hint.textContent = 'Menguji koneksi ke server Supabase...';
  hint.className = 'field-hint';

  try {
    const res = await fetch(url + '/rest/v1/', {
      headers: { apikey: key, Authorization: 'Bearer ' + key }
    });
    if (res.ok || res.status === 200 || res.status === 401) {
      localStorage.setItem(STORAGE_KEYS.SUPA_URL, url);
      localStorage.setItem(STORAGE_KEYS.SUPA_KEY, key);
      hint.textContent = 'Berhasil terhubung ke Supabase! Silakan login dengan Email & Password.';
      hint.className = 'field-hint ok';
    } else {
      hint.textContent = 'Server merespons status ' + res.status + '. Cek kembali URL & Key.';
      hint.className = 'field-hint err';
    }
  } catch (err) {
    hint.textContent = 'Gagal terhubung: ' + err.message;
    hint.className = 'field-hint err';
  }
}

async function handleSupabaseLogin(e) {
  e.preventDefault();
  hideLoginAlert();

  if (Date.now() < authSecurity.lockUntil) {
    const rem = Math.ceil((authSecurity.lockUntil - Date.now()) / 1000);
    showLoginAlert(`Terlalu banyak percobaan gagal. Tunggu ${rem} detik.`);
    return;
  }

  // 1. Validasi CAPTCHA terlebih dahulu
  if (authSecurity.turnstileSiteKey) {
    if (!authSecurity.turnstileToken) {
      showLoginAlert('Selesaikan verifikasi Cloudflare Turnstile terlebih dahulu.');
      return;
    }
  } else {
    const typed = (document.getElementById('captchaInput').value || '').trim().toUpperCase();
    if (!typed || typed !== authSecurity.captchaCode) {
      showLoginAlert('Kode CAPTCHA salah. Silakan ketik ulang sesuai gambar baru.');
      registerLoginFailure();
      return;
    }
  }

  // 2. Ambil koneksi aktif (Otomatis dari config.js atau Manual)
  const manualDetails = document.getElementById('connDetails');
  const isManualVisible = manualDetails && !manualDetails.classList.contains('hidden');
  let url = KookieApp.getSupaUrl();
  let key = KookieApp.getSupaKey();

  if (isManualVisible) {
    const mUrl = document.getElementById('supaUrlInput').value.trim().replace(/\/+$/, '');
    const mKey = document.getElementById('supaKeyInput').value.trim();
    if (mUrl && mKey) {
      url = mUrl;
      key = mKey;
    }
  }

  if (!url || !key) {
    showLoginAlert('Koneksi Supabase belum diisi. Isi config.js di GitHub atau buka Pengaturan Koneksi Manual.');
    return;
  }

  const email = document.getElementById('emailInput').value.trim();
  const password = document.getElementById('passwordInput').value;
  const btn = document.getElementById('btnLoginSubmit');

  btn.disabled = true;
  btn.innerHTML = '<span>Memverifikasi...</span>';

  try {
    KookieApp.initClient(url, key);
    const signInPayload = { email, password };
    if (authSecurity.turnstileSiteKey && authSecurity.turnstileToken) {
      signInPayload.options = { captchaToken: authSecurity.turnstileToken };
    }

    const { data, error } = await KookieApp.sb.auth.signInWithPassword(signInPayload);
    if (error) {
      showLoginAlert('Login gagal: ' + error.message);
      registerLoginFailure();
      return;
    }

    // Jika user mengubah manual berbeda dari preset, simpan override lokal
    const activePreset = KookieApp.getActivePreset();
    if (activePreset && url === activePreset.url && key === activePreset.publishableKey) {
      localStorage.removeItem('kookie_manual_override');
    } else {
      localStorage.setItem(STORAGE_KEYS.SUPA_URL, url);
      localStorage.setItem(STORAGE_KEYS.SUPA_KEY, key);
      if (activePreset) localStorage.setItem('kookie_manual_override', '1');
    }

    authSecurity.failCount = 0;
    document.getElementById('passwordInput').value = '';
    resetCaptchaState();

    await enterApp(data.user.email || email);
    KookieApp.showToast('Login berhasil! Realtime aktif.');
  } catch (err) {
    showLoginAlert('Kesalahan koneksi: ' + err.message);
    registerLoginFailure();
  } finally {
    if (Date.now() >= authSecurity.lockUntil) {
      btn.disabled = false;
      btn.innerHTML = '<span>Masuk ke Dashboard</span><i data-lucide="arrow-right"></i>';
      if (window.lucide) lucide.createIcons();
    }
  }
}

async function enterApp(email) {
  KookieApp.state.userEmail = email;
  document.getElementById('loginView').classList.add('hidden');
  document.getElementById('appView').classList.remove('hidden');

  const shortName = email.split('@')[0] || 'Admin';
  document.getElementById('sidebarUsername').textContent = shortName;
  document.getElementById('userAvatar').textContent = shortName.charAt(0).toUpperCase();

  if (window.lucide) lucide.createIcons();
  await KookieApp.syncAllData(false);
  KookieApp.setupRealtime();
}

// ==================== PRIVACY MODE ====================

function initPrivacyMode() {
  applyPrivacyUI(localStorage.getItem(STORAGE_KEYS.PRIVACY) === '1');
}

function togglePrivacyMode() {
  const next = !document.body.classList.contains('privacy-on');
  localStorage.setItem(STORAGE_KEYS.PRIVACY, next ? '1' : '0');
  applyPrivacyUI(next);
  KookieApp.showToast(next ? 'Mode Privasi aktif (angka disensor)' : 'Mode Privasi dimatikan');
}

function applyPrivacyUI(isOn) {
  document.body.classList.toggle('privacy-on', isOn);
  const btn = document.getElementById('btnPrivacy');
  const label = document.getElementById('privacyLabel');
  const icon = document.getElementById('privacyIcon');
  if (!btn || !label) return;
  btn.classList.toggle('privacy-active', isOn);
  label.textContent = isOn ? 'Privasi: On' : 'Privasi: Off';
  if (icon) {
    icon.setAttribute('data-lucide', isOn ? 'eye-off' : 'eye');
    if (window.lucide) lucide.createIcons();
  }
}

// ==================== FLORAL MODE (SEOUL DAISY & CAMELLIA) ====================

function initFloralMode() {
  const saved = localStorage.getItem(STORAGE_KEYS.FLORAL);
  // Default ON ('1') agar nuansa Seoul Daisy langsung aktif
  applyFloralUI(saved === null ? true : saved === '1');
}

function toggleFloralMode() {
  const next = !document.body.classList.contains('floral-on');
  localStorage.setItem(STORAGE_KEYS.FLORAL, next ? '1' : '0');
  applyFloralUI(next);
  if (next) KookieApp.celebratePetals();
  KookieApp.showToast(next ? 'Tema Bunga Seoul Daisy aktif 🌼' : 'Tema Bunga dimatikan (mode polos)');
}

function applyFloralUI(isOn) {
  document.body.classList.toggle('floral-on', isOn);
  const btn = document.getElementById('btnFloral');
  const label = document.getElementById('floralLabel');
  if (!btn || !label) return;
  btn.classList.toggle('floral-active', isOn);
  label.textContent = isOn ? 'Bunga: On' : 'Bunga: Off';
}

function showLoginAlert(msg) {
  const el = document.getElementById('loginAlert');
  el.textContent = msg;
  el.classList.remove('hidden');
}

function hideLoginAlert() {
  document.getElementById('loginAlert').classList.add('hidden');
}
