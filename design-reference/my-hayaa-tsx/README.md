# My-HAYAA — paket komponen TSX

Hasil ekstraksi prototipe HTML “Cahaya Mihrab” menjadi komponen React/Next.js. Ini **lapisan presentasi dengan data contoh**, bukan pengganti backend atau autentikasi project. Tidak ada koneksi Prisma/Supabase di paket ini.

## Isi
- `components/`: halaman Login, AdminDashboard, MasterData, Asrama, Pembinaan, Mutamayyizun, Ekstra, Portfolio, Kalender, RekapAdmin; Sidebar, Topbar, Hero; MobileReference dan AdminDashboardDark.
- `styles/hayaa.css`: token, utility, ikon SVG mask, komponen dan adaptasi responsif dasar.
- `public/hayaa-assets/`: font dari sumber. Lisensi di FONT-LICENSES.txt.

## Memasukkan ke project
1. Salin `components/` ke `src/components/hayaa/` (atau `components/hayaa/` sesuai struktur).
2. Salin `styles/hayaa.css` ke `src/styles/hayaa.css` dan `public/hayaa-assets/` ke `public/hayaa-assets/`.
3. Impor CSS sekali di root `app/layout.tsx`: `import "../styles/hayaa.css";` (sesuaikan path). Periksa konflik token global dengan globals.css; CSS ini menggunakan :root, .dark, dan utility global.
4. Untuk uji tampilan, gunakan `import { AdminDashboard } from "@/components/hayaa/AdminDashboard";` lalu `return <AdminDashboard />;` di halaman admin sementara. Jangan timpa logika server yang sudah berjalan.

## Integrasi backend
Halaman hasil ekstraksi masih memuat shell Sidebar/Topbar sendiri. Bila layout portal sudah memiliki shell, pindahkan hanya isi `<main>` dari komponen halaman ke page terkait; jangan render shell dua kali. Hubungkan angka, tabel, dan aktivitas contoh ke hasil query server yang sudah ada melalui props bertipe. Pertahankan auth, pemeriksaan role, dan akses data yang sudah ada. Sidebar adalah contoh menu admin; ganti daftar menu dengan konfigurasi role dari project. Link mengikuti rute contoh dan perlu dicocokkan dengan rute aktual.

Topbar memiliki toggle tema lokal. Tombol login, pencarian, notifikasi, logout, filter, dan aksi lain dari prototipe belum terhubung ke backend; sambungkan ke handler yang sudah ada. MobileReference adalah papan referensi empat layar, bukan halaman produksi. AdminDashboardDark adalah pratinjau tema gelap; untuk produksi gunakan kelas dark pada elemen html.

Validasi di project: `npx tsc --noEmit` dan `npm run build`. Paket ini tidak menyertakan konfigurasi atau dependensi project, sehingga integrasi dan build aplikasi penuh belum diuji.
