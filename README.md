# DT COMMAND CENTER

DT COMMAND CENTER adalah dashboard terpadu untuk mengelola aktivitas personal dan bisnis. Repository tetap bernama `dt-money-goals`; **DT MONEY GOALS** menjadi modul manajemen keuangan di dalam Command Center.

## Modul yang tersedia

- **Command Center** — ringkasan aktivitas dan indikator keuangan.
- **DT MONEY GOALS** — transaksi pemasukan/pengeluaran, target keuangan, workspace personal/bisnis, dan laporan.
- **Property CRM** — pengelolaan prospek, status pipeline, follow-up, dan catatan percakapan.
- **Website Manager** — pengelolaan data website dan operasional klien.
- **Account Center** — profil, keamanan akun, dan logout.

## Teknologi

- React 18, TypeScript, dan Vite
- Supabase Auth dan database
- Recharts untuk visualisasi data
- Framer Motion untuk animasi antarmuka
- Lucide React untuk ikon
- Progressive Web App (PWA) dengan service worker

## Menjalankan proyek

1. Gunakan Node.js 20 atau lebih baru.
2. Jalankan `npm install`.
3. Buat environment variables berikut pada lingkungan lokal atau Vercel:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Jalankan `npm run dev` untuk pengembangan.
5. Jalankan `npm run build` untuk memeriksa TypeScript dan menghasilkan build produksi.

## Data dan keamanan

Aplikasi menggunakan Supabase untuk autentikasi dan akses data. Pastikan Row Level Security (RLS) aktif dan policy setiap tabel membatasi data sesuai pemilik akun. Jangan pernah memasukkan service-role key atau secret server ke variabel yang diawali `VITE_` atau ke kode frontend.

Perubahan ini tidak mengubah skema database Supabase. Nama tabel dan kolom yang digunakan aplikasi harus tetap sesuai dengan skema yang sudah berjalan.

## Deployment

Repository dapat dihubungkan ke Vercel. Gunakan perintah build `npm run build` dan output directory `dist`. Setelah perubahan di-merge atau dipush ke branch produksi yang terhubung, Vercel akan menjalankan deployment sesuai konfigurasi proyek.
