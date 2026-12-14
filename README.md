# Master Admin

Satu pusat kendali untuk seluruh aplikasi web saya — **satu-satunya akun Master** ada di sini; aplikasi yang tersambung
(Auto POK, Seemitra Lite, Tempa) tidak punya akun/konsol master sendiri. Dari sini akun **master** bisa:

- melihat status semua aplikasi yang tersambung dan ringkasan angkanya (statistik per satker, hal yang perlu perhatian);
- menambah, mengubah nama, dan menonaktifkan **satker** di tiap aplikasi — atau menambah satu satker ke semua aplikasi sekaligus (*Satker serentak*);
- menambah pengguna, mengganti peran, mereset password, dan menonaktifkan pengguna per satker;
- membaca riwayat aktivitas, catatan masuk, dan sesi aktif setiap aplikasi (sesi bisa diakhiri);
- mengubah pengaturan aplikasi (formulir dibangun dari skema yang dikirim aplikasi, mis. mode pendaftaran Tempa);
- **kendali fitur**: menyalakan/mematikan fitur di dalam aplikasi untuk semua, per satker, per peran, atau per pengguna (lihat di bawah);
- mengelola kunci integrasi Auto POK dan menyambungkan Seemitra Lite ↔ Auto POK **otomatis** (kunci tidak pernah lewat browser);
- **masuk sekali** (SSO): tombol *Buka* / *Masuk sebagai* langsung membuka SATU akun nyata di aplikasi tujuan (bawaan: admin aktif pertama satker),
  ditandai "via Master Admin" di riwayat aplikasi, tanpa mengganggu sesi pemilik akun.

Tab di halaman aplikasi mengikuti `fitur` yang diumumkan aplikasi di `/api/master/info`
(`statistik`, `riwayat`, `log-masuk`, `sesi`, `pengaturan`, `kendali-fitur`, `pantauan`, `hapus-pengguna`, `integrasi-pok`, `kunci-integrasi`, `sso-pengguna`, `batal-undangan`, `progres`, `rekap-presensi`)
dan `multiSatker` (false = tanpa satker, mis. Tempa). Aplikasi baru cukup mengumumkan fiturnya.

### Rekap presensi (`rekap-presensi`) — Presensi Outsourcing
Tab rekap bulanan per petugas (unduh CSV), harian semua petugas, dan detail per petugas (laporan + foto seluruh badan).
Aplikasi menyediakan `GET /api/master/rekap?bulan=`, `/rekap/harian?tanggal=`, `/rekap/pengguna/:id?bulan=`, dan `/foto/:presensiId/:jenis`
(berkas gambar, bertanda HMAC). Foto diteruskan lewat server Master Admin (`panggilBerkas`), tidak pernah langsung dari aplikasi ke browser.
Saklar **Rekam susulan 2026** ada di tab Kendali fitur aplikasi ini.

### Kendali fitur (`kendali-fitur`)
- `GET /api/master/kendali-fitur` → `{ cakupan: ['satker'|'peran'|'pengguna'], peran: [{kode,nama}], fitur: [{ kode, nama, keterangan, grup, aktif, pengecualian: [{ satkerId?, peran?, penggunaId?, aktif, label? }] }] }`
- `PATCH /api/master/kendali-fitur` `{ kode, aktif, pengecualian }` → simpan satu fitur.
- Penilaian di aplikasi: pengecualian yang **paling khusus** menang (pengguna = 4, satker = 2, peran = 1, dijumlah);
  bila seimbang, *nonaktif* menang; tanpa pengecualian yang cocok berlaku `aktif`. Aplikasi wajib menegakkannya di **server**
  (403 dengan `kode: 'FITUR_NONAKTIF'`) dan menyembunyikan menunya di tampilan.

Dibuat dengan React 19 + TypeScript (Vite, Tailwind v4, motion) di sisi tampilan dan Express 5 + PostgreSQL di sisi server.

## Cara kerjanya (singkat)

```
 [Master Admin] --(permintaan bertanda HMAC-SHA256)--> [Auto POK]     /api/master/*
                \--------------------------------------> [Seemitra Lite] /api/master/*
```

Setiap aplikasi punya variabel `MASTER_API_SECRET`. Nilai yang sama disimpan di Master Admin
(dienkripsi AES-256-GCM dengan `KUNCI_ENKRIPSI`). Setiap permintaan ditandatangani, berlaku 5 menit,
dan nonce-nya hanya bisa dipakai sekali — jadi tidak bisa diputar ulang.

SSO: Master Admin meminta token sekali pakai (berlaku 60 detik, `{satkerId, penggunaId?}`) ke aplikasi, lalu membuka
`https://aplikasi/api/sso/<token>` di tab baru. Aplikasi membuat sesi untuk akun itu (ditandai `lewat` = nama pengelola) dan menghapus token.

## Variabel (Railway → Variables)

| Nama | Wajib | Keterangan |
|---|---|---|
| `DATABASE_URL` | ya | Dari layanan PostgreSQL Railway: `${{Postgres.DATABASE_URL}}` |
| `NODE_ENV` | ya | `production` |
| `KUNCI_ENKRIPSI` | ya | 64 karakter hex. **Jangan diganti** setelah aplikasi tersambung — rahasia yang tersimpan tidak bisa dibuka lagi |
| `ADMIN_USERNAME` | tidak | Username akun master pertama (bawaan `master`) |
| `ADMIN_PASSWORD` | tidak | Kosongkan → password acak ditulis di log saat pertama jalan |
| `RESET_ADMIN_PASSWORD` | tidak | Isi sementara untuk reset darurat password master, lalu hapus |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | tidak | Cloudflare Turnstile. Kosong → CAPTCHA gambar bawaan |
| `SESSION_IDLE_MINUTES` | tidak | Bawaan 20 menit |
| `SESSION_MAX_HOURS` | tidak | Bawaan 8 jam |

Di setiap aplikasi yang ingin dikendalikan, isi `MASTER_API_SECRET` (minimal 32 karakter acak)
dan — untuk Auto POK — `PUBLIC_URL` bila domainnya bukan domain Railway bawaan.

## Menjalankan di komputer sendiri

```bash
npm run pasang
DATABASE_URL=postgres://... npm run dev:server   # terminal 1
npm run dev:web                                  # terminal 2 → http://localhost:5173
npm test                                         # uji API (butuh DATABASE_URL ke database uji)
```

Panduan perawatan untuk non-IT: [PANDUAN-PEMELIHARAAN.md](PANDUAN-PEMELIHARAAN.md).

---
© 2026 Bill Van Ricardo Zalukhu · github.com/bills1912

## Versi
Nomor versi ada di `package.json` (akar repo) → tampil sebagai chip di menu samping & kaki halaman. Naikkan juga di `web/package.json` dan `server/package.json` agar seragam. Versi setiap aplikasi yang tersambung dibaca dari `/api/master/info` (`versi`, `komit` = 7 karakter `RAILWAY_GIT_COMMIT_SHA`) dan tampil sebagai chip; versi yang berubah sejak terakhir dilihat diberi tanda "Baru".

## Perangkat tepercaya (verifikasi 2 langkah)
Saat memasukkan kode 2 langkah, centang **Percayai perangkat ini**. Login berikutnya dari peramban yang sama cukup password + CAPTCHA.
- Disimpan sebagai cookie acak `ma_perangkat` (httpOnly, SameSite=Strict, path `/api/auth`); server hanya menyimpan hash-nya (tabel `perangkat_tepercaya`).
- Berlaku 90 hari sejak terakhir dipakai; nama peramban + OS harus sama (cookie yang dibawa ke perangkat lain tetap diminta kode); maksimal 10 perangkat per akun.
- Dihapus otomatis saat password diganti/di-reset, akun dinonaktifkan, atau 2 langkah dimatikan. Daftar & hapus manual: Akun & Keamanan → Verifikasi 2 langkah → Perangkat tepercaya.
