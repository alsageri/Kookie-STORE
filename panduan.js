/**
 * KOOKIE STORE HUB v3.9.2 — HALAMAN PANDUAN PEMAKAIAN INTERAKTIF
 * - Checklist Ritual Harian (tersimpan otomatis per hari + progress bar + selebrasi kelopak)
 * - Visual Flow Cards (6 skenario utama dengan tombol "Coba / Buka Langsung")
 * - Peta Menu & Fitur Lintas Koneksi v3.9
 * - FAQ Akordeon Interaktif + Pencarian Instan Lintas Topik
 */

(function () {
  const CHECKLIST_STORAGE_PREFIX = 'kookie_daily_guide_';

  const guideState = {
    subTab: 'ritual', // 'ritual' | 'alur' | 'peta' | 'faq'
    search: '',
    openFaq: { faq_1: true }
  };

  function getTodayChecklistKey() {
    return CHECKLIST_STORAGE_PREFIX + KookieApp.todayISO();
  }

  function loadDailyChecks() {
    try {
      const raw = localStorage.getItem(getTodayChecklistKey());
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function saveDailyChecks(map) {
    try {
      localStorage.setItem(getTodayChecklistKey(), JSON.stringify(map || {}));
    } catch (_) {}
  }

  const DAILY_RITUALS = [
    {
      group: 'Pagi Hari — Scan 10 Detik',
      badge: 'butter',
      icon: 'sun',
      items: [
        {
          id: 'r_memo',
          title: 'Cek "Memo Harian Kookie" di Dashboard',
          desc: 'Pantau 4 alarm sekaligus: Akun Induk jatuh tempo/tenggang, customer belum ganti PIN, supplier wajib re-order, dan piutang belum bayar.',
          actionLabel: 'Buka Dashboard',
          actionId: 'go-dashboard',
          keywords: 'pagi memo harian dashboard alarm jatuh tempo'
        },
        {
          id: 'r_pin',
          title: 'Bereskan Antrean Customer Expired (Ganti PIN)',
          desc: 'Klik chip "PIN xxxx" di Monitor Akun Netflix → klik Acak → Simpan & Salin WA agar user baru aman dan antrean merah langsung bersih.',
          actionLabel: 'Cek Belum Ganti PIN',
          actionId: 'go-pin',
          keywords: 'ganti pin expired netflix monitor akun'
        },
        {
          id: 'r_reorder',
          title: 'Cek Alarm Re-order Supplier (Dual-Expiry)',
          desc: 'Pastikan akun Canva/CapCut/Viu yang stok supplier-nya habis duluan sudah dibelikan stok lanjutan via tombol + Beli Stok.',
          actionLabel: 'Cek Re-order Supplier',
          actionId: 'go-reorder',
          keywords: 'reorder supplier dual expiry canva capcut stok'
        }
      ]
    },
    {
      group: 'Jam Operasional — Saat Ada Order & Komplain',
      badge: 'sage',
      icon: 'zap',
      items: [
        {
          id: 'r_order_nf',
          title: 'Input Order Cepat (Slot Picker 2 Tahap + Auto Harga)',
          desc: 'Ketik nama → WA & harga otomatis terisi → pilih kartu Akun Induk (prioritas Kosong & Belum BEP) → tap Profil → Simpan & langsung klik "Kirim ke WA".',
          actionLabel: 'Coba Form Order',
          actionId: 'open-order',
          keywords: 'order netflix visual slot picker wa otomatis harga'
        },
        {
          id: 'r_rundown',
          title: 'Lacak Komplain / Replace / Renewal Lewat Rundown',
          desc: 'Klik baris transaksi mana saja untuk membuka Drawer Rundown lengkap (Order → Stock → Replace → Renewal → Refund) tanpa pindah tab.',
          actionLabel: 'Buka Alur & Jejak',
          actionId: 'go-alur',
          keywords: 'replace renewal refund rundown jejak komplain'
        },
        {
          id: 'r_piutang',
          title: 'Lunasi Piutang Begitu Customer Transfer',
          desc: 'Order belum bayar dicatat ke "Piutang (Belum Bayar)" agar saldo Bank Jago tetap akurat. Begitu masuk, klik tombol Lunasi 1-klik.',
          actionLabel: 'Cek Daftar Piutang',
          actionId: 'go-piutang',
          keywords: 'piutang belum bayar lunasi hutang customer'
        }
      ]
    },
    {
      group: 'Sore / H+1 — Rekonsiliasi Kas Kookie & Kas Ibu',
      badge: 'maroon',
      icon: 'wallet',
      items: [
        {
          id: 'r_qris_kk',
          title: 'Cairkan QRIS "Kookies Store" → Bank Jago (+ MDR)',
          desc: 'Saat dana GoPay Merchant cair H+1 ke Bank Jago, klik Cairkan QRIS. Selisih bruto & bersih otomatis tercatat sebagai Biaya Admin / MDR.',
          actionLabel: 'Cairkan QRIS Kookie',
          actionId: 'open-settle-kookie',
          keywords: 'qris transit settlement cairkan mdr bank jago gopay merchant'
        },
        {
          id: 'r_qris_ibu',
          title: 'Catat Jualan & Cairkan QRIS Ibu Intan (Nasi Kuning)',
          desc: 'Omzet Nasi Kuning terpisah total dari P&L Kookie. Jika ada dana Kookie menumpang di BSI Intan, pindahkan 1-klik lewat "Pindah Dana BSI → Jago".',
          actionLabel: 'Buka Kas Ibu',
          actionId: 'go-kas-ibu',
          keywords: 'kas ibu nasi kuning naskun bsi intan transfer antar kas'
        }
      ]
    },
    {
      group: 'Akhir Bulan — Tutup Buku & Brankas Backup',
      badge: 'terracotta',
      icon: 'calendar-check',
      items: [
        {
          id: 'r_tutup_jago',
          title: 'Tutup Buku Bank Jago (Bagi 3 Kantong)',
          desc: 'Pindahkan jatah modal awal bulan ke "Kantong Kookies Store" dan sisanya ke "Kantong Tabungan" tanpa mengubah Omzet maupun Laba.',
          actionLabel: 'Buka Tutup Buku Jago',
          actionId: 'open-jago-tb',
          keywords: 'tutup buku bank jago 3 kantong modal tabungan saving'
        },
        {
          id: 'r_gaji_pribadi',
          title: 'Catat Gaji Bulanan (BPR → Seabank) & Tagihan Wajib',
          desc: 'Catat gaji BPR, setoran Tabungan Lebaran (2×250rb), kirim ke Seabank, dan cek status Listrik, PayLater & WiFi.',
          actionLabel: 'Buka Kas Pribadi',
          actionId: 'go-kas-pribadi',
          keywords: 'gaji bpr seabank tabungan lebaran listrik paylater wifi pribadi titipan bca'
        },
        {
          id: 'r_backup',
          title: 'Unduh Backup Full JSON (1 Menit)',
          desc: 'Simpan cadangan lengkap (Transaksi, Kontak, Master Netflix, Akun Sendiri, Cara Bayar & Pengaturan) ke laptop/Google Drive.',
          actionLabel: 'Buka Pengaturan Backup',
          actionId: 'go-pengaturan',
          keywords: 'backup full json restore csv aman'
        }
      ]
    }
  ];

  const WORKFLOW_CARDS = [
    {
      id: 'wf_nf',
      title: 'Order Netflix (Send OTP + Slot Picker 1A)',
      tag: 'Paling Sering',
      tone: 'maroon',
      icon: 'tv-minimal-play',
      steps: [
        'Klik + Transaksi (atau Ctrl+K)',
        'Ketik Nama → WA & Harga terisi otomatis',
        'Pilih Kartu Akun Induk (Kosong & Belum BEP)',
        'Tap 1 Profil (P1–P5) → Simpan → klik Kirim ke WA'
      ],
      tip: 'Password induk tidak pernah ikut disalin ke format WA — pembeli otomatis menerima panduan Login Via Kode OTP.',
      actionLabel: 'Coba Input Order Netflix',
      actionId: 'open-order',
      keywords: 'netflix order otp slot picker pin profil bep private'
    },
    {
      id: 'wf_supp',
      title: 'Order Produk Supplier (Dual-Expiry Otomatis)',
      tag: 'Canva / CapCut / Viu',
      tone: 'terracotta',
      icon: 'layers',
      steps: [
        'Input Order seperti biasa & isi Email Akun customer',
        'Klik Simpan → muncul tombol "+ Catat Stok Supplier"',
        'Klik tombol kuning itu (Produk, Email & Durasi tersalin)',
        'Isi Modal & Supplier → alarm Dual-Expiry langsung aktif'
      ],
      tip: 'Jika customer beli 1 Tahun tapi supplier hanya menyediakan 6 Bulan, sistem menandai "Bertahap" lalu memberi alarm merah 3 hari sebelum stok supplier habis.',
      actionLabel: 'Buka Monitor Supplier',
      actionId: 'go-supplier',
      keywords: 'supplier canva capcut viu dual expiry stok bertahap reorder'
    },
    {
      id: 'wf_piutang',
      title: 'Pelanggan Belum Bayar (Piutang 1-Klik)',
      tag: 'Saldo Bank Akurat',
      tone: 'butter',
      icon: 'clock',
      steps: [
        'Input Order → pilih Metode "Piutang (Belum Bayar)"',
        'Akun langsung aktif tapi saldo Bank Jago tidak meleset',
        'Begitu transfer masuk, klik "Lunasi" di Transaksi / Monitor Akun',
        'Pilih rekening tujuan → saldo kas naik tanpa dobel omzet'
      ],
      tip: 'Jumlah piutang aktif selalu tampil sebagai badge merah di menu Transaksi dan baris kuning di Memo Harian.',
      actionLabel: 'Cek Daftar Piutang',
      actionId: 'go-piutang',
      keywords: 'piutang belum bayar lunasi m-banking saldo'
    },
    {
      id: 'wf_alur',
      title: 'Replace, Renewal & Refund Terhubung',
      tag: 'Rundown Alur',
      tone: 'sage',
      icon: 'git-branch',
      steps: [
        'Klik baris transaksi mana saja (di Transaksi / Kas / Akun)',
        'Drawer Rundown terbuka menampilkan jejak kronologis',
        'Klik + Replace / + Renew / Refund langsung dari footer Drawer',
        'Tag [Ref: KODE] terselip otomatis agar rantai selalu tersambung'
      ],
      tip: 'Buka Transaksi → switch "Alur & Jejak" untuk memfilter semua pelanggan yang Pernah Replace atau Langganan Berulang.',
      actionLabel: 'Buka Alur & Jejak',
      actionId: 'go-alur',
      keywords: 'replace renewal refund rundown jejak ganti akun'
    },
    {
      id: 'wf_jago',
      title: 'Arus Kas Kookie & 3 Kantong Bank Jago',
      tag: 'Keuangan Bisnis',
      tone: 'maroon',
      icon: 'wallet',
      steps: [
        'Order QRIS masuk ke "QRIS Kookies Store (Transit)"',
        'H+1 cair → klik Cairkan QRIS → masuk "Kantong Utama" + MDR',
        'Akhir bulan klik "Tutup Buku Akhir Bulan"',
        'Bagi ke "Kantong Kookies Store" (Modal) & "Kantong Tabungan"'
      ],
      tip: 'Pencairan QRIS dan Pindah Kantong Jago tidak pernah mengubah Omzet maupun Laba Bersih di Dashboard.',
      actionLabel: 'Buka Kas Kookie',
      actionId: 'go-kas-kookie',
      keywords: 'bank jago 3 kantong qris transit mdr tutup buku modal tabungan'
    },
    {
      id: 'wf_ibu',
      title: 'Kas Kuliner Ibu Intan (Nasi Kuning)',
      tag: 'Terpisah dari Kookie',
      tone: 'sage',
      icon: 'utensils',
      steps: [
        'Catat penjualan lewat tombol "+ Jualan Ibu" (QRIS Nasi Kuning)',
        'H+1 cair → klik Cairkan QRIS → masuk "BSI Intan"',
        'Cek tabel Rekonsiliasi: Hak Bersih Ibu vs Saldo BSI Intan',
        'Jika ada sisa dana Kookie di BSI Intan → klik Pindah BSI → Jago'
      ],
      tip: 'Seluruh transaksi Jualan & Hutang Ibu Intan terisolasi penuh sehingga laporan profit Kookie Store tetap murni.',
      actionLabel: 'Buka Kas Ibu',
      actionId: 'go-kas-ibu',
      keywords: 'ibu intan nasi kuning naskun bsi intan rekonsiliasi pindah dana'
    }
  ];

  const FEATURE_MAP = [
    {
      icon: 'search',
      tone: 'maroon',
      title: 'Cari Cepat Lintas Fitur (Ctrl + K)',
      desc: 'Dari halaman mana pun, tekan Ctrl + K (atau klik Cari Cepat di topbar) untuk mencari Customer, Email Induk, Kode Transaksi, atau menjalankan Aksi Cepat 1-klik.',
      actionLabel: 'Coba Ctrl + K Sekarang',
      actionId: 'open-cmd',
      keywords: 'cari cepat ctrl k command palette shortcut'
    },
    {
      icon: 'user',
      tone: 'sage',
      title: 'Klik Nama Customer / Supplier di Mana Saja',
      desc: 'Setiap nama bergaris bawah tipis di Transaksi, Kas, Monitor Akun, dan Alur bisa diklik untuk membuka Drawer Profil Kontak: total belanja, slot aktif, riwayat & tombol WA.',
      actionLabel: 'Buka Database Kontak',
      actionId: 'go-kontak',
      keywords: 'kontak crm profil drawer klik nama customer supplier'
    },
    {
      icon: 'tv-minimal-play',
      tone: 'butter',
      title: 'Klik Email Akun Induk di Mana Saja',
      desc: 'Klik email Netflix atau Akun Sendiri (Vidio/WeTV/Maxstream/Vision+) di Dashboard, Transaksi, atau Rundown untuk langsung melihat 5 Profil, PIN, status BEP, & perpanjang induk.',
      actionLabel: 'Buka Monitor Akun',
      actionId: 'go-akun',
      keywords: 'akun induk netflix vidio wetv maxstream vision drawer email'
    },
    {
      icon: 'arrow-up-down',
      tone: 'terracotta',
      title: 'Sort Universal di Semua Tabel (▲ / ▼)',
      desc: 'Klik langsung judul kolom pada tabel Transaksi, Kas Kookie, Kas Ibu, Kontak, Supplier, dan Performa Produk Dashboard untuk mengurutkan naik/turun + tombol Reset 1-klik.',
      actionLabel: 'Coba di Transaksi',
      actionId: 'go-transaksi',
      keywords: 'sort urutkan kolom header tabel reset filter'
    },
    {
      icon: 'flower-2',
      tone: 'maroon',
      title: 'Tema Bunga Seoul Daisy & Mode Privasi',
      desc: 'Tombol "Bunga: On/Off" di topbar mengganti latar Daisy & Camellia secara instan; tombol "Privasi: On/Off" menyensor seluruh nominal Rupiah, email, dan grafik di tempat umum.',
      actionLabel: 'Toggle Mode Privasi',
      actionId: 'toggle-privacy',
      keywords: 'tema bunga seoul daisy privasi sensor blur'
    },
    {
      icon: 'smartphone',
      tone: 'sage',
      title: 'Auto-Reconnect HP & Mode Aplikasi (PWA)',
      desc: 'Saat balik dari WhatsApp atau layar HP dibuka kembali, koneksi Supabase Realtime otomatis tersambung ulang. Pasang ke layar utama HP lewat Chrome/Safari untuk tampilan layar penuh.',
      actionLabel: 'Cek Pengaturan & Backup',
      actionId: 'go-pengaturan',
      keywords: 'hp pwa android iphone install reconnect realtime'
    }
  ];

  const FAQ_ITEMS = [
    {
      id: 'faq_1',
      q: 'Kenapa saldo Bank Jago di aplikasi berbeda dengan m-banking?',
      a: 'Biasanya ada 3 penyebab paling sering: (1) Masih ada dana di <b>Dompet Transit QRIS</b> yang sudah cair di m-banking tapi belum diklik <i>Cairkan QRIS</i>; (2) Ada selisih potongan <b>Biaya MDR</b> yang belum dicatat saat pencairan; atau (3) <b>Saldo Awal</b> salah satu dari 3 Kantong Jago belum disamakan lewat tombol <i>Saldo Awal</i> di menu Kas Kookie.',
      keywords: 'saldo bank jago beda selisih mbanking transit qris mdr'
    },
    {
      id: 'faq_2',
      q: 'Bagaimana kalau bayar tagihan Akun Induk Netflix/Vidio telat dalam Masa Tenggang?',
      a: 'Klik <b>Perpanjang Induk</b> di Monitor Akun → isi <b>Tanggal Transaksi</b> sesuai hari aktual kamu bayar (supaya mutasi kas bank tetap akurat), lalu biarkan centang <b>Mode Masa Tenggang</b> aktif. Aplikasi otomatis melanjutkan siklus dari <i>jatuh tempo lama</i> (mis. tgl 5 → tgl 5 bulan depan), bukan bergeser ke tanggal bayar telat.',
      keywords: 'masa tenggang telat bayar netflix induk perpanjang siklus'
    },
    {
      id: 'faq_3',
      q: 'Apakah password admin Akun Induk Netflix aman dari pembeli?',
      a: 'Aman 100%. Saat kamu memilih slot Netflix di Form Order, kolom Password otomatis terisi <code>OTP (Send Code)</code> dan tombol <b>Salin Format WA</b> mengirim instruksi login via kode OTP. Password admin di Master Netflix hanya tersimpan sebagai catatan pribadi dan ikut disensor saat Mode Privasi aktif.',
      keywords: 'password admin netflix otp send code aman wa'
    },
    {
      id: 'faq_4',
      q: 'Kalau saya mengedit transaksi lama yang typo, apakah siklus Induk atau PIN aktif ikut rusak?',
      a: 'Tidak. Sejak v3.7, fitur auto-sync siklus Akun Induk dan update PIN Master Netflix dikunci khusus untuk <b>input transaksi baru</b>. Mengedit typo nominal, catatan, atau tanggal pada transaksi lama 100% aman dan tidak akan menimpa siklus atau PIN yang sedang aktif sekarang.',
      keywords: 'edit transaksi lama typo aman pin siklus induk'
    },
    {
      id: 'faq_5',
      q: 'Bagaimana cara membedakan produk Akun Sendiri (Vidio/WeTV) vs Order Supplier?',
      a: 'Daftarkan akun milik sendiri (beserta asal nomor HP & sumber nomornya) di <b>Monitor Akun → Akun Sendiri</b>. Begitu terdaftar, akun tersebut tidak akan memicu alarm Dual-Expiry Supplier dan akan langsung muncul sebagai dropdown pilihan cepat saat kamu input Order produk tersebut.',
      keywords: 'akun sendiri vidio wetv maxstream vision asal nomor hp supplier'
    },
    {
      id: 'faq_6',
      q: 'Bagaimana cara pasang Kookie Store Hub di layar utama HP seperti aplikasi asli?',
      a: '<b>Android (Chrome):</b> Buka web Kookie Store → ketuk menu titik tiga (⋮) kanan atas → pilih <i>Instal aplikasi / Tambahkan ke layar utama</i>.<br/><b>iPhone (Safari):</b> Buka web → ketuk tombol <i>Share</i> (kotak panah ke atas) → pilih <i>Add to Home Screen</i> → ketuk <i>Add</i>.',
      keywords: 'install hp android iphone safari chrome pwa layar utama'
    },
    {
      id: 'faq_7',
      q: 'Bagaimana cara Backup dan memulihkan (Restore) data jika suatu saat dibutuhkan?',
      a: 'Masuk ke menu <b>Pengaturan</b> → klik <b>Backup Full JSON</b> di kanan atas untuk mengunduh seluruh database (Transaksi, Kontak, Master Netflix, Akun Sendiri, Cara Bayar, PIN Cleared & Pengaturan). Untuk memulihkan, cukup unggah file JSON tersebut di panel <b>Restore dari Backup Full JSON</b> — pratinjau isi tampil dulu dan kamu bisa memilih bagian mana yang dipulihkan tanpa menghapus data yang sudah ada.',
      keywords: 'backup restore json csv pulihkan data hilang'
    },
    {
      id: 'faq_8',
      q: 'Apa bedanya tombol "Tutup Buku Bank Jago" dan "Pindah Dana BSI Intan → Bank Jago"?',
      a: 'Keduanya sama-sama <b>transfer internal</b> yang tidak mengubah Omzet maupun Laba Bersih. Bedanya: <b>Tutup Buku Jago</b> memindahkan saldo antar 3 kantong di dalam Bank Jago (kategori <code>Pindah Kantong Jago</code>), sedangkan <b>Pindah Dana BSI Intan → Bank Jago</b> memindahkan sisa dana Kookie dari rekening Ibu ke rekening Kookie (kategori <code>Transfer Antar Kas</code>) tanpa mengurangi Hak Bersih Ibu Intan.',
      keywords: 'tutup buku bank jago pindah dana bsi intan transfer antar kas bedanya'
    }
  ];

  function executeGuideAction(actionId) {
    const d = KookieApp.computeAnalytics({ tahun: 'ALL', bulan: 'ALL' });
    switch (actionId) {
      case 'go-dashboard': KookieApp.switchTab('dashboard'); break;
      case 'go-transaksi': KookieApp.switchTab('transaksi'); break;
      case 'go-kas-kookie': KookieApp.switchTab('kas-kookie'); break;
      case 'go-kas-ibu': KookieApp.switchTab('kas-ibu'); break;
      case 'go-kas-pribadi': KookieApp.switchTab('kas-pribadi'); break;
      case 'go-akun': KookieApp.switchTab('akun'); break;
      case 'go-kontak': KookieApp.switchTab('pelanggan'); break;
      case 'go-pengaturan': KookieApp.switchTab('pengaturan'); break;
      case 'go-pin': window.KookieMonitor && window.KookieMonitor.openExpiredPinQueue(); break;
      case 'go-reorder': window.KookieMonitor && window.KookieMonitor.openNonNetflixReorder(); break;
      case 'go-supplier': window.KookieMonitor && window.KookieMonitor.openWithFilter({ subTab: 'non-netflix', statusFilter: 'ALL' }); break;
      case 'go-alur': window.KookieTx && window.KookieTx.openAlurView('CHAINED'); break;
      case 'go-piutang': window.KookieTx && window.KookieTx.openPiutangList(); break;
      case 'open-order': window.KookieTx && window.KookieTx.openCreate({ kategori_transaksi: 'Order', nama_produk: 'NETFLIX' }); break;
      case 'open-settle-kookie': window.KookieKas && window.KookieKas.openSettlementModal('kookie', d.highlights.saldoTransitKookie); break;
      case 'open-jago-tb': window.KookieJago && window.KookieJago.openTutupBukuModal(); break;
      case 'open-cmd': window.KookieFlow && window.KookieFlow.openCommandPalette(); break;
      case 'toggle-privacy': {
        const btnPriv = document.getElementById('btnPrivacy');
        if (btnPriv) btnPriv.click();
        break;
      }
      default: break;
    }
  }

  function renderPanduan() {
    const container = document.getElementById('view-panduan');
    if (!container) return;

    const esc = KookieApp.escapeHtml;
    const fmt = KookieApp.formatRupiah;
    const q = String(guideState.search || '').trim().toLowerCase();
    const checks = loadDailyChecks();

    const allRitualItems = DAILY_RITUALS.flatMap(g => g.items);
    const doneCount = allRitualItems.filter(it => Boolean(checks[it.id])).length;
    const totalCount = allRitualItems.length;
    const pct = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;

    // Live diagnostics for top strip
    const txCount = (KookieApp.store.transaksi || []).length;
    const kontakCount = (KookieApp.store.kontak || []).length;
    const nfCount = (KookieApp.store.masterNetflix || []).length;
    const lainCount = (KookieApp.store.masterLain || []).length;
    const akunSum = KookieApp.computeAkunSummary();

    const matchesQuery = (text) => !q || String(text || '').toLowerCase().includes(q);

    // ---- BUILD SUB-TAB 1: RITUAL HARIAN ----
    const buildRitualHtml = () => {
      const groupsHtml = DAILY_RITUALS.map(g => {
        const items = g.items.filter(it => matchesQuery(`${g.group} ${it.title} ${it.desc} ${it.keywords}`));
        if (!items.length) return '';
        return `
          <div class="clay-card guide-ritual-card">
            <div class="section-head" style="margin-bottom:10px;">
              <div style="display:flex;align-items:center;gap:8px;">
                <span class="guide-ico ${g.badge}"><i data-lucide="${g.icon}"></i></span>
                <div>
                  <h3 class="section-title">${esc(g.group)}</h3>
                  <p class="section-sub">${items.filter(x => checks[x.id]).length}/${items.length} langkah selesai hari ini</p>
                </div>
              </div>
              <span class="badge-pill ${g.badge}">${items.length} langkah</span>
            </div>
            <div class="guide-check-list">
              ${items.map(it => {
                const isDone = Boolean(checks[it.id]);
                return `
                  <div class="guide-check-item ${isDone ? 'is-done' : ''}">
                    <label class="guide-check-main">
                      <input type="checkbox" data-guide-chk="${it.id}" ${isDone ? 'checked' : ''} />
                      <div>
                        <div class="guide-check-title">${esc(it.title)}</div>
                        <div class="guide-check-desc">${esc(it.desc)}</div>
                      </div>
                    </label>
                    <button type="button" class="btn-chip ${isDone ? 'sage' : 'maroon'}" data-guide-act="${it.actionId}">
                      <span>${esc(it.actionLabel)}</span>
                      <i data-lucide="arrow-right"></i>
                    </button>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        `;
      }).join('');

      return `
        <div class="clay-card guide-progress-card">
          <div class="guide-prog-top">
            <div>
              <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
                <strong style="font-size:0.95rem;color:var(--maroon);">Checklist Operasional Hari Ini (${esc(KookieApp.todayID())})</strong>
                <span class="badge-pill ${pct === 100 ? 'sage' : 'butter'}">${doneCount}/${totalCount} Selesai (${pct}%)</span>
              </div>
              <p class="section-sub">Centang setiap ritual saat selesai dikerjakan — otomatis reset besok pagi agar selalu segar.</p>
            </div>
            ${doneCount > 0 ? `<button type="button" id="btnResetDailyGuide" class="btn-chip"><i data-lucide="rotate-ccw"></i> Reset Hari Ini</button>` : ''}
          </div>
          <div class="progress-track" style="height:10px;margin-top:8px;">
            <div class="progress-fill" style="width:${pct}%;background:${pct === 100 ? 'var(--sage)' : 'var(--maroon)'};"></div>
          </div>
        </div>
        <div class="global-stack">
          ${groupsHtml || '<div class="clay-card empty-cell">Tidak ada langkah ritual yang cocok dengan pencarianmu.</div>'}
        </div>
      `;
    };

    // ---- BUILD SUB-TAB 2: ALUR KERJA VISUAL ----
    const buildAlurHtml = () => {
      const cards = WORKFLOW_CARDS.filter(w => matchesQuery(`${w.title} ${w.tag} ${w.steps.join(' ')} ${w.tip} ${w.keywords}`));
      return `
        <div class="guide-flow-grid">
          ${cards.map(w => `
            <div class="clay-card guide-wf-card tone-${w.tone}">
              <div class="section-head" style="margin-bottom:10px;">
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="guide-ico ${w.tone}"><i data-lucide="${w.icon}"></i></span>
                  <div>
                    <h3 class="section-title">${esc(w.title)}</h3>
                    <span class="badge-pill ${w.tone}" style="margin-top:2px;">${esc(w.tag)}</span>
                  </div>
                </div>
              </div>
              <ol class="guide-steps-list">
                ${w.steps.map((s, idx) => `
                  <li>
                    <span class="guide-step-num">${idx + 1}</span>
                    <span>${esc(s)}</span>
                  </li>
                `).join('')}
              </ol>
              <div class="guide-tip-box">
                <i data-lucide="sparkles"></i>
                <span>${esc(w.tip)}</span>
              </div>
              <div class="guide-wf-foot">
                <button type="button" class="btn-chip ${w.tone === 'terracotta' ? 'terracotta' : (w.tone === 'sage' ? 'sage' : (w.tone === 'butter' ? 'butter' : 'maroon'))}" data-guide-act="${w.actionId}">
                  <span>${esc(w.actionLabel)}</span>
                  <i data-lucide="arrow-right"></i>
                </button>
              </div>
            </div>
          `).join('') || '<div class="clay-card empty-cell" style="grid-column:1/-1;">Tidak ada alur kerja yang cocok dengan pencarianmu.</div>'}
        </div>
      `;
    };

    // ---- BUILD SUB-TAB 3: PETA FITUR & LINTAS KONEKSI ----
    const buildPetaHtml = () => {
      const cards = FEATURE_MAP.filter(f => matchesQuery(`${f.title} ${f.desc} ${f.keywords}`));
      return `
        <div class="guide-bento-grid">
          ${cards.map(f => `
            <div class="clay-card guide-bento-card">
              <div style="display:flex;align-items:center;gap:9px;margin-bottom:8px;">
                <span class="guide-ico ${f.tone}"><i data-lucide="${f.icon}"></i></span>
                <h3 class="section-title">${esc(f.title)}</h3>
              </div>
              <p class="guide-bento-desc">${esc(f.desc)}</p>
              <div style="margin-top:auto;padding-top:10px;">
                <button type="button" class="btn-chip maroon" data-guide-act="${f.actionId}">
                  <span>${esc(f.actionLabel)}</span>
                  <i data-lucide="arrow-right"></i>
                </button>
              </div>
            </div>
          `).join('') || '<div class="clay-card empty-cell" style="grid-column:1/-1;">Tidak ada fitur yang cocok dengan pencarianmu.</div>'}
        </div>
      `;
    };

    // ---- BUILD SUB-TAB 4: FAQ & SHORTCUT ----
    const buildFaqHtml = () => {
      const faqs = FAQ_ITEMS.filter(f => matchesQuery(`${f.q} ${f.a} ${f.keywords}`));
      return `
        <div class="global-grid-2" style="align-items:start;">
          <div class="global-stack">
            <div class="clay-card">
              <div class="section-head">
                <div>
                  <h3 class="section-title">Tanya Jawab Cepat (Klik untuk Buka)</h3>
                  <p class="section-sub">Solusi instan untuk situasi operasional yang paling sering ditemui</p>
                </div>
                <span class="badge-pill maroon">${faqs.length} topik</span>
              </div>
              <div class="guide-faq-list" id="guideFaqList">
                ${faqs.map(f => {
                  const isOpen = Boolean(guideState.openFaq[f.id]) || Boolean(q);
                  return `
                    <div class="guide-faq-item ${isOpen ? 'open' : ''}">
                      <button type="button" class="guide-faq-q" data-faq-toggle="${f.id}">
                        <span>${esc(f.q)}</span>
                        <i data-lucide="${isOpen ? 'chevron-up' : 'chevron-down'}"></i>
                      </button>
                      ${isOpen ? `<div class="guide-faq-a">${f.a}</div>` : ''}
                    </div>
                  `;
                }).join('') || '<div class="empty-cell">Tidak ada FAQ yang cocok dengan pencarianmu.</div>'}
              </div>
            </div>
          </div>

          <div class="global-stack">
            <div class="clay-card">
              <div class="section-head">
                <div>
                  <h3 class="section-title">Tombol Pintas &amp; Gestur Cepat</h3>
                  <p class="section-sub">Biar kerja harian makin kilat di laptop &amp; HP</p>
                </div>
                <span class="badge-pill sage">Pro Tips</span>
              </div>
              <div class="table-scroll">
                <table class="clay-table dense">
                  <tbody>
                    <tr><td><kbd class="kbd-hint">Ctrl</kbd> + <kbd class="kbd-hint">K</kbd></td><td>Buka <b>Cari Cepat Lintas Fitur</b> &amp; Aksi 1-Klik</td></tr>
                    <tr><td><kbd class="kbd-hint">ESC</kbd></td><td>Tutup Drawer Rundown / Cari Cepat seketika</td></tr>
                    <tr><td><b>Klik Baris Tabel</b></td><td>Buka <b>Drawer Rundown Alur</b> transaksi terkait</td></tr>
                    <tr><td><b>Klik Nama / Email</b></td><td>Buka <b>Profil Kontak</b> atau <b>Detail Akun Induk</b></td></tr>
                    <tr><td><b>Klik Judul Kolom</b></td><td>Urutkan tabel naik / turun (<b>▲ / ▼</b>)</td></tr>
                    <tr><td><b>Klik Baris Rekening</b></td><td>Filter mutasi langsung ke rekening tersebut</td></tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div class="clay-card">
              <div class="section-head">
                <div>
                  <h3 class="section-title">Status Live Sistem Kamu</h3>
                  <p class="section-sub">Terhubung otomatis ke Supabase Cloud Realtime</p>
                </div>
                <span class="badge-pill sage">v3.9.2 Aktif</span>
              </div>
              <div class="rd-kpi-strip" style="padding:0;border:none;background:transparent;margin-bottom:10px;">
                <div class="rd-kpi"><span>Transaksi</span><strong>${txCount.toLocaleString('id-ID')}</strong></div>
                <div class="rd-kpi"><span>Kontak CRM</span><strong>${kontakCount.toLocaleString('id-ID')}</strong></div>
                <div class="rd-kpi"><span>Akun Induk</span><strong>${nfCount} NF &bull; ${lainCount} Lain</strong></div>
              </div>
              <div class="controls-row">
                <button type="button" class="btn-chip maroon" data-guide-act="open-cmd"><i data-lucide="search"></i> Coba Cari Cepat</button>
                <button type="button" class="btn-chip sage" data-guide-act="go-pengaturan"><i data-lucide="file-json"></i> Backup Full JSON</button>
              </div>
            </div>
          </div>
        </div>
      `;
    };

    // If user typed a search query, search across ALL tabs or show matching count!
    const contentHtml = q
      ? `
          <div class="mode-banner" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <span>Menampilkan hasil panduan untuk kata kunci: <strong>"${esc(guideState.search.trim())}"</strong> lintas semua bagian.</span>
            <button type="button" id="btnClearGuideSearch" class="btn-chip terracotta"><i data-lucide="x"></i> Hapus Pencarian</button>
          </div>
          <div class="global-stack">
            ${buildAlurHtml()}
            ${buildPetaHtml()}
            ${buildFaqHtml()}
            ${buildRitualHtml()}
          </div>
        `
      : (guideState.subTab === 'ritual'
          ? buildRitualHtml()
          : (guideState.subTab === 'alur'
              ? buildAlurHtml()
              : (guideState.subTab === 'peta' ? buildPetaHtml() : buildFaqHtml())));

    container.innerHTML = `
      <!-- HERO PANDUAN INTERAKTIF -->
      <div class="guide-hero clay-card">
        <div class="guide-hero-left">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
            <span class="seoul-chip">🌼 Panduan Interaktif v3.9.2</span>
            <span class="badge-pill sage">${akunSum.aktif} Slot Aktif</span>
            <span class="badge-pill butter">Checklist Hari Ini: ${doneCount}/${totalCount}</span>
          </div>
          <h2 class="dash-greeting" style="margin-bottom:4px;">Panduan Santai Kookie Store Hub</h2>
          <p class="dash-meta">
            Bukan buku manual kaku — cukup klik <b>Coba / Buka Langsung</b> di setiap kartu untuk langsung mempraktikkan fiturnya.
          </p>
        </div>

        <div class="guide-hero-search">
          <div class="search-wrap" style="min-width:240px;">
            <i data-lucide="search"></i>
            <input id="guideSearchInp" type="text" value="${esc(guideState.search)}" placeholder="Cari panduan... (mis. QRIS, PIN, Piutang, Jago, Backup)" />
          </div>
          <div class="guide-quick-tags" id="guideQuickTags">
            <button type="button" class="vp-fbtn" data-gtag="QRIS">QRIS</button>
            <button type="button" class="vp-fbtn" data-gtag="PIN">Ganti PIN</button>
            <button type="button" class="vp-fbtn" data-gtag="Piutang">Piutang</button>
            <button type="button" class="vp-fbtn" data-gtag="Jago">3 Kantong</button>
            <button type="button" class="vp-fbtn" data-gtag="Replace">Replace</button>
            <button type="button" class="vp-fbtn" data-gtag="Backup">Backup</button>
          </div>
        </div>
      </div>

      ${!q ? `
        <div class="guide-tabs-bar">
          <div class="subtab-pills" style="flex-wrap:wrap;">
            <button type="button" class="subtab-btn ${guideState.subTab === 'ritual' ? 'active' : ''}" data-g-tab="ritual">
              <i data-lucide="check-square"></i><span>Ritual Harian (${doneCount}/${totalCount})</span>
            </button>
            <button type="button" class="subtab-btn ${guideState.subTab === 'alur' ? 'active' : ''}" data-g-tab="alur">
              <i data-lucide="git-branch"></i><span>6 Alur Kerja Cepat</span>
            </button>
            <button type="button" class="subtab-btn ${guideState.subTab === 'peta' ? 'active' : ''}" data-g-tab="peta">
              <i data-lucide="compass"></i><span>Peta Fitur &amp; Koneksi</span>
            </button>
            <button type="button" class="subtab-btn ${guideState.subTab === 'faq' ? 'active' : ''}" data-g-tab="faq">
              <i data-lucide="help-circle"></i><span>FAQ &amp; Shortcut</span>
            </button>
          </div>
        </div>
      ` : ''}

      <div id="guideContentArea">
        ${contentHtml}
      </div>
    `;

    // Bind events
    container.querySelectorAll('[data-g-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        guideState.subTab = btn.dataset.gTab;
        renderPanduan();
      });
    });

    let tmr;
    const gSearch = document.getElementById('guideSearchInp');
    if (gSearch) {
      gSearch.addEventListener('input', (e) => {
        clearTimeout(tmr);
        const val = e.target.value;
        tmr = setTimeout(() => {
          guideState.search = val;
          KookieApp.preserveFocusRender('guideSearchInp', renderPanduan);
        }, 200);
      });
    }

    const qTags = document.getElementById('guideQuickTags');
    if (qTags) {
      qTags.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-gtag]');
        if (!b) return;
        guideState.search = b.dataset.gtag;
        renderPanduan();
      });
    }

    const btnClr = document.getElementById('btnClearGuideSearch');
    if (btnClr) {
      btnClr.addEventListener('click', () => {
        guideState.search = '';
        renderPanduan();
      });
    }

    const btnResetDaily = document.getElementById('btnResetDailyGuide');
    if (btnResetDaily) {
      btnResetDaily.addEventListener('click', () => {
        saveDailyChecks({});
        if (window.KookieNotif && typeof window.KookieNotif.updateTopbarBadge === 'function') window.KookieNotif.updateTopbarBadge();
        KookieApp.showToast('Checklist ritual hari ini di-reset.');
        renderPanduan();
      });
    }

    // Delegasi checkbox ritual, tombol "Coba Langsung", dan FAQ toggle
    const contentEl = document.getElementById('guideContentArea');
    if (contentEl) {
      contentEl.addEventListener('change', (e) => {
        const chk = e.target.closest('input[data-guide-chk]');
        if (!chk) return;
        const map = loadDailyChecks();
        map[chk.dataset.guideChk] = chk.checked;
        saveDailyChecks(map);
        if (window.KookieNotif && typeof window.KookieNotif.updateTopbarBadge === 'function') window.KookieNotif.updateTopbarBadge();
        const nowDone = allRitualItems.filter(it => Boolean(map[it.id])).length;
        if (chk.checked && nowDone === allRitualItems.length) {
          if (typeof KookieApp.celebratePetals === 'function') KookieApp.celebratePetals();
          KookieApp.showToast('Sugohaesseoyo! Semua ritual harian Kookie Store selesai 100% 🌼');
        }
        renderPanduan();
      });

      contentEl.addEventListener('click', (e) => {
        const faqBtn = e.target.closest('button[data-faq-toggle]');
        if (faqBtn) {
          const id = faqBtn.dataset.faqToggle;
          guideState.openFaq[id] = !guideState.openFaq[id];
          renderPanduan();
          return;
        }
        const actBtn = e.target.closest('button[data-guide-act]');
        if (actBtn) {
          executeGuideAction(actBtn.dataset.guideAct);
        }
      });
    }

    if (window.lucide) lucide.createIcons();
  }

  window.KookieGuide = {
    getDailyRituals: () => DAILY_RITUALS,
    executeAction: executeGuideAction,
    open(subTab = 'ritual') {
      guideState.subTab = subTab;
      guideState.search = '';
      KookieApp.switchTab('panduan');
    }
  };

  KookieApp.registerModule('panduan', renderPanduan);
})();
