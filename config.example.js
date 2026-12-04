// Salin file ini menjadi "config.js" lalu isi dengan data dari
// Supabase -> Project Settings -> API.
// Saat deploy lewat GitHub Actions, config.js dibuat otomatis dari Secrets.
// "anon key" memang aman untuk publik; keamanan data dijaga oleh Row Level Security.
window.APP_CONFIG = {
  SUPABASE_URL: 'https://xxxxxxxxxxxx.supabase.co',
  SUPABASE_ANON_KEY: 'isi-anon-key-anda'
};
