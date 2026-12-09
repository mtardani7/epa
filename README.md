# Employee Performance Assessment (EPA)

Aplikasi awal EPA dengan Next.js (frontend), Laravel (API backend), dan PostgreSQL. Kredensial dan URL server sengaja berupa contoh dan perlu diisi sendiri. Konfigurasi Docker production mengikuti pola reverse proxy di proyek Maintenance.

## Struktur

- `frontend/` — Next.js App Router, dashboard CRUD tes dan pertanyaan.
- `backend/` — Laravel API, migrasi PostgreSQL, dan penyimpanan media lokal.
- `docker-compose.production.yml` — stack Docker production di balik reverse proxy, mengikuti pola aplikasi Maintenance.
- `proxy/` — contoh aturan routing `/epa` untuk Nginx atau Apache pada reverse proxy server.

## Menjalankan backend

```bash
cd backend
cp .env.example .env
composer install
php artisan key:generate
# Isi DB_HOST, DB_PORT, DB_DATABASE, DB_USERNAME, DB_PASSWORD di .env
php artisan migrate
php artisan serve
```

API berjalan di `http://127.0.0.1:8000/api`. Untuk pengembangan lokal, buka frontend dan API memakai host `localhost` yang sama supaya cookie SameSite dapat dikirim. Media tersimpan di `storage/app/public`; jalankan `php artisan storage:link` untuk URL publik lokal.

Setelah migrasi, buat akun admin pertama secara interaktif:

```bash
php artisan epa:create-admin admin@perusahaan.com "Admin EPA"
```

Admin kemudian dapat membuat akun karyawan dari menu **Employees**.

## Menjalankan frontend

```bash
cd frontend
cp .env.local.example .env.local
npm install
npm run dev
```

Buka `http://localhost:3000`. Isi `NEXT_PUBLIC_API_URL` dengan URL API (tanpa `/api`, default `http://127.0.0.1:8000`).

## Menjalankan dengan Docker di server

1. Siapkan `backend/.env` dari `.env.example`, lalu isi kredensial dan host PostgreSQL. Atur `APP_ENV=production`, `APP_DEBUG=false`, dan `APP_URL` ke URL publik aplikasi. Untuk database pada network server yang sama, `DB_HOST` biasanya nama container PostgreSQL (misalnya `qa-postgres`).
2. Pastikan Docker networks yang digunakan server tersedia: `qa-system-network` untuk akses PostgreSQL dan `rapidplast-network` untuk reverse proxy. Sesuaikan deklarasi network di Compose bila nama pada server berbeda.
3. Terapkan aturan dari `proxy/epa-nginx.conf` atau `proxy/epa-apache.conf` pada reverse proxy server agar path `/epa` menuju frontend, `/epa/api/` menuju API, dan `/epa/storage/` menuju media backend.
4. Jalankan `docker compose -f docker-compose.production.yml up -d --build` dari direktori proyek.

Setelah service dan migrasi siap, buat admin pertama. Perintah akan meminta kata sandi secara interaktif dan tidak menaruhnya di source code:

```bash
docker compose -f docker-compose.production.yml exec epa-backend php artisan epa:create-admin admin@perusahaan.com "Admin EPA"
```

Port frontend/backend dapat diganti melalui `EPA_FRONTEND_PORT` dan `EPA_BACKEND_PORT`. Build memasang frontend pada subpath `/epa` dan mengarahkan request browser ke `/epa/api`. Compose menunggu database siap, menjalankan migrasi, lalu menghidupkan frontend. Perintah start/build di atas dijalankan oleh Anda saat siap.

Autentikasi memakai token acak 256-bit dalam cookie `HttpOnly`, `SameSite=Strict`, dan `Secure` otomatis di production. Permintaan perubahan data juga memeriksa origin frontend; atur `FRONTEND_URL` atau `EPA_COOKIE_ALLOWED_ORIGINS` bila frontend/API lokal memakai origin berbeda. Token tidak disimpan di localStorage; PostgreSQL hanya menyimpan hash token. Migrasi mempertahankan foreign key dan menambah indeks pencarian percobaan terbaru, pilihan pertanyaan, dan masa kedaluwarsa token.

## Catatan versi awal

- CRUD tes: tambah, lihat, ubah, hapus.
- Batas durasi opsional per tes: admin dapat mengatur waktu dalam menit atau jam (maksimal 24 jam). Hitung mundur dimulai saat percobaan dimulai; batas waktu ditegakkan oleh server dan jawaban yang telah diisi dikirim saat waktu habis. Perubahan durasi berlaku untuk percobaan berikutnya.
- CRUD pertanyaan per tes: teks pertanyaan, jawaban, dan satu media opsional (gambar/video).
- Pilihan ganda dapat berisi 2–20 opsi yang bisa ditambah, diedit, dihapus, dan diurutkan; satu opsi ditandai sebagai jawaban benar. Mode jawaban teks tetap tersedia.
- Admin mengaktifkan atau menonaktifkan tes setelah pertanyaan selesai. Karyawan hanya melihat tes yang aktif, mengerjakannya, lalu melihat skor dan ulasan jawaban.
- Admin dapat me-reset jawaban dari halaman Reset Jawaban. Reset menghapus seluruh jawaban dan hasil terdahulu untuk karyawan dan tes tersebut, lalu membuat satu percobaan baru; halaman menampilkan percobaan terbaru agar daftar tidak menumpuk. Karyawan tidak dapat mengulang sendiri.
- Halaman Hasil Tes menampilkan skor akhir dan jumlah jawaban benar/salah untuk percobaan terakhir karyawan.
- Setiap tes bernilai maksimal 100 poin. Poin pertanyaan dibagi rata dan dihitung ulang saat admin menambah atau menghapus pertanyaan; contoh lima pertanyaan memberi 20 poin per soal. Bila pembagian tidak bulat, sisa poin dibagikan berurutan agar total tetap 100.
- Konten pertanyaan boleh diubah kapan saja. Percobaan yang masih berjalan disinkronkan ke pertanyaan terbaru, sedangkan percobaan yang sudah dikirim mempertahankan snapshot pertanyaan, pilihan, bobot nilai, dan media agar jawaban serta hasil sebelumnya tetap konsisten. Contoh soal awal dapat memakai `1 + 1 = 2`.
- Role, akun, tes, pertanyaan, pilihan, percobaan, dan jawaban disimpan pada tabel relasional dengan foreign key, indeks untuk relasi dan urutan daftar, serta unique constraint pada jawaban percobaan dan pilihan benar.
- Login memakai role admin dan karyawan. Token API disimpan dalam bentuk hash dan memiliki masa berlaku yang dapat diatur.
- Isi kredensial database di `backend/.env`; perubahan berikutnya dapat dibangun ulang dengan perintah Docker Compose di atas.
