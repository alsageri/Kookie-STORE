/**
 * KOOKIE STORE HUB - CORE ENGINE (Tahap 3)
 * Mengelola Autentikasi Token, Koneksi API Google Apps Script, Mode Privasi, dan Navigasi.
 */

const STORAGE_KEYS = {
  API_URL: 'kookie_api_url',
  TOKEN: 'kookie_auth_token',
  USER: 'kookie_auth_user',
  PRIVACY: 'kookie_privacy_mode'
};

const TAB_TITLES = {
  dashboard: 'Dashboard & Kas',
  transaksi: 'Buku Transaksi',
  akun: 'Monitor Akun & Slot',
  pelanggan: 'Direktori Pelanggan',
  pengaturan: 'Pengaturan Sistem'
};

// Objek global yang nanti dipakai modul Tahap 4–7
window.KookieApp = {
  state: {
    activeTab: 'dashboard',
    user: '',
    settings: null
  },
  modules: {},

  registerModule(tabName, handlerFn) {
    this.modules[tabName] = handlerFn;
  },

  getApiUrl() {
    return (localStorage.getItem(STORAGE_KEYS.API_URL) || '').trim();
  },

  getToken() {
    return localStorage.getItem(STORAGE_KEYS.TOKEN) || '';
  },

  /**
   * Pemanggil API utama ke Google Apps Script (text/plain agar bebas blokir CORS)
   */
  async apiCall(action, data = {}, options = {}) {
    const apiUrl = options.overrideUrl || this.getApiUrl();
    if (!apiUrl) throw new Error('URL API belum diatur.');

    const payload = {
      action,
      token: options.skipAuth ? '' : this.getToken(),
      data
    };

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow'
    });

    if (!response.ok) {
      throw new Error('Server mengembalikan status HTTP ' + response.status);
    }

    const result = await response.json();

    if (!result.ok && result.code === 'UNAUTHORIZED' && !options.skipAuth) {
      this.logout('Sesi login telah habis. Silakan masuk kembali.');
      throw new Error(result.message || 'Sesi berakhir');
    }

    return result;
  },

  formatRupiah(num) {
    const val = Number(num) || 0;
    const prefix = val < 0 ? '-Rp ' : 'Rp ';
    return prefix + Math.abs(Math.round(val)).toLocaleString('id-ID');
  },

  escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
  },

  showToast(message) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.add('hidden'), 3000);
  },

  switchTab(tabName) {
    this.state.activeTab = tabName;

    document.querySelectorAll('.view-section').forEach(sec => {
      sec.classList.toggle('active', sec.id === 'view-' + tabName);
    });
    document.querySelectorAll('.nav-item, .bnav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });

    const titleEl = document.getElementById('pageTitle');
    if (titleEl) titleEl.textContent = TAB_TITLES[tabName] || 'Kookie Store';

    // Jalankan modul jika sudah terdaftar pada Tahap 4–7
    if (typeof this.modules[tabName] === 'function') {
      this.modules[tabName]();
    }
  },

  logout(reason) {
    localStorage.removeItem(STORAGE_KEYS.TOKEN);
    localStorage.removeItem(STORAGE_KEYS.USER);
    this.state.user = '';
    document.getElementById('appView').classList.add('hidden');
    document.getElementById('loginView').classList.remove('hidden');
    if (reason) showLoginAlert(reason);
  }
};

// ==================== INISIALISASI HALAMAN ====================

document.addEventListener('DOMContentLoaded', () => {
  lucide.createIcons();
  initPrivacyMode();
  bindEvents();
  bootstrapSession();
});

function bindEvents() {
  // Isi ulang URL API jika pernah tersimpan di browser ini
  const savedUrl = KookieApp.getApiUrl();
  if (savedUrl) {
    document.getElementById('apiUrlInput').value = savedUrl;
  }

  // Toggle tampilkan/sembunyikan password
  document.getElementById('btnTogglePass').addEventListener('click', () => {
    const inp = document.getElementById('passwordInput');
    const isPass = inp.type === 'password';
    inp.type = isPass ? 'text' : 'password';
  });

  // Tombol Tes Koneksi API
  document.getElementById('btnTestPing').addEventListener('click', handleTestPing);

  // Submit Form Login
  document.getElementById('loginForm').addEventListener('submit', handleLoginSubmit);

  // Navigasi Sidebar & Bottom Nav
  document.querySelectorAll('.nav-item, .bnav-item').forEach(btn => {
    btn.addEventListener('click', () => KookieApp.switchTab(btn.dataset.tab));
  });

  // Tombol Sensor Saldo (Mode Privasi)
  document.getElementById('btnPrivacy').addEventListener('click', togglePrivacyMode);

  // Tombol Sinkron/Refresh
  document.getElementById('btnRefresh').addEventListener('click', async () => {
    KookieApp.showToast('Menyinkronkan data...');
    await loadStage3Diagnostic();
    if (typeof KookieApp.modules[KookieApp.state.activeTab] === 'function') {
      KookieApp.modules[KookieApp.state.activeTab](true);
    }
    KookieApp.showToast('Data berhasil diperbarui.');
  });

  // Tombol Logout
  document.getElementById('btnLogoutDesktop').addEventListener('click', () => KookieApp.logout());
  document.getElementById('btnLogoutMobile').addEventListener('click', () => KookieApp.logout());
}

// ==================== ALUR LOGIN & SESI ====================

async function bootstrapSession() {
  const token = KookieApp.getToken();
  const apiUrl = KookieApp.getApiUrl();

  if (!token || !apiUrl) {
    document.getElementById('loginView').classList.remove('hidden');
    document.getElementById('appView').classList.add('hidden');
    return;
  }

  try {
    const res = await KookieApp.apiCall('verifySession');
    if (res.ok) {
      enterApp(res.user || localStorage.getItem(STORAGE_KEYS.USER) || 'Admin');
    } else {
      KookieApp.logout();
    }
  } catch (err) {
    KookieApp.logout('Tidak dapat memverifikasi sesi. Periksa koneksi internet Anda.');
  }
}

async function handleTestPing() {
  const url = document.getElementById('apiUrlInput').value.trim();
  const hint = document.getElementById('pingStatus');
  if (!url) {
    hint.textContent = 'Tempel URL Web App (/exec) terlebih dahulu.';
    hint.className = 'field-hint err';
    return;
  }

  hint.textContent = 'Menghubungi server Google Apps Script...';
  hint.className = 'field-hint';

  try {
    const res = await KookieApp.apiCall('ping', {}, { overrideUrl: url, skipAuth: true });
    if (res.ok) {
      localStorage.setItem(STORAGE_KEYS.API_URL, url);
      hint.textContent = 'Berhasil! Kookie Store API berstatus ONLINE.';
      hint.className = 'field-hint ok';
    } else {
      hint.textContent = 'Respon tidak valid dari API.';
      hint.className = 'field-hint err';
    }
  } catch (err) {
    hint.textContent = 'Gagal terhubung. Pastikan URL berakhiran /exec dan akses di-set "Siapa saja".';
    hint.className = 'field-hint err';
  }
}

async function handleLoginSubmit(e) {
  e.preventDefault();
  hideLoginAlert();

  const apiUrl = document.getElementById('apiUrlInput').value.trim();
  const username = document.getElementById('usernameInput').value.trim();
  const password = document.getElementById('passwordInput').value.trim();
  const btn = document.getElementById('btnLoginSubmit');

  btn.disabled = true;
  btn.innerHTML = '<span>Memverifikasi...</span>';

  try {
    const res = await KookieApp.apiCall('login', { username, password }, { overrideUrl: apiUrl, skipAuth: true });
    if (!res.ok) {
      showLoginAlert(res.message || 'Login gagal. Periksa kembali username dan password.');
      return;
    }

    localStorage.setItem(STORAGE_KEYS.API_URL, apiUrl);
    localStorage.setItem(STORAGE_KEYS.TOKEN, res.token);
    localStorage.setItem(STORAGE_KEYS.USER, res.user);
    document.getElementById('passwordInput').value = '';

    enterApp(res.user);
    KookieApp.showToast('Login berhasil! Selamat datang, ' + res.user);
  } catch (err) {
    showLoginAlert('Gagal terhubung ke API: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<span>Masuk ke Dashboard</span><i data-lucide="arrow-right"></i>';
    lucide.createIcons();
  }
}

async function enterApp(username) {
  KookieApp.state.user = username;
  document.getElementById('loginView').classList.add('hidden');
  document.getElementById('appView').classList.remove('hidden');

  document.getElementById('sidebarUsername').textContent = username;
  document.getElementById('welcomeUser').textContent = username;
  document.getElementById('userAvatar').textContent = username.charAt(0).toUpperCase();

  lucide.createIcons();
  await loadStage3Diagnostic();
}

/**
 * Uji baca data nyata dari tab PENGATURAN untuk memastikan koneksi penuh aktif
 */
async function loadStage3Diagnostic() {
  try {
    const res = await KookieApp.apiCall('getSettings');
    if (!res.ok || !res.data) return;

    const s = res.data;
    KookieApp.state.settings = s;

    const bcaTotal = s.parameter.Total_Wajib_Mengendap_BCA
      ? s.parameter.Total_Wajib_Mengendap_BCA.nilai
      : 0;
    const saldoIbu = s.parameter.Saldo_Awal_Ibu_Intan
      ? s.parameter.Saldo_Awal_Ibu_Intan.nilai
      : 0;

    const elBca = document.getElementById('diagTitipanBca');
    const elProd = document.getElementById('diagProdukCount');
    const elRek = document.getElementById('diagRekeningCount');
    const elRekList = document.getElementById('diagRekeningList');
    const elIbu = document.getElementById('diagSaldoIbu');

    if (elBca) elBca.textContent = KookieApp.formatRupiah(bcaTotal);
    if (elProd) elProd.textContent = (s.dropdowns.produk || []).length + ' Produk';
    if (elRek) elRek.textContent = (s.saldoAwal || []).length + ' Rekening';
    if (elRekList) elRekList.textContent = (s.saldoAwal || []).map(r => r.rekening).join(', ');
    if (elIbu) elIbu.textContent = KookieApp.formatRupiah(saldoIbu);
  } catch (err) {
    KookieApp.showToast('Gagal mengambil pengaturan: ' + err.message);
  }
}

// ==================== MODE PRIVASI (SENSOR SALDO) ====================

function initPrivacyMode() {
  const isOn = localStorage.getItem(STORAGE_KEYS.PRIVACY) === '1';
  applyPrivacyUI(isOn);
}

function togglePrivacyMode() {
  const nextState = !document.body.classList.contains('privacy-on');
  localStorage.setItem(STORAGE_KEYS.PRIVACY, nextState ? '1' : '0');
  applyPrivacyUI(nextState);
  KookieApp.showToast(nextState ? 'Mode Privasi aktif (angka disensor)' : 'Mode Privasi dimatikan');
}

function applyPrivacyUI(isOn) {
  document.body.classList.toggle('privacy-on', isOn);
  const btn = document.getElementById('btnPrivacy');
  const label = document.getElementById('privacyLabel');
  if (!btn || !label) return;

  btn.classList.toggle('privacy-active', isOn);
  label.textContent = isOn ? 'Privasi: On' : 'Privasi: Off';
  const icon = document.getElementById('privacyIcon');
  if (icon) {
    icon.setAttribute('data-lucide', isOn ? 'eye-off' : 'eye');
    lucide.createIcons();
  }
}

function showLoginAlert(msg) {
  const el = document.getElementById('loginAlert');
  el.textContent = msg;
  el.classList.remove('hidden');
}

function hideLoginAlert() {
  document.getElementById('loginAlert').classList.add('hidden');
}
