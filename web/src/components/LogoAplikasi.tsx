/**
 * Logo asli aplikasi (diambil Master Admin dari server aplikasinya lewat /api/aplikasi/:id/logo).
 * Bila aplikasi tidak punya logo, tampil huruf awal di kotak berwarna pilihan.
 * `status` = titik kecil penanda sambungan (hijau normal, merah bermasalah).
 */
import { useEffect, useState } from 'react';
import type { Aplikasi } from '../lib/api';
import { cx } from './ui';

export function LogoAplikasi({ a, ukuran = 40, status, gelap, className }: { a: Aplikasi; ukuran?: number; status?: boolean; gelap?: boolean; className?: string }) {
  const [gagal, setGagal] = useState(false);
  useEffect(() => setGagal(false), [a.id, a.sidik, a.url]);
  const sudut = Math.max(4, Math.round(ukuran * 0.26));
  return (
    <span className={cx('relative inline-grid shrink-0 place-items-center', className)} style={{ width: ukuran, height: ukuran }}>
      {gagal ? (
        <span className="grid size-full place-items-center font-display font-bold text-white" style={{ background: a.warna, borderRadius: sudut, fontSize: ukuran * 0.45 }}>{a.nama.slice(0, 1).toUpperCase()}</span>
      ) : (
        // di latar gelap (sidebar) logo diberi alas terang tipis agar logo berwarna gelap tetap terlihat
        <span className={cx('grid size-full place-items-center overflow-hidden', gelap && 'bg-kertas/95 p-[2px]')} style={{ borderRadius: sudut + (gelap ? 1 : 0) }}>
          <img src={`/api/aplikasi/${a.id}/logo?v=${encodeURIComponent(a.sidik)}`} alt="" draggable={false} onError={() => setGagal(true)}
            className="size-full object-contain" style={{ borderRadius: gelap ? sudut - 1 : sudut }} />
        </span>
      )}
      {status && (
        <span className={cx('absolute rounded-full border-2', gelap ? 'border-hutan' : 'border-kartu',
          a.status === 'ok' && a.aktif ? 'bg-[#4fbf80]' : a.status === 'galat' ? 'bg-bata' : 'bg-tinta-2/50')}
          style={{ width: Math.max(8, ukuran * 0.3), height: Math.max(8, ukuran * 0.3), right: -ukuran * 0.08, bottom: -ukuran * 0.08 }} />
      )}
    </span>
  );
}
