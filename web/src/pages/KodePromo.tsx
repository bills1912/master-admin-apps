import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { Copy, Gift, Plus, TicketPercent } from 'lucide-react';
import { api, type Aplikasi, type KodePromo, type KodePromoApp } from '../lib/api';
import { rupiah, tanggal } from '../lib/format';
import { Isian, Jendela, Kartu, Lencana, Memuat, Tombol, cx, urut, useNotif } from '../components/ui';
import { Pilih, PilihTanggal, Sakelar } from '../components/Masukan';

type Jenis = 'diskon' | 'akses';
const AWAL = { jenis: 'diskon' as Jenis, kode: '', nilai: '', kuota: '', sampai: '', varian: 'pro', organisasi: '', catatan: '' };
const angkaSaja = (t: string) => t.replace(/\D/g, '');

export function TabKodePromo({ a }: { a: Aplikasi }) {
  const qc = useQueryClient(); const { beri } = useNotif();
  const q = useQuery({ queryKey: ['kode-promo', a.id], queryFn: () => api<KodePromoApp>(`/aplikasi/${a.id}/kode-promo`) });
  const segar = () => qc.invalidateQueries({ queryKey: ['kode-promo', a.id] });
  const [buka, setBuka] = useState(false), [f, setF] = useState(AWAL);
  const promo = f.jenis === 'diskon';
  const buat = useMutation({
    mutationFn: () => api<{ kode: string }>(`/aplikasi/${a.id}/kode-promo`, { body: { ...f, nilai: Number(f.nilai), kuota: Number(f.kuota) } }),
    onSuccess: (r) => { setBuka(false); setF({ ...AWAL, jenis: f.jenis }); segar(); beri(`Kode ${r.kode} siap dipakai.`); },
    onError: (e: Error) => beri(e.message, 'galat'),
  });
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
          <Tombol ikon={<Plus className="size-4" />} onClick={() => setBuka(true)}>Buat kode</Tombol>
        </div>
        {d.kode.length ? <ul className="mt-4 divide-y divide-garis/60">{d.kode.map((k, i) => <motion.li key={k.kode} {...urut(i)}><BarisKode a={a} k={k} salin={salin} segar={segar} /></motion.li>)}</ul>
          : <p className="mt-4 rounded-xl bg-kertas-2/60 px-4 py-8 text-center text-sm text-tinta-2">Belum ada kode. Buat yang pertama untuk mulai promosi.</p>}
      </Kartu>
      <Referral a={a} d={d} segar={segar} />

      <Jendela buka={buka} tutup={() => setBuka(false)} judul="Buat kode" kaki={<><Tombol varian="kedua" onClick={() => setBuka(false)}>Batal</Tombol>
        <Tombol memuat={buat.isPending} disabled={!f.nilai || !f.kuota || (promo && f.kode.trim().length < 4)} onClick={() => buat.mutate()}>Buat</Tombol></>}>
        <div className="space-y-4">
          <div role="group" aria-label="Jenis kode" className="grid grid-cols-2 gap-1 rounded-2xl border border-garis p-1 text-sm font-semibold">{([['diskon', 'Kode promo'], ['akses', 'Kode akses tim']] as const).map(([j, l]) => (
            <button key={j} type="button" aria-pressed={f.jenis === j} onClick={() => setF({ ...AWAL, jenis: j })} className={cx('min-h-10 rounded-xl px-3', f.jenis === j ? 'bg-hutan text-kertas' : 'text-tinta-2')}>{l}</button>))}</div>
          {promo ? <Isian label="Kode" value={f.kode} maxLength={24} autoComplete="off" spellCheck={false} placeholder="AWALTAHUN" bantuan="4 sampai 24 karakter: huruf, angka, atau strip." onChange={(e) => setF({ ...f, kode: e.target.value.toUpperCase().replace(/\s/g, '') })} />
            : <Pilih label="Paket yang dibuka" nilai={f.varian} ubah={(v) => setF({ ...f, varian: v })} opsi={d.paket} />}
          <div className="grid gap-4 sm:grid-cols-2">
            <Isian label={promo ? 'Potongan (%)' : 'Masa akses (hari)'} inputMode="numeric" maxLength={4} value={f.nilai} bantuan={promo ? '5 sampai 90.' : '1 sampai 1.100.'} onChange={(e) => setF({ ...f, nilai: angkaSaja(e.target.value) })} />
            <Isian label={promo ? 'Maksimal pembeli' : 'Jumlah orang'} inputMode="numeric" maxLength={4} value={f.kuota} bantuan="1 sampai 5.000." onChange={(e) => setF({ ...f, kuota: angkaSaja(e.target.value) })} />
          </div>
          <PilihTanggal label="Berlaku sampai (boleh kosong)" nilai={f.sampai} ubah={(t) => setF({ ...f, sampai: t })} />
          {!promo && <Isian label="Nama tim (boleh kosong)" value={f.organisasi} maxLength={80} bantuan="Mentor dengan nama tim yang sama bisa melihat progres anggotanya." onChange={(e) => setF({ ...f, organisasi: e.target.value })} />}
          <Isian label="Catatan (boleh kosong)" value={f.catatan} maxLength={120} onChange={(e) => setF({ ...f, catatan: e.target.value })} />
        </div>
      </Jendela>
    </div>
  );
}

function BarisKode({ a, k, salin, segar }: { a: Aplikasi; k: KodePromo; salin: (t: string) => void; segar: () => void }) {
  const { beri } = useNotif();
  const ubah = useMutation({ mutationFn: (aktif: boolean) => api(`/aplikasi/${a.id}/kode-promo/${k.kode}`, { method: 'PATCH', body: { aktif } }),
    onSuccess: (_r, aktif) => { segar(); beri(aktif ? 'Kode dinyalakan.' : 'Kode dimatikan.'); }, onError: (e: Error) => beri(e.message, 'galat') });
  const habis = k.terpakai >= k.kuota, lewat = Boolean(k.sampai && k.sampai < Date.now());
  const ket = [k.jenis === 'akses' ? `${k.paket} ${k.nilai} hari` : `Potongan ${k.nilai}%`, `dipakai ${k.terpakai} dari ${k.kuota}`, k.organisasi, k.sampai && `sampai ${tanggal(new Date(k.sampai).toISOString())}`, k.catatan].filter(Boolean).join(' · ');
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
      <div className="min-w-0 flex-1 basis-56">
        <div className="flex flex-wrap items-center gap-2"><code className="text-[15px] font-bold break-all">{k.kode}</code>{k.jenis === 'akses' && <Lencana warna="biru">Akses tim</Lencana>}{!k.aktif ? <Lencana>Dimatikan</Lencana> : lewat ? <Lencana warna="merah">Kedaluwarsa</Lencana> : habis ? <Lencana warna="emas">Kuota habis</Lencana> : null}</div>
        <div className="mt-0.5 text-[13px] text-tinta-2">{ket}</div>
      </div>
      <Tombol kecil varian="kedua" ikon={<Copy className="size-3.5" />} onClick={() => salin(k.tautan)}>Salin tautan</Tombol>
      <Sakelar nilai={k.aktif} disabled={ubah.isPending} ubah={(v) => ubah.mutate(v)} ariaLabel={`Kode ${k.kode} aktif`} />
    </div>
  );
}

function Referral({ a, d, segar }: { a: Aplikasi; d: KodePromoApp; segar: () => void }) {
  const { beri } = useNotif();
  const { teman, pengajak } = d.aturan;
  const [f, setF] = useState({ teman: String(teman), pengajak: String(pengajak) });
  useEffect(() => setF({ teman: String(teman), pengajak: String(pengajak) }), [teman, pengajak]);
  const simpan = useMutation({ mutationFn: () => api(`/aplikasi/${a.id}/pengaturan`, { method: 'PATCH', body: { nilai: { ajak_teman: Number(f.teman), ajak_pengajak: Number(f.pengajak) } } }),
    onSuccess: () => { segar(); beri('Program referral disimpan.'); }, onError: (e: Error) => beri(e.message, 'galat') });
  const sah = (t: string) => t !== '' && Number(t) <= 50, berubah = f.teman !== String(teman) || f.pengajak !== String(pengajak);
  return (
    <Kartu className="p-5 sm:p-6">
      <h3 className="flex flex-wrap items-center gap-2 font-display text-lg font-semibold"><Gift className="size-5 text-hutan" />Program referral {teman > 0 ? <Lencana warna="hijau">Berjalan</Lencana> : <Lencana>Dimatikan</Lencana>}</h3>
      <p className="mt-1 max-w-2xl text-sm text-tinta-2">Setiap pembeli otomatis punya kode referral. Temannya dapat potongan di pembelian pertama, dan pembeli itu dapat saldo dari yang dibayar temannya untuk pesanan berikutnya. Isi potongan teman 0 untuk mematikan program.</p>
      <form className="mt-4 grid items-start gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); simpan.mutate(); }}>
        <Isian label="Potongan untuk teman (%)" inputMode="numeric" maxLength={2} value={f.teman} bantuan="0 sampai 50." onChange={(e) => setF({ ...f, teman: angkaSaja(e.target.value) })} />
        <Isian label="Saldo untuk pengajak (%)" inputMode="numeric" maxLength={2} value={f.pengajak} bantuan="0 sampai 50, dari yang dibayar temannya." onChange={(e) => setF({ ...f, pengajak: angkaSaja(e.target.value) })} />
        <div className="sm:col-span-2"><Tombol type="submit" memuat={simpan.isPending} disabled={!berubah || !sah(f.teman) || !sah(f.pengajak)}>Simpan</Tombol></div>
      </form>
      <h4 className="mt-6 text-sm font-semibold">Pengajak teratas</h4>
      {d.pengajak.length ? <ul className="mt-2 divide-y divide-garis/60 text-sm">{d.pengajak.map((p) => (
        <li key={p.username} className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 py-2.5"><span><b>@{p.username}</b> <code className="text-tinta-2">{p.kode}</code></span><span className="angka text-tinta-2">{p.teman} teman · belanja Rp{rupiah(p.belanja)} · saldo Rp{rupiah(p.komisi)}</span></li>))}</ul>
        : <p className="mt-2 text-sm text-tinta-2">Belum ada pembelian lewat kode referral.</p>}
    </Kartu>
  );
}
