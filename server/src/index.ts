import express, { type NextFunction, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { migrate } from './migrate.js';
import { pool } from './db.js';
import { pasangKeamanan } from './lib/security.js';
import { cekCsrf, muatSesi, wajibLogin } from './lib/auth.js';
import { r as rAuth } from './routes/auth.js';
import { r as rAplikasi, segarkanBasi } from './routes/aplikasi.js';
import { rAkun, rRiwayat } from './routes/lain.js';

export function buatApp() {
  const app = express();
  pasangKeamanan(app);
  app.use(compression());
  app.use(cookieParser());
  app.use('/api', express.json({ limit: '100kb', strict: true }));
  app.get('/api/health', async (_req, res) => {
    try { await pool.query('SELECT 1'); res.json({ ok: true }); } catch { res.status(503).json({ ok: false }); }
  });
  app.use('/api', muatSesi);
  app.use('/api/auth', rAuth);
  const api = express.Router();
  api.use(wajibLogin, cekCsrf);
  api.use('/aplikasi', rAplikasi);
  api.use('/akun', rAkun);
  api.use('/riwayat', rRiwayat);
  app.use('/api', api);
  app.use('/api', (_req, res) => { res.status(404).json({ pesan: 'Alamat tidak ditemukan.' }); });

  const here = path.dirname(fileURLToPath(import.meta.url));
  const webDist = path.resolve(here, '../../web/dist');
  if (fs.existsSync(webDist)) {
    app.use(express.static(webDist, { index: false, maxAge: '1y', immutable: true, setHeaders: (res, p) => { if (p.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache'); } }));
    app.get(/^\/(?!api\/).*/, (_req, res) => { res.setHeader('Cache-Control', 'no-cache'); res.sendFile(path.join(webDist, 'index.html')); });
  }
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    if (err?.type === 'entity.too.large') return res.status(413).json({ pesan: 'Ukuran data terlalu besar.' });
    if (err?.type === 'entity.parse.failed') return res.status(400).json({ pesan: 'Format data tidak valid.' });
    if (err?.name === 'ZodError') return res.status(400).json({ pesan: 'Data tidak valid.' });
    console.error('[galat]', err);
    res.status(500).json({ pesan: 'Terjadi kesalahan pada server. Silakan coba lagi.' });
  });
  return app;
}

const langsung = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (langsung) {
  if (!config.databaseUrl) { console.error('DATABASE_URL belum diatur.'); process.exit(1); }
  if (config.isProd && !/^[0-9a-f]{64}$/i.test(config.kunciEnkripsi)) { console.error('KUNCI_ENKRIPSI belum diatur (64 karakter hex).'); process.exit(1); }
  await migrate();
  setInterval(() => { pool.query('DELETE FROM sesi WHERE kedaluwarsa < now()').catch(() => {}); }, 30 * 60_000).unref();
  // info & versi aplikasi tersambung disegarkan otomatis setiap 5 menit (dan 15 detik setelah menyala)
  setTimeout(() => { void segarkanBasi(); }, 15_000).unref();
  setInterval(() => { void segarkanBasi(); }, 5 * 60_000).unref();
  buatApp().listen(config.port, () => console.log(`[master-admin] berjalan di port ${config.port}`));
}
