/**
 * Klien untuk memanggil API Master tiap aplikasi (protokol 1).
 * Setiap permintaan ditandatangani HMAC-SHA256: METHOD \n PATH?QUERY \n WAKTU \n NONCE \n sha256(BODY).
 */
import crypto from 'node:crypto';
import { config } from '../config.js';

export class GalatAplikasi extends Error {
  status: number;
  constructor(pesan: string, status = 502) { super(pesan); this.status = status; }
}

/** Hanya alamat https publik yang boleh didaftarkan (mencegah SSRF ke jaringan internal). */
export function periksaUrl(url: string): string {
  let u: URL;
  try { u = new URL(url.trim()); } catch { throw new GalatAplikasi('Alamat aplikasi tidak valid.', 400); }
  if (config.isProd && u.protocol !== 'https:') throw new GalatAplikasi('Alamat aplikasi harus diawali https://', 400);
  if (!['https:', 'http:'].includes(u.protocol)) throw new GalatAplikasi('Alamat aplikasi harus http(s).', 400);
  const h = u.hostname.toLowerCase();
  const pribadi = h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(h)
    || /^172\.(1[6-9]|2\d|3[01])\./.test(h) || h === '[::1]' || h.startsWith('[fc') || h.startsWith('[fd');
  if (config.isProd && pribadi) throw new GalatAplikasi('Alamat jaringan internal tidak diizinkan.', 400);
  if (u.username || u.password) throw new GalatAplikasi('Alamat tidak boleh memuat nama/sandi.', 400);
  return `${u.protocol}//${u.host}`;
}

export async function panggil<T = any>(alamat: string, rahasia: string, method: 'GET' | 'POST' | 'PATCH', jalur: string, body?: unknown): Promise<T> {
  const teks = body === undefined ? '' : JSON.stringify(body);
  const waktu = Date.now();
  const nonce = crypto.randomBytes(18).toString('base64url');
  const hash = crypto.createHash('sha256').update(teks).digest('hex');
  const tanda = crypto.createHmac('sha256', rahasia).update(`${method}\n${jalur}\n${waktu}\n${nonce}\n${hash}`).digest('hex');
  let res: Response;
  try {
    res = await fetch(alamat + jalur, {
      method, redirect: 'error', signal: AbortSignal.timeout(15_000),
      headers: {
        'User-Agent': 'MasterAdmin-Connector/1.0 (server-to-server)', Accept: 'application/json',
        'X-Master-Waktu': String(waktu), 'X-Master-Nonce': nonce, 'X-Master-Tanda': tanda,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body === undefined ? undefined : teks,
    });
  } catch (e: any) {
    throw new GalatAplikasi(e?.name === 'TimeoutError' ? 'Aplikasi tidak menjawab (lebih dari 15 detik).' : 'Aplikasi tidak dapat dihubungi. Periksa alamatnya atau apakah aplikasi sedang berjalan.');
  }
  const data = await res.json().catch(() => null) as any;
  if (!res.ok) {
    if (res.status === 401) throw new GalatAplikasi('Rahasia sambungan ditolak aplikasi. Pastikan MASTER_API_SECRET di aplikasi sama dengan yang disimpan di sini.', 502);
    if (res.status === 503) throw new GalatAplikasi(data?.pesan || 'API Master di aplikasi belum diaktifkan (MASTER_API_SECRET kosong).', 502);
    throw new GalatAplikasi(data?.pesan || `Aplikasi menjawab galat ${res.status}.`, res.status >= 500 ? 502 : res.status);
  }
  return data as T;
}

/** GET bertanda yang mengembalikan berkas (mis. foto presensi), bukan JSON. Hanya gambar yang diterima; PDF bila `bolehPdf`. */
export async function panggilBerkas(alamat: string, rahasia: string, jalur: string, bolehPdf = false): Promise<{ tipe: string; isi: Buffer }> {
  const waktu = Date.now();
  const nonce = crypto.randomBytes(18).toString('base64url');
  const hash = crypto.createHash('sha256').update('').digest('hex');
  const tanda = crypto.createHmac('sha256', rahasia).update(`GET\n${jalur}\n${waktu}\n${nonce}\n${hash}`).digest('hex');
  let res: Response;
  try {
    res = await fetch(alamat + jalur, {
      method: 'GET', redirect: 'error', signal: AbortSignal.timeout(20_000),
      headers: { 'User-Agent': 'MasterAdmin-Connector/1.0 (server-to-server)', Accept: bolehPdf ? 'image/*, application/pdf' : 'image/*', 'X-Master-Waktu': String(waktu), 'X-Master-Nonce': nonce, 'X-Master-Tanda': tanda },
    });
  } catch {
    throw new GalatAplikasi('Aplikasi tidak dapat dihubungi.');
  }
  const tipe = (res.headers.get('content-type') ?? '').split(';')[0].toLowerCase();
  if (!res.ok) throw new GalatAplikasi(res.status === 404 ? 'Berkas tidak ditemukan.' : `Aplikasi menjawab galat ${res.status}.`, res.status === 404 ? 404 : 502);
  const pdf = bolehPdf && tipe === 'application/pdf';
  if (!pdf && !/^image\/(jpeg|png|webp)$/.test(tipe)) throw new GalatAplikasi('Berkas dari aplikasi bukan gambar.', 502);
  const isi = Buffer.from(await res.arrayBuffer());
  if (isi.length > 11_000_000) throw new GalatAplikasi('Berkas terlalu besar.', 502);
  if (pdf && isi.subarray(0, 5).toString('latin1') !== '%PDF-') throw new GalatAplikasi('Berkas dari aplikasi bukan PDF yang valid.', 502);
  return { tipe, isi };
}
