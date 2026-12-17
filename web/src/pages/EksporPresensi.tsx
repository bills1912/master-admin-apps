/**
 * Ekspor laporan presensi lengkap ke Excel (.xlsx): jam datang & pulang, titik lokasi (dengan tautan Google Maps),
 * laporan kegiatan harian, sumber data, dan ringkasan per petugas. Berkas dibuat di peramban (exceljs dimuat saat dipakai).
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileSpreadsheet } from 'lucide-react';
import { api, type Aplikasi } from '../lib/api';
import { Jendela, Tombol, cx, useNotif } from '../components/ui';
import { PilihTanggal } from '../components/Masukan';

interface Baris {
  nama: string; username: string; jabatan: string; tugas?: string; shift?: string; tanggal: string; hari: string; tanggalMerah: string; status: string;
  jamDatang: string; jamPulang: string; durasiJam: number | null; latDatang: number | null; lngDatang: number | null;
  jarakDatang: number | null; akurasiDatang: number | null; latPulang: number | null; lngPulang: number | null; jarakPulang: number | null;
  kegiatan: string; jumlahPulang: number; sumber: string; fotoGaleri: string; keterangan: string;
  presensiId: number | null; foto: { datang?: boolean; pulang?: boolean; susulan?: boolean }; tidakHadirId: number | null; fotoBukti: boolean;
  manualId: number | null; buktiTipe: 'gambar' | 'pdf' | null; lokasiJadwal?: boolean;
}
interface Ringkas { nama: string; username: string; jabatan: string; hadir: number; tanpaPulang: number; tidakHadir: number; tanpaKeterangan: number; jamKerja: number }
interface Hasil { mulai: string; sampai: string; dibuat: string; kantor: { nama: string; lat: number; lng: number; radius: number }; baris: Baris[]; ringkasan: Ringkas[] }

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const panjang = (s: string) => { const [y, m, d] = s.split('-').map(Number); return `${d} ${BULAN[m - 1]} ${y}`; };
const pendek = (s: string) => { const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; };

function pilihanCepat(): { label: string; mulai: string; sampai: string }[] {
  const h = new Date(); const y = h.getFullYear(), m = h.getMonth();
  return [
    { label: 'Bulan ini', mulai: iso(new Date(y, m, 1)), sampai: iso(h) },
    { label: 'Bulan lalu', mulai: iso(new Date(y, m - 1, 1)), sampai: iso(new Date(y, m, 0)) },
    { label: `Januari – hari ini ${y}`, mulai: `${y}-01-01`, sampai: iso(h) },
  ];
}

const HIJAU = 'FF1F4D3A';
const WARNA_STATUS: [RegExp, string][] = [
  [/^Hadir \(belum/, 'FFFFF1C2'], [/^Hadir/, 'FFDDF3E4'], [/^(Izin|Sakit|Kemalangan|Cuti)/, 'FFDCEBFA'],
  [/menunggu/, 'FFFFF1C2'], [/^Tanpa presensi/, 'FFFBE1DC'],
];

type Gambar = { buf: ArrayBuffer; w: number; h: number };
const KOTAK = { w: 90, h: 120 }; // ukuran foto di sel (px)

/** Ambil foto lewat Master Admin, perkecil di peramban (agar berkas Excel tidak membengkak). */
async function ambilGambar(url: string): Promise<Gambar | null> {
  try {
    const r = await fetch(url, { credentials: 'same-origin' });
    if (!r.ok) return null;
    const blob = await r.blob();
    if (!blob.type.startsWith('image/')) return null;
    const bmp = await createImageBitmap(blob);
    const skala = Math.min((KOTAK.w * 2) / bmp.width, (KOTAK.h * 2) / bmp.height, 1);
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * skala); c.height = Math.round(bmp.height * skala);
    const g = c.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    const kecil = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.8));
    return kecil ? { buf: await kecil.arrayBuffer(), w: c.width, h: c.height } : null;
  } catch { return null; }
}

/** Jalankan tugas dengan paralel terbatas. */
async function paralel<T>(tugas: (() => Promise<T>)[], n: number, maju: (selesai: number) => void): Promise<T[]> {
  const hasil: T[] = new Array(tugas.length); let i = 0, selesai = 0;
  await Promise.all(Array.from({ length: Math.min(n, tugas.length) }, async () => {
    while (i < tugas.length) { const k = i++; hasil[k] = await tugas[k](); maju(++selesai); }
  }));
  return hasil;
}

export async function buatExcel(d: Hasil, namaApp: string, opsi: { foto?: boolean; aplikasiId?: number; maju?: (teks: string) => void } = {}) {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Master Admin'; wb.created = new Date();
  const periode = `${panjang(d.mulai)} – ${panjang(d.sampai)}`;
  const kepala = (ws: import('exceljs').Worksheet, judul: string, lebarKolom: number) => {
    ws.mergeCells(1, 1, 1, lebarKolom);
    ws.getCell(1, 1).value = judul;
    ws.getCell(1, 1).font = { bold: true, size: 14, color: { argb: HIJAU } };
    ws.mergeCells(2, 1, 2, lebarKolom);
    ws.getCell(2, 1).value = `${d.kantor.nama} · Periode ${periode} · Dibuat ${d.dibuat.replace('T', ' ')} WIB`;
    ws.getCell(2, 1).font = { size: 10, color: { argb: 'FF5B6B63' } };
  };
  const gayaJudulKolom = (row: import('exceljs').Row) => {
    row.eachCell((c) => {
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HIJAU } };
      c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      c.border = { bottom: { style: 'thin', color: { argb: 'FF0F2A1F' } } };
    });
    row.height = 32;
  };
  const peta = (lat: number | null, lng: number | null, jadwal = false) => (lat != null && lng != null
    ? { text: `${lat.toFixed(6)}, ${lng.toFixed(6)}${jadwal ? ' (titik kantor)' : ''}`, hyperlink: `https://www.google.com/maps?q=${lat},${lng}` } : '');

  const peta2 = (lat: number | null, lng: number | null, jadwal = false) => peta(lat, lng, jadwal);
  if (opsi.foto) {
    await lembarBulananBergambar(wb, d, namaApp, opsi, { kepala, gayaJudulKolom, peta: peta2, periode });
  }

  // ---- Lembar 1: laporan harian (tanpa foto)
  const ws = wb.addWorksheet(opsi.foto ? 'Semua baris (tanpa foto)' : 'Laporan harian', { views: [{ state: 'frozen', ySplit: 4, xSplit: 2 }] });
  ws.pageSetup = { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '4:4' };
  const kol: { h: string; w: number }[] = [
    { h: 'Nama', w: 28 }, { h: 'Username', w: 12 }, { h: 'Jabatan', w: 18 }, { h: 'Tanggal', w: 11 }, { h: 'Hari', w: 8 },
    { h: 'Tanggal merah', w: 18 }, { h: 'Status', w: 20 }, { h: 'Shift', w: 11 }, { h: 'Jam datang', w: 10 }, { h: 'Jam pulang', w: 13 }, { h: 'Durasi (jam)', w: 9 },
    { h: 'Titik lokasi datang', w: 22 }, { h: 'Jarak datang (m)', w: 9 }, { h: 'Akurasi GPS (m)', w: 9 },
    { h: 'Titik lokasi pulang', w: 22 }, { h: 'Jarak pulang (m)', w: 9 }, { h: 'Laporan kegiatan harian', w: 46 },
    { h: 'Rekam pulang (kali)', w: 9 }, { h: 'Sumber data', w: 24 }, { h: 'Foto dari galeri', w: 10 }, { h: 'Keterangan', w: 36 },
  ];
  kepala(ws, `Laporan Presensi — ${namaApp}`, kol.length);
  ws.columns = kol.map((k) => ({ width: k.w }));
  gayaJudulKolom(ws.getRow(4));
  ws.getRow(4).values = kol.map((k) => k.h);
  gayaJudulKolom(ws.getRow(4));
  for (const b of d.baris) {
    const r = ws.addRow([b.nama, b.username, b.jabatan, pendek(b.tanggal), b.hari, b.tanggalMerah, b.status, b.shift ?? '', b.jamDatang, b.jamPulang,
      b.durasiJam ?? '', peta(b.latDatang, b.lngDatang, b.lokasiJadwal), b.jarakDatang ?? '', b.akurasiDatang ?? '', peta(b.latPulang, b.lngPulang, b.lokasiJadwal),
      b.jarakPulang ?? '', b.kegiatan, b.jumlahPulang || '', b.sumber, b.fotoGaleri, b.keterangan]);
    r.alignment = { vertical: 'top', wrapText: true };
    const w = WARNA_STATUS.find(([re]) => re.test(b.status))?.[1];
    if (w) r.getCell(7).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: w } };
    if (b.tanggalMerah || b.hari === 'Minggu') r.getCell(4).font = { color: { argb: 'FFC0392B' } };
    for (const c of [12, 15]) if (r.getCell(c).value && typeof r.getCell(c).value === 'object') r.getCell(c).font = { color: { argb: 'FF2B6CB0' }, underline: true };
    r.getCell(11).numFmt = '0.00';
  }
  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + d.baris.length, column: kol.length } };

  // ---- Lembar 2: ringkasan per petugas
  const wr = wb.addWorksheet('Ringkasan per petugas', { views: [{ state: 'frozen', ySplit: 4 }] });
  const kr = ['Nama', 'Username', 'Jabatan', 'Hari hadir', 'Tanpa presensi pulang', 'Izin/sakit/kemalangan/cuti', 'Tanpa presensi', 'Total jam kerja'];
  kepala(wr, `Ringkasan Presensi — ${namaApp}`, kr.length);
  wr.columns = [28, 12, 18, 11, 12, 14, 12, 12].map((w) => ({ width: w }));
  wr.getRow(4).values = kr; gayaJudulKolom(wr.getRow(4));
  for (const s of d.ringkasan) wr.addRow([s.nama, s.username, s.jabatan, s.hadir, s.tanpaPulang, s.tidakHadir, s.tanpaKeterangan, s.jamKerja]);

  // ---- Lembar 3: keterangan
  const wk = wb.addWorksheet('Keterangan');
  wk.columns = [{ width: 26 }, { width: 90 }];
  const ket: [string, string][] = [
    ['Titik kantor', `${d.kantor.lat}, ${d.kantor.lng} (radius ${d.kantor.radius} m)`],
    ['Jam pulang "(dd/mm)"', 'Pulang pada tanggal berikutnya, mis. shift malam 19.00 – 07.00.'],
    ['Titik lokasi', 'Koordinat GPS saat presensi direkam lewat aplikasi; klik untuk membuka Google Maps. Bertanda "(titik kantor)" = titik kantor yang diisikan untuk presensi dari jadwal, bukan hasil GPS.'],
    ['Sumber: Aplikasi', 'Direkam petugas lewat aplikasi pada hari itu (dengan foto & lokasi).'],
    ['Sumber: Rekam susulan', 'Direkam petugas lewat aplikasi untuk tanggal yang sudah lewat (dengan foto & lokasi saat merekam).'],
    ['Sumber: Absensi manual', 'Diajukan petugas dengan bukti dukung, lalu disetujui pengawas / Master Admin.'],
    ['Sumber: Jadwal', 'Dibuat Master Admin dari jadwal kerja: tanpa foto, lokasi diisi titik kantor.'],
    ['Sumber: Diatur Master Admin', 'Jam datang/pulang diatur langsung oleh Master Admin.'],
    ['Tanpa presensi', 'Tidak ada presensi maupun keterangan pada tanggal itu (termasuk hari libur jadwal).'],
  ];
  ket.forEach(([a, b]) => { const r = wk.addRow([a, b]); r.getCell(1).font = { bold: true }; r.alignment = { wrapText: true, vertical: 'top' }; });
  for (const w of [ws, wr, wk]) w.properties.tabColor = { argb: HIJAU };


  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const el = document.createElement('a');
  el.href = url; el.download = `laporan-presensi${opsi.foto ? '-bergambar' : ''}-${d.mulai}_sd_${d.sampai}.xlsx`;
  document.body.appendChild(el); el.click(); el.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function TombolEksporPresensi({ a, className }: { a: Aplikasi; className?: string }) {
  const { beri } = useNotif();
  const hariIni = iso(new Date());
  const cepat = pilihanCepat();
  const [buka, setBuka] = useState(false);
  const [mulai, setMulai] = useState(cepat[0].mulai);
  const [sampai, setSampai] = useState(cepat[0].sampai);
  const [dipilih, setDipilih] = useState<number[]>([]);
  const [memuat, setMemuat] = useState(false);
  const [denganFoto, setDenganFoto] = useState(true);
  const [kemajuan, setKemajuan] = useState('');
  const petugas = useQuery({ queryKey: ['ekspor-petugas', a.id], enabled: buka,
    queryFn: () => api<{ pegawai: { id: number; nama: string; username: string }[] }>(`/aplikasi/${a.id}/rekap`) });
  const salah = !mulai || !sampai || sampai < mulai ? 'Tanggal akhir harus setelah tanggal awal.' : null;

  const unduh = async () => {
    if (salah) return;
    setMemuat(true);
    try {
      const q = new URLSearchParams({ mulai, sampai, ...(dipilih.length ? { pengguna: dipilih.join(',') } : {}) });
      const d = await api<Hasil>(`/aplikasi/${a.id}/rekap/ekspor?${q}`);
      if (!d.baris.length) { beri('Tidak ada petugas untuk diekspor.', 'galat'); return; }
      await buatExcel(d, a.nama, { foto: denganFoto, aplikasiId: a.id, maju: setKemajuan });
      beri(`Laporan ${d.ringkasan.length} petugas (${d.baris.length} baris${denganFoto ? ', dengan foto' : ''}) diunduh.`);
      setBuka(false);
    } catch (e) { beri((e as Error).message, 'galat'); } finally { setMemuat(false); setKemajuan(''); }
  };

  return (
    <>
      <Tombol kecil className={className} ikon={<FileSpreadsheet className="size-4" />} onClick={() => setBuka(true)}>Ekspor laporan (Excel)</Tombol>
      <Jendela buka={buka} tutup={() => setBuka(false)} judul="Ekspor laporan presensi" lebar="max-w-lg"
        kaki={<><Tombol varian="kedua" onClick={() => setBuka(false)}>Batal</Tombol>
          <Tombol ikon={<FileSpreadsheet className="size-4" />} memuat={memuat} disabled={!!salah} onClick={unduh}>{kemajuan || 'Unduh Excel'}</Tombol></>}>
        <p className="text-sm text-tinta-2">Berisi jam datang & pulang, titik lokasi (tautan Google Maps), laporan kegiatan harian, sumber data, dan ringkasan per petugas.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {cepat.map((c) => (
            <button key={c.label} type="button" onClick={() => { setMulai(c.mulai); setSampai(c.sampai); }}
              className={cx('rounded-full border px-3 py-1 text-[13px] font-semibold transition', mulai === c.mulai && sampai === c.sampai ? 'border-hutan bg-hutan text-kertas' : 'border-garis bg-white text-tinta-2 hover:border-hutan/50')}>
              {c.label}
            </button>
          ))}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <PilihTanggal label="Dari tanggal" nilai={mulai} ubah={setMulai} min="2026-01-01" max={hariIni} />
          <PilihTanggal label="Sampai tanggal" nilai={sampai} ubah={setSampai} min={mulai || '2026-01-01'} max={hariIni} />
        </div>
        {salah && <p className="mt-1 text-xs text-bata">{salah}</p>}
        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border border-garis bg-white p-3">
          <input type="checkbox" checked={denganFoto} onChange={(e) => setDenganFoto(e.target.checked)} className="mt-0.5 size-4 accent-[#1F4D3A]" />
          <span>
            <span className="block text-sm font-semibold">Sertakan foto (satu lembar per bulan)</span>
            <span className="block text-xs text-tinta-2">Foto datang, foto pulang, dan foto bukti ditampilkan langsung di tabel. Rentang panjang dengan banyak foto butuh waktu lebih lama.</span>
          </span>
        </label>
        <div className="mt-4">
          <span className="mb-1.5 block text-[13px] font-semibold">Petugas</span>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setDipilih([])}
              className={cx('rounded-full border px-3 py-1 text-[13px] font-semibold', !dipilih.length ? 'border-hutan bg-hutan-muda text-hutan' : 'border-garis bg-white text-tinta-2')}>
              Semua petugas outsourcing
            </button>
            {petugas.data?.pegawai.map((p) => {
              const on = dipilih.includes(p.id);
              return (
                <button key={p.id} type="button" onClick={() => setDipilih(on ? dipilih.filter((x) => x !== p.id) : [...dipilih, p.id])}
                  className={cx('rounded-full border px-3 py-1 text-[13px] font-semibold', on ? 'border-hutan bg-hutan-muda text-hutan' : 'border-garis bg-white text-tinta-2')}>
                  {p.nama.split(' ')[0]} <span className="font-normal opacity-70">@{p.username}</span>
                </button>
              );
            })}
          </div>
        </div>
      </Jendela>
    </>
  );
}

type Alat = {
  kepala: (ws: import('exceljs').Worksheet, judul: string, lebar: number) => void;
  gayaJudulKolom: (row: import('exceljs').Row) => void;
  peta: (lat: number | null, lng: number | null, jadwal?: boolean) => string | { text: string; hyperlink: string };
  periode: string;
};

/** Satu lembar per bulan: tabel ke bawah dengan foto datang, foto pulang, dan foto bukti di dalam sel. */
async function lembarBulananBergambar(wb: import('exceljs').Workbook, d: Hasil, namaApp: string,
  opsi: { aplikasiId?: number; maju?: (teks: string) => void }, alat: Alat) {
  const dasar = `/api/aplikasi/${opsi.aplikasiId}`;
  // kumpulkan semua foto yang perlu diambil
  type Tgs = { kunci: string; url: string };
  const tgs: Tgs[] = [];
  d.baris.forEach((b, i) => {
    if (b.presensiId) {
      if (b.foto.datang) tgs.push({ kunci: `${i}:datang`, url: `${dasar}/rekap/foto/${b.presensiId}/datang` });
      else if (b.foto.susulan) tgs.push({ kunci: `${i}:datang`, url: `${dasar}/rekap/foto/${b.presensiId}/susulan` });
      if (b.foto.pulang) tgs.push({ kunci: `${i}:pulang`, url: `${dasar}/rekap/foto/${b.presensiId}/pulang` });
    }
    if (b.tidakHadirId && b.fotoBukti) tgs.push({ kunci: `${i}:bukti`, url: `${dasar}/rekap/foto-bukti/${b.tidakHadirId}` });
    else if (b.manualId && b.buktiTipe === 'gambar') tgs.push({ kunci: `${i}:bukti`, url: `${dasar}/absensi-manual/${b.manualId}/bukti` });
  });
  const gbr = new Map<string, Gambar>();
  if (tgs.length) {
    opsi.maju?.(`Mengambil foto 0/${tgs.length}…`);
    const hasil = await paralel(tgs.map((t) => () => ambilGambar(t.url)), 4, (n) => opsi.maju?.(`Mengambil foto ${n}/${tgs.length}…`));
    hasil.forEach((h, k) => { if (h) gbr.set(tgs[k].kunci, h); });
  }
  opsi.maju?.('Menyusun Excel…');

  const kol: { h: string; w: number }[] = [
    { h: 'No', w: 5 }, { h: 'Nama', w: 24 }, { h: 'Tanggal', w: 12 }, { h: 'Hari', w: 8 }, { h: 'Status', w: 16 },
    { h: 'Jam datang', w: 9 }, { h: 'Foto datang', w: 14 }, { h: 'Jam pulang', w: 12 }, { h: 'Foto pulang', w: 14 }, { h: 'Durasi (jam)', w: 8 },
    { h: 'Lokasi datang', w: 20 }, { h: 'Lokasi pulang', w: 20 }, { h: 'Laporan kegiatan harian', w: 38 }, { h: 'Sumber data', w: 20 },
    { h: 'Keterangan', w: 28 }, { h: 'Foto bukti', w: 14 },
  ];
  const KOL_FOTO = { datang: 7, pulang: 9, bukti: 16 } as const;
  const perBulan = new Map<string, number[]>();
  d.baris.forEach((b, i) => { const k = b.tanggal.slice(0, 7); perBulan.set(k, [...(perBulan.get(k) ?? []), i]); });

  for (const [bulan, idx] of perBulan) {
    const [y, m] = bulan.split('-').map(Number);
    const ws = wb.addWorksheet(`${BULAN[m - 1]} ${y}`, { views: [{ state: 'frozen', ySplit: 4, xSplit: 2 }] });
    ws.properties.tabColor = { argb: 'FF2B6CB0' };
    // siap cetak: A4 landscape, selebar satu halaman, judul kolom diulang tiap halaman
    ws.pageSetup = { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '4:4',
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 } };
    alat.kepala(ws, `Laporan Presensi ${BULAN[m - 1]} ${y} — ${namaApp}`, kol.length);
    ws.columns = kol.map((k) => ({ width: k.w }));
    ws.getRow(4).values = kol.map((k) => k.h);
    alat.gayaJudulKolom(ws.getRow(4));
    let no = 0;
    for (const i of idx) {
      const b = d.baris[i];
      const bukti = b.buktiTipe === 'pdf' ? 'PDF — lihat di Master Admin' : '';
      const r = ws.addRow([++no, b.nama, pendek(b.tanggal), b.hari, b.shift ? `${b.status}\n${b.shift}` : b.status, b.jamDatang, '', b.jamPulang, '', b.durasiJam ?? '',
        alat.peta(b.latDatang, b.lngDatang, b.lokasiJadwal), alat.peta(b.latPulang, b.lngPulang, b.lokasiJadwal), b.kegiatan, b.sumber,
        [b.keterangan, b.tanggalMerah && `Tanggal merah: ${b.tanggalMerah}`, b.foto.susulan && !b.foto.datang && 'Foto datang = foto rekam susulan'].filter(Boolean).join(' · '), bukti]);
      r.alignment = { vertical: 'middle', wrapText: true };
      const w = WARNA_STATUS.find(([re]) => re.test(b.status))?.[1];
      if (w) r.getCell(5).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: w } };
      if (b.tanggalMerah || b.hari === 'Minggu') r.getCell(3).font = { color: { argb: 'FFC0392B' } };
      for (const c of [11, 12]) if (typeof r.getCell(c).value === 'object' && r.getCell(c).value) r.getCell(c).font = { color: { argb: 'FF2B6CB0' }, underline: true };
      let adaFoto = false;
      for (const [jenis, c] of Object.entries(KOL_FOTO)) {
        const g = gbr.get(`${i}:${jenis}`);
        if (!g) continue;
        adaFoto = true;
        const s = Math.min(KOTAK.w / g.w, KOTAK.h / g.h);
        const id = wb.addImage({ buffer: g.buf, extension: 'jpeg' });
        ws.addImage(id, { tl: { col: c - 1 + 0.08, row: r.number - 1 + 0.06 }, ext: { width: Math.round(g.w * s), height: Math.round(g.h * s) }, editAs: 'oneCell' });
      }
      r.height = adaFoto ? 96 : 20;
      if (!adaFoto && !b.presensiId) r.font = { color: { argb: 'FF8A958F' } };
    }
    ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + idx.length, column: kol.length } };
    void alat.periode;
  }
}
