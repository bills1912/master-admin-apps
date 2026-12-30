import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { pool, one } from './db.js';
import { config } from './config.js';

const SQL = `
CREATE TABLE IF NOT EXISTS akun (
  id SERIAL PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  nama TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  wajib_ganti_password BOOLEAN NOT NULL DEFAULT TRUE,
  aktif BOOLEAN NOT NULL DEFAULT TRUE,
  gagal_login INT NOT NULL DEFAULT 0,
  terkunci_sampai TIMESTAMPTZ,
  totp_rahasia TEXT,
  totp_aktif BOOLEAN NOT NULL DEFAULT FALSE,
  login_terakhir TIMESTAMPTZ,
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sesi (
  id_hash TEXT PRIMARY KEY,
  akun_id INT NOT NULL REFERENCES akun(id) ON DELETE CASCADE,
  csrf TEXT NOT NULL,
  ip TEXT, user_agent TEXT,
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now(),
  aktif_terakhir TIMESTAMPTZ NOT NULL DEFAULT now(),
  kedaluwarsa TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS sesi_akun_idx ON sesi(akun_id);
CREATE TABLE IF NOT EXISTS aplikasi (
  id SERIAL PRIMARY KEY,
  nama TEXT NOT NULL,
  url TEXT UNIQUE NOT NULL,
  rahasia TEXT NOT NULL,           -- terenkripsi AES-GCM
  sidik TEXT NOT NULL,             -- 8 karakter sidik rahasia (untuk ditampilkan)
  warna TEXT NOT NULL DEFAULT '#22473a',
  urutan INT NOT NULL DEFAULT 0,
  aktif BOOLEAN NOT NULL DEFAULT TRUE,
  info JSONB,                      -- jawaban /api/master/info terakhir
  status TEXT NOT NULL DEFAULT 'belum',   -- ok | galat | belum
  pesan_status TEXT,
  dicek_pada TIMESTAMPTZ,
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS pengaturan (
  kunci TEXT PRIMARY KEY,
  nilai JSONB NOT NULL
);
CREATE TABLE IF NOT EXISTS riwayat (
  id BIGSERIAL PRIMARY KEY,
  waktu TIMESTAMPTZ NOT NULL DEFAULT now(),
  akun_id INT REFERENCES akun(id) ON DELETE SET NULL,
  username TEXT,
  aksi TEXT NOT NULL,
  aplikasi TEXT,
  detail JSONB,
  ip TEXT
);
CREATE INDEX IF NOT EXISTS riwayat_waktu_idx ON riwayat(waktu DESC);
-- Perangkat tepercaya: setelah kode 2 langkah benar & "percayai perangkat ini" dicentang,
-- login berikutnya dari peramban yang sama cukup password + CAPTCHA. Hanya hash token yang disimpan.
CREATE TABLE IF NOT EXISTS perangkat_tepercaya (
  id SERIAL PRIMARY KEY,
  akun_id INT NOT NULL REFERENCES akun(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  nama TEXT NOT NULL,
  ip TEXT,
  dibuat TIMESTAMPTZ NOT NULL DEFAULT now(),
  dipakai_terakhir TIMESTAMPTZ NOT NULL DEFAULT now(),
  kedaluwarsa TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS perangkat_akun_idx ON perangkat_tepercaya(akun_id);
CREATE TABLE IF NOT EXISTS uji_beban (
  id SERIAL PRIMARY KEY,
  aplikasi_id INT NOT NULL REFERENCES aplikasi(id) ON DELETE CASCADE,
  waktu TIMESTAMPTZ NOT NULL DEFAULT now(),
  tahap JSONB NOT NULL,
  henti TEXT,
  oleh TEXT
);
`;

export async function migrate() {
  await pool.query(SQL);
  const ada = await one<{ n: number }>('SELECT count(*)::int n FROM akun');
  if (!ada || ada.n === 0) {
    let pw = config.adminPassword; let acak = false;
    if (!pw) { pw = crypto.randomBytes(12).toString('base64url'); acak = true; }
    await pool.query(`INSERT INTO akun (username, nama, password_hash) VALUES ($1, 'Master', $2)`, [config.adminUsername, await bcrypt.hash(pw, 12)]);
    console.log(`[master-admin] Akun master pertama dibuat: "${config.adminUsername}".` + (acak ? ` Password sementara: ${pw}  (segera ganti setelah login)` : ' Password dari ADMIN_PASSWORD.'));
  }
  await resetDarurat();
}

async function resetDarurat() {
  const pw = config.resetAdminPassword;
  if (!pw) return;
  if (pw.length < 10) { console.log('[master-admin] RESET_ADMIN_PASSWORD diabaikan: minimal 10 karakter.'); return; }
  const sidik = crypto.createHash('sha256').update('reset:' + pw).digest('hex');
  const lalu = await one<{ nilai: string }>(`SELECT nilai FROM pengaturan WHERE kunci = 'reset_terakhir'`);
  if (lalu?.nilai === sidik) { console.log('[master-admin] RESET_ADMIN_PASSWORD sudah diterapkan. Hapus variabel ini.'); return; }
  const u = await one<{ id: number }>('SELECT id FROM akun WHERE username = $1', [config.adminUsername]) ?? await one<{ id: number }>('SELECT id FROM akun ORDER BY id LIMIT 1');
  if (!u) return;
  await pool.query(`UPDATE akun SET password_hash = $2, wajib_ganti_password = TRUE, aktif = TRUE, gagal_login = 0, terkunci_sampai = NULL, totp_aktif = FALSE, totp_rahasia = NULL WHERE id = $1`,
    [u.id, await bcrypt.hash(pw, 12)]);
  await pool.query('DELETE FROM sesi WHERE akun_id = $1', [u.id]);
  await pool.query(`INSERT INTO pengaturan (kunci, nilai) VALUES ('reset_terakhir', $1) ON CONFLICT (kunci) DO UPDATE SET nilai = EXCLUDED.nilai`, [JSON.stringify(sidik)]);
  await pool.query(`INSERT INTO riwayat (akun_id, username, aksi) VALUES ($1, 'sistem', 'reset_darurat')`, [u.id]);
  console.log('[master-admin] Password akun master direset lewat RESET_ADMIN_PASSWORD. Masuk, ganti password, lalu HAPUS variabel ini.');
}
