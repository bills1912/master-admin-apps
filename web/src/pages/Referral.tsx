import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Banknote, Copy, Gift, Users } from 'lucide-react';
import { api, type Aplikasi, type CashMendatang, type CashReferral, type KodePromoApp } from '../lib/api';
import { rupiah, tanggal } from '../lib/format';
import { Isian, Kartu, Lencana, Memuat, Tombol, cx, useNotif } from '../components/ui';
import { useKodePromo } from './KodePromo';

const angkaSaja = (t: string) => t.replace(/\D/g, ''), namaTahap = (n: number) => (n === 1 ? 'Teman pertama' : `Teman ke-${n}`);

export function TabReferral({ a }: { a: Aplikasi }) {
  const qc = useQueryClient(), q = useKodePromo(a);
  if (q.isError) return <Kartu className="p-6 text-sm text-bata">{(q.error as Error).message}</Kartu>;
  if (!q.data) return <Memuat />;
  return <div className="space-y-5"><Isi a={a} d={q.data} segar={() => { void qc.invalidateQueries({ queryKey: ['kode-promo', a.id] }); void qc.invalidateQueries({ queryKey: ['statistik', a.id] }); }} /></div>;
}

const Teman = ({ daftar }: { daftar: CashReferral['teman'] }) => (daftar.length > 0 ? <details className="mt-2"><summary className="cursor-pointer py-1 text-[13px] font-semibold text-tinta-2">Lihat pembelian temannya ({daftar.length})</summary><ul className="mt-1 space-y-1 text-[13px]">{daftar.map((t, i) => <li key={i} className="flex justify-between gap-3"><span className="min-w-0 break-words">@{t.username} · {t.paket}</span><span className="angka shrink-0">Rp{rupiah(t.jumlah)}</span></li>)}</ul></details> : null);

const KUNCI_REFERRAL = ['teman', 'awal', 'tahap', 'batas'] as const;
const tahapAjak = (batas: number) => [1, 5, 10, 15, ...Array.from({ length: 49 }, (_, i) => 20 + i * 10)].filter((n) => n <= batas);

function Isi({ a, d, segar }: { a: Aplikasi; d: KodePromoApp; segar: () => void }) {
  const { beri } = useNotif();
  const dari = () => Object.fromEntries(KUNCI_REFERRAL.map((k) => [k, String(d.aturan[k])])) as Record<(typeof KUNCI_REFERRAL)[number], string>;
  const [f, setF] = useState(dari), jejak = KUNCI_REFERRAL.map((k) => d.aturan[k]).join();
  useEffect(() => setF(dari()), [jejak]);
  const simpan = useMutation({ mutationFn: () => api(`/aplikasi/${a.id}/pengaturan`, { method: 'PATCH', body: { nilai: Object.fromEntries(KUNCI_REFERRAL.map((k) => [`ajak_${k}`, Number(f[k])])) } }),
    onSuccess: () => { segar(); beri('Program referral disimpan.'); }, onError: (e: Error) => beri(e.message, 'galat') });
  const sah = KUNCI_REFERRAL.every((k) => f[k] !== '' && (k === 'batas' ? Number(f[k]) >= 1 && Number(f[k]) <= 500 : Number(f[k]) <= 50)), berubah = KUNCI_REFERRAL.map((k) => f[k]).join() !== jejak;
  const batas = Number(f.batas) || 1, tahap = tahapAjak(batas), akhir = tahap.at(-1) ?? 1;
  const beban = (Number(f.awal) + Number(f.tahap) * tahap.slice(1).reduce((n, x) => n + x, 0)) / akhir;
  const isian = (k: (typeof KUNCI_REFERRAL)[number], label: string, bantuan: string) => <Isian label={label} inputMode="numeric" maxLength={k === 'batas' ? 3 : 2} value={f[k]} bantuan={bantuan} onChange={(e) => setF({ ...f, [k]: angkaSaja(e.target.value) })} />;
  const menunggu = d.hadiah.filter((x) => x.status === 'menunggu'), lewat = d.hadiah.filter((x) => x.status !== 'menunggu'), mendatang = d.mendatang ?? [];
  const jumlah = (x: { jumlah: number }[]) => x.reduce((n, y) => n + y.jumlah, 0);
  return (<>
    <Kartu className="p-5 sm:p-6">
      <h3 className="flex flex-wrap items-center gap-2 font-display text-lg font-semibold"><Banknote className="size-5 text-hutan" />Perlu ditransfer {menunggu.length + mendatang.length > 0 && <Lencana warna="emas">{menunggu.length + mendatang.length} cash, Rp{rupiah(jumlah(menunggu) + jumlah(mendatang))}</Lencana>}</h3>
      <p className="mt-1 max-w-2xl text-sm text-tinta-2">Transfer, lalu tekan Sudah dikirim. Penggunanya otomatis diberi tahu. Yang bertanda batas refund sebaiknya ditransfer mulai tanggalnya, karena temannya masih bisa meminta uangnya kembali.</p>
      {menunggu.length + mendatang.length > 0 ? <ul className="mt-4 space-y-4">{menunggu.map((x) => <li key={x.id}><KartuTransfer a={a} x={x} segar={segar} /></li>)}{mendatang.map((x) => <li key={`${x.username}-${x.tahap}`}><KartuTransfer a={a} x={x} segar={segar} /></li>)}</ul>
        : <p className="mt-4 rounded-xl bg-kertas-2/60 px-4 py-6 text-center text-sm text-tinta-2">Tidak ada cash yang perlu ditransfer.</p>}
    </Kartu>
    <Kartu className="p-5 sm:p-6">
      <h3 className="flex items-center gap-2 font-display text-lg font-semibold"><Users className="size-5 text-hutan" />Yang sudah mengajak teman</h3>
      {d.pengajak.length ? <ul className="mt-2 divide-y divide-garis/60 text-sm">{d.pengajak.map((p) => (
        <li key={p.username} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-3"><span><b>@{p.username}</b> <code className="text-tinta-2">{p.kode}</code>{p.ada_rekening === 0 && <span className="ml-2 text-[13px] text-bata">rekening belum diisi</span>}</span><span className="angka text-tinta-2">{p.teman} teman · belanja Rp{rupiah(p.belanja)} · dikirim Rp{rupiah(p.dikirim ?? 0)}</span></li>))}</ul>
        : <p className="mt-4 rounded-xl bg-kertas-2/60 px-4 py-6 text-center text-sm text-tinta-2">Belum ada pembelian lewat kode referral.</p>}
      {lewat.length > 0 && <details className="mt-3 text-sm"><summary className="cursor-pointer py-2 font-semibold">Riwayat cash ({lewat.length})</summary><ul className="divide-y divide-garis/60">{lewat.map((x) => <li key={x.id}><BarisCash a={a} x={x} segar={segar} /></li>)}</ul></details>}
    </Kartu>
    <Kartu className="p-5 sm:p-6">
      <h3 className="flex flex-wrap items-center gap-2 font-display text-lg font-semibold"><Gift className="size-5 text-hutan" />Program referral {d.aturan.teman > 0 ? <Lencana warna="hijau">Berjalan</Lencana> : <Lencana>Dimatikan</Lencana>}</h3>
      <p className="mt-1 max-w-2xl text-sm text-tinta-2">Setiap pembeli otomatis punya kode referral. Pengajak mendapat cash dari teman pertama, lalu dari total uang semua temannya di teman ke-5, 10, 15, 20, 30, dan seterusnya. Teman dihitung setelah batas refundnya lewat. Isi potongan teman 0 untuk mematikan program.</p>
      <form className="mt-4 grid items-start gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); simpan.mutate(); }}>
        {isian('teman', 'Potongan untuk teman (%)', '0 sampai 50, untuk pembelian pertama.')}
        {isian('awal', 'Cash dari teman pertama (%)', '0 sampai 50, dari yang ia bayar.')}
        {isian('tahap', 'Cash tiap tahap (%)', '0 sampai 50, dari total uang semua teman.')}
        {isian('batas', 'Tahap terakhir (jumlah teman)', '1 sampai 500.')}
        <p className={cx('rounded-xl p-3 text-sm sm:col-span-2', beban > 30 ? 'bg-bata/10 text-bata' : 'bg-kertas-2/60 text-tinta-2')}>Kalau satu pengajak mencapai {akhir} teman dengan belanja yang sama, total cash-nya sekitar <b>{beban.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%</b> dari uang yang masuk.</p>
        <div className="sm:col-span-2"><Tombol type="submit" memuat={simpan.isPending} disabled={!berubah || !sah}>Simpan</Tombol></div>
      </form>
    </Kartu>
  </>);
}

function Rincian({ label, nilai, salin, besar }: { label: string; nilai: string; salin?: string; besar?: boolean }) {
  const { beri } = useNotif();
  return (
    <div className="flex items-center gap-3 border-t border-garis/60 py-2.5 first:border-0">
      <div className="min-w-0 flex-1"><dt className="text-[13px] text-tinta-2">{label}</dt><dd className={cx('font-semibold break-words', besar ? 'angka text-xl' : 'text-[15px]')}>{nilai}</dd></div>
      {salin && <Tombol kecil varian="kedua" ikon={<Copy className="size-3.5" />} aria-label={`Salin ${label.toLowerCase()}`} onClick={() => void navigator.clipboard.writeText(salin).then(() => beri(`${label} disalin.`), () => beri(salin))}>Salin</Tombol>}
    </div>
  );
}

function KartuTransfer({ a, x, segar }: { a: Aplikasi; x: CashReferral | CashMendatang; segar: () => void }) {
  const { beri, tanya } = useNotif();
  const siap = 'id' in x, r = x.rekening, sisaJam = siap ? Math.ceil((x.dibuat + 24 * 3600e3 - Date.now()) / 3600e3) : 0, tgl = siap ? '' : tanggal(new Date(x.siap).toISOString());
  const ubah = useMutation({
    mutationFn: (status: 'dibayar' | 'batal') => (siap ? api(`/aplikasi/${a.id}/cash-referral/${x.id}`, { method: 'PATCH', body: { status } }) : api(`/aplikasi/${a.id}/cash-referral/awal`, { body: { username: x.username, tahap: x.tahap } })),
    onSuccess: (_r, s) => beri(s === 'dibayar' ? `Ditandai sudah dikirim ke @${x.username}.` : 'Cash dibatalkan.'), onError: (e: Error) => beri(e.message, 'galat'), onSettled: segar,
  });
  const kirim = async () => { if (await tanya({ judul: `Sudah transfer Rp${rupiah(x.jumlah)}?`, teks: `${siap ? '' : `Batas refund temannya baru lewat ${tgl}. Kalau ia refund sebelum itu, uang ini tidak kembali sendiri. `}@${x.username} akan diberi tahu bahwa uangnya sudah dikirim.`, ya: 'Sudah dikirim' })) ubah.mutate('dibayar'); };
  return (
    <div className="rounded-2xl border border-garis p-4 text-sm">
      <div className="flex flex-wrap items-center gap-2"><b className="text-base">@{x.username}</b>{!siap ? <Lencana>Batas refund sampai {tgl}</Lencana> : !r ? <Lencana>Menunggu rekening</Lencana> : sisaJam > 0 ? <Lencana warna="emas">Siap, sisa {sisaJam} jam</Lencana> : <Lencana warna="merah">Lewat 1x24 jam</Lencana>}</div>
      <p className="mt-0.5 text-[13px] text-tinta-2">{namaTahap(x.tahap)} · {Math.round((x.jumlah / x.dasar) * 100)}% dari Rp{rupiah(x.dasar)}</p>
      <dl className="mt-3 rounded-xl bg-kertas-2/60 px-4 py-1">
        <Rincian label="Besaran transfer" nilai={`Rp${rupiah(x.jumlah)}`} salin={String(x.jumlah)} besar />
        {r ? <><Rincian label="Nomor rekening" nilai={r.nomor} salin={r.nomor} besar /><Rincian label="Jenis rekening" nilai={r.layanan} /><Rincian label="Nama pemilik" nilai={r.nama} /></>
          : <p className="border-t border-garis/60 py-3 text-bata">Rekening belum diisi. Pengguna mengisinya di halaman Langganan, bagian Ajak teman.</p>}
      </dl>
      <Teman daftar={x.teman} />
      <div className="mt-3 flex flex-wrap gap-2">
        <Tombol kecil varian={siap ? 'utama' : 'kedua'} memuat={ubah.isPending} disabled={!r} onClick={kirim}>Sudah dikirim</Tombol>
        {siap && <Tombol kecil varian="kedua" disabled={ubah.isPending} onClick={async () => { if (await tanya({ judul: 'Batalkan cash ini?', teks: `Rp${rupiah(x.jumlah)} untuk @${x.username} tidak akan dikirim.`, ya: 'Batalkan', bahaya: true })) ubah.mutate('batal'); }}>Batalkan</Tombol>}
      </div>
    </div>
  );
}

function BarisCash({ a, x, segar }: { a: Aplikasi; x: CashReferral; segar: () => void }) {
  const { beri } = useNotif();
  const ubah = useMutation({ mutationFn: (status: CashReferral['status']) => api(`/aplikasi/${a.id}/cash-referral/${x.id}`, { method: 'PATCH', body: { status } }),
    onSuccess: (_r, s) => { segar(); beri(s === 'dibayar' ? 'Ditandai sudah dikirim.' : s === 'batal' ? 'Cash dibatalkan.' : 'Dikembalikan ke Perlu ditransfer.'); }, onError: (e: Error) => beri(e.message, 'galat') });
  return (
    <div className="py-3 text-sm">
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1 basis-56">
          <div className="flex flex-wrap items-center gap-2"><b className="angka text-base">Rp{rupiah(x.jumlah)}</b><span>@{x.username}</span>{x.status === 'dibayar' && <Lencana warna="hijau">Dikirim</Lencana>}{x.status === 'batal' && <Lencana>Dibatalkan</Lencana>}</div>
          <div className="mt-0.5 text-[13px] text-tinta-2">{namaTahap(x.tahap)} · {Math.round((x.jumlah / x.dasar) * 100)}% dari Rp{rupiah(x.dasar)} · {x.dibayar ? 'dikirim' : 'siap sejak'} {tanggal(new Date(x.dibayar ?? x.dibuat).toISOString(), true)}</div>
          {x.rekening && <div className="mt-1 break-words">{x.rekening.layanan} {x.rekening.nomor} a.n. {x.rekening.nama}</div>}
        </div>
        <Tombol kecil varian="kedua" disabled={ubah.isPending} onClick={() => ubah.mutate('menunggu')}>Urungkan</Tombol>
      </div>
      <Teman daftar={x.teman} />
    </div>
  );
}
