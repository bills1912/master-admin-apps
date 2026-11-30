import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from 'motion/react';
import { ArrowLeft, Eye, EyeOff, KeyRound, Loader2, RefreshCw, ShieldCheck, Smartphone, User as UserIcon } from 'lucide-react';
import { api, ApiError, type Akun } from '../lib/api';
import { useSesi } from '../lib/sesi';
import { Tombol, cx } from '../components/ui';
import { Logo } from '../components/Logo';

/* ------------------------------------------------------------------ */
/* Animasi: pusat kendali — hub di tengah, aplikasi mengorbit,         */
/* sinyal mengalir dari pusat ke setiap aplikasi.                       */
/* ------------------------------------------------------------------ */
const SIMPUL = [
  { sudut: -90, label: 'POK', warna: '#d9a441' },
  { sudut: -18, label: 'Mitra', warna: '#8fc7a8' },
  { sudut: 54, label: 'Satker', warna: '#f5f1e8' },
  { sudut: 126, label: 'Akun', warna: '#8fc7a8' },
  { sudut: 198, label: '+', warna: '#d9a441' },
];

function PusatKendali() {
  const mx = useMotionValue(0); const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-1, 1], [10, -10]), { stiffness: 60, damping: 16 });
  const ry = useSpring(useTransform(mx, [-1, 1], [-12, 12]), { stiffness: 60, damping: 16 });
  useEffect(() => {
    const h = (e: PointerEvent) => { mx.set((e.clientX / window.innerWidth) * 2 - 1); my.set((e.clientY / window.innerHeight) * 2 - 1); };
    window.addEventListener('pointermove', h); return () => window.removeEventListener('pointermove', h);
  }, [mx, my]);
  const R = 150;
  return (
    <motion.div style={{ rotateX: rx, rotateY: ry, transformPerspective: 1100 }} className="relative size-[420px]">
      <svg viewBox="-210 -210 420 420" className="absolute inset-0 size-full overflow-visible">
        {/* cincin orbit */}
        {[R, R * 0.62, R * 1.28].map((r, i) => (
          <motion.circle key={r} r={r} fill="none" stroke="#f5f1e8" strokeOpacity={i === 0 ? 0.22 : 0.08} strokeDasharray={i === 0 ? '2 6' : '1 10'}
            initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1, rotate: i % 2 ? -360 : 360 }}
            transition={{ scale: { delay: 0.1 * i, duration: 0.8 }, opacity: { delay: 0.1 * i }, rotate: { duration: 90 + i * 30, repeat: Infinity, ease: 'linear' } }} />
        ))}
        {/* sapuan radar */}
        <motion.g animate={{ rotate: 360 }} transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}>
          <path d={`M0 0 L${R * 1.28} 0 A${R * 1.28} ${R * 1.28} 0 0 0 ${R * 1.28 * Math.cos(-0.5)} ${R * 1.28 * Math.sin(-0.5)} Z`} fill="url(#sapuan)" />
        </motion.g>
        <defs>
          <radialGradient id="sapuan" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform={`scale(${R * 1.28})`}>
            <stop offset="0" stopColor="#d9a441" stopOpacity="0.28" /><stop offset="1" stopColor="#d9a441" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* jalur & sinyal */}
        {SIMPUL.map((s, i) => {
          const x = Math.cos((s.sudut * Math.PI) / 180) * R; const y = Math.sin((s.sudut * Math.PI) / 180) * R;
          return (
            <g key={s.label}>
              <motion.line x1={0} y1={0} x2={x} y2={y} stroke="#f5f1e8" strokeOpacity={0.35} strokeWidth={1.4} strokeDasharray="4 6"
                initial={{ pathLength: 0 }} animate={{ pathLength: 1, strokeDashoffset: [0, -40] }}
                transition={{ pathLength: { delay: 0.5 + i * 0.12, duration: 0.6 }, strokeDashoffset: { duration: 2, repeat: Infinity, ease: 'linear' } }} />
              <motion.circle r={3.5} fill={s.warna}
                initial={{ cx: 0, cy: 0, opacity: 0 }} animate={{ cx: [0, x], cy: [0, y], opacity: [0, 1, 1, 0] }}
                transition={{ delay: 1.2 + i * 0.45, duration: 1.4, repeat: Infinity, repeatDelay: 1.6, ease: 'easeInOut' }} />
            </g>
          );
        })}
      </svg>
      {/* simpul aplikasi */}
      {SIMPUL.map((s, i) => {
        const x = Math.cos((s.sudut * Math.PI) / 180) * R; const y = Math.sin((s.sudut * Math.PI) / 180) * R;
        return (
          <motion.div key={s.label} className="absolute top-1/2 left-1/2" style={{ x: x - 30, y: y - 30 }}
            initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.7 + i * 0.12, type: 'spring', stiffness: 260, damping: 16 }}>
            <motion.div animate={{ y: [0, -6, 0] }} transition={{ duration: 3 + i * 0.4, repeat: Infinity, ease: 'easeInOut' }}
              className="grid size-[60px] place-items-center rounded-2xl border border-kertas/20 bg-kertas/10 text-[12px] font-bold text-kertas backdrop-blur-sm">
              <span style={{ color: s.warna }}>{s.label}</span>
            </motion.div>
          </motion.div>
        );
      })}
      {/* hub */}
      <motion.div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 180, damping: 14, delay: 0.2 }}>
        <motion.span className="absolute inset-0 rounded-[28px] border-2 border-kuningan" animate={{ scale: [1, 1.6], opacity: [0.6, 0] }} transition={{ duration: 2.2, repeat: Infinity }} />
        <div className="grid size-24 place-items-center rounded-[28px] bg-kertas text-hutan shadow-[0_20px_60px_-10px_rgb(0_0_0/0.5)]"><Logo className="size-12" /></div>
      </motion.div>
    </motion.div>
  );
}

/** Latar hijau berpola titik-titik jaringan yang bergerak pelan */
export function LatarJaringan() {
  return (<>
    <motion.div aria-hidden className="absolute inset-[-10%] opacity-[0.12]" animate={{ x: [0, 24], y: [0, 24] }} transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
      style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, #f5f1e8 1.2px, transparent 0)', backgroundSize: '24px 24px' }} />
    <motion.div className="absolute -top-40 -right-40 size-[520px] rounded-full bg-kuningan/20 blur-3xl" animate={{ scale: [1, 1.15, 1], y: [0, 40, 0] }} transition={{ duration: 14, repeat: Infinity }} />
    <motion.div className="absolute -bottom-48 -left-32 size-[560px] rounded-full bg-[#3c7a63]/50 blur-3xl" animate={{ scale: [1.1, 1, 1.1], x: [0, 40, 0] }} transition={{ duration: 16, repeat: Infinity }} />
  </>);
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
  const kirim2fa = async (k = kode) => {
    if (k.length !== 6) return;
    setProses(true); setGalat('');
    try { selesai(await api<{ akun: Akun; csrf: string }>('/auth/login-2fa', { body: { tiket, kode: k } })); }
    catch (err) { gagal(err); setKode(''); if ((err as ApiError).status === 410) { setTiket(null); muatCaptcha(); } }
    finally { setProses(false); }
  };

  return (
    <div className="relative min-h-svh overflow-hidden bg-hutan">
      <LatarJaringan />
      <div className="relative mx-auto grid min-h-svh max-w-6xl items-center gap-10 px-5 py-10 lg:grid-cols-[1.05fr_1fr] lg:px-10">
        <div className="hidden flex-col items-center gap-6 lg:flex">
          <PusatKendali />
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }} className="max-w-sm text-center text-sm leading-relaxed text-kertas/75">
            Satu tempat untuk mengatur satker, akun, dan akses di seluruh aplikasi Anda.
          </motion.p>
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
