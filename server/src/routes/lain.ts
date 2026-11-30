import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { z } from 'zod';
import { one, q } from '../db.js';
import { catat } from '../lib/auth.js';

/* ================= Akun Master Admin ================= */
export const rAkun = Router();
const sandiSementara = () => {
  const huruf = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
  let s = ''; for (let i = 0; i < 10; i++) s += huruf[crypto.randomInt(huruf.length)];
  return s + crypto.randomInt(10, 99) + '!';
};

rAkun.get('/', async (_req, res) => {
  res.json(await q(`SELECT id, username, nama, aktif, totp_aktif AS "totpAktif", login_terakhir AS "loginTerakhir", dibuat_pada AS "dibuatPada",
    (terkunci_sampai > now()) AS terkunci FROM akun ORDER BY id`));
});

rAkun.post('/', async (req, res) => {
  const p = z.object({
    username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,30}$/, 'Username 3–30 karakter: huruf kecil, angka, titik, strip.'),
    nama: z.string().trim().min(2).max(100),
  }).strict().safeParse(req.body);
  if (!p.success) return res.status(400).json({ pesan: p.error.issues[0]?.message || 'Data tidak valid.' });
  if (await one('SELECT 1 FROM akun WHERE username = $1', [p.data.username])) return res.status(409).json({ pesan: 'Username sudah dipakai.' });
  const pw = sandiSementara();
  const u = await one<{ id: number }>('INSERT INTO akun (username, nama, password_hash) VALUES ($1,$2,$3) RETURNING id', [p.data.username, p.data.nama, await bcrypt.hash(pw, 12)]);
  await catat(req, 'tambah_akun_master', null, { username: p.data.username });
  res.json({ id: u!.id, passwordSementara: pw });
});

rAkun.patch('/:id', async (req, res) => {
  const id = z.coerce.number().int().positive().safeParse(req.params.id);
  const p = z.object({ aktif: z.boolean().optional(), resetPassword: z.boolean().optional(), bukaKunci: z.boolean().optional(), matikan2fa: z.boolean().optional() }).strict().safeParse(req.body);
  if (!id.success || !p.success) return res.status(400).json({ pesan: 'Data tidak valid.' });
  if (id.data === req.akun!.id && (p.data.aktif === false || p.data.resetPassword)) return res.status(400).json({ pesan: 'Gunakan menu Ganti password untuk akun sendiri; akun sendiri tidak bisa dinonaktifkan.' });
  const u = await one<any>('SELECT * FROM akun WHERE id = $1', [id.data]);
  if (!u) return res.status(404).json({ pesan: 'Akun tidak ditemukan.' });
  if (p.data.aktif === false) {
    const n = await one<{ n: number }>('SELECT count(*)::int n FROM akun WHERE aktif AND id <> $1', [u.id]);
    if (!n?.n) return res.status(400).json({ pesan: 'Harus ada minimal satu akun master aktif.' });
  }
  const pw = p.data.resetPassword ? sandiSementara() : null;
  await q(`UPDATE akun SET aktif = COALESCE($2, aktif), password_hash = COALESCE($3, password_hash),
      wajib_ganti_password = CASE WHEN $3::text IS NOT NULL THEN TRUE ELSE wajib_ganti_password END,
      gagal_login = CASE WHEN $4 THEN 0 ELSE gagal_login END, terkunci_sampai = CASE WHEN $4 THEN NULL ELSE terkunci_sampai END,
      totp_aktif = CASE WHEN $5 THEN FALSE ELSE totp_aktif END, totp_rahasia = CASE WHEN $5 THEN NULL ELSE totp_rahasia END WHERE id = $1`,
    [u.id, p.data.aktif ?? null, pw ? await bcrypt.hash(pw, 12) : null, Boolean(p.data.bukaKunci || pw), Boolean(p.data.matikan2fa)]);
  if (pw || p.data.aktif === false || p.data.matikan2fa) await q('DELETE FROM sesi WHERE akun_id = $1', [u.id]);
  // reset password / nonaktif / matikan 2 langkah → perangkat tepercaya akun itu harus verifikasi ulang
  if (pw || p.data.aktif === false || p.data.matikan2fa) await q('DELETE FROM perangkat_tepercaya WHERE akun_id = $1', [u.id]);
  await catat(req, 'ubah_akun_master', null, { username: u.username, ...p.data });
  res.json({ ok: true, passwordSementara: pw });
});

/* ================= Riwayat Master Admin ================= */
export const rRiwayat = Router();
rRiwayat.get('/', async (req, res) => {
  const hal = z.coerce.number().int().min(1).max(10000).catch(1).parse(req.query.hal);
  const cari = z.string().max(60).catch('').parse(req.query.cari ?? '');
  res.json({ hal, baris: await q(`SELECT id, waktu, username, aksi, aplikasi, detail, ip FROM riwayat
    WHERE ($1 = '' OR username ILIKE '%' || $1 || '%' OR aksi ILIKE '%' || $1 || '%' OR aplikasi ILIKE '%' || $1 || '%' OR detail::text ILIKE '%' || $1 || '%')
    ORDER BY waktu DESC LIMIT 50 OFFSET $2`, [cari, (hal - 1) * 50]) });
});
