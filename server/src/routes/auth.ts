import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { z } from 'zod';
import { one, q } from '../db.js';
import { config } from '../config.js';
import { buatCaptcha, cekCaptcha } from '../lib/captcha.js';
import { batasCaptcha, batasLogin } from '../lib/security.js';
import { buatSesi, catat, cekCsrf, hapusSesi, ipDari, wajibLogin, wajibSesi } from '../lib/auth.js';
import { enkripsi, dekripsi } from '../lib/enkripsi.js';
import { buatRahasiaTotp, cekTotp, uriTotp } from '../lib/totp.js';

export const r = Router();
const HASH_PALSU = bcrypt.hashSync('tidak-dipakai-' + Math.random(), 12);
export const aturanPassword = z.string().min(12, 'Password minimal 12 karakter.').max(128)
  .regex(/[A-Za-z]/, 'Password harus mengandung huruf.').regex(/\d/, 'Password harus mengandung angka.');

r.get('/captcha', batasCaptcha, (_req, res) => { res.json(buatCaptcha()); });

/* ---------- Perangkat tepercaya ----------
 * Cookie acak (httpOnly, SameSite=Strict, hanya untuk /api/auth) → hash-nya disimpan di tabel perangkat_tepercaya.
 * Berlaku 90 hari sejak terakhir dipakai (diperpanjang setiap login). Nama peramban+OS ikut dicek: bila berbeda, dianggap perangkat lain.
 * Semua perangkat tepercaya dihapus saat password diganti atau verifikasi 2 langkah dimatikan. */
const COOKIE_PERANGKAT = 'ma_perangkat';
const MASA_PERANGKAT_HARI = 90;
const shaToken = (t: string) => crypto.createHash('sha256').update(t).digest('hex');
/** "Chrome · Windows" dari user-agent */
export function namaPerangkat(ua: string) {
  const b = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Peramban';
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'perangkat lain';
  return `${b} · ${os}`;
}
const opsiCookiePerangkat = () => ({ httpOnly: true, secure: config.isProd, sameSite: 'strict' as const, path: '/api/auth', maxAge: 400 * 864e5 });
async function perangkatDikenali(req: any, akunId: number) {
  const token = req.cookies?.[COOKIE_PERANGKAT];
  if (typeof token !== 'string' || token.length < 30 || token.length > 100) return null;
  const d = await one<any>('SELECT id, nama FROM perangkat_tepercaya WHERE token_hash = $1 AND akun_id = $2 AND kedaluwarsa > now()', [shaToken(token), akunId]);
  if (!d || d.nama !== namaPerangkat(String(req.get('user-agent') ?? ''))) return null;
  await q(`UPDATE perangkat_tepercaya SET dipakai_terakhir = now(), ip = $2, kedaluwarsa = now() + make_interval(days => $3) WHERE id = $1`, [d.id, ipDari(req), MASA_PERANGKAT_HARI]);
  return d;
}
async function percayaiPerangkat(req: any, res: any, akunId: number) {
  const token = crypto.randomBytes(32).toString('base64url');
  await q(`INSERT INTO perangkat_tepercaya (akun_id, token_hash, nama, ip, kedaluwarsa) VALUES ($1, $2, $3, $4, now() + make_interval(days => $5))`,
    [akunId, shaToken(token), namaPerangkat(String(req.get('user-agent') ?? '')), ipDari(req), MASA_PERANGKAT_HARI]);
  // paling banyak 10 perangkat per akun: yang paling lama tidak dipakai dihapus
  await q(`DELETE FROM perangkat_tepercaya WHERE akun_id = $1 AND id NOT IN (SELECT id FROM perangkat_tepercaya WHERE akun_id = $1 ORDER BY dipakai_terakhir DESC LIMIT 10)`, [akunId]);
  res.cookie(COOKIE_PERANGKAT, token, opsiCookiePerangkat());
}
const hapusSemuaPerangkat = (akunId: number) => q('DELETE FROM perangkat_tepercaya WHERE akun_id = $1', [akunId]);

/* Tiket langkah 2 (TOTP): berlaku 3 menit, sekali pakai */
const tiket2fa = new Map<string, { akunId: number; kedaluwarsa: number }>();
setInterval(() => { const t = Date.now(); for (const [k, v] of tiket2fa) if (v.kedaluwarsa < t) tiket2fa.delete(k); }, 60_000).unref();

const Login = z.object({
  username: z.string().trim().toLowerCase().min(1).max(50), password: z.string().min(1).max(128),
  captchaId: z.string().max(64).optional(), captchaJawaban: z.string().max(12).optional(), turnstileToken: z.string().max(4096).optional(),
});
const GAGAL = 'Username, password, atau CAPTCHA salah.';

async function gagal(u: any) {
  const n = u.gagal_login + 1; const kunci = n >= config.maxLoginFailures;
  await q('UPDATE akun SET gagal_login = $2, terkunci_sampai = $3 WHERE id = $1', [u.id, kunci ? 0 : n, kunci ? new Date(Date.now() + config.lockMinutes * 60_000) : null]);
  return kunci;
}
async function berhasil(req: any, res: any, u: any) {
  await q('UPDATE akun SET gagal_login = 0, terkunci_sampai = NULL, login_terakhir = now() WHERE id = $1', [u.id]);
  const csrf = await buatSesi(res, req, u.id);
  await catat(req, 'login', null, null, { id: u.id, username: u.username });
  return { akun: { id: u.id, username: u.username, nama: u.nama, wajibGantiPassword: u.wajib_ganti_password, totpAktif: u.totp_aktif }, csrf };
}

r.post('/login', batasLogin, async (req, res) => {
  const p = Login.safeParse(req.body);
  if (!p.success) return res.status(400).json({ pesan: 'Data login tidak lengkap.' });
  if (!(await cekCaptcha(p.data, ipDari(req)))) return res.status(400).json({ pesan: 'CAPTCHA salah atau kedaluwarsa. Silakan coba lagi.', kode: 'CAPTCHA' });
  const u = await one<any>('SELECT * FROM akun WHERE username = $1', [p.data.username]);
  const cocok = await bcrypt.compare(p.data.password, u?.password_hash ?? HASH_PALSU);
  if (u?.terkunci_sampai && new Date(u.terkunci_sampai).getTime() > Date.now()) {
    const menit = Math.ceil((new Date(u.terkunci_sampai).getTime() - Date.now()) / 60_000);
    return res.status(423).json({ pesan: `Akun dikunci sementara. Coba lagi dalam ${menit} menit.` });
  }
  if (!u || !cocok || !u.aktif) {
    if (u) { const k = await gagal(u); await catat(req, k ? 'akun_dikunci' : 'login_gagal', null, null, { id: u.id, username: u.username }); }
    else await catat(req, 'login_gagal', null, { username: p.data.username.slice(0, 50) }, { id: null, username: p.data.username.slice(0, 50) });
    return res.status(401).json({ pesan: GAGAL });
  }
  if (u.totp_aktif) {
    // perangkat tepercaya: lewati kode 2 langkah (password & CAPTCHA tetap wajib)
    const d = await perangkatDikenali(req, u.id);
    if (d) {
      await catat(req, 'login_perangkat_tepercaya', null, { perangkat: d.nama }, { id: u.id, username: u.username });
      return res.json(await berhasil(req, res, u));
    }
    const t = crypto.randomBytes(24).toString('base64url');
    tiket2fa.set(t, { akunId: u.id, kedaluwarsa: Date.now() + 3 * 60_000 });
    return res.json({ perlu2fa: true, tiket: t });
  }
  res.json(await berhasil(req, res, u));
});

r.post('/login-2fa', batasLogin, async (req, res) => {
  const p = z.object({ tiket: z.string().max(64), kode: z.string().regex(/^\d{6}$/), ingat: z.boolean().optional() }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ pesan: 'Kode 6 angka wajib diisi.' });
  const t = tiket2fa.get(p.data.tiket);
  if (!t || t.kedaluwarsa < Date.now()) { tiket2fa.delete(p.data.tiket); return res.status(410).json({ pesan: 'Waktu habis. Silakan masuk ulang.' }); }
  const u = await one<any>('SELECT * FROM akun WHERE id = $1', [t.akunId]);
  if (!u || !u.aktif || !u.totp_rahasia || !cekTotp(dekripsi(u.totp_rahasia), p.data.kode)) {
    if (u) { const k = await gagal(u); if (k) tiket2fa.delete(p.data.tiket); await catat(req, 'login_2fa_gagal', null, null, { id: u.id, username: u.username }); }
    return res.status(401).json({ pesan: 'Kode verifikasi salah.' });
  }
  tiket2fa.delete(p.data.tiket);
  if (p.data.ingat) {
    await percayaiPerangkat(req, res, u.id);
    await catat(req, 'percayai_perangkat', null, { perangkat: namaPerangkat(String(req.get('user-agent') ?? '')) }, { id: u.id, username: u.username });
  }
  res.json(await berhasil(req, res, u));
});

r.get('/me', (req, res) => {
  if (!req.akun) return res.status(401).json({ pesan: 'Belum masuk.' });
  const { id, username, nama, wajibGantiPassword, totpAktif, csrf } = req.akun;
  res.json({ akun: { id, username, nama, wajibGantiPassword, totpAktif }, csrf, idleMenit: config.idleMinutes });
});

r.post('/logout', wajibSesi, cekCsrf, async (req, res) => {
  await catat(req, 'logout');
  await hapusSesi(req, res);
  res.json({ ok: true });
});

r.post('/ganti-password', wajibSesi, cekCsrf, async (req, res) => {
  const p = z.object({ passwordLama: z.string().min(1).max(128), passwordBaru: aturanPassword }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ pesan: p.error.issues[0]?.message || 'Data tidak valid.' });
  const u = await one<any>('SELECT * FROM akun WHERE id = $1', [req.akun!.id]);
  if (!u || !(await bcrypt.compare(p.data.passwordLama, u.password_hash))) return res.status(400).json({ pesan: 'Password lama salah.' });
  if (p.data.passwordBaru.toLowerCase().includes(u.username)) return res.status(400).json({ pesan: 'Password tidak boleh memuat username.' });
  if (await bcrypt.compare(p.data.passwordBaru, u.password_hash)) return res.status(400).json({ pesan: 'Password baru harus berbeda dari password lama.' });
  await q('UPDATE akun SET password_hash = $2, wajib_ganti_password = FALSE WHERE id = $1', [u.id, await bcrypt.hash(p.data.passwordBaru, 12)]);
  await q('DELETE FROM sesi WHERE akun_id = $1 AND id_hash <> $2', [u.id, req.akun!.sessionHash]);
  await hapusSemuaPerangkat(u.id); // password baru → semua perangkat harus verifikasi ulang
  await catat(req, 'ganti_password');
  res.json({ ok: true });
});

/* ---------- Verifikasi 2 langkah ---------- */
const calon2fa = new Map<number, { rahasia: string; kedaluwarsa: number }>();
r.post('/2fa/mulai', wajibLogin, cekCsrf, async (req, res) => {
  const rahasia = buatRahasiaTotp();
  calon2fa.set(req.akun!.id, { rahasia, kedaluwarsa: Date.now() + 10 * 60_000 });
  const uri = uriTotp(rahasia, req.akun!.username);
  res.json({ qr: await QRCode.toDataURL(uri, { margin: 1, width: 220, color: { dark: '#1d2b24', light: '#ffffff' } }), rahasia });
});
r.post('/2fa/aktifkan', wajibLogin, cekCsrf, async (req, res) => {
  const kode = String(req.body?.kode ?? '');
  const c = calon2fa.get(req.akun!.id);
  if (!c || c.kedaluwarsa < Date.now()) return res.status(410).json({ pesan: 'Waktu habis. Mulai ulang pengaktifan.' });
  if (!cekTotp(c.rahasia, kode)) return res.status(400).json({ pesan: 'Kode salah. Pastikan jam di HP sudah tepat.' });
  await q('UPDATE akun SET totp_rahasia = $2, totp_aktif = TRUE WHERE id = $1', [req.akun!.id, enkripsi(c.rahasia)]);
  calon2fa.delete(req.akun!.id);
  await catat(req, 'aktifkan_2fa');
  res.json({ ok: true });
});
r.post('/2fa/matikan', wajibLogin, cekCsrf, async (req, res) => {
  const u = await one<any>('SELECT * FROM akun WHERE id = $1', [req.akun!.id]);
  if (!u?.totp_aktif || !cekTotp(dekripsi(u.totp_rahasia), String(req.body?.kode ?? ''))) return res.status(400).json({ pesan: 'Kode verifikasi salah.' });
  await q('UPDATE akun SET totp_rahasia = NULL, totp_aktif = FALSE WHERE id = $1', [u.id]);
  await hapusSemuaPerangkat(u.id);
  await catat(req, 'matikan_2fa');
  res.json({ ok: true });
});

/* ---------- Daftar perangkat tepercaya milik akun yang sedang masuk ---------- */
r.get('/perangkat', wajibLogin, async (req, res) => {
  const token = req.cookies?.[COOKIE_PERANGKAT];
  const kini = typeof token === 'string' ? shaToken(token) : '';
  const rows = await q<any>(`SELECT id, nama, ip, dibuat, dipakai_terakhir, kedaluwarsa, token_hash = $2 AS ini FROM perangkat_tepercaya
    WHERE akun_id = $1 AND kedaluwarsa > now() ORDER BY dipakai_terakhir DESC`, [req.akun!.id, kini]);
  res.json(rows.map((d) => ({ id: d.id, nama: d.nama, ip: d.ip, dibuat: d.dibuat, dipakaiTerakhir: d.dipakai_terakhir, kedaluwarsa: d.kedaluwarsa, perangkatIni: d.ini })));
});
r.post('/perangkat/hapus', wajibLogin, cekCsrf, async (req, res) => {
  const p = z.union([z.object({ id: z.number().int().positive() }).strict(), z.object({ semua: z.literal(true) }).strict()]).safeParse(req.body);
  if (!p.success) return res.status(400).json({ pesan: 'Data tidak valid.' });
  if ('semua' in p.data) await hapusSemuaPerangkat(req.akun!.id);
  else await q('DELETE FROM perangkat_tepercaya WHERE id = $1 AND akun_id = $2', [p.data.id, req.akun!.id]);
  await catat(req, 'semua' in p.data ? 'hapus_semua_perangkat' : 'hapus_perangkat');
  res.json({ ok: true });
});
