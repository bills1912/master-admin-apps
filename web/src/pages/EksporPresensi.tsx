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
  nama: string; username: string; jabatan: string; tanggal: string; hari: string; tanggalMerah: string; status: string;
  jamDatang: string; jamPulang: string; durasiJam: number | null; latDatang: number | null; lngDatang: number | null;
  jarakDatang: number | null; akurasiDatang: number | null; latPulang: number | null; lngPulang: number | null; jarakPulang: number | null;
  kegiatan: string; jumlahPulang: number; sumber: string; fotoGaleri: string; keterangan: string;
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

export async function buatExcel(d: Hasil, namaApp: string) {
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
  const peta = (lat: number | null, lng: number | null) => (lat != null && lng != null
    ? { text: `${lat.toFixed(6)}, ${lng.toFixed(6)}`, hyperlink: `https://www.google.com/maps?q=${lat},${lng}` } : '');

  // ---- Lembar 1: laporan harian
  const ws = wb.addWorksheet('Laporan harian', { views: [{ state: 'frozen', ySplit: 4, xSplit: 2 }] });
  const kol: { h: string; w: number }[] = [
    { h: 'Nama', w: 28 }, { h: 'Username', w: 12 }, { h: 'Jabatan', w: 18 }, { h: 'Tanggal', w: 11 }, { h: 'Hari', w: 8 },
    { h: 'Tanggal merah', w: 18 }, { h: 'Status', w: 20 }, { h: 'Jam datang', w: 10 }, { h: 'Jam pulang', w: 13 }, { h: 'Durasi (jam)', w: 9 },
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
    const r = ws.addRow([b.nama, b.username, b.jabatan, pendek(b.tanggal), b.hari, b.tanggalMerah, b.status, b.jamDatang, b.jamPulang,
      b.durasiJam ?? '', peta(b.latDatang, b.lngDatang), b.jarakDatang ?? '', b.akurasiDatang ?? '', peta(b.latPulang, b.lngPulang),
      b.jarakPulang ?? '', b.kegiatan, b.jumlahPulang || '', b.sumber, b.fotoGaleri, b.keterangan]);
    r.alignment = { vertical: 'top', wrapText: true };
    const w = WARNA_STATUS.find(([re]) => re.test(b.status))?.[1];
    if (w) r.getCell(7).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: w } };
    if (b.tanggalMerah || b.hari === 'Minggu') r.getCell(4).font = { color: { argb: 'FFC0392B' } };
    for (const c of [11, 14]) if (r.getCell(c).value && typeof r.getCell(c).value === 'object') r.getCell(c).font = { color: { argb: 'FF2B6CB0' }, underline: true };
    r.getCell(10).numFmt = '0.00';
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
    ['Titik lokasi', 'Koordinat GPS saat presensi direkam lewat aplikasi; klik untuk membuka Google Maps. Kosong bila presensi tidak direkam lewat aplikasi.'],
    ['Sumber: Aplikasi', 'Direkam petugas lewat aplikasi pada hari itu (dengan foto & lokasi).'],
    ['Sumber: Rekam susulan', 'Direkam petugas lewat aplikasi untuk tanggal yang sudah lewat (dengan foto & lokasi saat merekam).'],
    ['Sumber: Absensi manual', 'Diajukan petugas dengan bukti dukung, lalu disetujui pengawas / Master Admin.'],
    ['Sumber: Jadwal', 'Dibuat Master Admin dari jadwal kerja (tanpa foto & lokasi).'],
    ['Sumber: Diatur Master Admin', 'Jam datang/pulang diatur langsung oleh Master Admin.'],
    ['Tanpa presensi', 'Tidak ada presensi maupun keterangan pada tanggal itu (termasuk hari libur jadwal).'],
  ];
  ket.forEach(([a, b]) => { const r = wk.addRow([a, b]); r.getCell(1).font = { bold: true }; r.alignment = { wrapText: true, vertical: 'top' }; });
  for (const w of [ws, wr, wk]) w.properties.tabColor = { argb: HIJAU };

  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const el = document.createElement('a');
  el.href = url; el.download = `laporan-presensi-${d.mulai}_sd_${d.sampai}.xlsx`;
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
      await buatExcel(d, a.nama);
      beri(`Laporan ${d.ringkasan.length} petugas (${d.baris.length} baris) diunduh.`);
      setBuka(false);
    } catch (e) { beri((e as Error).message, 'galat'); } finally { setMemuat(false); }
  };

  return (
    <>
      <Tombol kecil className={className} ikon={<FileSpreadsheet className="size-4" />} onClick={() => setBuka(true)}>Ekspor laporan (Excel)</Tombol>
      <Jendela buka={buka} tutup={() => setBuka(false)} judul="Ekspor laporan presensi" lebar="max-w-lg"
        kaki={<><Tombol varian="kedua" onClick={() => setBuka(false)}>Batal</Tombol>
          <Tombol ikon={<FileSpreadsheet className="size-4" />} memuat={memuat} disabled={!!salah} onClick={unduh}>Unduh Excel</Tombol></>}>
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
