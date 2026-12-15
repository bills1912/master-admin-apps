/**
 * Tab "Rekap presensi" untuk aplikasi Presensi Outsourcing (fitur 'rekap-presensi').
 * Bulanan per petugas, harian semua petugas, dan detail per petugas (laporan + foto seluruh badan).
 * Foto diambil lewat server Master Admin (permintaan bertanda), tidak langsung dari aplikasi.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { CalendarDays, ChevronLeft, ChevronRight, Download, Image as Gambar, Users } from 'lucide-react';
import { api, type Aplikasi } from '../lib/api';
import { Jendela, Kartu, Lencana, Memuat, Tombol, cx, urut } from '../components/ui';

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
interface Pegawai { id: number; username: string; nama: string; jabatan: string; aktif: boolean; hadir: number; terlambat: number; menitTerlambat: number; tanpaPulang: number; pulangCepat: number; susulan: number; tidakHadir: number; izin?: number; sakit?: number; kemalangan?: number; cuti?: number; tanpaKeterangan?: number }
interface TidakHadir { id: number; tanggal: string; hari: string; jenis: string; namaJenis: string; keterangan: string; foto: boolean }
const WARNA_TH: Record<string, 'biru' | 'merah' | 'ungu' | undefined> = { izin: 'biru', sakit: 'merah', kemalangan: undefined, cuti: 'ungu' };
interface Presensi {
  id: number; tanggal: string; hari: string; jamDatang: string | null; jamPulang: string | null; statusDatang: string | null; statusPulang: string | null;
  menitTerlambat: number; jarakDatang: number | null; jarakPulang: number | null; fotoDatang: boolean; fotoPulang: boolean; fotoSusulan: boolean;
  laporan: string | null; kegiatan?: string[]; jumlahPulang?: number; fotoGaleri?: string[]; susulan: boolean; susulanPada: string | null;
}
/** 45 → "45 menit", 60 → "1 jam", 762 → "12 jam 42 menit" */
const durasi = (m: number) => (m < 60 ? `${m} menit` : m % 60 === 0 ? `${Math.floor(m / 60)} jam` : `${Math.floor(m / 60)} jam ${m % 60} menit`);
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
    {p.statusDatang === 'terlambat' && <Lencana warna="merah">Terlambat {durasi(p.menitTerlambat)}</Lencana>}
    {p.statusPulang === 'cepat' && <Lencana warna="emas">Pulang cepat</Lencana>}
    {!p.jamPulang && <Lencana>Belum pulang</Lencana>}
    {p.susulan && <Lencana warna="ungu">Susulan</Lencana>}
    {(p.jumlahPulang ?? 0) > 1 && <Lencana warna="hijau">Pulang direkam {p.jumlahPulang}×</Lencana>}
    {!!p.fotoGaleri?.length && <Lencana warna="merah">Foto dari galeri ({p.fotoGaleri.join(', ')})</Lencana>}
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

function KartuPresensi({ a, p, judul }: { a: Aplikasi; p: Presensi; judul?: string }) {
  return (
    <Kartu className="p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="font-semibold">{judul ?? `${p.hari}, ${tglPanjang(p.tanggal)}`}</div>
        <div className="font-display text-lg font-semibold angka">{jam(p.jamDatang)} – {jam(p.jamPulang)}</div>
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
          <input type="date" value={tgl} min="2026-01-01" max={hariIni()} onChange={(e) => e.target.value && setTgl(e.target.value)}
            className="h-10 rounded-xl border border-garis bg-white px-3 text-sm" aria-label="Tanggal" />}
        {mode === 'bulanan' && bln.data && (
          <Tombol kecil varian="kedua" className="ml-auto" ikon={<Download className="size-4" />} onClick={() => unduhCsv(`rekap-presensi-${bln.data!.bulan}.csv`, [
            ['Nama', 'Username', 'Hadir', 'Izin', 'Sakit', 'Kemalangan', 'Cuti', 'Tanpa keterangan', 'Terlambat (kali)', 'Terlambat (menit)', 'Tanpa presensi pulang', 'Pulang cepat', 'Susulan'],
            ...bln.data!.pegawai.map((p) => [p.nama, p.username, p.hadir, p.izin ?? 0, p.sakit ?? 0, p.kemalangan ?? 0, p.cuti ?? 0, p.tanpaKeterangan ?? p.tidakHadir,
              p.terlambat, p.menitTerlambat, p.tanpaPulang, p.pulangCepat, p.susulan]),
          ])}>Unduh CSV</Tombol>
        )}
      </div>

      {mode === 'bulanan' && (bln.isLoading ? <Memuat /> : bln.isError ? <Kartu className="p-6 text-sm text-bata">{(bln.error as Error).message}</Kartu> : (
        <>
          <p className="text-sm text-tinta-2">{bln.data!.hariKerja} hari kerja (Senin–Jumat) sampai hari ini. Klik nama untuk melihat laporan dan foto.</p>
          {!bln.data!.pegawai.length ? <Kartu className="p-10 text-center text-sm text-tinta-2">Belum ada petugas outsourcing. Tambahkan di tab Pengguna.</Kartu> : (
            <Kartu className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead><tr className="border-b border-garis bg-kertas-2/50 text-left text-[11px] font-bold tracking-wide text-tinta-2 uppercase">
                  {['Petugas', 'Hadir', 'Izin', 'Sakit', 'Kemalangan', 'Cuti', 'Tanpa keterangan', 'Terlambat', 'Tanpa pulang', 'Susulan'].map((j) => <th key={j} className="px-4 py-3 whitespace-nowrap">{j}</th>)}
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
                    <td className="px-4 py-2.5 angka">{p.terlambat}× <span className="text-tinta-2">({durasi(p.menitTerlambat)})</span></td>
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
          <p className="text-sm text-tinta-2">{hr.data!.hari}, {tglPanjang(hr.data!.tanggal)} · hadir {hr.data!.data.filter((x) => x.presensi).length} dari {hr.data!.data.length} petugas</p>
          <div className="grid gap-3 lg:grid-cols-2">
            {hr.data!.data.map((x, i) => (
              <motion.div key={x.pengguna.id} {...urut(i)}>
                {x.presensi ? <KartuPresensi a={a} p={x.presensi} judul={x.pengguna.nama} /> :
                  x.tidakHadir ? (
                    <Kartu className="p-4">
                      <div className="flex items-center justify-between gap-2"><span className="font-semibold">{x.pengguna.nama}</span><Lencana warna={WARNA_TH[x.tidakHadir.jenis]}>{x.tidakHadir.namaJenis}</Lencana></div>
                      <p className="mt-2 text-[13px] text-tinta-2">{x.tidakHadir.keterangan}</p>
                      {x.tidakHadir.foto && <img src={`/api/aplikasi/${a.id}/rekap/foto-bukti/${x.tidakHadir.id}`} alt="Bukti" loading="lazy" className="mt-2 h-28 rounded-xl border border-garis object-cover" />}
                    </Kartu>
                  ) : <Kartu className="flex items-center justify-between p-4"><span className="font-semibold">{x.pengguna.nama}</span><Lencana warna="merah">Tanpa keterangan</Lencana></Kartu>}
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
            {q.data!.data.map((x) => <KartuPresensi key={x.id} a={a} p={x} />)}
          </div>
        )}
    </Jendela>
  );
}
