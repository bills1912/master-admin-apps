import { useEffect, useRef, useState } from 'react';
import { useKunciGulir } from '../lib/kunciGulir';
import { createPortal } from 'react-dom';
import { NavLink, Outlet, useLocation } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { useQuery } from '@tanstack/react-query';
import { Logo } from './Logo';
import { AppWindow, BookOpen, History, LayoutDashboard, LogOut, Menu, PanelLeftClose, ShieldCheck, X } from 'lucide-react';
import { api, type Aplikasi } from '../lib/api';
import { useSesi } from '../lib/sesi';
import { cx } from './ui';
import Pengaman from './Pengaman';
import { Kredit } from './Kredit';
import { Jam } from './Jam';
import { ChipVersi } from './ChipVersi';
import { LogoAplikasi } from './LogoAplikasi';

const MENU = [
  { ke: '/', label: 'Beranda', ikon: LayoutDashboard },
  { ke: '/aplikasi', label: 'Aplikasi', ikon: AppWindow },
  { ke: '/akun', label: 'Akun & Keamanan', ikon: ShieldCheck },
  { ke: '/riwayat', label: 'Riwayat', ikon: History },
  { ke: '/panduan', label: 'Panduan', ikon: BookOpen },
];

/** Teks yang hilang dengan halus saat menu samping diciutkan */
function Teks({ ciut, children, className }: { ciut?: boolean; children: React.ReactNode; className?: string }) {
  return (
    <AnimatePresence initial={false}>
      {!ciut && (
        <motion.span initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0, transition: { delay: 0.08 } }} exit={{ opacity: 0, x: -6, transition: { duration: 0.08 } }}
          className={cx('whitespace-nowrap', className)}>{children}</motion.span>
      )}
    </AnimatePresence>
  );
}

/** Keterangan kecil yang muncul di sebelah ikon saat menu diciutkan */
function Tip({ teks, aktif, children }: { teks: string; aktif: boolean; children: React.ReactNode }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const tampilkan = () => { const r = ref.current?.getBoundingClientRect(); if (r) setPos({ x: r.right + 12, y: r.top + r.height / 2 }); };
  return (
    <div ref={ref} onPointerEnter={tampilkan} onPointerLeave={() => setPos(null)} onFocus={tampilkan} onBlur={() => setPos(null)}>
      {children}
      {createPortal(
        <AnimatePresence>
          {aktif && pos && (
            <motion.div initial={{ opacity: 0, x: -6, scale: 0.95 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: -4 }} transition={{ duration: 0.12 }}
              style={{ position: 'fixed', left: pos.x, top: pos.y, translateY: '-50%' }}
              className="pointer-events-none z-[90] rounded-lg bg-tinta px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-kertas shadow-lg">
              {teks}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
}

function Navigasi({ tutup, ciut, alihCiut }: { tutup?: () => void; ciut?: boolean; alihCiut?: () => void }) {
  const { user, keluar } = useSesi();
  const daftar = useQuery({ queryKey: ['aplikasi'], queryFn: () => api<Aplikasi[]>('/aplikasi') });
  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className={cx('flex shrink-0 items-center gap-3 pt-6 pb-5 transition-[padding]', ciut ? 'px-[18px]' : 'px-5')}>
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-kertas/10 text-kertas">
          <Logo className="size-6" />
        </div>
        <Teks ciut={ciut} className="flex-1">
          <span className="block font-display text-xl font-semibold text-kertas leading-none">Master Admin</span>
          <span className="mt-1.5 flex items-center gap-1.5 text-[11px] text-kertas/60">Pusat kendali <ChipVersi gelap className="text-[9.5px]" /></span>
        </Teks>
        {tutup && <button onClick={tutup} className="rounded-lg p-2 text-kertas/70 hover:bg-kertas/10" aria-label="Tutup menu"><X className="size-5" /></button>}
      </div>
      {/* Menu utama, tombol ciut dan kartu akun tetap di tempat; hanya daftar aplikasi terhubung yang bergulir */}
      <nav className="flex min-h-0 flex-1 flex-col px-3">
        <div className="shrink-0 space-y-1">
        {MENU.map((m) => (
          <Tip key={m.ke} teks={m.label} aktif={!!ciut}>
            <NavLink to={m.ke} end={m.ke === '/'} onClick={tutup} aria-label={m.label}
              className={({ isActive }) => cx('relative flex h-11 items-center gap-3 rounded-xl text-[14px] font-medium transition-colors', ciut ? 'justify-center px-0' : 'px-[15px]',
                isActive ? 'text-hutan' : 'text-kertas/75 hover:bg-kertas/10 hover:text-kertas')}>
              {({ isActive }) => (<>
                {isActive && <motion.span layoutId="menu-aktif" className="absolute inset-0 rounded-xl bg-kertas shadow" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                <m.ikon className="relative size-[18px] shrink-0" />
                <Teks ciut={ciut} className="relative">{m.label}</Teks>
              </>)}
            </NavLink>
          </Tip>
        ))}
        </div>
        {!!daftar.data?.length && (
          <div className="flex min-h-0 flex-1 flex-col pt-4">
            {!ciut && <div className="shrink-0 px-3 pb-1.5 text-[10px] font-bold tracking-wider text-kertas/40 uppercase">Aplikasi terhubung</div>}
            <div className="gulir-menu -mx-1 min-h-0 flex-1 space-y-0.5 overflow-y-auto overscroll-contain px-1 pb-2">
            {daftar.data.map((a) => (
              <Tip key={a.id} teks={`${a.nama}${a.status === 'galat' ? ' — bermasalah' : ''}`} aktif={!!ciut}>
                <NavLink to={`/aplikasi/${a.id}`} onClick={tutup} aria-label={a.nama}
                  className={({ isActive }) => cx('flex h-10 items-center gap-3 rounded-xl text-[13px] transition-colors', ciut ? 'justify-center px-0' : 'px-[15px]', isActive ? 'bg-kertas/15 text-kertas' : 'text-kertas/70 hover:bg-kertas/10 hover:text-kertas')}>
                  <LogoAplikasi a={a} ukuran={20} status gelap />
                  <Teks ciut={ciut} className="truncate">{a.nama}</Teks>
                </NavLink>
              </Tip>
            ))}
            </div>
          </div>
        )}
      </nav>
      {alihCiut && (
        <div className="shrink-0 px-3 pb-2">
          <Tip teks="Lebarkan menu" aktif={!!ciut}>
            <button onClick={alihCiut} aria-label={ciut ? 'Lebarkan menu' : 'Ciutkan menu'} aria-expanded={!ciut}
              className="flex h-10 w-full items-center gap-3 rounded-xl px-[15px] text-[13px] font-medium text-kertas/60 transition-colors hover:bg-kertas/10 hover:text-kertas">
              <motion.span animate={{ rotate: ciut ? 180 : 0 }} transition={{ type: 'spring', stiffness: 400, damping: 28 }} className="shrink-0"><PanelLeftClose className="size-[18px]" /></motion.span>
              <Teks ciut={ciut}>Ciutkan menu</Teks>
            </button>
          </Tip>
        </div>
      )}
      <div className={cx('m-3 mt-1 shrink-0 rounded-2xl bg-kertas/10', ciut ? 'p-1.5' : 'p-3')}>
        <div className={cx('flex items-center gap-3', ciut && 'flex-col gap-1.5')}>
          <Tip teks={`${user!.nama} · Master`} aktif={!!ciut}>
            <div className="grid size-9 shrink-0 place-items-center rounded-full bg-kuningan font-bold text-white">{user!.nama.slice(0, 1).toUpperCase()}</div>
          </Tip>
          {!ciut && (
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-kertas">{user!.nama}</div>
              <div className="truncate text-[11px] text-kertas/60">Master · {user!.username}</div>
            </div>
          )}
          <Tip teks="Keluar" aktif={!!ciut}>
            <motion.button whileTap={{ scale: 0.9 }} onClick={() => keluar()} className="rounded-lg p-2 text-kertas/70 hover:bg-kertas/10 hover:text-kertas" title={ciut ? undefined : 'Keluar'} aria-label="Keluar"><LogOut className="size-4" /></motion.button>
          </Tip>
        </div>
      </div>
    </div>
  );
}

const KUNCI_CIUT = 'masteradmin-menu-ciut';
const bacaCiut = () => { try { return localStorage.getItem(KUNCI_CIUT) === '1'; } catch { return false; } };

export default function Tata() {
  const [buka, setBuka] = useState(false);
  useKunciGulir(buka);
  const [ciut, setCiut] = useState(bacaCiut);
  const loc = useLocation();
  // Laci menu HP selalu tertutup saat halaman berganti (termasuk tombol Kembali browser),
  // saat layar melebar ke ukuran desktop, atau saat Escape ditekan — agar gulir tidak tertinggal terkunci.
  useEffect(() => { setBuka(false); }, [loc.pathname]);
  useEffect(() => {
    if (!buka) return;
    const lebar = window.matchMedia('(min-width: 1024px)');
    const cek = () => { if (lebar.matches) setBuka(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setBuka(false); };
    cek(); lebar.addEventListener('change', cek); window.addEventListener('keydown', esc);
    return () => { lebar.removeEventListener('change', cek); window.removeEventListener('keydown', esc); };
  }, [buka]);
  const alihCiut = () => setCiut((c) => { try { localStorage.setItem(KUNCI_CIUT, c ? '0' : '1'); } catch { /* abaikan */ } return !c; });
  return (
    <div className="min-h-svh lg:flex">
      {/* Menu samping desktop dibuat `fixed` (bukan sticky) dengan pengganjal selebar menu: saat jendela terbuka,
          body dikunci `position: fixed; top: -gulir` sehingga elemen sticky ikut terangkat dan terpotong di bawah. */}
      <motion.div aria-hidden initial={false} animate={{ width: ciut ? 76 : 264 }} transition={{ type: 'spring', stiffness: 320, damping: 34 }}
        className="hidden shrink-0 lg:block" />
      <motion.aside initial={false} animate={{ width: ciut ? 76 : 264 }} transition={{ type: 'spring', stiffness: 320, damping: 34 }}
        className="fixed inset-y-0 left-0 z-20 hidden h-svh bg-hutan lg:block">
        <Navigasi ciut={ciut} alihCiut={alihCiut} />
      </motion.aside>
      <div className="sticky top-0 z-30 flex items-center gap-3 border-b border-garis bg-kertas/90 px-4 py-3 backdrop-blur lg:hidden no-print">
        <button onClick={() => setBuka(true)} className="rounded-lg p-2 hover:bg-kertas-2" aria-label="Buka menu"><Menu className="size-5" /></button>
        <span className="flex-1 truncate font-display text-lg font-semibold">Master Admin</span>
        <Jam ringkas />
      </div>
      <AnimatePresence>
        {buka && (
          <motion.div className="fixed inset-0 z-40 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, pointerEvents: 'none' }}>
            <div className="absolute inset-0 bg-tinta/40" onClick={() => setBuka(false)} />
            <motion.aside initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }} transition={{ type: 'spring', stiffness: 360, damping: 34 }} className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw] overflow-y-auto overscroll-contain bg-hutan">
              <Navigasi tutup={() => setBuka(false)} />
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
      <main className="min-w-0 flex-1 tekstur">
        {/* Animasi masuk halaman memakai CSS: selalu selesai, tidak menunggu halaman sebelumnya (mencegah halaman kosong) */}
        <div className="mx-auto hidden max-w-[1400px] justify-end px-8 pt-5 lg:flex no-print"><Jam /></div>
        <div key={loc.pathname} className="animate-halaman mx-auto max-w-[1400px] px-4 py-6 sm:px-8 sm:py-8 lg:pt-3">
          <Pengaman kunci={loc.pathname}><Outlet /></Pengaman>
          <Kredit className="mt-10 border-t border-garis/70 pt-4" />
        </div>
      </main>
    </div>
  );
}
