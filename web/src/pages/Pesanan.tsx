import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ReceiptText, Search } from 'lucide-react';
import { api, punya, type Aplikasi, type DaftarPesananApp, type PesananApp } from '../lib/api';
import { rupiah, tanggal } from '../lib/format';
import { Isian, Kartu, Lencana, Memuat, Tombol, useNotif } from '../components/ui';

export const usePesanan = (a: Aplikasi | undefined, cari = '') => useQuery({
  queryKey: ['pesanan', a?.id, cari], enabled: Boolean(a && a.aktif && a.status === 'ok' && a.info && punya(a, 'pesanan')), refetchInterval: 60e3, placeholderData: (d) => d,
  queryFn: () => api<DaftarPesananApp>(`/aplikasi/${a!.id}/pesanan${cari ? `?cari=${encodeURIComponent(cari)}` : ''}`),
});
const jam = (n: number) => tanggal(new Date(n).toISOString(), true);

export function TabPesanan({ a }: { a: Aplikasi }) {
  const [ketik, setKetik] = useState(''), [cari, setCari] = useState('');
  useEffect(() => { const t = setTimeout(() => setCari(ketik.trim()), 350); return () => clearTimeout(t); }, [ketik]);
  const utama = usePesanan(a), q = usePesanan(a, cari);
  if (utama.isError) return <Kartu className="p-6 text-sm text-bata">{(utama.error as Error).message}</Kartu>;
  if (!utama.data) return <Memuat />;
  const manual = utama.data.menunggu.filter((p) => p.gerbang === 'manual'), otomatis = utama.data.menunggu.filter((p) => p.gerbang !== 'manual');
  const riwayat = q.data ? [...(cari ? q.data.menunggu : []), ...q.data.riwayat] : [];
  return (
    <div className="space-y-5">
      <Kartu className="p-5 sm:p-6">
        <h3 className="flex flex-wrap items-center gap-2 font-display text-lg font-semibold"><ReceiptText className="size-5 text-hutan" />Perlu disetujui {utama.data.perlu > 0 && <Lencana warna="emas">{utama.data.perlu} pesanan</Lencana>}</h3>
        <p className="mt-1 max-w-2xl text-sm text-tinta-2">Cocokkan uang yang masuk dengan nomor pesanan dan jumlahnya, lalu setujui. Paket pembeli langsung aktif.</p>
        {manual.length ? <ul className="mt-3 divide-y divide-garis/60">{manual.map((p) => <li key={p.kode}><BarisPesanan a={a} p={p} /></li>)}</ul>
          : <p className="mt-4 rounded-xl bg-kertas-2/60 px-4 py-8 text-center text-sm text-tinta-2">Tidak ada pesanan yang menunggu persetujuan.</p>}
        {otomatis.length > 0 && <details className="mt-3 text-sm"><summary className="cursor-pointer py-2 font-semibold">Menunggu pembayaran Midtrans ({otomatis.length})</summary>
          <p className="text-tinta-2">Pesanan ini aktif sendiri begitu dibayar, jadi biasanya tidak perlu disetujui.</p><ul className="divide-y divide-garis/60">{otomatis.map((p) => <li key={p.kode}><BarisPesanan a={a} p={p} /></li>)}</ul></details>}
      </Kartu>
      <Kartu className="p-5 sm:p-6">
        <div className="flex flex-wrap items-end gap-3">
          <h3 className="min-w-0 flex-1 basis-40 font-display text-lg font-semibold">{cari ? 'Hasil pencarian' : 'Riwayat pesanan'}</h3>
          <div className="relative w-full sm:w-72"><Search className="pointer-events-none absolute top-1/2 right-3 z-10 size-4 -translate-y-1/2 text-tinta-2" /><Isian type="search" aria-label="Cari pesanan" placeholder="Nomor pesanan, nama, atau email" maxLength={60} value={ketik} onChange={(e) => setKetik(e.target.value)} /></div>
        </div>
        {q.isError ? <p className="mt-4 text-sm text-bata">{(q.error as Error).message}</p>
          : riwayat.length ? <ul className="mt-3 divide-y divide-garis/60">{riwayat.map((p) => <li key={p.kode}><BarisPesanan a={a} p={p} /></li>)}</ul>
          : <p className="mt-4 rounded-xl bg-kertas-2/60 px-4 py-8 text-center text-sm text-tinta-2">{cari ? 'Tidak ada pesanan yang cocok.' : 'Belum ada riwayat.'}</p>}
      </Kartu>
    </div>
  );
}

const LABEL = { menunggu: ['Menunggu', 'emas'], lunas: ['Lunas', 'hijau'], batal: ['Dibatalkan', 'abu'], refund: ['Refund', 'merah'] } as const;
function BarisPesanan({ a, p }: { a: Aplikasi; p: PesananApp }) {
  const qc = useQueryClient(), { beri, tanya } = useNotif();
  const aksi = useMutation({
    mutationFn: (x: 'lunas' | 'batal' | 'refund') => api<{ sampai: number | null }>(`/aplikasi/${a.id}/pesanan/${p.kode}/${x}`, { body: {} }),
    onSuccess: (r, x) => beri(x === 'lunas' ? `Paket @${p.username} aktif${r.sampai ? ` sampai ${tanggal(new Date(r.sampai).toISOString())}` : ''}.` : x === 'batal' ? 'Pesanan ditolak.' : 'Masa aktif paket dicabut.'),
    onError: (e: Error) => beri(e.message, 'galat'),
    onSettled: () => { void qc.invalidateQueries({ queryKey: ['pesanan', a.id] }); void qc.invalidateQueries({ queryKey: ['statistik', a.id] }); },
  });
  const uang = `Rp${rupiah(p.jumlah)}`, midtrans = p.gerbang !== 'manual';
  const setujui = async () => { if (await tanya({ judul: `Setujui ${uang}?`, teks: `${midtrans ? 'Pesanan ini lewat Midtrans dan aktif sendiri kalau sudah dibayar. Setujui hanya kalau uangnya kamu terima lewat cara lain. ' : 'Pastikan uangnya sudah masuk. '}${p.paket} untuk @${p.username} langsung aktif ${p.hari} hari.`, ya: 'Setujui' })) aksi.mutate('lunas'); };
  const tolak = async () => { if (await tanya({ judul: 'Tolak pesanan ini?', teks: `${p.kode} dari @${p.username}, ${uang}. Paketnya tidak diaktifkan.`, ya: 'Tolak', bahaya: true })) aksi.mutate('batal'); };
  const refund = async () => { if (await tanya({ judul: `Refund ${uang}?`, teks: `Masa aktif ${p.hari} hari milik @${p.username} dicabut. Uangnya tetap kamu kembalikan sendiri lewat transfer atau Midtrans.`, ya: 'Refund', bahaya: true })) aksi.mutate('refund'); };
  const [label, warna] = LABEL[p.status];
  return (
    <div className="flex flex-wrap items-start gap-x-3 gap-y-3 py-3.5 text-sm">
      <div className="min-w-0 flex-1 basis-64">
        <div className="flex flex-wrap items-center gap-2"><b className="angka text-base">{uang}</b><Lencana warna={warna}>{label}</Lencana>{p.gerbang === 'sandbox' && <Lencana>Uji sandbox</Lencana>}</div>
        <div className="mt-0.5 break-words"><b>{p.nama ?? p.username}</b> <span className="text-tinta-2">@{p.username}{p.email && ` · ${p.email}`}</span></div>
        <div className="mt-0.5 break-words">{p.paket} · {p.metode ?? (midtrans ? 'Midtrans' : 'Transfer manual')}{p.potongan > 0 && ` · potongan Rp${rupiah(p.potongan)}${p.kodeDiskon ? ` (${p.kodeDiskon})` : ''}`}</div>
        <div className="mt-0.5 text-[13px] text-tinta-2"><code className="select-all">{p.kode}</code> · dipesan {jam(p.dibuat)}{p.dibayar && ` · lunas ${jam(p.dibayar)}`}{p.oleh && ` · oleh ${p.oleh}`}</div>
        {!p.akunAda && <div className="mt-0.5 text-[13px] text-bata">Akun pembelinya sudah dihapus.</div>}
      </div>
      <div className="flex gap-2">
        {(p.status === 'menunggu' || p.status === 'batal') && p.akunAda && <Tombol kecil varian={p.status === 'batal' || midtrans ? 'kedua' : 'utama'} memuat={aksi.isPending} onClick={setujui}>Setujui</Tombol>}
        {p.status === 'menunggu' && <Tombol kecil varian="kedua" disabled={aksi.isPending} onClick={tolak}>Tolak</Tombol>}
        {p.status === 'lunas' && <Tombol kecil varian="kedua" memuat={aksi.isPending} onClick={refund}>Refund</Tombol>}
      </div>
    </div>
  );
}
