import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Gauge, Play, Square, Users } from 'lucide-react';
import { api, type Aplikasi } from '../lib/api';
import { rupiah as angka, tanggal } from '../lib/format';
import { Jendela, Kartu, Lencana, Memuat, Tombol, cx, useNotif } from '../components/ui';

type Tahap = { orang: number; umumnya: number; lambat: number; respons: number; permintaan: number; gagal: number };
type Data = { jalan: { maks: number; sedang: number | null; tahap: Tahap[] } | null; riwayat: { id: number; waktu: string; tahap: Tahap[]; henti: string | null; oleh: string | null }[] };
const PILIHAN = [25, 50, 100, 200];
const detik = (ms: number) => (ms / 1000).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' detik';
const lama = (ms: number) => (ms >= 1000 ? detik(ms) : `${Math.round(ms)} ms`);
/** Hasil uji server Tempa asli (Railway) 30 Desember 2026, versi 2.104.1: waktu respons 95% permintaan (ms), termasuk jarak internet. */
const BELAJAR: [orang: number, ms: number, gagal: number, total: number][] = [[500, 180, 0, 1042], [1000, 202, 0, 2084], [2000, 335, 0, 4168], [4000, 225, 0, 8334], [6000, 208, 0, 12498], [8000, 234, 0, 16667], [10000, 251, 0, 20833], [12000, 303, 0, 24997], [14000, 4643, 1, 29165], [16000, 2730, 0, 33331]];
const LOGIN: [orang: number, sebelum: number, sesudah: number][] = [[50, 1073, 584], [100, 4095, 930], [200, 2868, 947], [400, 5371, 2970]];

export function TabUjiBeban({ a }: { a: Aplikasi }) {
  const qc = useQueryClient(), { beri } = useNotif();
  const q = useQuery({ queryKey: ['uji-beban', a.id], queryFn: () => api<Data>(`/aplikasi/${a.id}/uji-beban`), refetchInterval: (x) => (x.state.data?.jalan ? 1500 : false) });
  const [maks, setMaks] = useState(50), [tanya, setTanya] = useState(false), [pilih, setPilih] = useState<number | null>(null);
  const segar = () => qc.invalidateQueries({ queryKey: ['uji-beban', a.id] });
  const mulai = useMutation({ mutationFn: () => api(`/aplikasi/${a.id}/uji-beban`, { method: 'POST', body: { maks } }), onSuccess: () => { setTanya(false); setPilih(null); segar(); }, onError: (e) => { setTanya(false); beri((e as Error).message, 'galat'); } });
  const batal = useMutation({ mutationFn: () => api(`/aplikasi/${a.id}/uji-beban/batal`, { method: 'POST' }), onSuccess: () => beri('Uji berhenti setelah tahap ini selesai.'), onError: (e) => beri((e as Error).message, 'galat') });
  if (q.isLoading) return <Memuat />;
  if (q.isError) return <Kartu className="p-6 text-sm text-bata">{(q.error as Error).message}</Kartu>;
  const { jalan, riwayat } = q.data!, hasil = riwayat.find((r) => r.id === pilih) ?? riwayat[0], tahap = jalan ? jalan.tahap : hasil?.tahap ?? [];
  return (
    <div className="space-y-5">
      <Kartu className="p-5 sm:p-6">
        <h3 className="flex items-center gap-2 font-display text-lg font-semibold"><Users className="size-5 text-hutan" />Uji langsung ke Tempa</h3>
        <p className="mt-1 max-w-2xl text-sm text-tinta-2">Membuka halaman depan Tempa yang sedang dipakai seolah banyak orang datang bersamaan. Jumlahnya naik bertahap dan berhenti sendiri kalau Tempa mulai kewalahan.</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div role="radiogroup" aria-label="Jumlah orang terbanyak" className="flex gap-1 rounded-xl border border-garis bg-white p-1 text-sm font-semibold">
            {PILIHAN.map((n) => <button key={n} type="button" role="radio" aria-checked={maks === n} disabled={!!jalan} onClick={() => setMaks(n)} className={cx('min-h-10 min-w-12 rounded-lg px-3 disabled:opacity-60', maks === n ? 'bg-hutan text-kertas' : 'text-tinta-2')}>{n}</button>)}
          </div>
          {jalan ? <Tombol varian="kedua" ikon={<Square className="size-4" />} memuat={batal.isPending} onClick={() => batal.mutate()}>Hentikan</Tombol>
            : <Tombol ikon={<Play className="size-4" />} onClick={() => setTanya(true)}>Mulai uji</Tombol>}
          <span aria-live="polite" className="text-sm text-tinta-2">{jalan ? (jalan.sedang ? `Menguji ${jalan.sedang} orang…` : 'Menyiapkan…') : ''}</span>
        </div>
        {tahap.length ? <HasilLangsung tahap={tahap} /> : !jalan && <p className="mt-4 rounded-xl bg-kertas-2/60 px-4 py-8 text-center text-sm text-tinta-2">Belum ada hasil. Mulai dari 25 atau 50 orang saat Tempa sedang sepi.</p>}
        {!jalan && hasil && <p className="mt-3 text-xs text-tinta-2">Diuji {tanggal(hasil.waktu, true)}{hasil.oleh && ` oleh ${hasil.oleh}`}.{hasil.henti && <b className="text-bata"> {hasil.henti}</b>}</p>}
        {riwayat.length > 1 && !jalan && <div className="mt-4"><p className="mb-2 text-xs font-semibold text-tinta-2">Pengujian sebelumnya</p><div className="flex flex-wrap gap-2">
          {riwayat.map((r) => <button key={r.id} type="button" aria-pressed={r.id === hasil?.id} onClick={() => setPilih(r.id)} className={cx('min-h-9 rounded-lg border px-3 text-xs font-semibold', r.id === hasil?.id ? 'border-hutan bg-hutan-muda text-hutan' : 'border-garis text-tinta-2')}>{tanggal(r.waktu, true)}</button>)}</div></div>}
      </Kartu>
      <Simulasi />
      <Jendela buka={tanya} tutup={() => setTanya(false)} judul="Mulai uji beban?" kaki={<><Tombol varian="kedua" onClick={() => setTanya(false)}>Batal</Tombol><Tombol memuat={mulai.isPending} onClick={() => mulai.mutate()}>Mulai uji</Tombol></>}>
        <p className="text-sm text-tinta-2">Tempa akan dibuka oleh sampai {maks} orang buatan sekaligus. Pengguna yang sedang memakai Tempa bisa merasakannya sedikit lebih lambat selama kira-kira satu menit.</p>
      </Jendela>
    </div>
  );
}

function HasilLangsung({ tahap }: { tahap: Tahap[] }) {
  const maks = Math.max(...tahap.map((t) => t.lambat), 1), gagal = tahap.reduce((n, t) => n + t.gagal, 0), total = tahap.reduce((n, t) => n + t.permintaan, 0);
  return (
    <div className="mt-5">
      <div className="mb-3 flex flex-wrap items-center gap-2"><h4 className="text-sm font-semibold">Waktu sampai halaman terbuka lengkap</h4><Lencana warna={gagal ? 'merah' : 'hijau'}>{gagal ? `${angka(gagal)} dari ${angka(total)} permintaan gagal` : `${angka(total)} permintaan, tidak ada yang gagal`}</Lencana></div>
      <ul className="space-y-3">{tahap.map((t) => (
        <li key={t.orang}>
          <div className="mb-1 flex flex-wrap justify-between gap-x-3 text-[13px]"><b>{t.orang} orang</b><span className="text-tinta-2">umumnya {detik(t.umumnya)}, 95% selesai dalam {detik(t.lambat)}</span></div>
          <div className="relative h-3 overflow-hidden rounded-full bg-kertas-2"><div className="absolute inset-y-0 left-0 rounded-full bg-daun/35" style={{ width: `${(t.lambat / maks) * 100}%` }} /><div className="absolute inset-y-0 left-0 rounded-full bg-hutan" style={{ width: `${(t.umumnya / maks) * 100}%` }} /></div>
        </li>))}</ul>
      <p className="mt-3 text-xs text-tinta-2">Semua permintaan dikirim dari server Master Admin, jadi waktunya belum termasuk internet pengguna.</p>
    </div>
  );
}

const L = 720, T = 280, M = { a: 14, k: 28, b: 44, i: 62 };
const x = (n: number) => M.i + (n / 16000) * (L - M.i - M.k), y = (ms: number) => T - M.b - ((Math.log10(ms) - 2) / 2) * (T - M.a - M.b);
function Simulasi() {
  return (
    <Kartu className="p-5 sm:p-6">
      <h3 className="flex items-center gap-2 font-display text-lg font-semibold"><Gauge className="size-5 text-hutan" />Belajar bersamaan di server asli</h3>
      <p className="mt-1 max-w-2xl text-sm text-tinta-2">Tempa tetap menjawab sekitar 0,3 detik saat 12.000 orang belajar bersamaan, tanpa ada permintaan yang gagal. Di atas itu mulai tersendat.</p>
      <div className="mt-3 overflow-x-auto"><svg viewBox={`0 0 ${L} ${T}`} role="img" aria-label="Waktu respons menurut jumlah orang yang belajar bersamaan. Angkanya ada di tabel di bawah." className="w-full min-w-[560px]">
        {[100, 1000, 10000].map((v) => <g key={v}><line x1={M.i} x2={L - M.k} y1={y(v)} y2={y(v)} className={v === 1000 ? 'stroke-bata/60' : 'stroke-garis'} strokeDasharray={v === 1000 ? '4 4' : undefined} /><text x={M.i - 8} y={y(v) + 4} textAnchor="end" className="fill-tinta-2 text-[11px]">{lama(v).replace(',0', '')}</text></g>)}
        {[0, 4000, 8000, 12000, 16000].map((n) => <text key={n} x={x(n)} y={T - 24} textAnchor="middle" className="fill-tinta-2 text-[11px]">{angka(n)}</text>)}
        <text x={(M.i + L) / 2} y={T - 6} textAnchor="middle" className="fill-tinta-2 text-[11px]">Orang belajar bersamaan</text>
        <path d={BELAJAR.map((s, i) => `${i ? 'L' : 'M'}${x(s[0])} ${y(s[1])}`).join('')} fill="none" strokeWidth={2.5} className="stroke-hutan" />
        {BELAJAR.map(([n, ms]) => <circle key={n} cx={x(n)} cy={y(ms)} r={4} className={ms >= 1000 ? 'fill-bata' : 'fill-hutan'} />)}
      </svg></div>
      <div className="mt-3 overflow-x-auto"><table className="w-full text-sm tabular-nums"><thead><tr className="text-xs text-tinta-2"><th className="py-2 text-left font-semibold">Orang</th><th className="py-2 text-right font-semibold">Respons</th><th className="py-2 text-right font-semibold">Gagal</th></tr></thead>
        <tbody>{BELAJAR.map(([n, ms, g, t]) => <tr key={n} className="border-t border-garis/60"><td className="py-2">{angka(n)}</td><td className={cx('py-2 text-right', ms >= 1000 && 'font-semibold text-bata')}>{lama(ms)}</td><td className="py-2 text-right">{g} dari {angka(t)}</td></tr>)}</tbody></table></div>
      <h4 className="mt-6 text-sm font-semibold">Login di detik yang sama</h4>
      <p className="mt-1 text-sm text-tinta-2">Lama menunggu orang terakhir, sebelum dan sesudah perbaikan.</p>
      <div className="mt-2 overflow-x-auto"><table className="w-full text-sm tabular-nums"><thead><tr className="text-xs text-tinta-2"><th className="py-2 text-left font-semibold">Orang</th><th className="py-2 text-right font-semibold">Sebelum</th><th className="py-2 text-right font-semibold">Sesudah</th></tr></thead>
        <tbody>{LOGIN.map(([n, p, s]) => <tr key={n} className="border-t border-garis/60"><td className="py-2">{angka(n)}</td><td className="py-2 text-right">{detik(p)}</td><td className="py-2 text-right font-semibold">{detik(s)}</td></tr>)}</tbody></table></div>
      <p className="mt-3 text-xs text-tinta-2">Diukur langsung di server Tempa pada 30 Desember 2026 saat ditutup untuk pemeliharaan, dengan 5.000 akun buatan di database sementara dan 5 permintaan per orang per menit. Respons adalah waktu yang dicapai 95% permintaan, termasuk internet dari komputer penguji.</p>
    </Kartu>
  );
}
