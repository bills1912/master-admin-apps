/** Enkripsi AES-256-GCM untuk rahasia sambungan aplikasi (MASTER_API_SECRET tiap aplikasi). */
import crypto from 'node:crypto';
import { config } from '../config.js';

function kunci(): Buffer {
  const k = config.kunciEnkripsi;
  if (/^[0-9a-f]{64}$/i.test(k)) return Buffer.from(k, 'hex');
  if (config.isProd) throw new Error('KUNCI_ENKRIPSI belum diatur (64 karakter hex).');
  // hanya untuk pengembangan lokal
  return crypto.createHash('sha256').update('kunci-pengembangan-lokal-jangan-dipakai').digest();
}

export function enkripsi(teks: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', kunci(), iv);
  const isi = Buffer.concat([c.update(teks, 'utf8'), c.final()]);
  return ['v1', iv.toString('base64url'), c.getAuthTag().toString('base64url'), isi.toString('base64url')].join('.');
}

export function dekripsi(simpanan: string): string {
  const [v, iv, tag, isi] = simpanan.split('.');
  if (v !== 'v1') throw new Error('Format rahasia tidak dikenal.');
  const d = crypto.createDecipheriv('aes-256-gcm', kunci(), Buffer.from(iv, 'base64url'));
  d.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([d.update(Buffer.from(isi, 'base64url')), d.final()]).toString('utf8');
}

/** Sidik pendek untuk ditampilkan (tidak membocorkan rahasia). */
export const sidik = (teks: string) => crypto.createHash('sha256').update(teks).digest('hex').slice(0, 8);
