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
const lama = (ms: number | null) => (ms === null ? 'Tidak diuji' : ms >= 1000 ? detik(ms) : `${Math.round(ms)} ms`);
/** Hasil simulasi 30 Desember 2026: waktu respons 95% permintaan (ms), sebelum dan sesudah optimasi Tempa 2.103.0. */
const SIMULASI: [orang: number, sebelum: number | null, sesudah: number][] = [[1000, 7.8, 6.8], [2000, 5.9, 5.4], [4000, 17.9, 5.5], [6000, 14.8, 7.7], [8000, 97, 14.5], [10000, 6303.4, 62.3], [12000, 14363.3, 202.7], [16000, null, 5130]];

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

const L = 720, T = 300, M = { a: 14, k: 28, b: 44, i: 62 };
const x = (n: number) => M.i + (n / 16000) * (L - M.i - M.k), y = (ms: number) => T - M.b - (Math.log10(ms) / 4.4) * (T - M.a - M.b);
function Simulasi() {
  const garis = (k: 1 | 2) => SIMULASI.filter((s) => s[k] !== null).map((s, i) => `${i ? 'L' : 'M'}${x(s[0])} ${y(s[k]!)}`).join('');
  return (
    <Kartu className="p-5 sm:p-6">
      <h3 className="flex items-center gap-2 font-display text-lg font-semibold"><Gauge className="size-5 text-hutan" />Simulasi belajar bersamaan</h3>
      <p className="mt-1 max-w-2xl text-sm text-tinta-2">Dengan Tempa yang sekarang, respons tetap di bawah satu detik sampai 12.000 orang belajar bersamaan. Sebelum dioptimasi, batasnya 8.000 orang.</p>
      <div className="mt-3 flex gap-4 text-xs text-tinta-2"><span><i className="mr-1.5 inline-block size-2.5 rounded-sm bg-kuningan" />Sebelum optimasi</span><span><i className="mr-1.5 inline-block size-2.5 rounded-sm bg-hutan" />Sesudah optimasi</span></div>
      <div className="mt-3 overflow-x-auto"><svg viewBox={`0 0 ${L} ${T}`} role="img" aria-label="Waktu respons menurut jumlah orang, sebelum dan sesudah optimasi. Angkanya ada di tabel di bawah." className="w-full min-w-[560px]">
        {[1, 10, 100, 1000, 10000].map((v) => <g key={v}><line x1={M.i} x2={L - M.k} y1={y(v)} y2={y(v)} className={v === 1000 ? 'stroke-bata/60' : 'stroke-garis'} strokeDasharray={v === 1000 ? '4 4' : undefined} /><text x={M.i - 8} y={y(v) + 4} textAnchor="end" className="fill-tinta-2 text-[11px]">{v >= 1000 ? `${v / 1000} detik` : `${v} ms`}</text></g>)}
        {[0, 4000, 8000, 12000, 16000].map((n) => <text key={n} x={x(n)} y={T - 24} textAnchor="middle" className="fill-tinta-2 text-[11px]">{angka(n)}</text>)}
        <text x={(M.i + L) / 2} y={T - 6} textAnchor="middle" className="fill-tinta-2 text-[11px]">Orang belajar bersamaan</text>
        {([[1, 'stroke-kuningan', 'fill-kuningan'], [2, 'stroke-hutan', 'fill-hutan']] as const).map(([k, s, f]) => <g key={k}><path d={garis(k)} fill="none" strokeWidth={2.5} className={s} />{SIMULASI.map((p) => p[k] !== null && <circle key={p[0]} cx={x(p[0])} cy={y(p[k]!)} r={4} className={f} />)}</g>)}
      </svg></div>
      <div className="mt-3 overflow-x-auto"><table className="w-full text-sm tabular-nums"><thead><tr className="text-xs text-tinta-2"><th className="py-2 text-left font-semibold">Orang</th><th className="py-2 text-right font-semibold">Sebelum</th><th className="py-2 text-right font-semibold">Sesudah</th></tr></thead>
        <tbody>{SIMULASI.map(([n, p, s]) => <tr key={n} className="border-t border-garis/60"><td className="py-2">{angka(n)}</td><td className={cx('py-2 text-right', (p ?? 0) >= 1000 && 'font-semibold text-bata')}>{lama(p)}</td><td className={cx('py-2 text-right', s >= 1000 && 'font-semibold text-bata')}>{lama(s)}</td></tr>)}</tbody></table></div>
      <p className="mt-3 text-xs text-tinta-2">Estimasi dari salinan lokal pada 30 Desember 2026, satu inti prosesor, 5.000 akun buatan, dan 5 permintaan per orang per menit. Angkanya waktu respons yang dicapai 95% permintaan, belum termasuk jarak internet.</p>
    </Kartu>
  );
}
