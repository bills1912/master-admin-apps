import { useEffect, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { Banknote, Check, Copy, Gift, Pencil, Plus, RefreshCw, Trash2, TicketPercent } from 'lucide-react';
import { api, type Aplikasi, type CashReferral, type KodePromo, type KodePromoApp } from '../lib/api';
import { rupiah, tanggal } from '../lib/format';
import { Isian, Jendela, Kartu, Lencana, Memuat, Tombol, cx, urut, useNotif } from '../components/ui';
import { Pilih, PilihTanggal, Sakelar } from '../components/Masukan';

type Jenis = 'diskon' | 'akses';
type Baris = { kode: string; nilai: string };
const HURUF = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', AWALAN: Record<string, string> = { minggu: 'MINGGU', 1: '1BLN', 2: '2BLN', 6: '6BLN', 12: '1THN' };
const kodeAcak = (periode: string[]) => `${periode.length === 1 ? AWALAN[periode[0]!] ?? 'PROMO' : 'PROMO'}-${Array.from(crypto.getRandomValues(new Uint32Array(5)), (n) => HURUF[n % HURUF.length]).join('')}`;
const angkaSaja = (t: string) => t.replace(/\D/g, ''), rapi = (t: string) => t.toUpperCase().replace(/[^A-Z0-9-]/g, '');
const besar = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function TabKodePromo({ a }: { a: Aplikasi }) {
  const qc = useQueryClient(); const { beri } = useNotif();
  const q = useQuery({ queryKey: ['kode-promo', a.id], queryFn: () => api<KodePromoApp>(`/aplikasi/${a.id}/kode-promo`) });
  const segar = () => qc.invalidateQueries({ queryKey: ['kode-promo', a.id] });
  const [buka, setBuka] = useState(false), [edit, setEdit] = useState<KodePromo | null>(null);
  const salin = (t: string) => navigator.clipboard.writeText(t).then(() => beri('Tautan disalin.'), () => beri(t));
  if (q.isLoading) return <Memuat />;
  if (q.isError) return <Kartu className="p-6 text-sm text-bata">{(q.error as Error).message}</Kartu>;
  const d = q.data!;
  return (
    <div className="space-y-5">
      <Kartu className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1 basis-64">
            <h3 className="flex items-center gap-2 font-display text-lg font-semibold"><TicketPercent className="size-5 text-hutan" />Kode promo dan akses</h3>
            <p className="mt-1 max-w-2xl text-sm text-tinta-2">Kode promo memotong harga saat pembeli memesan. Kode akses untuk kampus atau kantor yang sudah membayar: anggotanya memasukkan kode dan paketnya langsung aktif.</p>
          </div>
          <Tombol ikon={<Plus className="size-4" />} onClick={() => { setEdit(null); setBuka(true); }}>Buat kode</Tombol>
        </div>
        {d.kode.length ? <ul className="mt-4 divide-y divide-garis/60">{d.kode.map((k, i) => <motion.li key={k.kode} {...urut(i)}><BarisKode a={a} k={k} salin={salin} segar={segar} edit={() => { setEdit(k); setBuka(true); }} /></motion.li>)}</ul>
          : <p className="mt-4 rounded-xl bg-kertas-2/60 px-4 py-8 text-center text-sm text-tinta-2">Belum ada kode. Buat yang pertama untuk mulai promosi.</p>}
      </Kartu>
      <Referral a={a} d={d} segar={segar} />

      <FormKode a={a} d={d} lama={edit} buka={buka} tutup={() => setBuka(false)} segar={segar} />
    </div>
  );
}

function Centang({ ada, ubah, children }: { ada: boolean; ubah: () => void; children: ReactNode }) {
  return <button type="button" role="checkbox" aria-checked={ada} onClick={ubah} className={cx('flex min-h-11 items-center gap-2 rounded-xl border px-3 text-left text-sm font-semibold', ada ? 'border-hutan bg-hutan/8 text-hutan' : 'border-garis text-tinta-2')}>
    <span className={cx('grid size-5 shrink-0 place-items-center rounded-md border', ada ? 'border-hutan bg-hutan text-kertas' : 'border-garis bg-white')}>{ada && <Check className="size-3.5" strokeWidth={3} />}</span>{children}</button>;
}

function IsianKode({ label, bantuan, kode, ubah, acak }: { label: string; bantuan?: string; kode: string; ubah: (k: string) => void; acak: () => void }) {
  return (
    <div className="flex items-start gap-2">
      <Isian className="min-w-0 flex-1" label={label} bantuan={bantuan} value={kode} maxLength={24} autoComplete="off" spellCheck={false} onChange={(e) => ubah(rapi(e.target.value))} />
      <button type="button" onClick={acak} aria-label={`Buat ulang ${label.toLowerCase()}`} title="Buat kode baru" className="mt-[26px] grid size-11 shrink-0 place-items-center rounded-xl border border-garis bg-white text-hutan hover:bg-kertas-2"><RefreshCw className="size-4" /></button>
    </div>
  );
}

const UMUM = { kuota: '', sampai: '', varian: 'pro', organisasi: '', catatan: '', tampil: true };
const tanggalIso = (ms: number) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10);
function FormKode({ a, d, lama, buka, tutup, segar }: { a: Aplikasi; d: KodePromoApp; lama: KodePromo | null; buka: boolean; tutup: () => void; segar: () => void }) {
  const { beri } = useNotif();
  const semua = d.periode.map((p) => p.nilai);
  const [jenis, setJenis] = useState<Jenis>('diskon'), [beda, setBeda] = useState(false), [f, setF] = useState(UMUM);
  const [periode, setPeriode] = useState<string[]>(semua), [untuk, setUntuk] = useState<string[]>([]);
  const [satu, setSatu] = useState<Baris>({ kode: '', nilai: '' }), [diketik, setDiketik] = useState(false), [per, setPer] = useState<Record<string, Baris>>({});
  useEffect(() => {
    if (!buka) return;
    if (lama) {
      setJenis(lama.jenis); setBeda(false); setDiketik(true); setSatu({ kode: lama.kode, nilai: String(lama.nilai) });
      setPeriode(lama.periode?.split(',') ?? d.periode.map((p) => p.nilai)); setUntuk(lama.untuk?.split(',') ?? []);
      setF({ kuota: String(lama.kuota), sampai: lama.sampai ? tanggalIso(lama.sampai) : '', varian: lama.varian, organisasi: lama.organisasi ?? '', catatan: lama.catatan ?? '', tampil: lama.tampil !== false });
      return;
    }
    setBeda(false); setF(UMUM); setPeriode(d.periode.map((p) => p.nilai)); setUntuk([]); setDiketik(false);
    setSatu({ kode: kodeAcak([]), nilai: '' });
    setPer(Object.fromEntries(d.periode.map((p) => [p.nilai, { kode: kodeAcak([p.nilai]), nilai: '' }])));
  }, [buka]);
  const promo = jenis === 'diskon', terpilih = semua.filter((p) => periode.includes(p));
  const isi: (Baris & { periode?: string[] })[] = !promo ? [{ ...satu, kode: '' }] : beda ? terpilih.map((p) => ({ ...per[p]!, periode: [p] })) : [{ ...satu, periode: terpilih }];
  const siap = Number(f.kuota) > 0 && isi.length > 0 && (!promo || terpilih.length > 0) && isi.every((x) => Number(x.nilai) > 0 && (!promo || x.kode.length >= 4));
  const ubahPeriode = (p: string) => {
    const baru = periode.includes(p) ? periode.filter((x) => x !== p) : [...periode, p];
    setPeriode(baru); if (!diketik && !beda) setSatu({ ...satu, kode: kodeAcak(baru) });
  };
  const ubahPer = (p: string, x: Partial<Baris>) => setPer({ ...per, [p]: { ...per[p]!, ...x } });
  const buat = useMutation({
    mutationFn: () => {
      const daftar = isi.map((x) => ({ ...f, jenis, ...x, untuk: promo ? untuk : undefined, nilai: Number(x.nilai), kuota: Number(f.kuota) }));
      return lama ? api<{ kode: string | string[] }>(`/aplikasi/${a.id}/kode-promo/${lama.kode}`, { method: 'PATCH', body: { ubah: daftar[0] } }) : api<{ kode: string | string[] }>(`/aplikasi/${a.id}/kode-promo`, { body: { daftar } });
    },
    onSuccess: (r) => { tutup(); segar(); beri(lama ? `Kode ${r.kode} disimpan.` : r.kode.length > 1 ? `${r.kode.length} kode siap dipakai.` : `Kode ${r.kode[0]} siap dipakai.`); },
    onError: (e: Error) => beri(e.message, 'galat'),
  });
  const nama = (p: string) => besar(d.periode.find((x) => x.nilai === p)?.label ?? p);
  const kuota = <Isian label={promo ? (beda ? 'Maksimal pembeli per kode' : 'Maksimal pembeli') : 'Jumlah orang'} inputMode="numeric" maxLength={4} value={f.kuota} bantuan="1 sampai 5.000." onChange={(e) => setF({ ...f, kuota: angkaSaja(e.target.value) })} />;
  return (
    <Jendela buka={buka} tutup={tutup} judul={lama ? `Edit ${lama.kode}` : 'Buat kode'} kaki={<><Tombol varian="kedua" onClick={tutup}>Batal</Tombol><Tombol memuat={buat.isPending} disabled={!siap} onClick={() => buat.mutate()}>{lama ? 'Simpan' : isi.length > 1 ? `Buat ${isi.length} kode` : 'Buat'}</Tombol></>}>
      <div className="space-y-4">
        {!lama && <div role="group" aria-label="Jenis kode" className="grid grid-cols-2 gap-1 rounded-2xl border border-garis p-1 text-sm font-semibold">{([['diskon', 'Kode promo'], ['akses', 'Kode akses tim']] as const).map(([j, l]) => (
          <button key={j} type="button" aria-pressed={jenis === j} onClick={() => setJenis(j)} className={cx('min-h-10 rounded-xl px-3', jenis === j ? 'bg-hutan text-kertas' : 'text-tinta-2')}>{l}</button>))}</div>}
        {promo ? <>
          <fieldset><legend className="mb-1.5 text-[13px] font-semibold">Berlaku untuk lama langganan</legend><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{d.periode.map((p) => <Centang key={p.nilai} ada={periode.includes(p.nilai)} ubah={() => ubahPeriode(p.nilai)}>{besar(p.label)}</Centang>)}</div></fieldset>
          <Pilih label="Paket" nilai={untuk[0] ?? ''} ubah={(v) => setUntuk(v ? [v] : [])} opsi={[{ nilai: '', label: 'Semua paket' }, ...d.paket]} />
          {!lama && <div className="flex items-center gap-3 rounded-xl bg-kertas-2/60 p-3 text-sm"><span className="min-w-0 flex-1"><b className="block">Kode berbeda untuk tiap lama langganan</b><span className="text-tinta-2">Setiap kode punya potongan sendiri.</span></span><Sakelar nilai={beda} ubah={(v) => setBeda(v)} ariaLabel="Kode berbeda untuk tiap lama langganan" /></div>}
          {beda ? terpilih.map((p) => (
            <div key={p} className="space-y-3 rounded-xl border border-garis p-3">
              <IsianKode label={`Kode ${nama(p).toLowerCase()}`} kode={per[p]!.kode} ubah={(kode) => ubahPer(p, { kode })} acak={() => ubahPer(p, { kode: kodeAcak([p]) })} />
              <Isian label={`Potongan ${nama(p).toLowerCase()} (%)`} inputMode="numeric" maxLength={2} value={per[p]!.nilai} bantuan="5 sampai 90." onChange={(e) => ubahPer(p, { nilai: angkaSaja(e.target.value) })} />
            </div>)) : lama && lama.terpakai > 0 ? <Isian label="Kode" value={lama.kode} disabled bantuan="Sudah dipakai pembeli, jadi namanya tidak bisa diganti." /> : <IsianKode label="Kode" bantuan="Dibuat otomatis. Boleh diganti dengan kata sendiri, 4 sampai 24 karakter." kode={satu.kode} ubah={(kode) => { setDiketik(true); setSatu({ ...satu, kode }); }} acak={() => { setDiketik(false); setSatu({ ...satu, kode: kodeAcak(terpilih) }); }} />}
          {beda ? kuota : <div className="grid gap-4 sm:grid-cols-2"><Isian label="Potongan (%)" inputMode="numeric" maxLength={2} value={satu.nilai} bantuan="5 sampai 90." onChange={(e) => setSatu({ ...satu, nilai: angkaSaja(e.target.value) })} />{kuota}</div>}
        </> : <>
          <Pilih label="Paket yang dibuka" nilai={f.varian} ubah={(v) => setF({ ...f, varian: v })} opsi={d.paket} />
          <div className="grid gap-4 sm:grid-cols-2"><Isian label="Masa akses (hari)" inputMode="numeric" maxLength={4} value={satu.nilai} bantuan="1 sampai 1.100." onChange={(e) => setSatu({ ...satu, nilai: angkaSaja(e.target.value) })} />{kuota}</div>
        </>}
        <PilihTanggal label="Berlaku sampai (boleh kosong)" nilai={f.sampai} ubah={(t) => setF({ ...f, sampai: t })} />
        {f.sampai && <Tombol kecil varian="hantu" onClick={() => setF({ ...f, sampai: '' })}>Hapus batas tanggal</Tombol>}
        {!promo && <Isian label="Nama tim (boleh kosong)" value={f.organisasi} maxLength={80} bantuan="Mentor dengan nama tim yang sama bisa melihat progres anggotanya." onChange={(e) => setF({ ...f, organisasi: e.target.value })} />}
        {promo && <div className="flex items-center gap-3 rounded-xl bg-kertas-2/60 p-3 text-sm"><span className="min-w-0 flex-1"><b className="block">Tampilkan di halaman depan Tempa</b><span className="text-tinta-2">Matikan untuk kode khusus yang hanya kamu bagikan sendiri.</span></span><Sakelar nilai={f.tampil} ubah={(v) => setF({ ...f, tampil: v })} ariaLabel="Tampilkan di halaman depan Tempa" /></div>}
        <Isian label="Catatan (boleh kosong)" value={f.catatan} maxLength={120} onChange={(e) => setF({ ...f, catatan: e.target.value })} />
      </div>
    </Jendela>
  );
}

function BarisKode({ a, k, salin, segar, edit }: { a: Aplikasi; k: KodePromo; salin: (t: string) => void; segar: () => void; edit: () => void }) {
  const { beri, tanya } = useNotif();
  const hapus = useMutation({ mutationFn: () => api(`/aplikasi/${a.id}/kode-promo/${k.kode}/hapus`, { body: {} }), onSuccess: () => { segar(); beri(`Kode ${k.kode} dihapus.`); }, onError: (e: Error) => beri(e.message, 'galat') });
  const tanyaHapus = async () => { if (await tanya({ judul: `Hapus kode ${k.kode}?`, teks: k.terpakai ? `Kode ini tidak bisa dipakai lagi. ${k.terpakai} orang yang sudah memakainya tidak terpengaruh.` : 'Kode ini tidak bisa dipakai lagi.', ya: 'Hapus', bahaya: true })) hapus.mutate(); };
  const ubah = useMutation({ mutationFn: (aktif: boolean) => api(`/aplikasi/${a.id}/kode-promo/${k.kode}`, { method: 'PATCH', body: { aktif } }),
    onSuccess: (_r, aktif) => { segar(); beri(aktif ? 'Kode dinyalakan.' : 'Kode dimatikan.'); }, onError: (e: Error) => beri(e.message, 'galat') });
  const habis = k.terpakai >= k.kuota, lewat = Boolean(k.sampai && k.sampai < Date.now());
  const ket = [k.jenis === 'akses' ? `${k.paket} ${k.nilai} hari` : `Potongan ${k.nilai}% untuk ${k.berlaku}`, `dipakai ${k.terpakai} dari ${k.kuota}`, k.organisasi, k.sampai && `sampai ${tanggal(new Date(k.sampai).toISOString())}`, k.catatan].filter(Boolean).join(' · ');
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
      <div className="min-w-0 flex-1 basis-56">
        <div className="flex flex-wrap items-center gap-2"><code className="text-[15px] font-bold break-all">{k.kode}</code>{k.jenis === 'akses' ? <Lencana warna="biru">Akses tim</Lencana> : k.tampil === false && <Lencana>Tidak di halaman depan</Lencana>}{!k.aktif ? <Lencana>Dimatikan</Lencana> : lewat ? <Lencana warna="merah">Kedaluwarsa</Lencana> : habis ? <Lencana warna="emas">Kuota habis</Lencana> : null}</div>
        <div className="mt-0.5 text-[13px] text-tinta-2">{ket}</div>
      </div>
      <span className="flex sm:order-last"><Sakelar nilai={k.aktif} disabled={ubah.isPending} ubah={(v) => ubah.mutate(v)} ariaLabel={`Kode ${k.kode} aktif`} /></span>
      <Tombol kecil varian="kedua" ikon={<Copy className="size-3.5" />} onClick={() => salin(k.tautan)}>Salin tautan</Tombol>
      <Tombol kecil varian="kedua" ikon={<Pencil className="size-3.5" />} aria-label={`Edit kode ${k.kode}`} onClick={edit}>Edit</Tombol>
      <Tombol kecil varian="hantu" className="text-bata hover:bg-bata-muda hover:text-bata" memuat={hapus.isPending} ikon={<Trash2 className="size-3.5" />} aria-label={`Hapus kode ${k.kode}`} onClick={tanyaHapus}>Hapus</Tombol>
    </div>
  );
}

const KUNCI_REFERRAL = ['teman', 'awal', 'tahap', 'batas'] as const;
const tahapAjak = (batas: number) => [1, 5, 10, 15, ...Array.from({ length: 49 }, (_, i) => 20 + i * 10)].filter((n) => n <= batas);

function Referral({ a, d, segar }: { a: Aplikasi; d: KodePromoApp; segar: () => void }) {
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
  const menunggu = d.hadiah.filter((x) => x.status === 'menunggu'), lewat = d.hadiah.filter((x) => x.status !== 'menunggu');
  return (<>
    <Kartu className="p-5 sm:p-6">
      <h3 className="flex flex-wrap items-center gap-2 font-display text-lg font-semibold"><Banknote className="size-5 text-hutan" />Cash referral {menunggu.length > 0 && <Lencana warna="emas">{menunggu.length} perlu dikirim</Lencana>}</h3>
      <p className="mt-1 max-w-2xl text-sm text-tinta-2">Periksa dulu pembelian temannya, transfer ke rekening atau e-wallet-nya, lalu tandai sudah dikirim.</p>
      {menunggu.length > 0 ? <ul className="mt-3 divide-y divide-garis/60">{menunggu.map((x) => <li key={x.id}><BarisCash a={a} x={x} segar={segar} /></li>)}</ul>
        : <p className="mt-4 rounded-xl bg-kertas-2/60 px-4 py-6 text-center text-sm text-tinta-2">Tidak ada cash yang perlu dikirim.</p>}
      {lewat.length > 0 && <details className="mt-3 text-sm"><summary className="cursor-pointer py-2 font-semibold">Riwayat ({lewat.length})</summary><ul className="divide-y divide-garis/60">{lewat.map((x) => <li key={x.id}><BarisCash a={a} x={x} segar={segar} /></li>)}</ul></details>}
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
      <h4 className="mt-6 text-sm font-semibold">Pengajak teratas</h4>
      {d.pengajak.length ? <ul className="mt-2 divide-y divide-garis/60 text-sm">{d.pengajak.map((p) => (
        <li key={p.username} className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 py-2.5"><span><b>@{p.username}</b> <code className="text-tinta-2">{p.kode}</code></span><span className="angka text-tinta-2">{p.teman} teman · belanja Rp{rupiah(p.belanja)}</span></li>))}</ul>
        : <p className="mt-2 text-sm text-tinta-2">Belum ada pembelian lewat kode referral.</p>}
    </Kartu>
  </>);
}

function BarisCash({ a, x, segar }: { a: Aplikasi; x: CashReferral; segar: () => void }) {
  const { beri, tanya } = useNotif();
  const ubah = useMutation({ mutationFn: (status: CashReferral['status']) => api(`/aplikasi/${a.id}/cash-referral/${x.id}`, { method: 'PATCH', body: { status } }),
    onSuccess: (_r, s) => { segar(); beri(s === 'dibayar' ? 'Ditandai sudah dikirim.' : s === 'batal' ? 'Cash dibatalkan.' : 'Dikembalikan ke daftar tunggu.'); }, onError: (e: Error) => beri(e.message, 'galat') });
  return (
    <div className="py-3 text-sm">
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1 basis-56">
          <div className="flex flex-wrap items-center gap-2"><b className="angka text-base">Rp{rupiah(x.jumlah)}</b><span>@{x.username}</span>{x.status === 'dibayar' && <Lencana warna="hijau">Dikirim</Lencana>}{x.status === 'batal' && <Lencana>Dibatalkan</Lencana>}</div>
          <div className="mt-0.5 text-[13px] text-tinta-2">{x.tahap === 1 ? 'Teman pertama' : `Teman ke-${x.tahap}`} · dari total Rp{rupiah(x.dasar)} · {tanggal(new Date(x.dibayar ?? x.dibuat).toISOString())}</div>
          <div className="mt-1 break-words">{x.rekening ? <>{x.rekening.layanan} <b className="select-all">{x.rekening.nomor}</b> a.n. {x.rekening.nama}</> : <span className="text-bata">Rekening belum diisi pengguna.</span>}</div>
        </div>
        {x.status === 'menunggu' ? <div className="flex gap-2">
          <Tombol kecil memuat={ubah.isPending} disabled={!x.rekening} onClick={() => ubah.mutate('dibayar')}>Sudah dikirim</Tombol>
          <Tombol kecil varian="kedua" disabled={ubah.isPending} onClick={async () => { if (await tanya({ judul: 'Batalkan cash ini?', teks: `Rp${rupiah(x.jumlah)} untuk @${x.username} tidak akan dikirim.`, ya: 'Batalkan' })) ubah.mutate('batal'); }}>Batalkan</Tombol>
        </div> : <Tombol kecil varian="kedua" disabled={ubah.isPending} onClick={() => ubah.mutate('menunggu')}>Urungkan</Tombol>}
      </div>
      {x.teman.length > 0 && <details className="mt-2"><summary className="cursor-pointer py-1 text-[13px] font-semibold text-tinta-2">Lihat pembelian temannya ({x.teman.length})</summary><ul className="mt-1 space-y-1 text-[13px]">{x.teman.map((t, i) => <li key={i} className="flex justify-between gap-3"><span className="min-w-0 break-words">@{t.username} · {t.paket}</span><span className="angka shrink-0">Rp{rupiah(t.jumlah)}</span></li>)}</ul></details>}
    </div>
  );
}
