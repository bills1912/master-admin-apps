import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import express from 'express';
import request from 'supertest';
import * as OTPAuth from 'otpauth';

process.env.NODE_ENV = 'test';
process.env.ADMIN_PASSWORD = 'MasterAwal12345';
process.env.LOGIN_RATE_LIMIT = '50';
const { buatApp } = await import('../src/index.js');
const { migrate } = await import('../src/migrate.js');
const { pool } = await import('../src/db.js');
const { __jawabanUji } = await import('../src/lib/captcha.js');
await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
await migrate();
const app = buatApp();
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const ag = () => request.agent(app).set('User-Agent', UA).set('Host', '127.0.0.1').set('Origin', 'http://127.0.0.1');

const RAHASIA = 'rahasia-aplikasi-tiruan-minimal-32-karakter!!';
const diterima: { method: string; path: string; body: any }[] = [];
const tiruan = express();
tiruan.use(express.raw({ type: '*/*' }));
tiruan.get('/', (_q, r) => r.type('html').send('<script src="/a.js"></script><script src="https://lain.example/b.js"></script>'));
tiruan.get('/a.js', (_q, r) => r.type('js').send('1'));
tiruan.use((req, res, next) => {
  const isi = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  const harap = crypto.createHmac('sha256', RAHASIA).update(`${req.method}\n${req.originalUrl}\n${req.get('x-master-waktu')}\n${req.get('x-master-nonce')}\n${crypto.createHash('sha256').update(isi).digest('hex')}`).digest('hex');
  if (harap !== req.get('x-master-tanda')) return res.status(401).json({ pesan: 'tanda salah' });
  diterima.push({ method: req.method, path: req.originalUrl, body: isi.length ? JSON.parse(isi.toString()) : null });
  next();
});
let alamatResmi: string | undefined;
tiruan.get('/api/master/info', (_q, r) => r.json({ alamat: alamatResmi, aplikasi: 'tiruan', nama: 'Tiruan', protokol: 1, peran: [{ kode: 'admin', nama: 'Admin' }], jumlahSatker: 1, jumlahPengguna: 2, fitur: ['kode-promo', 'pesanan'] }));
tiruan.get('/api/master/pesanan', (_q, r) => r.json({ perlu: 1, menunggu: [], riwayat: [] }));
tiruan.post('/api/master/pesanan/:kode/:aksi', (_q, r) => r.json({ ok: true, sampai: null }));
tiruan.get('/api/master/kode', (_q, r) => r.json({ aturan: { teman: 10, awal: 10, tahap: 5, batas: 100 }, hadiah: [], kode: [], paket: [], periode: [], pengajak: [] }));
tiruan.post('/api/master/kode', (_q, r) => r.json({ kode: ['1BLN-ABCDE'] }));
tiruan.post('/api/master/kode/:kode/hapus', (_q, r) => r.json({ ok: true }));
tiruan.post('/api/master/hadiah/awal', (_q, r) => r.json({ ok: true }));
tiruan.patch('/api/master/hadiah/:id', (_q, r) => r.json({ ok: true }));
tiruan.patch('/api/master/kode/:kode', (_q, r) => r.json({ ok: true }));
tiruan.get('/api/master/satker', (_q, r) => r.json([{ id: 1, kode: '673517', kodeBps: '1220', nama: 'Satker Uji', aktif: true, jumlahPengguna: 2 }]));
tiruan.post('/api/master/satker', (_q, r) => r.json({ id: 2 }));
tiruan.post('/api/master/sso', (_q, r) => r.json({ url: 'http://evil.example/curi' }));
const server = tiruan.listen(0);
const alamatTiruan = `http://127.0.0.1:${(server.address() as any).port}`;

async function masuk(username: string, password: string) {
  const a = ag();
  const c = await a.get('/api/auth/captcha').expect(200);
  const r = await a.post('/api/auth/login').send({ username, password, captchaId: c.body.id, captchaJawaban: __jawabanUji(c.body.id) });
  return { a, r, csrf: r.body.csrf as string };
}
let m: { a: ReturnType<typeof ag>; csrf: string };
let rahasiaTotp = '';

test('header keamanan & anti-bot', async () => {
  const r = await ag().get('/api/health').expect(200);
  assert.match(r.headers['content-security-policy'], /frame-ancestors 'none'/);
  assert.match(r.headers['x-robots-tag'], /noindex/);
  await request(app).get('/api/auth/captcha').set('User-Agent', 'curl/8.0').expect(403);
});

test('login master pertama, wajib ganti password (min 12 karakter)', async () => {
  const { a, r, csrf } = await masuk('master', 'MasterAwal12345');
  assert.equal(r.status, 200);
  await a.get('/api/aplikasi').expect(403);
  await a.post('/api/auth/ganti-password').set('X-CSRF-Token', csrf).send({ passwordLama: 'MasterAwal12345', passwordBaru: 'Pendek12345' }).expect(400);
  await a.post('/api/auth/ganti-password').send({ passwordLama: 'MasterAwal12345', passwordBaru: 'SangatRahasia2027' }).expect(403);
  await a.post('/api/auth/ganti-password').set('X-CSRF-Token', csrf).send({ passwordLama: 'MasterAwal12345', passwordBaru: 'SangatRahasia2027' }).expect(200);
  await a.get('/api/aplikasi').expect(200);
  m = { a, csrf };
});

test('tanpa login semua tertutup', async () => {
  for (const p of ['/api/aplikasi', '/api/akun', '/api/riwayat', '/api/aplikasi/1/satker']) await ag().get(p).expect(401);
});

test('tambah aplikasi: rahasia salah ditolak, benar diterima, rahasia tidak pernah dikirim ke browser', async () => {
  const { a, csrf } = m;
  await a.post('/api/aplikasi').set('X-CSRF-Token', csrf).send({ nama: 'Tiruan', url: alamatTiruan, rahasia: 'x'.repeat(40) }).expect(502);
  await a.post('/api/aplikasi').set('X-CSRF-Token', csrf).send({ nama: 'Tiruan', url: alamatTiruan, rahasia: 'pendek' }).expect(400);
  await a.post('/api/aplikasi').set('X-CSRF-Token', csrf).send({ nama: 'Tiruan', url: 'ftp://contoh', rahasia: RAHASIA }).expect(400);
  const r = await a.post('/api/aplikasi').set('X-CSRF-Token', csrf).send({ nama: 'Tiruan', url: alamatTiruan + '/jalur/apa', rahasia: RAHASIA }).expect(200);
  assert.equal(r.body.url, alamatTiruan);
  assert.equal(r.body.rahasia, undefined);
  const l = await a.get('/api/aplikasi').expect(200);
  assert.ok(!JSON.stringify(l.body).includes(RAHASIA));
  const db = await pool.query('SELECT rahasia FROM aplikasi');
  assert.ok(!db.rows[0].rahasia.includes(RAHASIA));
});

test('jembatan ke aplikasi memakai tanda tangan & hanya jalur tetap', async () => {
  const { a, csrf } = m;
  const id = (await a.get('/api/aplikasi')).body[0].id;
  const s = await a.get(`/api/aplikasi/${id}/satker`).expect(200);
  assert.equal(s.body[0].kode, '673517');
  await a.post(`/api/aplikasi/${id}/satker`).set('X-CSRF-Token', csrf).send({ kode: '123', nama: 'X' }).expect(400);
  await a.post(`/api/aplikasi/${id}/satker`).set('X-CSRF-Token', csrf).set('Content-Type', 'application/json').send('{"kode":"999999","kodeBps":"9999","nama":"Satker Baru","__proto__":{"admin":true}}').expect(400);
  await a.post(`/api/aplikasi/${id}/satker`).set('X-CSRF-Token', csrf).send({ kode: '999999', kodeBps: '9999', nama: 'Satker Baru' }).expect(200);
  assert.deepEqual(diterima.at(-1)?.body, { kode: '999999', kodeBps: '9999', nama: 'Satker Baru' });
  await a.get(`/api/aplikasi/${id}/satker/..%2F..%2Finfo/pengguna`).expect((x) => assert.ok(x.status === 400 || x.status === 404));
  const sso = await a.post(`/api/aplikasi/${id}/sso`).set('X-CSRF-Token', csrf).send({ satkerId: 1 });
  assert.equal(sso.status, 502);
  const ser = await a.post('/api/aplikasi/satker-serentak').set('X-CSRF-Token', csrf).send({ kode: '888888', kodeBps: '8888', nama: 'Serentak', aplikasi: [id, 9999] }).expect(200);
  assert.equal(ser.body.hasil.filter((x: any) => x.ok).length, 1);
});

test('kode promo diteruskan ke aplikasi dan tercatat', async () => {
  const { a, csrf } = m;
  const id = (await a.get('/api/aplikasi')).body[0].id, url = `/api/aplikasi/${id}/kode-promo`;
  assert.equal((await a.get(url).expect(200)).body.aturan.teman, 10);
  await a.post(url).send({ jenis: 'diskon', kode: 'AWALTAHUN', nilai: 20, kuota: 50 }).expect(403);
  await a.post(url).set('X-CSRF-Token', csrf).send({ jenis: 'lain', kode: 'AWALTAHUN', nilai: 20, kuota: 50 }).expect(400);
  assert.deepEqual((await a.post(url).set('X-CSRF-Token', csrf).send({ daftar: [{ jenis: 'diskon', kode: '1BLN-ABCDE', nilai: 20, kuota: 50, periode: ['1'], untuk: [] }] }).expect(200)).body.kode, ['1BLN-ABCDE']);
  assert.deepEqual(diterima.at(-1)?.body.daftar[0].periode, ['1']);
  await a.patch(`${url}/AWALTAHUN`).set('X-CSRF-Token', csrf).send({ aktif: false }).expect(200);
  assert.deepEqual(diterima.at(-1), { method: 'PATCH', path: '/api/master/kode/AWALTAHUN', body: { aktif: false } });
  const isiBaru = { jenis: 'diskon', kode: 'AWALTAHUN', nilai: 30, kuota: 5, periode: ['12'], untuk: [] };
  await a.patch(`${url}/AWALTAHUN`).set('X-CSRF-Token', csrf).send({ ubah: isiBaru }).expect(200);
  assert.equal(diterima.at(-1)?.body.ubah.nilai, 30);
  await a.patch(`${url}/AWALTAHUN`).set('X-CSRF-Token', csrf).send({ ubah: { ...isiBaru, kuota: 0 } }).expect(400);
  await a.post(`${url}/AWALTAHUN/hapus`).send({}).expect(403);
  await a.post(`${url}/AWALTAHUN/hapus`).set('X-CSRF-Token', csrf).send({}).expect(200);
  assert.equal(diterima.at(-1)?.path, '/api/master/kode/AWALTAHUN/hapus');
  const cash = `/api/aplikasi/${id}/cash-referral`;
  await a.patch(`${cash}/3`).set('X-CSRF-Token', csrf).send({ status: 'dibayar' }).expect(200);
  assert.deepEqual(diterima.at(-1), { method: 'PATCH', path: '/api/master/hadiah/3', body: { status: 'dibayar' } });
  await a.patch(`${cash}/3`).set('X-CSRF-Token', csrf).send({ status: 'lunas' }).expect(400);
  await a.post(`${cash}/awal`).set('X-CSRF-Token', csrf).send({ username: 'budi', tahap: 1 }).expect(200);
  assert.deepEqual(diterima.at(-1), { method: 'POST', path: '/api/master/hadiah/awal', body: { username: 'budi', tahap: 1 } });
  await a.post(`${cash}/awal`).set('X-CSRF-Token', csrf).send({ username: 'budi', tahap: 0 }).expect(400);
  await a.patch(`${cash}/abc`).set('X-CSRF-Token', csrf).send({ status: 'dibayar' }).expect(400);
  await a.patch(`${url}/..%2Finfo`).set('X-CSRF-Token', csrf).send({ aktif: false }).expect(400);
  assert.ok((await a.get('/api/riwayat')).body.baris.some((b: any) => b.aksi === 'buat_kode_promo'));
  await ag().get(url).expect(401);
});

test('persetujuan pesanan diteruskan dan tercatat', async () => {
  const { a, csrf } = m;
  const url = `/api/aplikasi/${(await a.get('/api/aplikasi')).body[0].id}/pesanan`;
  assert.equal((await a.get(`${url}?cari=${encodeURIComponent('budi & x')}`).expect(200)).body.perlu, 1);
  assert.equal(diterima.at(-1)?.path, '/api/master/pesanan?cari=budi%20%26%20x');
  await a.post(`${url}/TMP-1-ABC/lunas`).send({}).expect(403);
  await a.post(`${url}/TMP-1-ABC/lunas`).set('X-CSRF-Token', csrf).send({}).expect(200);
  assert.equal(diterima.at(-1)?.path, '/api/master/pesanan/TMP-1-ABC/lunas');
  await a.post(`${url}/TMP-1-ABC/hapus`).set('X-CSRF-Token', csrf).send({}).expect(400);
  await a.post(`${url}/..%2Finfo/lunas`).set('X-CSRF-Token', csrf).send({}).expect(400);
  assert.ok((await a.get('/api/riwayat')).body.baris.some((b: any) => b.aksi === 'setujui_pesanan'));
  await ag().get(url).expect(401);
});

test('alamat aplikasi mengikuti alamat resminya', async () => {
  const { a, csrf } = m;
  const app0 = (await a.get('/api/aplikasi')).body[0], cek = async () => (await a.post(`/api/aplikasi/${app0.id}/cek`).set('X-CSRF-Token', csrf).send({}).expect(200)).body.aplikasi.url;
  alamatResmi = 'http://127.0.0.1:9';
  assert.equal(await cek(), app0.url);
  alamatResmi = app0.url.replace('127.0.0.1', 'localhost');
  assert.equal(await cek(), alamatResmi);
  alamatResmi = app0.url;
  assert.equal(await cek(), app0.url);
  alamatResmi = undefined;
});

test('verifikasi 2 langkah: aktifkan lalu login wajib kode', async () => {
  const { a, csrf } = m;
  const mulai = await a.post('/api/auth/2fa/mulai').set('X-CSRF-Token', csrf).send({}).expect(200);
  assert.match(mulai.body.qr, /^data:image\/png;base64,/);
  rahasiaTotp = mulai.body.rahasia;
  const kode = () => new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(rahasiaTotp), digits: 6, period: 30 }).generate();
  await a.post('/api/auth/2fa/aktifkan').set('X-CSRF-Token', csrf).send({ kode: '000000' }).expect(400);
  await a.post('/api/auth/2fa/aktifkan').set('X-CSRF-Token', csrf).send({ kode: kode() }).expect(200);
  const { a: b, r } = await masuk('master', 'SangatRahasia2027');
  assert.equal(r.body.perlu2fa, true);
  assert.equal(r.body.csrf, undefined);
  await b.get('/api/aplikasi').expect(401);
  await b.post('/api/auth/login-2fa').send({ tiket: r.body.tiket, kode: '123456' }).expect(401);
  const ok = await b.post('/api/auth/login-2fa').send({ tiket: r.body.tiket, kode: kode() }).expect(200);
  assert.ok(ok.body.csrf);
  await b.post('/api/auth/login-2fa').send({ tiket: r.body.tiket, kode: kode() }).expect(410);
  const db = await pool.query('SELECT totp_rahasia FROM akun WHERE username = $1', ['master']);
  assert.ok(!String(db.rows[0].totp_rahasia).includes(rahasiaTotp));
});

test('akun master tambahan & riwayat', async () => {
  const { a, csrf } = m;
  const n = await a.post('/api/akun').set('X-CSRF-Token', csrf).send({ username: 'cadangan', nama: 'Master Cadangan' }).expect(200);
  assert.ok(n.body.passwordSementara);
  await a.patch(`/api/akun/${n.body.id}`).set('X-CSRF-Token', csrf).send({ aktif: false }).expect(200);
  const self = (await a.get('/api/akun')).body.find((x: any) => x.username === 'master');
  await a.patch(`/api/akun/${self.id}`).set('X-CSRF-Token', csrf).send({ aktif: false }).expect(400);
  const rw = await a.get('/api/riwayat').expect(200);
  const aksi = rw.body.baris.map((b: any) => b.aksi);
  for (const x of ['tambah_aplikasi', 'tambah_satker', 'aktifkan_2fa', 'tambah_akun_master']) assert.ok(aksi.includes(x), x);
});

test('uji beban hanya untuk Tempa, satu per satu, dan tersimpan', async () => {
  const { a, csrf } = m, id = (await a.get('/api/aplikasi')).body[0].id, kirim = (b: object) => a.post(`/api/aplikasi/${id}/uji-beban`).set('X-CSRF-Token', csrf).send(b);
  await kirim({ maks: 25 }).expect(400);
  await pool.query(`UPDATE aplikasi SET info = jsonb_set(info, '{aplikasi}', '"tempa"'), dicek_pada = now() WHERE id = $1`, [id]);
  await kirim({ maks: 5000 }).expect(400);
  await a.post(`/api/aplikasi/${id}/uji-beban`).send({ maks: 25 }).expect(403);
  await kirim({ maks: 25 }).expect(200);
  await kirim({ maks: 25 }).expect((r) => assert.ok([409, 429].includes(r.status)));
  let d: any; for (let i = 0; i < 100; i++) { d = (await a.get(`/api/aplikasi/${id}/uji-beban`).expect(200)).body; if (!d.jalan) break; await new Promise((s) => setTimeout(s, 50)); }
  assert.equal(d.riwayat.length, 1);
  assert.deepEqual(d.riwayat[0].tahap.map((t: any) => [t.orang, t.permintaan, t.gagal]), [[10, 20, 0], [25, 50, 0]]);
  await kirim({ maks: 25 }).expect(429);
});

test('penguncian akun setelah 5 kali gagal', async () => {
  for (let i = 0; i < 5; i++) await masuk('master', 'salah-' + i);
  const { r } = await masuk('master', 'SangatRahasia2027');
  assert.equal(r.status, 423);
});

test.after(async () => { server.close(); await pool.end(); });
