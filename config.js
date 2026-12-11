/**
 * KOOKIE STORE HUB v3.1 — KONFIGURASI KONEKSI OTOMATIS & KEAMANAN CAPTCHA
 *
 * Isi Project URL dan Publishable Key SEKALI SAJA di sini (di GitHub),
 * sehingga layar login di HP & laptop langsung otomatis terhubung tanpa copas lagi!
 *
 * KEAMANAN:
 * - Project URL & Publishable Key (sb_publishable_...) AMAN disimpan di sini
 *   karena seluruh tabel sudah dikunci Row Level Security (RLS) dan Signups dimatikan.
 * - JANGAN PERNAH menaruh Secret Key (sb_secret_...) di file ini.
 */

window.KOOKIE_CONFIG = {
  databases: [
    {
      id: 'kookie-main',
      label: 'Kookie Store (Database Utama)',
      url: 'https://uayrkpvjtqbofwwbiovu.supabase.co/rest/v1/',
      publishableKey: 'sb_publishable_GbwXxol5YvGj4ZxrQe7xFg_YaWzoMio'
    }
    // Jika nanti punya database kedua (mis. testing/cabang), tinggal tambah di sini
    // dan layar login otomatis menampilkan dropdown pilihan database.
  ],

  // OPSIONAL — Proteksi CAPTCHA level server (Cloudflare Turnstile + Supabase Auth):
  // Jika dibiarkan kosong (''), aplikasi otomatis memakai Visual Canvas CAPTCHA bawaan.
  // Jika diisi Site Key dari Cloudflare Turnstile (dan diaktifkan di Supabase Auth),
  // layar login otomatis memakai widget Cloudflare Turnstile yang diverifikasi server.
  turnstileSiteKey: ''
};
