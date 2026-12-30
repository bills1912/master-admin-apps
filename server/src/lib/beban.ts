import { q } from '../db.js';
import { GalatAplikasi, periksaUrl } from './klien.js';

export const TAHAP = [10, 25, 50, 100, 200];
const MAKS_BERKAS = 40, SEREMPAK = 6, BATAS_GAGAL = 0.02, BATAS_LAMBAT = 15_000, JEDA = 60_000;
export type Tahap = { orang: number; umumnya: number; lambat: number; respons: number; permintaan: number; gagal: number };
type Uji = { aplikasi: number; maks: number; mulai: number; sedang: number | null; tahap: Tahap[]; batal: boolean; selesai: number | null; henti: string | null };
let uji: Uji | null = null;

export const keadaan = (aplikasi: number) => (uji?.aplikasi === aplikasi ? uji : null);
export const batalkan = (aplikasi: number) => { if (uji?.aplikasi === aplikasi && !uji.selesai) uji.batal = true; };
const persentil = (a: number[], p: number) => Math.round([...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] ?? 0);

async function ambil(alamat: string, jalur: string, teks = false): Promise<{ ok: boolean; ms: number; isi: string }> {
  const t = performance.now();
  try {
    const r = await fetch(alamat + jalur, { redirect: 'error', signal: AbortSignal.timeout(30_000), headers: { 'User-Agent': 'MasterAdmin-UjiBeban/1.0' } });
    const isi = teks ? await r.text() : (await r.arrayBuffer(), '');
    return { ok: r.ok, ms: performance.now() - t, isi };
  } catch { return { ok: false, ms: performance.now() - t, isi: '' }; }
}
/** Berkas dari situs yang sama yang disebut di halaman depan. */
export function berkasHalaman(html: string, alamat: string): string[] {
  const jalur = new Set<string>();
  for (const m of html.matchAll(/<(?:script|link|img)\b[^>]*?\b(?:src|href)=["']([^"']+)["']/gi)) {
    try { const u = new URL(m[1]!, alamat); if (u.origin === alamat && u.pathname !== '/' && /\.\w+$/.test(u.pathname)) jalur.add(u.pathname + u.search); } catch {}
  }
  return [...jalur].slice(0, MAKS_BERKAS);
}
async function bukaHalaman(alamat: string, berkas: string[]) {
  const t = performance.now(), awal = await ambil(alamat, '/'), ms = [awal.ms];
  let gagal = awal.ok ? 0 : 1;
  for (let i = 0; i < berkas.length; i += SEREMPAK) for (const r of await Promise.all(berkas.slice(i, i + SEREMPAK).map((b) => ambil(alamat, b)))) { ms.push(r.ms); if (!r.ok) gagal++; }
  return { lama: performance.now() - t, ms, gagal };
}

export async function mulai(aplikasi: number, url: string, maks: number, oleh: string): Promise<Uji> {
  if (uji && !uji.selesai) throw new GalatAplikasi('Uji beban lain masih berjalan. Tunggu sampai selesai.', 409);
  if (uji?.selesai && Date.now() - uji.selesai < JEDA) throw new GalatAplikasi('Beri jeda satu menit sebelum menguji lagi.', 429);
  const u: Uji = uji = { aplikasi, maks, mulai: Date.now(), sedang: null, tahap: [], batal: false, selesai: null, henti: null };
  void (async () => {
    const alamat = periksaUrl(url), awal = await ambil(alamat, '/', true);
    if (!awal.ok) { u.henti = 'Halaman depan tidak bisa dibuka.'; return; }
    const berkas = berkasHalaman(awal.isi, alamat);
    for (const orang of TAHAP.filter((n) => n <= maks)) {
      if (u.batal) break;
      u.sedang = orang;
      const h = await Promise.all(Array.from({ length: orang }, () => bukaHalaman(alamat, berkas))), ms = h.flatMap((x) => x.ms), lama = h.map((x) => x.lama);
      const t: Tahap = { orang, umumnya: persentil(lama, 0.5), lambat: persentil(lama, 0.95), respons: persentil(ms, 0.95), permintaan: ms.length, gagal: h.reduce((n, x) => n + x.gagal, 0) };
      u.tahap.push(t);
      if (t.gagal > t.permintaan * BATAS_GAGAL) { u.henti = `Dihentikan pada ${orang} orang karena terlalu banyak permintaan gagal.`; break; }
      if (t.lambat > BATAS_LAMBAT) { u.henti = `Dihentikan pada ${orang} orang karena halaman terlalu lama terbuka.`; break; }
      await new Promise((s) => setTimeout(s, process.env.NODE_ENV === 'test' ? 0 : 2500));
    }
    if (u.batal) u.henti = 'Dibatalkan.';
  })().catch(() => { u.henti = 'Uji berhenti karena galat.'; }).finally(async () => {
    u.sedang = null;
    if (u.tahap.length) await q('INSERT INTO uji_beban (aplikasi_id, tahap, henti, oleh) VALUES ($1, $2, $3, $4)', [aplikasi, JSON.stringify(u.tahap), u.henti, oleh]).catch(() => undefined);
    u.selesai = Date.now();
  });
  return u;
}
