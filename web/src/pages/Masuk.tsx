import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from 'motion/react';
import { ArrowLeft, Eye, EyeOff, KeyRound, Loader2, RefreshCw, ShieldCheck, Smartphone, User as UserIcon } from 'lucide-react';
import { api, ApiError, type Akun } from '../lib/api';
import { useSesi } from '../lib/sesi';
import { Tombol, cx } from '../components/ui';
import { Logo } from '../components/Logo';
import { Kredit } from '../components/Kredit';

/* ------------------------------------------------------------------ */
/* Latar: garis kontur topografi — tergambar pelan sekali saat dibuka, */
/* lalu diam. Tenang, tidak berputar, tidak berkedip.                  */
/* ------------------------------------------------------------------ */
function konturPath(cx: number, cy: number, r: number, seed: number) {
  const n = 72; const pts: string[] = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2;
    const g = 1 + 0.09 * Math.sin(3 * t + seed) + 0.05 * Math.sin(5 * t + seed * 1.7) + 0.03 * Math.cos(7 * t + seed * 0.6);
    pts.push(`${(cx + Math.cos(t) * r * g * 1.25).toFixed(1)},${(cy + Math.sin(t) * r * g).toFixed(1)}`);
  }
  return 'M' + pts.join('L') + 'Z';
}
const KONTUR = [
  ...Array.from({ length: 9 }, (_, i) => ({ d: konturPath(1180, 140, 70 + i * 58, 0.4 + i * 0.22), i })),
  ...Array.from({ length: 7 }, (_, i) => ({ d: konturPath(180, 860, 60 + i * 62, 2.1 + i * 0.3), i })),
];

/** Latar hijau dengan garis kontur dan butiran halus */
export function LatarJaringan() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_15%_10%,#2c5a4a_0%,transparent_55%),radial-gradient(90%_70%_at_100%_100%,#183a2f_0%,transparent_60%)]" />
      <svg viewBox="0 0 1440 960" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
        {KONTUR.map((k, idx) => (
          <motion.path key={idx} d={k.d} fill="none" stroke="#f5f1e8" strokeWidth={k.i % 3 === 0 ? 1.1 : 0.7}
            strokeOpacity={k.i % 3 === 0 ? 0.16 : 0.08}
            initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 2.4, delay: 0.15 + k.i * 0.09, ease: [0.4, 0, 0.2, 1] }} />
        ))}
      </svg>
      <svg className="absolute inset-0 size-full opacity-[0.07] mix-blend-overlay">
        <filter id="butir"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" /></filter>
        <rect width="100%" height="100%" filter="url(#butir)" />
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Panel kiri: judul editorial + tumpukan kartu pratinjau aplikasi.    */
/* ------------------------------------------------------------------ */
const APLIKASI = [
  { nama: 'Auto POK', ket: 'Anggaran & revisi', satker: 3 },
  { nama: 'Seemitra Lite', ket: 'Administrasi mitra', satker: 5 },
];

function PanelSambutan() {
  const mx = useMotionValue(0); const my = useMotionValue(0);
  const x = useSpring(useTransform(mx, [-1, 1], [-6, 6]), { stiffness: 50, damping: 20 });
  const y = useSpring(useTransform(my, [-1, 1], [-5, 5]), { stiffness: 50, damping: 20 });
  useEffect(() => {
    const h = (e: PointerEvent) => { mx.set((e.clientX / window.innerWidth) * 2 - 1); my.set((e.clientY / window.innerHeight) * 2 - 1); };
    window.addEventListener('pointermove', h); return () => window.removeEventListener('pointermove', h);
  }, [mx, my]);
  const naik = (d: number) => ({ initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { delay: d, duration: 0.7, ease: [0.2, 0.8, 0.2, 1] as const } });

  return (
    <div className="max-w-[480px] text-kertas">
      <motion.div {...naik(0.2)} className="flex items-center gap-3 text-[11px] font-semibold tracking-[0.22em] text-kuningan-muda/80 uppercase">
        <span className="h-px w-8 bg-kuningan" /> Pusat kendali
      </motion.div>
      <motion.h1 {...naik(0.32)} className="mt-5 font-display text-[52px] leading-[1.02] font-medium tracking-[-0.02em]">
        Satu pintu,<br /><span className="text-[#e3bf72] italic">semua satker</span><br />tertata rapi.
      </motion.h1>
      <motion.p {...naik(0.45)} className="mt-5 max-w-sm text-[15px] leading-relaxed text-kertas/70">
        Atur satker, akun, dan akses di seluruh aplikasi Anda dari satu tempat.
      </motion.p>

      <motion.div style={{ x, y }} className="relative mt-10 h-[210px]">
        {APLIKASI.map((a, i) => (
          <motion.div key={a.nama}
            initial={{ opacity: 0, y: 30, rotate: 0 }} animate={{ opacity: 1, y: 0, rotate: i ? 1.5 : -1.5 }}
            transition={{ delay: 0.6 + i * 0.15, type: 'spring', stiffness: 120, damping: 18 }}
            style={{ left: i * 120, top: i * 96, zIndex: 2 - i }}
            className="absolute w-[300px] rounded-2xl border border-kertas/15 bg-[#2a5546]/90 p-4 shadow-[0_24px_50px_-20px_rgb(0_0_0/0.5)] backdrop-blur-md">
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-xl bg-kertas/90 font-display text-lg font-semibold text-hutan">{a.nama[0]}</div>
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-semibold">{a.nama}</div>
                <div className="text-[12px] text-kertas/60">{a.ket}</div>
              </div>
              <span className="flex items-center gap-1.5 rounded-full bg-[#8fc7a8]/15 px-2 py-0.5 text-[11px] font-medium text-[#a9d8bd]">
                <span className="size-1.5 rounded-full bg-[#8fc7a8]" />Terhubung
              </span>
            </div>
            <div className="mt-3.5 flex gap-1.5">
              {Array.from({ length: 6 }).map((_, j) => (
                <motion.span key={j} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 1 + i * 0.15 + j * 0.05, duration: 0.4 }}
                  className={cx('h-1.5 flex-1 origin-left rounded-full', j < a.satker ? 'bg-kuningan/80' : 'bg-kertas/15')} />
              ))}
            </div>
          </motion.div>
        ))}
      </motion.div>

      <motion.div {...naik(1.1)} className="mt-6 flex gap-8 border-t border-kertas/10 pt-5 text-[12px] text-kertas/55">
        {['Satker', 'Akun', 'Akses'].map((t, i) => (
          <div key={t}><span className="mr-2 font-display text-kuningan-muda/70 italic">0{i + 1}</span>{t}</div>
        ))}
      </motion.div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
declare global { interface Window { turnstile?: any } }
type Captcha = { mode: 'gambar'; id: string; svg: string } | { mode: 'turnstile'; siteKey: string };

export default function Masuk() {
  const { masuk, pesanKeluar } = useSesi();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [lihat, setLihat] = useState(false);
  const [captcha, setCaptcha] = useState<Captcha | null>(null);
  const [jawaban, setJawaban] = useState('');
  const [tsToken, setTsToken] = useState('');
  const [galat, setGalat] = useState(pesanKeluar);
  const [proses, setProses] = useState(false);
  const [tiket, setTiket] = useState<string | null>(null);
  const [kode, setKode] = useState('');
  const [sukses, setSukses] = useState<Akun | null>(null);
  const [goyang, setGoyang] = useState(0);
  const tsRef = useRef<HTMLDivElement>(null);
  const tsWidget = useRef<string | null>(null);

  const muatCaptcha = async () => {
    setJawaban('');
    try { setCaptcha(await api<Captcha>('/auth/captcha')); } catch (e) { setGalat((e as Error).message); }
  };
  useEffect(() => { muatCaptcha(); }, []);
  useEffect(() => {
    if (captcha?.mode !== 'turnstile') return;
    const render = () => {
      if (!tsRef.current || !window.turnstile) return;
      if (tsWidget.current) window.turnstile.remove(tsWidget.current);
      tsWidget.current = window.turnstile.render(tsRef.current, { sitekey: captcha.siteKey, theme: 'light', language: 'id', callback: (t: string) => setTsToken(t), 'expired-callback': () => setTsToken('') });
    };
    if (window.turnstile) { render(); return; }
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.async = true; s.onload = render; document.head.appendChild(s);
  }, [captcha]);

  const selesai = (r: { akun: Akun; csrf: string }) => { setSukses(r.akun); setTimeout(() => masuk(r.akun, r.csrf), 1100); };
  const gagal = (err: unknown) => { setGalat((err as ApiError).message); setGoyang((g) => g + 1); };

  const kirim = async (e: React.FormEvent) => {
    e.preventDefault(); setGalat('');
    if (!username || !password) { setGalat('Isi username dan password.'); setGoyang((g) => g + 1); return; }
    setProses(true);
    try {
      const r = await api<{ akun: Akun; csrf: string } & { perlu2fa?: boolean; tiket?: string }>('/auth/login', {
        body: { username, password, ...(captcha?.mode === 'gambar' ? { captchaId: captcha.id, captchaJawaban: jawaban } : { turnstileToken: tsToken }) },
      });
      if (r.perlu2fa && r.tiket) { setTiket(r.tiket); setKode(''); } else selesai(r);
    } catch (err) {
      gagal(err); setPassword(''); muatCaptcha();
      if (tsWidget.current && window.turnstile) window.turnstile.reset(tsWidget.current);
    } finally { setProses(false); }
  };
  // "Percayai perangkat ini": bawaannya tercentang, pilihan terakhir diingat di peramban ini
  const [ingat, setIngat] = useState(() => { try { return localStorage.getItem('ma-ingat-perangkat') !== '0'; } catch { return true; } });
  const ubahIngat = (v: boolean) => { setIngat(v); try { localStorage.setItem('ma-ingat-perangkat', v ? '1' : '0'); } catch { /* abaikan */ } };
  const kirim2fa = async (k = kode) => {
    if (k.length !== 6) return;
    setProses(true); setGalat('');
    try { selesai(await api<{ akun: Akun; csrf: string }>('/auth/login-2fa', { body: { tiket, kode: k, ingat } })); }
    catch (err) { gagal(err); setKode(''); if ((err as ApiError).status === 410) { setTiket(null); muatCaptcha(); } }
    finally { setProses(false); }
  };

  return (
    <div className="relative min-h-svh overflow-hidden bg-hutan">
      <LatarJaringan />
      <div className="relative mx-auto grid min-h-svh max-w-6xl items-center gap-10 px-5 py-10 lg:grid-cols-[1.05fr_1fr] lg:px-10">
        <div className="hidden lg:block">
          <PanelSambutan />
        </div>

        <motion.div key={goyang} animate={goyang ? { x: [0, -12, 10, -6, 4, 0] } : {}} transition={{ duration: 0.45 }} className="mx-auto w-full max-w-[420px]">
          <motion.div initial={{ opacity: 0, y: 30 }} animate={sukses ? { y: -30, opacity: 0, scale: 0.94, transition: { delay: 0.75, duration: 0.35 } } : { opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 160, damping: 20 }}
            className="relative overflow-hidden rounded-[28px] bg-kartu p-7 shadow-[0_40px_80px_-30px_rgb(0_0_0/0.55)] sm:p-9">
            <div className="mb-7 flex items-center gap-3">
              <motion.div initial={{ rotate: -180, scale: 0 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: 'spring', delay: 0.15 }} className="grid size-12 place-items-center rounded-2xl bg-hutan text-kertas">
                <Logo className="size-7" />
              </motion.div>
              <div>
                <div className="font-display text-2xl leading-none font-semibold">Master Admin</div>
                <div className="mt-1 text-[13px] text-tinta-2">Pusat kendali seluruh aplikasi</div>
              </div>
            </div>

            <AnimatePresence mode="popLayout" initial={false}>
              {!tiket ? (
                <motion.form key="sandi" onSubmit={kirim} className="space-y-4" initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }}>
                  <label className="block">
                    <span className="mb-1.5 block text-[13px] font-semibold">Username</span>
                    <div className="flex h-12 items-center gap-2 rounded-xl border border-garis bg-white px-3.5 transition focus-within:border-hutan focus-within:ring-4 focus-within:ring-hutan/10">
                      <UserIcon className="size-4 text-tinta-2" />
                      <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={50} className="h-full w-full bg-transparent text-[15px] outline-none" autoFocus />
                    </div>
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-[13px] font-semibold">Password</span>
                    <div className="flex h-12 items-center gap-2 rounded-xl border border-garis bg-white px-3.5 transition focus-within:border-hutan focus-within:ring-4 focus-within:ring-hutan/10">
                      <KeyRound className="size-4 text-tinta-2" />
                      <input type={lihat ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" maxLength={128} className="h-full w-full bg-transparent text-[15px] outline-none" />
                      <button type="button" onClick={() => setLihat(!lihat)} className="rounded-lg p-1 text-tinta-2 hover:text-tinta" aria-label={lihat ? 'Sembunyikan password' : 'Tampilkan password'}>{lihat ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
                    </div>
                  </label>
                  <div>
                    <span className="mb-1.5 flex items-center gap-1.5 text-[13px] font-semibold"><ShieldCheck className="size-4 text-hutan" /> Verifikasi bukan robot</span>
                    {captcha?.mode === 'turnstile' ? <div ref={tsRef} className="min-h-[65px]" /> : (
                      <div className="flex items-center gap-2">
                        <div className="relative h-14 w-[170px] shrink-0 overflow-hidden rounded-xl border border-garis bg-[#f4f1ea]">
                          {captcha?.mode === 'gambar' ? <img src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(captcha.svg)} alt="Kode CAPTCHA" className="h-full w-full select-none" draggable={false} />
                            : <div className="grid h-full place-items-center"><Loader2 className="size-5 animate-spin text-tinta-2" /></div>}
                        </div>
                        <motion.button type="button" whileTap={{ rotate: 180 }} onClick={muatCaptcha} className="grid size-10 shrink-0 place-items-center rounded-xl border border-garis text-tinta-2 hover:text-hutan" aria-label="Ganti gambar CAPTCHA"><RefreshCw className="size-4" /></motion.button>
                        <input value={jawaban} onChange={(e) => setJawaban(e.target.value.replace(/\s/g, '').slice(0, 8))} placeholder="Ketik kode" autoComplete="off" autoCapitalize="none" spellCheck={false}
                          className="h-14 w-full min-w-0 rounded-xl border border-garis bg-white px-3 text-center text-lg font-semibold tracking-[0.2em] outline-none placeholder:text-sm placeholder:font-normal placeholder:tracking-normal focus:border-hutan focus:ring-4 focus:ring-hutan/10" />
                      </div>
                    )}
                  </div>
                  <AnimatePresence>{galat && <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="rounded-xl bg-bata-muda px-3.5 py-2.5 text-[13px] font-medium text-bata">{galat}</motion.div>}</AnimatePresence>
                  <Tombol type="submit" memuat={proses} className="h-12 w-full text-[15px]">Masuk</Tombol>
                </motion.form>
              ) : (
                <motion.div key="2fa" className="space-y-4" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }}>
                  <div className="flex items-start gap-3 rounded-2xl bg-hutan-muda p-4 text-sm"><Smartphone className="mt-0.5 size-5 shrink-0 text-hutan" /><span>Buka aplikasi autentikator di HP Anda, lalu ketik <b>kode 6 angka</b> untuk Master Admin.</span></div>
                  <KotakKode nilai={kode} ubah={(v) => { setKode(v); if (v.length === 6) kirim2fa(v); }} disabled={proses} />
                  <motion.button type="button" whileTap={{ scale: 0.98 }} onClick={() => ubahIngat(!ingat)} aria-pressed={ingat}
                    className={cx('flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition', ingat ? 'border-hutan/40 bg-hutan-muda/50' : 'border-garis hover:border-tinta-2/40')}>
                    <span className={cx('mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border-2 transition', ingat ? 'border-hutan bg-hutan text-kertas' : 'border-garis bg-white')}>
                      <AnimatePresence>{ingat && <motion.svg initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} exit={{ opacity: 0 }} viewBox="0 0 16 16" className="size-3.5"><motion.path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.25 }} /></motion.svg>}</AnimatePresence>
                    </span>
                    <span className="text-[13px] leading-snug"><b className="block">Percayai perangkat ini</b><span className="text-tinta-2">Lain kali di peramban ini cukup password, tanpa kode. Jangan centang di komputer umum.</span></span>
                  </motion.button>
                  <AnimatePresence>{galat && <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="rounded-xl bg-bata-muda px-3.5 py-2.5 text-[13px] font-medium text-bata">{galat}</motion.div>}</AnimatePresence>
                  <Tombol memuat={proses} disabled={kode.length !== 6} onClick={() => kirim2fa()} className="h-12 w-full text-[15px]">Verifikasi</Tombol>
                  <button onClick={() => { setTiket(null); setGalat(''); muatCaptcha(); }} className="mx-auto flex items-center gap-1.5 text-sm text-tinta-2 hover:text-tinta"><ArrowLeft className="size-4" />Kembali</button>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {sukses && (
                <motion.div className="absolute inset-0 grid place-items-center bg-kartu/85 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <div className="relative grid place-items-center">
                    {[0, 1, 2].map((i) => <motion.span key={i} className="absolute size-20 rounded-full border-2 border-hutan" initial={{ scale: 0.4, opacity: 0.8 }} animate={{ scale: 2.4, opacity: 0 }} transition={{ delay: i * 0.18, duration: 0.9 }} />)}
                    <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 14 }} className="grid size-20 place-items-center rounded-full bg-hutan text-kertas"><Logo className="size-10" /></motion.div>
                    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="mt-4 text-sm font-semibold text-hutan">Terhubung, {sukses.nama.split(' ')[0]}</motion.div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
          <p className="mt-5 text-center text-[11px] text-kertas/60">Hanya untuk pengelola. Setiap tindakan tercatat.</p>
          <Kredit gelap className="mt-4" />
        </motion.div>
      </div>
    </div>
  );
}

/** Enam kotak kode verifikasi (bisa ditempel sekaligus) */
export function KotakKode({ nilai, ubah, disabled }: { nilai: string; ubah: (v: string) => void; disabled?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  return (
    <div className="relative" onClick={() => ref.current?.focus()}>
      <input ref={ref} value={nilai} disabled={disabled} inputMode="numeric" autoComplete="one-time-code" maxLength={6} aria-label="Kode verifikasi 6 angka"
        onChange={(e) => ubah(e.target.value.replace(/\D/g, '').slice(0, 6))} className="absolute inset-0 opacity-0" />
      <div className="grid grid-cols-6 gap-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <motion.div key={i} animate={{ scale: nilai.length === i ? 1.05 : 1, borderColor: nilai.length === i ? 'var(--color-hutan)' : 'var(--color-garis)' }}
            className={cx('grid h-14 place-items-center rounded-xl border-2 bg-white font-display text-2xl font-semibold angka')}>
            <AnimatePresence mode="popLayout">{nilai[i] && <motion.span key={nilai[i] + i} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>{nilai[i]}</motion.span>}</AnimatePresence>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
