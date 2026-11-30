import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { cx } from './ui';
import { VERSI } from '../versi';
import type { Aplikasi } from '../lib/api';

/**
 * Chip nomor versi. Tanpa `versi` → versi Master Admin sendiri (dari package.json saat build).
 * Masuk dengan pegas, berkilau pelan sesekali; `baru` = versi berubah sejak terakhir dilihat (titik berdenyut + label "Baru").
 */
export function ChipVersi({ versi = VERSI, komit, gelap, baru, className }: { versi?: string; komit?: string | null; gelap?: boolean; baru?: boolean; className?: string }) {
  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.7, y: 4 }} animate={{ opacity: 1, scale: 1, y: 0 }} whileHover={{ y: -1, scale: 1.04 }}
      transition={{ type: 'spring', stiffness: 420, damping: 22, delay: 0.12 }}
      title={`Versi ${versi}${komit ? ` · build ${komit}` : ''}${baru ? ' · baru diperbarui' : ''}`}
      className={cx('relative inline-flex shrink-0 items-center gap-1 overflow-hidden rounded-full border px-2 py-0.5 font-mono text-[10.5px] leading-none font-semibold tracking-wide whitespace-nowrap select-none',
        baru ? 'border-kuningan/50 bg-kuningan-muda text-[#8a6320]' : gelap ? 'border-kertas/20 bg-kertas/10 text-kertas/80' : 'border-hutan/20 bg-hutan-muda/70 text-hutan', className)}>
      <motion.span aria-hidden className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 skew-x-[-20deg] bg-gradient-to-r from-transparent via-white/70 to-transparent"
        initial={{ x: '-120%' }} animate={{ x: '420%' }} transition={{ duration: 1.4, ease: 'easeInOut', repeat: Infinity, repeatDelay: 7, delay: 1 }} />
      <span className="relative grid size-1.5 place-items-center">
        {baru && <motion.span className="absolute size-1.5 rounded-full bg-current" animate={{ scale: [1, 2.6], opacity: [0.6, 0] }} transition={{ duration: 1.4, repeat: Infinity }} />}
        <span className="size-1.5 rounded-full bg-current opacity-70" />
      </span>
      <span className="relative">v{versi}</span>
      <AnimatePresence>{baru && <motion.span initial={{ opacity: 0, width: 0 }} animate={{ opacity: 1, width: 'auto' }} exit={{ opacity: 0, width: 0 }} className="relative font-sans">· Baru</motion.span>}</AnimatePresence>
    </motion.span>
  );
}

const KUNCI = 'ma-versi-dilihat';
const bacaDilihat = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(KUNCI) ?? '{}'); } catch { return {}; } };

/**
 * Chip versi aplikasi yang terhubung (dari /api/master/info aplikasi itu).
 * Versi yang berubah sejak terakhir dilihat di browser ini diberi tanda "Baru" selama 12 detik (langsung dicatat sebagai sudah dilihat).
 */
export function ChipVersiAplikasi({ a, className }: { a: Aplikasi; className?: string }) {
  const versi = a.info?.versi;
  const [baru, setBaru] = useState(false);
  useEffect(() => {
    if (!versi) return;
    const dilihat = bacaDilihat();
    const lama = dilihat[a.id];
    if (lama === versi) return;
    try { localStorage.setItem(KUNCI, JSON.stringify({ ...dilihat, [a.id]: versi })); } catch { /* penyimpanan browser tidak tersedia */ }
    if (!lama) return; // pertama kali tersambung tidak dianggap "baru"
    setBaru(true);
    const t = setTimeout(() => setBaru(false), 12000);
    return () => clearTimeout(t);
  }, [a.id, versi]);
  if (!versi) return null;
  return <ChipVersi versi={versi} komit={a.info?.komit} baru={baru} className={className} />;
}
