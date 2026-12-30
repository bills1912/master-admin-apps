import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { one, q } from '../db.js';
import { catat } from '../lib/auth.js';
import { dekripsi, enkripsi, sidik } from '../lib/enkripsi.js';
import { batalkan, keadaan, mulai } from '../lib/beban.js';
import { GalatAplikasi, panggil, panggilBerkas, periksaUrl } from '../lib/klien.js';

export const r = Router();
const idP = z.coerce.number().int().positive();
const idPengguna = z.union([z.number().int().positive(), z.string().regex(/^[A-Za-z0-9_-]{1,40}$/)]);

interface BarisAplikasi { id: number; nama: string; url: string; rahasia: string; sidik: string; warna: string; urutan: number; aktif: boolean; info: any; status: string; pesan_status: string | null; dicek_pada: string | null }
const tampil = (a: BarisAplikasi) => ({
  id: a.id, nama: a.nama, url: a.url, sidik: a.sidik, warna: a.warna, urutan: a.urutan, aktif: a.aktif, info: a.info,
  status: a.status, pesanStatus: a.pesan_status, dicekPada: a.dicek_pada,
});

async function ambil(req: Request): Promise<BarisAplikasi> {
  const id = idP.safeParse(req.params.id);
  if (!id.success) throw new GalatAplikasi('ID tidak valid.', 400);
  const a = await one<BarisAplikasi>('SELECT * FROM aplikasi WHERE id = $1', [id.data]);
  if (!a) throw new GalatAplikasi('Aplikasi tidak ditemukan.', 404);
  if (!a.aktif) throw new GalatAplikasi('Sambungan aplikasi ini sedang dinonaktifkan.', 409);
  return a;
}
const ke = (a: BarisAplikasi, method: 'GET' | 'POST' | 'PATCH', jalur: string, body?: unknown) =>
  panggil(a.url, dekripsi(a.rahasia), method, jalur, body === undefined && method !== 'GET' ? {} : body);
const punya = (a: BarisAplikasi, f: string) => (Array.isArray(a.info?.fitur) ? a.info.fitur.includes(f) : f === 'riwayat');
const multiSatker = (a: BarisAplikasi) => a.info?.multiSatker !== false;
function wajibFitur(a: BarisAplikasi, f: string) {
  if (!punya(a, f)) throw new GalatAplikasi('Fitur ini tidak tersedia di aplikasi tersebut. Perbarui aplikasinya terlebih dahulu.', 400);
}
const qSatker = (req: Request) => { const s = idP.safeParse(req.query.satker); return s.success ? `satker=${s.data}&` : ''; };

const h = (fn: (req: Request, res: Response) => Promise<unknown>) => async (req: Request, res: Response) => {
  try { await fn(req, res); } catch (e) {
    if (e instanceof GalatAplikasi) return res.status(e.status).json({ pesan: e.message });
    throw e;
  }
};

async function ikutiAlamat(a: BarisAplikasi, info: any): Promise<void> {
  try {
    const url = periksaUrl(String(info.alamat));
    if (url === a.url || await one('SELECT 1 FROM aplikasi WHERE url = $1 AND id <> $2', [url, a.id])) return;
    const baru = await panggil(url, dekripsi(a.rahasia), 'GET', '/api/master/info');
    if (baru?.protokol !== 1 || baru.aplikasi !== info.aplikasi || periksaUrl(String(baru.alamat)) !== url) return;
    await q(`INSERT INTO riwayat (akun_id, username, aksi, aplikasi, detail) VALUES (NULL, 'sistem', 'alamat_diperbarui', $1, $2)`, [a.nama, JSON.stringify({ dari: a.url, ke: url })]);
    await q('UPDATE aplikasi SET url = $2 WHERE id = $1 AND url = $3', [a.id, url, a.url]);
  } catch {}
}

async function cek(a: BarisAplikasi) {
  try {
    const info = await panggil(a.url, dekripsi(a.rahasia), 'GET', '/api/master/info');
    if (info?.protokol !== 1) throw new GalatAplikasi('Aplikasi tidak mendukung protokol Master Admin versi 1.');
    await q(`UPDATE aplikasi SET info = $2, status = 'ok', pesan_status = NULL, dicek_pada = now() WHERE id = $1`, [a.id, JSON.stringify(info)]);
    if (info.alamat) await ikutiAlamat(a, info);
    return { ok: true, info };
  } catch (e: any) {
    await q(`UPDATE aplikasi SET status = 'galat', pesan_status = $2, dicek_pada = now() WHERE id = $1`, [a.id, String(e?.message || 'Gagal').slice(0, 300)]);
    return { ok: false, pesan: String(e?.message || 'Gagal') };
  }
}

let penyegaran: Promise<void> | null = null;
export function segarkanBasi(): Promise<void> {
  penyegaran ??= (async () => {
    const basi = await q<BarisAplikasi>(`SELECT * FROM aplikasi WHERE aktif AND (dicek_pada IS NULL OR dicek_pada < now() - interval '5 minutes')`);
    await Promise.all(basi.map(cek));
  })().catch(() => undefined).finally(() => { penyegaran = null; });
  return penyegaran;
}

r.get('/', async (_req, res) => {
  await Promise.race([segarkanBasi(), new Promise((s) => setTimeout(s, 4000))]);
  res.json((await q<BarisAplikasi>('SELECT * FROM aplikasi ORDER BY urutan, id')).map(tampil));
});

r.post('/cek-semua', async (_req, res) => {
  const semua = await q<BarisAplikasi>('SELECT * FROM aplikasi WHERE aktif ORDER BY urutan, id');
  await Promise.all(semua.map(cek));
  res.json((await q<BarisAplikasi>('SELECT * FROM aplikasi ORDER BY urutan, id')).map(tampil));
});

const Rahasia = z.string().trim().min(32, 'Rahasia sambungan minimal 32 karakter.').max(256);
const Warna = z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#22473a');

r.post('/', h(async (req, res) => {
  const p = z.object({ nama: z.string().trim().min(2).max(60), url: z.string().trim().min(8).max(200), rahasia: Rahasia, warna: Warna }).strict().safeParse(req.body);
  if (!p.success) return res.status(400).json({ pesan: p.error.issues[0]?.message || 'Data tidak valid.' });
  const url = periksaUrl(p.data.url);
  if (await one('SELECT 1 FROM aplikasi WHERE url = $1', [url])) return res.status(409).json({ pesan: 'Aplikasi dengan alamat ini sudah terdaftar.' });
  const info = await panggil(url, p.data.rahasia, 'GET', '/api/master/info');
  if (info?.protokol !== 1) return res.status(400).json({ pesan: 'Alamat ini bukan aplikasi yang mendukung Master Admin.' });
  const urutan = (await one<{ n: number }>('SELECT COALESCE(max(urutan), 0) + 1 AS n FROM aplikasi'))!.n;
  const row = await one<BarisAplikasi>(`INSERT INTO aplikasi (nama, url, rahasia, sidik, warna, urutan, info, status, dicek_pada)
    VALUES ($1,$2,$3,$4,$5,$6,$7,'ok',now()) RETURNING *`, [p.data.nama, url, enkripsi(p.data.rahasia), sidik(p.data.rahasia), p.data.warna, urutan, JSON.stringify(info)]);
  await catat(req, 'tambah_aplikasi', p.data.nama, { url });
  res.json(tampil(row!));
}));

r.patch('/:id', h(async (req, res) => {
  const id = idP.safeParse(req.params.id);
  const p = z.object({ nama: z.string().trim().min(2).max(60).optional(), url: z.string().trim().min(8).max(200).optional(), rahasia: Rahasia.optional(),
    warna: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(), aktif: z.boolean().optional() }).strict().safeParse(req.body);
  if (!id.success || !p.success) return res.status(400).json({ pesan: p.success ? 'ID tidak valid.' : p.error.issues[0]?.message || 'Data tidak valid.' });
  const a = await one<BarisAplikasi>('SELECT * FROM aplikasi WHERE id = $1', [id.data]);
  if (!a) return res.status(404).json({ pesan: 'Aplikasi tidak ditemukan.' });
  const url = p.data.url ? periksaUrl(p.data.url) : a.url;
  if (url !== a.url && await one('SELECT 1 FROM aplikasi WHERE url = $1 AND id <> $2', [url, a.id])) return res.status(409).json({ pesan: 'Alamat ini sudah dipakai aplikasi lain.' });
  if (p.data.url || p.data.rahasia) {
    const info = await panggil(url, p.data.rahasia ?? dekripsi(a.rahasia), 'GET', '/api/master/info');
    if (info?.protokol !== 1) return res.status(400).json({ pesan: 'Alamat ini bukan aplikasi yang mendukung Master Admin.' });
  }
  await q(`UPDATE aplikasi SET nama = COALESCE($2, nama), url = $3, rahasia = COALESCE($4, rahasia), sidik = COALESCE($5, sidik),
    warna = COALESCE($6, warna), aktif = COALESCE($7, aktif) WHERE id = $1`,
    [a.id, p.data.nama ?? null, url, p.data.rahasia ? enkripsi(p.data.rahasia) : null, p.data.rahasia ? sidik(p.data.rahasia) : null, p.data.warna ?? null, p.data.aktif ?? null]);
  await catat(req, 'ubah_aplikasi', p.data.nama ?? a.nama, { url: url !== a.url ? url : undefined, rahasiaDiganti: Boolean(p.data.rahasia), aktif: p.data.aktif });
  const baru = await one<BarisAplikasi>('SELECT * FROM aplikasi WHERE id = $1', [a.id]);
  if (baru!.aktif) await cek(baru!);
  res.json(tampil((await one<BarisAplikasi>('SELECT * FROM aplikasi WHERE id = $1', [a.id]))!));
}));

r.delete('/:id', h(async (req, res) => {
  const id = idP.safeParse(req.params.id);
  if (!id.success) return res.status(400).json({ pesan: 'ID tidak valid.' });
  const a = await one<BarisAplikasi>('DELETE FROM aplikasi WHERE id = $1 RETURNING *', [id.data]);
  if (!a) return res.status(404).json({ pesan: 'Aplikasi tidak ditemukan.' });
  await catat(req, 'hapus_aplikasi', a.nama, { url: a.url });
  res.json({ ok: true });
}));

r.post('/:id/cek', h(async (req, res) => {
  const id = idP.safeParse(req.params.id);
  if (!id.success) return res.status(400).json({ pesan: 'ID tidak valid.' });
  const a = await one<BarisAplikasi>('SELECT * FROM aplikasi WHERE id = $1', [id.data]);
  if (!a) return res.status(404).json({ pesan: 'Aplikasi tidak ditemukan.' });
  const hasil = await cek(a);
  res.json({ ...hasil, aplikasi: tampil((await one<BarisAplikasi>('SELECT * FROM aplikasi WHERE id = $1', [a.id]))!) });
}));

r.get('/:id/satker', h(async (req, res) => { const a = await ambil(req); res.json(await ke(a, 'GET', '/api/master/satker')); }));

const SatkerBaru = z.object({
  kode: z.string().trim().regex(/^\d{4,6}$/, 'Kode satker 4–6 angka.'),
  kodeBps: z.string().trim().regex(/^\d{0,4}$/, 'Kode BPS 4 angka.').default(''),
  nama: z.string().trim().min(3).max(150),
  kota: z.string().trim().max(60).optional(),
}).strict();

r.post('/:id/satker', h(async (req, res) => {
  const a = await ambil(req);
  const p = SatkerBaru.safeParse(req.body);
  if (!p.success) return res.status(400).json({ pesan: p.error.issues[0]?.message || 'Data tidak valid.' });
  const hasil = await ke(a, 'POST', '/api/master/satker', p.data);
  await catat(req, 'tambah_satker', a.nama, p.data);
  res.json(hasil);
}));

r.patch('/:id/satker/:sid', h(async (req, res) => {
  const a = await ambil(req);
  const sid = idP.safeParse(req.params.sid);
  const p = SatkerBaru.partial().extend({ aktif: z.boolean().optional() }).strict().safeParse(req.body);
  if (!sid.success || !p.success) return res.status(400).json({ pesan: p.success ? 'ID tidak valid.' : p.error.issues[0]?.message || 'Data tidak valid.' });
  const hasil = await ke(a, 'PATCH', `/api/master/satker/${sid.data}`, p.data);
  await catat(req, p.data.aktif === false ? 'nonaktifkan_satker' : p.data.aktif === true ? 'aktifkan_satker' : 'ubah_satker', a.nama, { satker: sid.data, ...p.data });
  res.json(hasil);
}));

r.post('/satker-serentak', h(async (req, res) => {
  const p = SatkerBaru.extend({ aplikasi: z.array(z.number().int().positive()).min(1).max(20) }).strict().safeParse(req.body);
  if (!p.success) return res.status(400).json({ pesan: p.error.issues[0]?.message || 'Data tidak valid.' });
  const { aplikasi, ...data } = p.data;
  const hasil = await Promise.all(aplikasi.map(async (id) => {
    const a = await one<BarisAplikasi>('SELECT * FROM aplikasi WHERE id = $1 AND aktif', [id]);
    if (!a) return { id, ok: false, pesan: 'Aplikasi tidak ditemukan / nonaktif.' };
    if (!multiSatker(a)) return { id, nama: a.nama, ok: false, pesan: 'Aplikasi ini tidak memakai satker.' };
    try { const r2 = await ke(a, 'POST', '/api/master/satker', data); return { id, nama: a.nama, ok: true, satkerId: r2.id }; }
    catch (e: any) { return { id, nama: a.nama, ok: false, pesan: String(e?.message || 'Gagal') }; }
  }));
  await catat(req, 'tambah_satker_serentak', null, { ...data, hasil: hasil.map((x) => ({ aplikasi: x.nama, ok: x.ok })) });
  res.json({ hasil });
}));

r.get('/:id/satker/:sid/pengguna', h(async (req, res) => {
  const a = await ambil(req); const sid = idP.parse(req.params.sid);
  res.json(await ke(a, 'GET', `/api/master/satker/${sid}/pengguna`));
}));

r.post('/:id/satker/:sid/pengguna', h(async (req, res) => {
  const a = await ambil(req); const sid = idP.parse(req.params.sid);
  const p = z.object({ username: z.string().trim().max(30).default(''), nama: z.string().trim().min(2).max(100), peran: z.string().regex(/^[a-z]{3,20}$/) }).strict().safeParse(req.body);
  if (!p.success) return res.status(400).json({ pesan: p.error.issues[0]?.message || 'Data tidak valid.' });
  const hasil = await ke(a, 'POST', `/api/master/satker/${sid}/pengguna`, p.data);
  await catat(req, 'tambah_pengguna', a.nama, { satker: sid, username: p.data.username, peran: p.data.peran });
  res.json(hasil);
}));

r.patch('/:id/pengguna/:uid', h(async (req, res) => {
  const a = await ambil(req); const uidTeks = String(req.params.uid); const uid = idPengguna.parse(/^\d+$/.test(uidTeks) ? Number(uidTeks) : uidTeks);
  const p = z.object({ satkerId: z.number().int().positive().optional(), nama: z.string().trim().min(2).max(100).optional(), peran: z.string().regex(/^[a-z]{3,20}$/).optional(),
    aktif: z.boolean().optional(), resetPassword: z.boolean().optional(), bukaKunci: z.boolean().optional(),
    username: z.string().trim().toLowerCase().regex(/^[a-z0-9._]{3,30}$/, 'Username 3–30 karakter: huruf kecil, angka, titik, atau garis bawah.').optional(),
    jabatan: z.string().trim().max(100).optional(),
    tugas: z.enum(['penjaga', 'kebersihan']).optional() }).strict().safeParse(req.body);
  if (!p.success) return res.status(400).json({ pesan: p.error.issues[0]?.message || 'Data tidak valid.' });
  if ((p.data.username !== undefined || p.data.jabatan !== undefined) && !punya(a, 'ubah-data-pengguna'))
    return res.status(400).json({ pesan: 'Aplikasi ini belum mendukung ubah username/jabatan dari Master Admin.' });
  if (p.data.tugas !== undefined && !punya(a, 'jenis-tugas'))
    return res.status(400).json({ pesan: 'Aplikasi ini belum mendukung jenis tugas.' });
  if (a.info?.aplikasi === 'seemitra-lite' && !p.data.satkerId) return res.status(400).json({ pesan: 'Sertakan satker pengguna.' });
  const body = a.info?.aplikasi === 'seemitra-lite' ? p.data : (({ satkerId: _s, ...x }) => x)(p.data);
  const hasil = await ke(a, 'PATCH', `/api/master/pengguna/${uid}`, body);
  await catat(req, p.data.resetPassword ? 'reset_password_pengguna' : 'ubah_pengguna', a.nama, { pengguna: uid, satker: p.data.satkerId, ...p.data, satkerId: undefined });
  res.json(hasil);
}));

r.post('/:id/pengguna/:uid/hapus', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'hapus-pengguna');
  const uidTeks = String(req.params.uid); const uid = idPengguna.parse(/^\d+$/.test(uidTeks) ? Number(uidTeks) : uidTeks);
  const p = z.object({ satkerId: z.number().int().positive().optional(), konfirmasi: z.string().trim().min(1).max(120) }).strict().safeParse(req.body);
  if (!p.success) return res.status(400).json({ pesan: 'Ketik ulang username untuk konfirmasi.' });
  if (a.info?.aplikasi === 'seemitra-lite' && !p.data.satkerId) return res.status(400).json({ pesan: 'Sertakan satker pengguna.' });
  const body = a.info?.aplikasi === 'seemitra-lite' ? p.data : { konfirmasi: p.data.konfirmasi };
  await ke(a, 'POST', `/api/master/pengguna/${uid}/hapus`, body);
  await catat(req, 'hapus_pengguna', a.nama, { pengguna: uid, satker: p.data.satkerId, username: p.data.konfirmasi });
  res.json({ ok: true });
}));

const TIPE_LOGO = /^(image\/svg\+xml|image\/png|image\/jpeg|image\/webp|image\/gif|image\/x-icon|image\/vnd\.microsoft\.icon)/;
const cacheLogo = new Map<string, { sampai: number; tipe?: string; isi?: Buffer }>();
async function ambilLogo(a: BarisAplikasi): Promise<{ sampai: number; tipe?: string; isi?: Buffer }> {
  const kunci = `${a.id}|${a.url}|${a.info?.logo ?? ''}`;
  const ada = cacheLogo.get(kunci);
  if (ada && ada.sampai > Date.now()) return ada;
  const calon = [a.info?.logo, '/logo.svg', '/favicon.svg', '/static/logo.svg', '/favicon.ico']
    .filter((x): x is string => typeof x === 'string' && /^\/[A-Za-z0-9._\/-]{1,120}$/.test(x) && !x.includes('..'));
  for (const jalur of [...new Set(calon)]) {
    try {
      const res = await fetch(a.url + jalur, { redirect: 'follow', signal: AbortSignal.timeout(5000), headers: { 'User-Agent': 'MasterAdmin-Connector/1.0 (logo)', Accept: 'image/*' } });
      const tipe = (res.headers.get('content-type') ?? '').toLowerCase();
      if (!res.ok || !TIPE_LOGO.test(tipe) || new URL(res.url).origin !== new URL(a.url).origin) continue;
      const isi = Buffer.from(await res.arrayBuffer());
      if (!isi.length || isi.length > 300_000) continue;
      const hasil = { sampai: Date.now() + 6 * 3600e3, tipe: tipe.split(';')[0], isi };
      cacheLogo.set(kunci, hasil);
      return hasil;
    } catch {  }
  }
  const kosong = { sampai: Date.now() + 10 * 60e3 };
  cacheLogo.set(kunci, kosong);
  return kosong;
}
r.get('/:id/logo', h(async (req, res) => {
  const id = idP.safeParse(req.params.id);
  if (!id.success) return res.status(400).end();
  const a = await one<BarisAplikasi>('SELECT * FROM aplikasi WHERE id = $1', [id.data]);
  if (!a) return res.status(404).end();
  const l = await ambilLogo(a);
  if (!l.isi) return res.status(404).end();
  res.set({ 'Content-Type': l.tipe!, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" });
  res.send(l.isi);
}));

r.get('/:id/pengguna', h(async (req, res) => {
  const a = await ambil(req);
  if (multiSatker(a)) return res.status(400).json({ pesan: 'Aplikasi ini memakai satker; buka pengguna dari daftar satker.' });
  res.json(await ke(a, 'GET', '/api/master/pengguna'));
}));
r.post('/:id/pengguna', h(async (req, res) => {
  const a = await ambil(req);
  if (multiSatker(a)) return res.status(400).json({ pesan: 'Aplikasi ini memakai satker.' });
  const p = z.object({ username: z.string().trim().max(120).default(''), nama: z.string().trim().min(2).max(100), peran: z.string().regex(/^[a-z]{3,20}$/),
    tugas: z.enum(['penjaga', 'kebersihan']).optional() }).strict().safeParse(req.body);
  if (!p.success) return res.status(400).json({ pesan: p.error.issues[0]?.message || 'Data tidak valid.' });
  if (p.data.tugas !== undefined && !punya(a, 'jenis-tugas')) delete p.data.tugas;
  const hasil = await ke(a, 'POST', '/api/master/pengguna', p.data);
  await catat(req, 'tambah_pengguna', a.nama, { peran: p.data.peran, nama: p.data.nama });
  res.json(hasil);
}));
r.post('/:id/undangan/batal', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'batal-undangan');
  const p = z.object({ id: z.number().int() }).strict().safeParse(req.body);
  if (!p.success) return res.status(400).json({ pesan: 'Data tidak valid.' });
  await ke(a, 'POST', '/api/master/undangan/batal', p.data);
  await catat(req, 'batal_undangan', a.nama, p.data);
  res.json({ ok: true });
}));

const IdUndangan = z.object({ id: z.number().int(), satkerId: z.number().int().positive().optional() }).strict();
r.post('/:id/undangan/hapus', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'kelola-undangan');
  const p = IdUndangan.safeParse(req.body);
  if (!p.success || (multiSatker(a) && !p.data.satkerId)) return res.status(400).json({ pesan: 'Data tidak valid.' });
  await ke(a, 'POST', '/api/master/undangan/hapus', p.data);
  await catat(req, 'hapus_undangan', a.nama, p.data);
  res.json({ ok: true });
}));
r.post('/:id/undangan/tautan', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'kelola-undangan');
  const p = IdUndangan.safeParse(req.body);
  if (!p.success || (multiSatker(a) && !p.data.satkerId)) return res.status(400).json({ pesan: 'Data tidak valid.' });
  const hasil = await ke(a, 'POST', '/api/master/undangan/tautan', p.data);
  await catat(req, 'tautan_undangan_baru', a.nama, p.data);
  res.json(hasil);
}));

r.get('/:id/statistik', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'statistik');
  res.json(multiSatker(a) ? { kartu: [] } : await ke(a, 'GET', '/api/master/statistik'));
}));

r.get('/:id/pantauan', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'pantauan');
  const jam = Math.min(720, Math.max(1, Number(req.query.jam) || 24));
  res.json(await ke(a, 'GET', `/api/master/pantauan?jam=${jam}`));
}));

const reBulan = /^\d{4}-(0[1-9]|1[0-2])$/;
const reTanggal = /^\d{4}-\d{2}-\d{2}$/;
r.get('/:id/rekap', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'rekap-presensi');
  const bulan = String(req.query.bulan ?? '');
  res.json(await ke(a, 'GET', `/api/master/rekap${reBulan.test(bulan) ? `?bulan=${bulan}` : ''}`));
}));
r.get('/:id/rekap/ekspor', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'rekap-presensi');
  const q = z.object({ mulai: z.string().regex(reTanggal), sampai: z.string().regex(reTanggal),
    pengguna: z.string().regex(/^(\d+(,\d+)*)?$/).optional() }).parse(req.query);
  const qs = new URLSearchParams({ mulai: q.mulai, sampai: q.sampai, ...(q.pengguna ? { pengguna: q.pengguna } : {}) });
  res.json(await ke(a, 'GET', `/api/master/ekspor?${qs}`));
}));
r.get('/:id/rekap/harian', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'rekap-presensi');
  const t = String(req.query.tanggal ?? '');
  res.json(await ke(a, 'GET', `/api/master/rekap/harian${reTanggal.test(t) ? `?tanggal=${t}` : ''}`));
}));
r.get('/:id/rekap/pengguna/:uid', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'rekap-presensi');
  const uid = idP.parse(req.params.uid); const bulan = String(req.query.bulan ?? '');
  res.json(await ke(a, 'GET', `/api/master/rekap/pengguna/${uid}${reBulan.test(bulan) ? `?bulan=${bulan}` : ''}`));
}));
const skemaReset = z.object({ tanggal: z.string().regex(reTanggal), bagian: z.enum(['semua', 'pulang']), penggunaId: z.number().int().positive().optional() });
r.post('/:id/rekap/reset', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'rekap-presensi');
  const b = skemaReset.parse(req.body);
  res.json(await ke(a, 'POST', '/api/master/presensi/reset', b));
}));
r.get('/:id/rekap/foto/:pid/:jenis', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'rekap-presensi');
  const pid = idP.parse(req.params.pid); const jenis = z.string().regex(/^(datang|pulang|susulan|pulang-\d+)$/).parse(req.params.jenis);
  const f = await panggilBerkas(a.url, dekripsi(a.rahasia), `/api/master/foto/${pid}/${jenis}`);
  res.set({ 'Content-Type': f.tipe, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" });
  res.send(f.isi);
}));
r.get('/:id/rekap/foto-bukti/:kid', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'rekap-presensi');
  const kid = idP.parse(req.params.kid);
  const f = await panggilBerkas(a.url, dekripsi(a.rahasia), `/api/master/foto-bukti/${kid}`);
  res.set({ 'Content-Type': f.tipe, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" });
  res.send(f.isi);
}));

const skemaAturJam = z.object({ penggunaId: z.number().int().positive(), tanggal: z.string().regex(reTanggal),
  jamDatang: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), jamPulang: z.union([z.literal(''), z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)]) });
r.post('/:id/rekap/atur-jam', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'rekap-presensi');
  res.json(await ke(a, 'POST', '/api/master/presensi/atur', skemaAturJam.parse(req.body)));
}));

r.get('/:id/absensi-manual', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'absensi-manual');
  const st = String(req.query.status ?? '');
  res.json(await ke(a, 'GET', `/api/master/absensi-manual${/^(menunggu|disetujui|ditolak)$/.test(st) ? `?status=${st}` : ''}`));
}));
r.post('/:id/absensi-manual/:mid/putuskan', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'absensi-manual');
  const mid = idP.parse(req.params.mid);
  const b = z.object({ setuju: z.boolean(), catatan: z.string().max(500).optional() }).parse(req.body);
  res.json(await ke(a, 'POST', `/api/master/absensi-manual/${mid}/putuskan`, b));
}));
r.get('/:id/absensi-manual/:mid/bukti', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'absensi-manual');
  const mid = idP.parse(req.params.mid);
  const f = await panggilBerkas(a.url, dekripsi(a.rahasia), `/api/master/absensi-manual/${mid}/bukti`, true);
  const pdf = f.tipe === 'application/pdf';
  res.set({ 'Content-Type': f.tipe, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff',
    'Content-Disposition': `inline; filename="bukti-absensi-manual-${mid}.${pdf ? 'pdf' : 'jpg'}"`,
    'Content-Security-Policy': pdf ? "default-src 'none'" : "default-src 'none'; sandbox" });
  res.send(f.isi);
}));

r.get('/:id/riwayat', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'riwayat');
  res.json(await ke(a, 'GET', `/api/master/riwayat?${qSatker(req)}batas=150`));
}));
r.get('/:id/log-masuk', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'log-masuk');
  res.json(await ke(a, 'GET', `/api/master/log-masuk?${qSatker(req)}batas=200`));
}));
r.get('/:id/sesi', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'sesi');
  res.json(await ke(a, 'GET', `/api/master/sesi${qSatker(req) ? `?${qSatker(req).slice(0, -1)}` : ''}`));
}));
r.post('/:id/sesi/cabut', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'sesi');
  const p = z.union([z.object({ id: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/) }).strict(), z.object({ semuaSatker: z.number().int().positive() }).strict()]).safeParse(req.body);
  if (!p.success) return res.status(400).json({ pesan: 'Data tidak valid.' });
  await ke(a, 'POST', '/api/master/sesi/cabut', p.data);
  await catat(req, 'semuaSatker' in p.data ? 'akhiri_semua_sesi_satker' : 'akhiri_sesi', a.nama, 'semuaSatker' in p.data ? { satker: p.data.semuaSatker } : null);
  res.json({ ok: true });
}));

r.get('/:id/pengaturan', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'pengaturan');
  res.json(await ke(a, 'GET', '/api/master/pengaturan'));
}));
r.patch('/:id/pengaturan', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'pengaturan');
  const p = z.object({ nilai: z.record(z.string().regex(/^[a-z_]{2,40}$/), z.union([z.string().max(500), z.number(), z.boolean()])) }).strict().safeParse(req.body);
  if (!p.success) return res.status(400).json({ pesan: 'Data tidak valid.' });
  await ke(a, 'PATCH', '/api/master/pengaturan', p.data);
  await catat(req, 'ubah_pengaturan_aplikasi', a.nama, p.data.nilai);
  res.json({ ok: true });
}));

const Pengecualian = z.object({
  satkerId: z.number().int().positive().nullish(), peran: z.string().regex(/^[a-z0-9_-]{1,30}$/).nullish(),
  penggunaId: z.union([z.number().int(), z.string().regex(/^[\w.@:-]{1,80}$/)]).nullish(), aktif: z.boolean(), label: z.string().max(160).nullish(),
}).strict().refine((x) => x.satkerId != null || x.peran != null || x.penggunaId != null, 'Pengecualian harus menyebut satker, peran, atau pengguna.');
r.get('/:id/kendali-fitur', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'kendali-fitur');
  res.json(await ke(a, 'GET', '/api/master/kendali-fitur'));
}));
r.patch('/:id/kendali-fitur', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'kendali-fitur');
  const p = z.object({ kode: z.string().regex(/^[a-z0-9_-]{2,40}$/), aktif: z.boolean(), pengecualian: z.array(Pengecualian).max(300) }).strict().safeParse(req.body);
  if (!p.success) return res.status(400).json({ pesan: p.error.issues[0]?.message?.startsWith('Pengecualian') ? p.error.issues[0].message : 'Data tidak valid.' });
  await ke(a, 'PATCH', '/api/master/kendali-fitur', p.data);
  await catat(req, 'ubah_kendali_fitur', a.nama, { fitur: p.data.kode, aktif: p.data.aktif, pengecualian: p.data.pengecualian.length });
  res.json({ ok: true });
}));

const KodeBaru = z.object({
  jenis: z.enum(['diskon', 'akses']), kode: z.string().trim().max(40).default(''), nilai: z.number().int().positive().max(1100), kuota: z.number().int().positive().max(5000),
  sampai: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/).default(''), varian: z.string().regex(/^[a-z]{1,20}$/).default('pro'), organisasi: z.string().trim().max(80).default(''), catatan: z.string().trim().max(120).default(''),
  periode: z.array(z.string().max(10)).min(1).max(5).optional(), untuk: z.array(z.string().max(20)).max(10).optional(), tampil: z.boolean().optional(),
}).strict();
r.get('/:id/kode-promo', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'kode-promo');
  res.json(await ke(a, 'GET', '/api/master/kode'));
}));
r.post('/:id/kode-promo', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'kode-promo');
  const p = z.object({ daftar: z.array(KodeBaru).min(1).max(5) }).strict().safeParse(req.body);
  if (!p.success) return res.status(400).json({ pesan: 'Periksa lagi isian kodenya.' });
  const hasil = await ke(a, 'POST', '/api/master/kode', p.data);
  await catat(req, 'buat_kode_promo', a.nama, { kode: hasil.kode, jenis: p.data.daftar[0].jenis, nilai: p.data.daftar.map((x) => x.nilai) });
  res.json(hasil);
}));
r.post('/:id/cash-referral/awal', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'kode-promo');
  const p = z.object({ username: z.string().min(1).max(60), tahap: z.number().int().positive().max(500) }).strict().safeParse(req.body);
  if (!p.success) return res.status(400).json({ pesan: 'Data tidak valid.' });
  await ke(a, 'POST', '/api/master/hadiah/awal', p.data);
  await catat(req, 'ubah_cash_referral', a.nama, { ...p.data, status: 'dibayar' });
  res.json({ ok: true });
}));
r.patch('/:id/cash-referral/:hadiah', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'kode-promo');
  const id = z.coerce.number().int().positive().safeParse(req.params.hadiah), p = z.object({ status: z.enum(['menunggu', 'dibayar', 'batal']) }).strict().safeParse(req.body);
  if (!id.success || !p.success) return res.status(400).json({ pesan: 'Data tidak valid.' });
  await ke(a, 'PATCH', `/api/master/hadiah/${id.data}`, p.data);
  await catat(req, 'ubah_cash_referral', a.nama, { id: id.data, ...p.data });
  res.json({ ok: true });
}));
r.patch('/:id/kode-promo/:kode', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'kode-promo');
  const kode = z.string().regex(/^[A-Z0-9-]{4,24}$/).safeParse(req.params.kode), p = z.union([z.object({ aktif: z.boolean() }).strict(), z.object({ ubah: KodeBaru }).strict()]).safeParse(req.body);
  if (!kode.success || !p.success) return res.status(400).json({ pesan: 'Periksa lagi isian kodenya.' });
  const hasil = await ke(a, 'PATCH', `/api/master/kode/${kode.data}`, p.data);
  if ('aktif' in p.data) await catat(req, 'ubah_kode_promo', a.nama, { kode: kode.data, aktif: p.data.aktif });
  else await catat(req, 'edit_kode_promo', a.nama, { ...p.data.ubah, kode: hasil.kode, kodeLama: kode.data });
  res.json(hasil);
}));
r.post('/:id/kode-promo/:kode/hapus', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'kode-promo');
  const kode = z.string().regex(/^[A-Z0-9-]{4,24}$/).safeParse(req.params.kode);
  if (!kode.success) return res.status(400).json({ pesan: 'Data tidak valid.' });
  await ke(a, 'POST', `/api/master/kode/${kode.data}/hapus`);
  await catat(req, 'hapus_kode_promo', a.nama, { kode: kode.data });
  res.json({ ok: true });
}));

r.get('/:id/pesanan', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'pesanan');
  const cari = String(req.query.cari ?? '').trim().slice(0, 60);
  res.json(await ke(a, 'GET', `/api/master/pesanan${cari ? `?cari=${encodeURIComponent(cari)}` : ''}`));
}));
r.post('/:id/pesanan/:kode/:aksi', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'pesanan');
  const kode = z.string().regex(/^[A-Z0-9-]{4,60}$/).safeParse(req.params.kode), aksi = z.enum(['lunas', 'batal', 'refund']).safeParse(req.params.aksi);
  if (!kode.success || !aksi.success) return res.status(400).json({ pesan: 'Data tidak valid.' });
  const hasil = await ke(a, 'POST', `/api/master/pesanan/${kode.data}/${aksi.data}`);
  await catat(req, { lunas: 'setujui_pesanan', batal: 'tolak_pesanan', refund: 'refund_pesanan' }[aksi.data], a.nama, { kode: kode.data });
  res.json(hasil);
}));

const wajibBeban = (a: BarisAplikasi) => { if (a.info?.aplikasi !== 'tempa') throw new GalatAplikasi('Uji beban hanya tersedia untuk Tempa.', 400); };
r.get('/:id/uji-beban', h(async (req, res) => {
  const a = await ambil(req); wajibBeban(a);
  const u = keadaan(a.id);
  res.json({ jalan: u && !u.selesai ? { maks: u.maks, sedang: u.sedang, tahap: u.tahap } : null,
    riwayat: await q('SELECT id, waktu, tahap, henti, oleh FROM uji_beban WHERE aplikasi_id = $1 ORDER BY id DESC LIMIT 10', [a.id]) });
}));
r.post('/:id/uji-beban', h(async (req, res) => {
  const a = await ambil(req); wajibBeban(a);
  const p = z.object({ maks: z.union([z.literal(25), z.literal(50), z.literal(100), z.literal(200)]) }).strict().safeParse(req.body);
  if (!p.success) return res.status(400).json({ pesan: 'Pilih jumlah orang yang tersedia.' });
  await mulai(a.id, a.url, p.data.maks, req.akun!.username);
  await catat(req, 'uji_beban', a.nama, { maks: p.data.maks });
  res.json({ ok: true });
}));
r.post('/:id/uji-beban/batal', h(async (req, res) => { const a = await ambil(req); batalkan(a.id); res.json({ ok: true }); }));

const IzinKunci = z.enum(['baca', 'unggah', 'tetapkan']);
r.get('/:id/kunci-integrasi', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'kunci-integrasi');
  res.json(await ke(a, 'GET', '/api/master/kunci-integrasi'));
}));
r.post('/:id/kunci-integrasi', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'kunci-integrasi');
  const p = z.object({ nama: z.string().trim().min(3).max(80), izin: IzinKunci }).strict().safeParse(req.body);
  if (!p.success) return res.status(400).json({ pesan: p.error.issues[0]?.message || 'Data tidak valid.' });
  const hasil = await ke(a, 'POST', '/api/master/kunci-integrasi', p.data);
  await catat(req, 'buat_kunci_integrasi', a.nama, p.data);
  res.json(hasil);
}));
r.patch('/:id/kunci-integrasi/:kid', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'kunci-integrasi');
  const kid = idP.safeParse(req.params.kid);
  const p = z.object({ izin: IzinKunci.optional(), cabut: z.literal(true).optional() }).strict().safeParse(req.body);
  if (!kid.success || !p.success) return res.status(400).json({ pesan: 'Data tidak valid.' });
  await ke(a, 'PATCH', `/api/master/kunci-integrasi/${kid.data}`, p.data);
  await catat(req, p.data.cabut ? 'cabut_kunci_integrasi' : 'ubah_kunci_integrasi', a.nama, { kunci: kid.data, ...p.data });
  res.json({ ok: true });
}));

r.get('/:id/integrasi-pok', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'integrasi-pok');
  res.json(await ke(a, 'GET', '/api/master/integrasi-pok'));
}));
r.post('/:id/integrasi-pok', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'integrasi-pok');
  const p = z.object({ url: z.string().trim().min(8).max(200), kunci: z.string().trim().max(200).default('') }).strict().safeParse(req.body);
  if (!p.success) return res.status(400).json({ pesan: 'Data tidak valid.' });
  const hasil = await ke(a, 'POST', '/api/master/integrasi-pok', { url: periksaUrl(p.data.url), kunci: p.data.kunci });
  await catat(req, 'hubungkan_auto_pok', a.nama, { url: p.data.url, manual: true });
  res.json(hasil);
}));
r.post('/:id/integrasi-pok/putus', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'integrasi-pok');
  await ke(a, 'POST', '/api/master/integrasi-pok/putus');
  await catat(req, 'putuskan_auto_pok', a.nama);
  res.json({ ok: true });
}));
const EntriFasih = z.object({
  id: z.string().trim().max(40).optional(), nama: z.string().trim().max(160).default(''), survei: z.string().trim().min(1).max(200),
  periode: z.string().trim().max(60).default(''), kedeputian: z.string().trim().max(40).default(''), ro: z.string().trim().max(20).default(''),
  kataKunci: z.union([z.string().max(1000), z.array(z.string().max(80)).max(20)]).default(''), aktif: z.boolean().default(true),
  satker: z.union([z.string().max(4000), z.array(z.string().max(10)).max(600)]).default(''),
}).strict();
r.get('/:id/integrasi-fasih', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'integrasi-fasih');
  res.json(await ke(a, 'GET', '/api/master/integrasi-fasih'));
}));
r.post('/:id/integrasi-fasih', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'integrasi-fasih');
  const p = z.object({
    aktif: z.boolean(), url: z.string().trim().max(500).default(''), token: z.string().trim().max(4000).default(''), cookie: z.string().trim().max(8000).default(''),
    selangMenit: z.number().int().min(30).max(1440).default(60), katalog: z.array(EntriFasih).max(300).default([]),
  }).strict().safeParse(req.body);
  if (!p.success) return res.status(400).json({ pesan: 'Data tidak valid: ' + p.error.issues[0]?.message });
  await ke(a, 'POST', '/api/master/integrasi-fasih', p.data);
  await catat(req, 'atur_fasih', a.nama, { aktif: p.data.aktif, url: p.data.url, katalog: p.data.katalog.length, tokenDiganti: Boolean(p.data.token), cookieDiganti: Boolean(p.data.cookie) });
  res.json({ ok: true });
}));
r.post('/:id/integrasi-fasih/tarik', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'integrasi-fasih');
  const hasil = await ke(a, 'POST', '/api/master/integrasi-fasih/tarik');
  await catat(req, 'tarik_fasih', a.nama);
  res.json(hasil);
}));
r.post('/:id/integrasi-fasih/satker', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'integrasi-fasih');
  const p = z.object({ satkerId: z.number().int().positive(), aktif: z.boolean() }).strict().safeParse(req.body);
  if (!p.success) return res.status(400).json({ pesan: 'Data tidak valid.' });
  await ke(a, 'POST', '/api/master/integrasi-fasih/satker', p.data);
  await catat(req, 'atur_fasih_satker', a.nama, p.data);
  res.json({ ok: true });
}));
r.post('/:id/integrasi-fasih/putus', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'integrasi-fasih');
  await ke(a, 'POST', '/api/master/integrasi-fasih/putus');
  await catat(req, 'hapus_fasih', a.nama);
  res.json({ ok: true });
}));

r.post('/:id/integrasi-pok/otomatis', h(async (req, res) => {
  const a = await ambil(req); wajibFitur(a, 'integrasi-pok');
  const p = z.object({ sumber: z.number().int().positive(), izin: IzinKunci.default('baca') }).strict().safeParse(req.body);
  if (!p.success) return res.status(400).json({ pesan: 'Pilih aplikasi Auto POK.' });
  const sumber = await one<BarisAplikasi>('SELECT * FROM aplikasi WHERE id = $1 AND aktif', [p.data.sumber]);
  if (!sumber) return res.status(404).json({ pesan: 'Aplikasi Auto POK tidak ditemukan atau nonaktif.' });
  wajibFitur(sumber, 'kunci-integrasi');
  const k = await ke(sumber, 'POST', '/api/master/kunci-integrasi', { nama: `${a.nama} (otomatis dari Master Admin)`.slice(0, 80), izin: p.data.izin });
  try {
    await ke(a, 'POST', '/api/master/integrasi-pok', { url: sumber.url, kunci: k.kunci });
  } catch (e) {
    await ke(sumber, 'PATCH', `/api/master/kunci-integrasi/${k.id}`, { cabut: true }).catch(() => undefined);
    throw e;
  }
  await catat(req, 'hubungkan_auto_pok', a.nama, { sumber: sumber.nama, izin: p.data.izin, otomatis: true });
  res.json({ ok: true });
}));

r.post('/:id/sso', h(async (req, res) => {
  const a = await ambil(req);
  const p = z.object({ satkerId: z.number().int().positive().nullable().default(null), penggunaId: idPengguna.nullable().default(null) }).strict().safeParse(req.body ?? {});
  if (!p.success) return res.status(400).json({ pesan: 'Data tidak valid.' });
  if (multiSatker(a) && !p.data.satkerId) return res.status(400).json({ pesan: 'Pilih satker yang akan dibuka.' });
  const body: Record<string, unknown> = { nama: req.akun!.nama };
  if (multiSatker(a)) body.satkerId = p.data.satkerId;
  if (p.data.penggunaId) body.penggunaId = p.data.penggunaId;
  const hasil = await ke(a, 'POST', '/api/master/sso', body);
  if (typeof hasil?.url !== 'string' || !hasil.url.startsWith(a.url + '/api/sso/')) {
    const host = (() => { try { return new URL(hasil.url).host; } catch { return ''; } })();
    if (host !== new URL(a.url).host) return res.status(502).json({ pesan: 'Aplikasi mengembalikan tautan masuk yang tidak dikenal.' });
  }
  await catat(req, 'buka_aplikasi', a.nama, { satker: p.data.satkerId, akun: hasil.akun?.username ?? null });
  res.json({ url: hasil.url, akun: hasil.akun ?? null });
}));
