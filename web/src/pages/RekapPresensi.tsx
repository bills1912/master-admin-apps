/**
 * Tab "Rekap presensi" untuk aplikasi Presensi Outsourcing (fitur 'rekap-presensi').
 * Bulanan per petugas, harian semua petugas, dan detail per petugas (laporan + foto seluruh badan).
 * Foto diambil lewat server Master Admin (permintaan bertanda), tidak langsung dari aplikasi.
 */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, Download, Image as Gambar, RotateCcw, Users } from 'lucide-react';
import { api, type Aplikasi } from '../lib/api';
import { Jendela, Kartu, Lencana, Memuat, Tombol, cx, urut, useNotif } from '../components/ui';
import { PilihJam, PilihTanggal } from '../components/Masukan';
import { TombolEksporPresensi } from './EksporPresensi';

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
interface Pegawai { id: number; username: string; nama: string; jabatan: string; aktif: boolean; hadir: number; tanpaPulang: number; susulan: number; tidakHadir: number; izin?: number; sakit?: number; kemalangan?: number; cuti?: number; tanpaKeterangan?: number }
interface TidakHadir { id: number; tanggal: string; hari: string; jenis: string; namaJenis: string; keterangan: string; foto: boolean }
const WARNA_TH: Record<string, 'biru' | 'merah' | 'ungu' | undefined> = { izin: 'biru', sakit: 'merah', kemalangan: undefined, cuti: 'ungu' };
interface Presensi {
  id: number; tanggal: string; hari: string; jamDatang: string | null; jamPulang: string | null; statusDatang: string | null; statusPulang: string | null;
  menitTerlambat: number; jarakDatang: number | null; jarakPulang: number | null; fotoDatang: boolean; fotoPulang: boolean; fotoSusulan: boolean;
  laporan: string | null; kegiatan?: string[]; jumlahPulang?: number; fotoGaleri?: string[]; susulan: boolean; susulanPada: string | null;
  manual?: { namaAlasan: string; disetujuiOleh: string | null } | null; diaturOleh?: string | null;
  shift?: 'pagi' | 'malam' | null; pulangBesok?: boolean;
}
/** 45 → "45 menit", 60 → "1 jam", 762 → "12 jam 42 menit" */
const jam = (iso: string | null) => (iso ? iso.slice(11, 16) : '—');
const tglPanjang = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${BULAN[m - 1]} ${y}`; };
const kodeBulan = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const hariIni = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

function PemilihBulan({ nilai, ubah }: { nilai: Date; ubah: (d: Date) => void }) {
  const maju = new Date(nilai.getFullYear(), nilai.getMonth() + 1, 1) <= new Date();
  return (
    <div className="flex items-center gap-1 rounded-xl border border-garis bg-white p-1">
      <button type="button" aria-label="Bulan sebelumnya" className="rounded-lg p-1.5 hover:bg-kertas-2" onClick={() => ubah(new Date(nilai.getFullYear(), nilai.getMonth() - 1, 1))}><ChevronLeft className="size-4" /></button>
      <span className="min-w-36 text-center text-sm font-semibold">{BULAN[nilai.getMonth()]} {nilai.getFullYear()}</span>
      <button type="button" aria-label="Bulan berikutnya" disabled={!maju} className="rounded-lg p-1.5 hover:bg-kertas-2 disabled:opacity-30" onClick={() => ubah(new Date(nilai.getFullYear(), nilai.getMonth() + 1, 1))}><ChevronRight className="size-4" /></button>
    </div>
  );
}

function unduhCsv(nama: string, baris: (string | number)[][]) {
  const isi = '﻿' + baris.map((b) => b.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([isi], { type: 'text/csv;charset=utf-8' }));
  const el = document.createElement('a'); el.href = url; el.download = nama; document.body.appendChild(el); el.click(); el.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function LencanaPresensi({ p }: { p: Presensi }) {
  return <span className="flex flex-wrap gap-1">
    {p.shift === 'malam' && <Lencana warna="ungu">Shift Malam{p.pulangBesok ? ' · pulang keesokan hari' : ''}</Lencana>}
    {p.shift === 'pagi' && <Lencana warna="emas">Shift Pagi</Lencana>}
    {!p.jamPulang && <Lencana>Belum pulang</Lencana>}
    {p.susulan && <Lencana warna="ungu">Susulan</Lencana>}
    {(p.jumlahPulang ?? 0) > 1 && <Lencana warna="hijau">Pulang direkam {p.jumlahPulang}×</Lencana>}
    {!!p.fotoGaleri?.length && <Lencana warna="merah">Foto dari galeri ({p.fotoGaleri.join(', ')})</Lencana>}
    {p.manual && <Lencana warna="biru">Absensi manual · {p.manual.namaAlasan}</Lencana>}
    {p.diaturOleh && <Lencana>Jam diatur {p.diaturOleh}</Lencana>}
  </span>;
}

function Foto({ a, p, jenis }: { a: Aplikasi; p: Presensi; jenis: 'datang' | 'pulang' | 'susulan' }) {
  const [besar, setBesar] = useState(false);
  const src = `/api/aplikasi/${a.id}/rekap/foto/${p.id}/${jenis}`;
  return (
    <>
      <button type="button" onClick={() => setBesar(true)} className="group text-center text-[11px] text-tinta-2">
        <img src={src} alt={`Foto ${jenis}`} loading="lazy" className="h-32 w-20 rounded-xl border border-garis object-cover transition group-hover:opacity-80" />
        <span className="mt-1 block capitalize">{jenis}</span>
      </button>
      <Jendela buka={besar} tutup={() => setBesar(false)} judul={`Foto ${jenis} · ${tglPanjang(p.tanggal)}`} lebar="max-w-xl">
        <img src={src} alt={`Foto ${jenis}`} className="mx-auto max-h-[70vh] rounded-xl" />
      </Jendela>
    </>
  );
}

/** Atur jam datang & pulang seorang petugas pada satu tanggal (membuat presensi bila belum ada). */
function TombolAturJam({ a, penggunaId, nama, tanggal, datang, pulang, pilihTanggal = false, label = 'Atur jam' }:
  { a: Aplikasi; penggunaId: number; nama: string; tanggal?: string; datang?: string | null; pulang?: string | null; pilihTanggal?: boolean; label?: string }) {
  const [buka, setBuka] = useState(false);
  const [tgl, setTgl] = useState(tanggal ?? hariIni());
  const [jd, setJd] = useState('07:00');
  const [jp, setJp] = useState('16:00');
  const qc = useQueryClient(); const { beri } = useNotif();
  const m = useMutation({
    mutationFn: () => api(`/aplikasi/${a.id}/rekap/atur-jam`, { method: 'POST', body: { penggunaId, tanggal: tgl, jamDatang: jd, jamPulang: jp } }),
    onSuccess: () => {
      beri(`Jam presensi ${nama} ${tglPanjang(tgl)} disimpan.`);
      setBuka(false);
      for (const k of ['rekap', 'rekap-harian', 'rekap-pengguna']) qc.invalidateQueries({ queryKey: [k, a.id] });
    },
    onError: (e: Error) => beri(e.message, 'galat'),
  });
  const salah = !tgl || !jd || (jp !== '' && jp === jd);
  const besok = jp !== '' && jp < jd; // shift malam: pulang keesokan harinya
  return (
    <>
      <Tombol kecil varian="kedua" ikon={<Clock className="size-4" />}
        onClick={() => { setTgl(tanggal ?? hariIni()); setJd(datang ? jam(datang) : '07:00'); setJp(pulang ? jam(pulang) : datang ? '' : '16:00'); setBuka(true); }}>{label}</Tombol>
      <Jendela buka={buka} tutup={() => setBuka(false)} judul="Atur jam presensi" lebar="max-w-md">
        <p className="text-sm text-tinta-2">{nama}{!pilihTanggal && <> · {tglPanjang(tgl)}</>}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {pilihTanggal && (
            <PilihTanggal className="sm:col-span-2" label="Tanggal" nilai={tgl} ubah={setTgl} min="2026-01-01" max={hariIni()} />
          )}
          <PilihJam label="Jam datang" nilai={jd} ubah={setJd} />
          <PilihJam label="Jam pulang" nilai={jp} ubah={setJp} bolehKosong placeholder="Belum pulang" />
        </div>
        <p className="mt-2 text-xs text-tinta-2">Kosongkan jam pulang bila petugas belum pulang. Presensi yang sudah ada ikut diubah; foto & laporannya tetap. Tercatat dengan label “Jam diatur Master Admin”.</p>
        {jp !== '' && jp === jd && <p className="mt-1 text-xs text-bata">Jam pulang tidak boleh sama dengan jam datang.</p>}
        {besok && <p className="mt-1 text-xs font-semibold text-hutan">Shift malam: pulang keesokan harinya pukul {jp.replace(':', '.')}.</p>}
        <p className="mt-1 text-xs text-tinta-2">Server menolak jam yang bentrok dengan shift petugas itu sendiri atau dengan penjaga lain (serah terima ≤ 30 menit diperbolehkan).</p>
        <div className="mt-4 flex justify-end gap-2">
          <Tombol varian="kedua" onClick={() => setBuka(false)}>Batal</Tombol>
          <Tombol disabled={salah} memuat={m.isPending} onClick={() => m.mutate()}>Simpan</Tombol>
        </div>
      </Jendela>
    </>
  );
}

/** Tombol reset presensi (uji coba / koreksi). Tanpa penggunaId = semua petugas pada tanggal itu. */
function TombolReset({ a, tanggal, penggunaId, nama, adaPulang = true, kecil = true, label = 'Reset' }:
  { a: Aplikasi; tanggal: string; penggunaId?: number; nama: string; adaPulang?: boolean; kecil?: boolean; label?: string }) {
  const [buka, setBuka] = useState(false);
  const [bagian, setBagian] = useState<'semua' | 'pulang'>('semua');
  const qc = useQueryClient(); const { beri } = useNotif();
  const m = useMutation({
    mutationFn: () => api<{ jumlah: number }>(`/aplikasi/${a.id}/rekap/reset`, { method: 'POST', body: { tanggal, bagian, ...(penggunaId ? { penggunaId } : {}) } }),
    onSuccess: (r) => {
      beri(`Presensi ${tglPanjang(tanggal)} direset (${r.jumlah} petugas).`);
      setBuka(false);
      for (const k of ['rekap', 'rekap-harian', 'rekap-pengguna']) qc.invalidateQueries({ queryKey: [k, a.id] });
    },
    onError: (e: Error) => beri(e.message, 'galat'),
  });
  const opsi = [
    { k: 'semua' as const, judul: 'Datang & pulang', ket: 'Presensi tanggal itu dihapus seluruhnya (foto & laporan ikut terhapus). Petugas bisa presensi datang lagi.' },
    ...(adaPulang ? [{ k: 'pulang' as const, judul: 'Pulang saja', ket: 'Jam datang tetap. Presensi pulang, laporan, dan fotonya dihapus sehingga petugas bisa merekam pulang lagi.' }] : []),
  ];
  return (
    <>
      <Tombol kecil={kecil} varian="kedua" ikon={<RotateCcw className="size-4" />} onClick={() => { setBagian('semua'); setBuka(true); }}>{label}</Tombol>
      <Jendela buka={buka} tutup={() => setBuka(false)} judul="Reset presensi?" lebar="max-w-md">
        <p className="text-sm text-tinta-2">{nama} · {tglPanjang(tanggal)}</p>
        <div className="mt-4 grid gap-2">
          {opsi.map((o) => (
            <button key={o.k} type="button" onClick={() => setBagian(o.k)}
              className={cx('rounded-2xl border p-3 text-left transition', bagian === o.k ? 'border-bata bg-bata-muda/50 ring-4 ring-bata/10' : 'border-garis hover:border-tinta-2/40')}>
              <span className="block text-sm font-semibold">{o.judul}</span>
              <span className="mt-0.5 block text-xs text-tinta-2">{o.ket}</span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs text-bata">Tidak bisa dibatalkan.</p>
        <div className="mt-4 flex justify-end gap-2">
          <Tombol varian="kedua" onClick={() => setBuka(false)}>Batal</Tombol>
          <Tombol varian="bahaya" memuat={m.isPending} onClick={() => m.mutate()}>Reset</Tombol>
        </div>
      </Jendela>
    </>
  );
}

function KartuPresensi({ a, p, judul, penggunaId }: { a: Aplikasi; p: Presensi; judul?: string; penggunaId?: number }) {
  return (
    <Kartu className="p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="font-semibold">{judul ?? `${p.hari}, ${tglPanjang(p.tanggal)}`}</div>
        <div className="flex items-center gap-3">
          <div className="font-display text-lg font-semibold angka">{jam(p.jamDatang)} – {jam(p.jamPulang)}</div>
          {penggunaId && <TombolAturJam a={a} penggunaId={penggunaId} nama={judul ?? `${p.hari}, ${tglPanjang(p.tanggal)}`} tanggal={p.tanggal} datang={p.jamDatang} pulang={p.jamPulang} />}
          {penggunaId && <TombolReset a={a} tanggal={p.tanggal} penggunaId={penggunaId} nama={judul ?? `${p.hari}, ${tglPanjang(p.tanggal)}`} adaPulang={!!p.jamPulang} />}
        </div>
      </div>
      <div className="mt-1.5"><LencanaPresensi p={p} /></div>
      {p.kegiatan && p.kegiatan.length > 0 ? (
        <ol className="mt-3 list-decimal space-y-0.5 rounded-xl bg-kertas-2/60 py-3 pr-3 pl-8 text-[13px]">
          {p.kegiatan.map((k, i) => <li key={i}>{k}</li>)}
        </ol>
      ) : p.laporan && <p className="mt-3 whitespace-pre-line rounded-xl bg-kertas-2/60 p-3 text-[13px]">{p.laporan}</p>}
      <div className="mt-3 flex flex-wrap gap-3">
        {p.fotoDatang && <Foto a={a} p={p} jenis="datang" />}
        {p.fotoPulang && <Foto a={a} p={p} jenis="pulang" />}
        {p.fotoSusulan && <Foto a={a} p={p} jenis="susulan" />}
      </div>
      <p className="mt-2 text-[11px] text-tinta-2">
        Jarak dari kantor: datang {p.jarakDatang?.toFixed(0) ?? '—'} m · pulang {p.jarakPulang?.toFixed(0) ?? '—'} m
        {p.susulan && p.susulanPada && <> · direkam susulan {p.susulanPada.slice(0, 10)} {p.susulanPada.slice(11, 16)}</>}
      </p>
    </Kartu>
  );
}

export function TabRekapPresensi({ a }: { a: Aplikasi }) {
  const [mode, setMode] = useState<'bulanan' | 'harian'>('bulanan');
  const [bulan, setBulan] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [tgl, setTgl] = useState(hariIni);
  const [detail, setDetail] = useState<Pegawai | null>(null);
  const bln = useQuery({ queryKey: ['rekap', a.id, kodeBulan(bulan)], enabled: mode === 'bulanan',
    queryFn: () => api<{ bulan: string; hariKerja: number; pegawai: Pegawai[] }>(`/aplikasi/${a.id}/rekap?bulan=${kodeBulan(bulan)}`) });
  const hr = useQuery({ queryKey: ['rekap-harian', a.id, tgl], enabled: mode === 'harian',
    queryFn: () => api<{ tanggal: string; hari: string; data: { pengguna: { id: number; nama: string; username: string }; presensi: Presensi | null; tidakHadir?: TidakHadir | null }[] }>(`/aplikasi/${a.id}/rekap/harian?tanggal=${tgl}`) });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-xl border border-garis bg-white p-1 text-sm font-semibold">
          {(['bulanan', 'harian'] as const).map((m) => (
            <button key={m} type="button" onClick={() => setMode(m)} className={cx('flex items-center gap-1.5 rounded-lg px-3 py-1.5', mode === m ? 'bg-hutan text-kertas' : 'text-tinta-2')}>
              {m === 'bulanan' ? <Users className="size-4" /> : <CalendarDays className="size-4" />}{m === 'bulanan' ? 'Bulanan' : 'Harian'}
            </button>
          ))}
        </div>
        {mode === 'bulanan' ? <PemilihBulan nilai={bulan} ubah={setBulan} /> :
          <PilihTanggal kecil className="w-64" nilai={tgl} ubah={setTgl} min="2026-01-01" max={hariIni()} ariaLabel="Tanggal" />}
        <TombolEksporPresensi a={a} className="ml-auto" />
        {mode === 'bulanan' && bln.data && (
          <Tombol kecil varian="kedua" ikon={<Download className="size-4" />} onClick={() => unduhCsv(`rekap-presensi-${bln.data!.bulan}.csv`, [
            ['Nama', 'Username', 'Hadir', 'Izin', 'Sakit', 'Kemalangan', 'Cuti', 'Tanpa keterangan', 'Tanpa presensi pulang', 'Susulan'],
            ...bln.data!.pegawai.map((p) => [p.nama, p.username, p.hadir, p.izin ?? 0, p.sakit ?? 0, p.kemalangan ?? 0, p.cuti ?? 0, p.tanpaKeterangan ?? p.tidakHadir,
              p.tanpaPulang, p.susulan]),
          ])}>Unduh CSV</Tombol>
        )}
      </div>

      {mode === 'bulanan' && (bln.isLoading ? <Memuat /> : bln.isError ? <Kartu className="p-6 text-sm text-bata">{(bln.error as Error).message}</Kartu> : (
        <>
          <p className="text-sm text-tinta-2">{bln.data!.hariKerja} hari wajib presensi sampai hari ini (setiap hari, termasuk Sabtu/Minggu & tanggal merah). Klik nama untuk melihat laporan dan foto.</p>
          {!bln.data!.pegawai.length ? <Kartu className="p-10 text-center text-sm text-tinta-2">Belum ada petugas outsourcing. Tambahkan di tab Pengguna.</Kartu> : (
            <Kartu className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead><tr className="border-b border-garis bg-kertas-2/50 text-left text-[11px] font-bold tracking-wide text-tinta-2 uppercase">
                  {['Petugas', 'Hadir', 'Izin', 'Sakit', 'Kemalangan', 'Cuti', 'Tanpa keterangan', 'Tanpa pulang', 'Susulan'].map((j) => <th key={j} className="px-4 py-3 whitespace-nowrap">{j}</th>)}
                </tr></thead>
                <tbody>{bln.data!.pegawai.map((p) => (
                  <tr key={p.id} className="cursor-pointer border-b border-garis/60 last:border-0 hover:bg-kertas-2/40" onClick={() => setDetail(p)}>
                    <td className="px-4 py-2.5"><span className="font-semibold text-hutan underline-offset-2 hover:underline">{p.nama}</span>{!p.aktif && <Lencana className="ml-2">Nonaktif</Lencana>}<div className="text-[11px] text-tinta-2">{p.username}</div></td>
                    <td className="px-4 py-2.5 angka">{p.hadir}</td>
                    <td className="px-4 py-2.5 angka">{p.izin ?? 0}</td>
                    <td className="px-4 py-2.5 angka">{p.sakit ?? 0}</td>
                    <td className="px-4 py-2.5 angka">{p.kemalangan ?? 0}</td>
                    <td className="px-4 py-2.5 angka">{p.cuti ?? 0}</td>
                    <td className={cx('px-4 py-2.5 angka', (p.tanpaKeterangan ?? p.tidakHadir) > 0 && 'text-bata')}>{p.tanpaKeterangan ?? p.tidakHadir}</td>
                    <td className="px-4 py-2.5 angka">{p.tanpaPulang}</td>
                    <td className="px-4 py-2.5 angka">{p.susulan}</td>
                  </tr>
                ))}</tbody>
              </table>
            </Kartu>
          )}
        </>
      ))}

      {mode === 'harian' && (hr.isLoading ? <Memuat /> : hr.isError ? <Kartu className="p-6 text-sm text-bata">{(hr.error as Error).message}</Kartu> : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-tinta-2">{hr.data!.hari}, {tglPanjang(hr.data!.tanggal)} · hadir {hr.data!.data.filter((x) => x.presensi).length} dari {hr.data!.data.length} petugas</p>
            {hr.data!.data.some((x) => x.presensi) && <TombolReset a={a} tanggal={hr.data!.tanggal} nama="Semua petugas" label="Reset semua tanggal ini" />}
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            {hr.data!.data.map((x, i) => (
              <motion.div key={x.pengguna.id} {...urut(i)}>
                {x.presensi ? <KartuPresensi a={a} p={x.presensi} judul={x.pengguna.nama} penggunaId={x.pengguna.id} /> :
                  x.tidakHadir ? (
                    <Kartu className="p-4">
                      <div className="flex items-center justify-between gap-2"><span className="font-semibold">{x.pengguna.nama}</span><Lencana warna={WARNA_TH[x.tidakHadir.jenis]}>{x.tidakHadir.namaJenis}</Lencana></div>
                      <p className="mt-2 text-[13px] text-tinta-2">{x.tidakHadir.keterangan}</p>
                      {x.tidakHadir.foto && <img src={`/api/aplikasi/${a.id}/rekap/foto-bukti/${x.tidakHadir.id}`} alt="Bukti" loading="lazy" className="mt-2 h-28 rounded-xl border border-garis object-cover" />}
                    </Kartu>
                  ) : <Kartu className="flex flex-wrap items-center justify-between gap-2 p-4"><span className="font-semibold">{x.pengguna.nama}</span>
                    <span className="flex items-center gap-2"><Lencana warna="merah">Tanpa keterangan</Lencana>
                      <TombolAturJam a={a} penggunaId={x.pengguna.id} nama={x.pengguna.nama} tanggal={hr.data!.tanggal} /></span></Kartu>}
              </motion.div>
            ))}
          </div>
        </>
      ))}

      <DetailPetugas a={a} p={detail} bulan={kodeBulan(bulan)} tutup={() => setDetail(null)} />
    </div>
  );
}

function DetailPetugas({ a, p, bulan, tutup }: { a: Aplikasi; p: Pegawai | null; bulan: string; tutup: () => void }) {
  const q = useQuery({ queryKey: ['rekap-pengguna', a.id, p?.id, bulan], enabled: !!p,
    queryFn: () => api<{ data: Presensi[]; tidakHadir?: TidakHadir[] }>(`/aplikasi/${a.id}/rekap/pengguna/${p!.id}?bulan=${bulan}`) });
  const [y, m] = bulan.split('-').map(Number);
  return (
    <Jendela buka={!!p} tutup={tutup} lebar="max-w-2xl" judul={p ? `${p.nama} · ${BULAN[m - 1]} ${y}` : ''}>
      {p && <div className="mb-3 flex justify-end"><TombolAturJam a={a} penggunaId={p.id} nama={p.nama} pilihTanggal label="Atur jam tanggal lain" /></div>}
      {q.isLoading ? <Memuat /> : q.isError ? <p className="text-sm text-bata">{(q.error as Error).message}</p> : !q.data?.data.length && !q.data?.tidakHadir?.length ?
        <div className="py-10 text-center text-sm text-tinta-2"><Gambar className="mx-auto mb-2 size-8 opacity-40" />Belum ada presensi di bulan ini.</div> : (
          <div className="max-h-[65vh] space-y-3 overflow-y-auto pr-1">
            {!!q.data?.tidakHadir?.length && (
              <Kartu className="p-4">
                <div className="mb-2 text-sm font-semibold">Izin, sakit, kemalangan & cuti</div>
                <ul className="space-y-1.5 text-[13px]">
                  {q.data.tidakHadir.map((t) => (
                    <li key={t.id} className="flex flex-wrap items-center gap-2">
                      <span className="angka w-36 text-tinta-2">{t.hari}, {tglPanjang(t.tanggal)}</span>
                      <Lencana warna={WARNA_TH[t.jenis]}>{t.namaJenis}</Lencana>
                      <span>{t.keterangan}</span>
                      {t.foto && <a className="text-hutan underline" target="_blank" rel="noreferrer" href={`/api/aplikasi/${a.id}/rekap/foto-bukti/${t.id}`}>bukti</a>}
                    </li>
                  ))}
                </ul>
              </Kartu>
            )}
            {q.data!.data.map((x) => <KartuPresensi key={x.id} a={a} p={x} penggunaId={p!.id} />)}
          </div>
        )}
    </Jendela>
  );
}
