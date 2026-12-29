# Panduan Pemeliharaan Master Admin

Ditulis untuk pengelola yang bukan orang IT. Ikuti langkahnya satu per satu.

## 1. Masuk pertama kali

1. Buka Railway → proyek **master-admin** → layanan **master-admin** → tab **Deployments** → *View logs*.
2. Cari baris `Akun master pertama dibuat` — di situ tertulis username dan password awal.
3. Masuk, lalu aplikasi akan meminta mengganti password (minimal 12 karakter).
4. Buka **Akun & Keamanan** → aktifkan **Verifikasi 2 langkah** dengan Google Authenticator / Authy.
   Akun ini memegang semua aplikasi, jadi langkah ini sangat dianjurkan.

## 2. Menyambungkan aplikasi baru

1. Di aplikasi tujuan (misal Auto POK) buka Railway → *Variables* → tambahkan
   `MASTER_API_SECRET` berisi teks acak minimal 32 karakter. Tunggu deploy selesai.
2. Di Master Admin: **Aplikasi → Sambungkan aplikasi**, isi nama, alamat (https://...), dan rahasia yang sama.
3. Tekan *Periksa sambungan*. Bila hijau, simpan.

Rahasia tidak pernah ditampilkan lagi setelah disimpan. Bila lupa, buat rahasia baru di kedua tempat.

## 3. Pekerjaan sehari-hari

| Ingin… | Caranya |
|---|---|
| Menambah satker di satu aplikasi | Aplikasi → pilih aplikasi → *Tambah satker* |
| Menambah satker di semua aplikasi | Beranda → *Satker serentak* |
| Menambah pengguna | Aplikasi → pilih aplikasi → baris satker → *Pengguna* → *Tambah pengguna*. Password sementara (Auto POK) atau tautan undangan (Seemitra) muncul **sekali** — salin dan berikan langsung |
| Reset password pengguna | Panel pengguna → *Reset password* |
| Masuk ke aplikasi sebagai master | Tombol *Buka* (di kartu aplikasi atau di baris satker) |
| Mematikan fitur untuk satker / peran / pengguna tertentu | Aplikasi → pilih aplikasi → tab **Kendali fitur** → sakelar (untuk semua) atau *Atur khusus* |
| Mengatur penarikan Fasih SM untuk Seemitra Lite | Aplikasi → Seemitra Lite → tab **Fasih SM** → isi alamat API & token, susun katalog survei per Kedeputian (RO / kata kunci), *Simpan*. Wilayah tiap satker dikenali otomatis dari kodenya |
| Membuat kode promo, kode akses tim, mengatur program referral, atau menandai cash referral Tempa sudah dikirim | Aplikasi → Tempa → tab **Promo & referral**. Tab muncul bila Tempa sudah versi 2.97.1 ke atas; tekan *Periksa* bila belum tampak |
| Melihat siapa melakukan apa | Menu **Riwayat** (Master Admin) atau tab *Riwayat* di detail aplikasi |

## 4. Bila ada masalah

- **Aplikasi berstatus "Gagal"**: cek apakah aplikasi tujuan sedang berjalan di Railway, dan apakah
  `MASTER_API_SECRET` di kedua tempat sama persis. Pesan "jam tidak cocok" berarti jam server berbeda
  lebih dari 5 menit — jalankan ulang (*Restart*) layanan.
- **Lupa password master**: isi `RESET_ADMIN_PASSWORD` di Variables (minimal 10 karakter), tunggu deploy,
  masuk dengan password itu, ganti password, lalu **hapus** variabel tersebut.
- **Kehilangan HP untuk 2 langkah**: lakukan reset darurat di atas — reset juga mematikan verifikasi 2 langkah.
- **Jangan pernah mengganti `KUNCI_ENKRIPSI`**. Bila terpaksa, semua aplikasi harus disambungkan ulang.

## 5. Untuk pengembang

- Struktur: `server/` (Express + PostgreSQL, TypeScript) dan `web/` (React + Vite).
- Migrasi database ada di `server/src/migrate.ts` — hanya **tambahkan** langkah baru, jangan ubah yang lama.
- Semua komponen input ada di `web/src/components/Masukan.tsx` dan `ui.tsx`; jangan memakai input bawaan browser.
- Sebelum commit: `npm run build` dan `npm test`.
- Protokol aplikasi tersambung (v1) dijelaskan di README. Aplikasi baru cukup menyediakan endpoint
  `/api/master/info`, `/satker`, `/satker/:id/pengguna`, `/pengguna/:id`, `/riwayat`, dan `/sso`.
