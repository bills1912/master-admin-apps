import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { q, one } from '../db.js';
import { config } from '../config.js';

export interface SesiAkun { id: number; username: string; nama: string; wajibGantiPassword: boolean; totpAktif: boolean; csrf: string; sessionHash: string }
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express { interface Request { akun?: SesiAkun } }
}

export const COOKIE = config.isProd ? '__Host-masteradmin' : 'masteradmin';
const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
export const ipDari = (req: Request) => (req.ip || '').slice(0, 64);

export async function buatSesi(res: Response, req: Request, akunId: number) {
  const token = crypto.randomBytes(32).toString('base64url');
  const csrf = crypto.randomBytes(24).toString('base64url');
  await q(`INSERT INTO sesi (id_hash, akun_id, csrf, ip, user_agent, kedaluwarsa) VALUES ($1,$2,$3,$4,$5,$6)`,
    [sha(token), akunId, csrf, ipDari(req), String(req.get('user-agent') || '').slice(0, 300), new Date(Date.now() + config.maxSessionHours * 3600_000)]);
  await q(`DELETE FROM sesi WHERE akun_id = $1 AND id_hash NOT IN (SELECT id_hash FROM sesi WHERE akun_id = $1 ORDER BY aktif_terakhir DESC LIMIT 3)`, [akunId]);
  res.cookie(COOKIE, token, { httpOnly: true, secure: config.isProd, sameSite: 'strict', path: '/', maxAge: config.maxSessionHours * 3600_000 });
  return csrf;
}

export async function hapusSesi(req: Request, res: Response) {
  const token = req.cookies?.[COOKIE];
  if (token) await q('DELETE FROM sesi WHERE id_hash = $1', [sha(String(token))]);
  res.clearCookie(COOKIE, { path: '/', httpOnly: true, secure: config.isProd, sameSite: 'strict' });
}

export async function muatSesi(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.cookies?.[COOKIE];
    if (typeof token === 'string' && token.length >= 20 && token.length <= 100) {
      const h = sha(token);
      const s = await one<any>(`SELECT s.csrf, s.aktif_terakhir, s.kedaluwarsa, a.id, a.username, a.nama, a.aktif, a.wajib_ganti_password, a.totp_aktif
        FROM sesi s JOIN akun a ON a.id = s.akun_id WHERE s.id_hash = $1`, [h]);
      const idleBatas = Date.now() - config.idleMinutes * 60_000;
      if (s && s.aktif && new Date(s.kedaluwarsa).getTime() > Date.now() && new Date(s.aktif_terakhir).getTime() > idleBatas) {
        req.akun = { id: s.id, username: s.username, nama: s.nama, wajibGantiPassword: s.wajib_ganti_password, totpAktif: s.totp_aktif, csrf: s.csrf, sessionHash: h };
        if (Date.now() - new Date(s.aktif_terakhir).getTime() > 60_000) await q('UPDATE sesi SET aktif_terakhir = now() WHERE id_hash = $1', [h]);
      } else if (s) {
        await q('DELETE FROM sesi WHERE id_hash = $1', [h]);
        res.clearCookie(COOKIE, { path: '/' });
      }
    }
    next();
  } catch (e) { next(e); }
}

export function wajibSesi(req: Request, res: Response, next: NextFunction) {
  if (!req.akun) return res.status(401).json({ pesan: 'Sesi berakhir. Silakan masuk kembali.' });
  next();
}
export function wajibLogin(req: Request, res: Response, next: NextFunction) {
  if (!req.akun) return res.status(401).json({ pesan: 'Sesi berakhir. Silakan masuk kembali.' });
  if (req.akun.wajibGantiPassword) return res.status(403).json({ pesan: 'Silakan ganti password terlebih dahulu.', kode: 'GANTI_PASSWORD' });
  next();
}

export function cekCsrf(req: Request, res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || !req.akun) return next();
  const a = Buffer.from(req.get('x-csrf-token') || ''); const b = Buffer.from(req.akun.csrf);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.status(403).json({ pesan: 'Permintaan ditolak (token keamanan tidak valid). Muat ulang halaman.' });
  next();
}

export async function catat(req: Request, aksi: string, aplikasi: string | null = null, detail: unknown = null, akun?: { id: number | null; username: string }) {
  const a = akun ?? req.akun;
  await q(`INSERT INTO riwayat (akun_id, username, aksi, aplikasi, detail, ip) VALUES ($1,$2,$3,$4,$5,$6)`,
    [a?.id ?? null, a?.username ?? null, aksi, aplikasi, detail === null ? null : JSON.stringify(detail), ipDari(req)]);
}
