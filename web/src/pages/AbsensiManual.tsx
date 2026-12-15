/**
 * Tab "Absensi manual" untuk aplikasi Presensi Outsourcing (fitur 'absensi-manual').
 * Petugas yang tidak bisa presensi lewat aplikasi mengajukan jam datang/pulang + alasan + bukti (gambar/PDF);
 * di sini pengajuan disetujui (presensi tercatat) atau ditolak (dengan alasan).
 */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { Check, ClipboardCheck, FileText, X } from 'lucide-react';
import { api, type Aplikasi } from '../lib/api';
import { Jendela, Kartu, Kosong, Lencana, Memuat, Tombol, cx, urut, useNotif } from '../components/ui';

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const tglPanjang = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${BULAN[m - 1]} ${y}`; };
const waktu = (iso: string | null) => (iso ? `${tglPanjang(iso.slice(0, 10))} ${iso.slice(11, 16)}` : '');

type Status = 'menunggu' | 'disetujui' | 'ditolak';
interface Manual {
  id: number; tanggal: string; hari: string; jamDatang: string; jamPulang: string; alasan: 'dinas' | 'error' | 'lainnya'; namaAlasan: string;
  deskripsi: string; bukti: { tipe: 'gambar' | 'pdf'; galeri: boolean }; status: Status; namaStatus: string;
  diputusOleh: string | null; diputusPada: string | null; catatanPutusan: string | null; dibuat: string;
  pengguna?: { id: number; nama: string; username: string; jabatan: string };
}
const WARNA_STATUS: Record<Status, 'emas' | 'hijau' | 'merah'> = { menunggu: 'emas', disetujui: 'hijau', ditolak: 'merah' };
const WARNA_ALASAN: Record<string, 'biru' | 'merah' | 'ungu'> = { dinas: 'biru', error: 'merah', lainnya: 'ungu' };

function Bukti({ a, m }: { a: Aplikasi; m: Manual }) {
  const [besar, setBesar] = useState(false);
  const src = `/api/aplikasi/${a.id}/absensi-manual/${m.id}/bukti`;
  if (m.bukti.tipe === 'pdf') {
    return (
      <a href={src} target="_blank" rel="noreferrer"
        className="flex h-32 w-24 shrink-0 flex-col items-center justify-center gap-1 rounded-xl border border-bata/30 bg-bata-muda/60 text-bata transition hover:bg-bata-muda">
        <FileText className="size-8" /><span className="text-[11px] font-semibold">Buka PDF</span>
      </a>
    );
  }
  return (
    <>
      <button type="button" onClick={() => setBesar(true)} className="shrink-0">
        <img src={src} alt="Bukti dukung" loading="lazy" className="h-32 w-24 rounded-xl border border-garis object-cover transition hover:opacity-80" />
      </button>
      <Jendela buka={besar} tutup={() => setBesar(false)} judul={`Bukti · ${m.pengguna?.nama ?? ''} · ${tglPanjang(m.tanggal)}`} lebar="max-w-xl">
        <img src={src} alt="Bukti dukung" className="mx-auto max-h-[70vh] rounded-xl" />
      </Jendela>
    </>
  );
}

export function TabAbsensiManual({ a }: { a: Aplikasi }) {
  const [status, setStatus] = useState<Status>('menunggu');
  const [tolak, setTolak] = useState<Manual | null>(null);
  const [catatan, setCatatan] = useState('');
  const qc = useQueryClient(); const { beri } = useNotif();
  const q = useQuery({ queryKey: ['absensi-manual', a.id, status],
    queryFn: () => api<{ data: Manual[]; jumlah: Record<Status, number> }>(`/aplikasi/${a.id}/absensi-manual?status=${status}`) });
  const putus = useMutation({
    mutationFn: (v: { m: Manual; setuju: boolean; catatan?: string }) =>
      api(`/aplikasi/${a.id}/absensi-manual/${v.m.id}/putuskan`, { method: 'POST', body: { setuju: v.setuju, catatan: v.catatan ?? '' } }),
    onSuccess: (_r, v) => {
      beri(v.setuju ? `Disetujui — presensi ${v.m.pengguna?.nama ?? ''} ${tglPanjang(v.m.tanggal)} tercatat.` : 'Pengajuan ditolak.');
      setTolak(null); setCatatan('');
      for (const k of ['absensi-manual', 'rekap', 'rekap-harian', 'rekap-pengguna']) qc.invalidateQueries({ queryKey: [k, a.id] });
    },
    onError: (e: Error) => beri(e.message, 'galat'),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-xl border border-garis bg-white p-1 text-sm font-semibold">
          {(['menunggu', 'disetujui', 'ditolak'] as const).map((s) => (
            <button key={s} type="button" onClick={() => setStatus(s)} className={cx('rounded-lg px-3 py-1.5 capitalize', status === s ? 'bg-hutan text-kertas' : 'text-tinta-2')}>
              {s}{q.data ? <span className="ml-1 opacity-70">({q.data.jumlah[s]})</span> : null}
            </button>
          ))}
        </div>
        <p className="text-sm text-tinta-2">Disetujui = jam datang & pulang langsung tercatat sebagai presensi petugas pada tanggal itu.</p>
      </div>

      {q.isLoading ? <Memuat /> : q.isError ? <Kartu className="p-6 text-sm text-bata">{(q.error as Error).message}</Kartu> :
        !q.data!.data.length ? <Kartu><Kosong ikon={<ClipboardCheck className="size-7" />} judul={status === 'menunggu' ? 'Tidak ada pengajuan yang menunggu' : 'Belum ada data'} /></Kartu> : (
          <div className="grid gap-3 lg:grid-cols-2">
            {q.data!.data.map((m, i) => (
              <motion.div key={m.id} {...urut(i)}>
                <Kartu className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold">{m.pengguna?.nama}</div>
                      <div className="text-[13px] text-tinta-2">{m.hari}, {tglPanjang(m.tanggal)} · diajukan {waktu(m.dibuat)}</div>
                    </div>
                    <Lencana warna={WARNA_STATUS[m.status]}>{m.namaStatus}</Lencana>
                  </div>
                  <div className="mt-3 flex gap-4">
                    <Bukti a={a} m={m} />
                    <div className="min-w-0 flex-1">
                      <div className="font-display text-xl font-semibold angka">{m.jamDatang} – {m.jamPulang}</div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        <Lencana warna={WARNA_ALASAN[m.alasan]}>{m.namaAlasan}</Lencana>
                        {m.bukti.galeri && <Lencana warna="merah">Foto dari galeri</Lencana>}
                        {m.bukti.tipe === 'pdf' && <Lencana>PDF</Lencana>}
                      </div>
                      <p className="mt-2 whitespace-pre-line text-[13px]">{m.deskripsi}</p>
                    </div>
                  </div>
                  {m.status !== 'menunggu' && (
                    <p className={cx('mt-3 rounded-xl p-2.5 text-xs', m.status === 'disetujui' ? 'bg-daun-muda text-daun' : 'bg-bata-muda text-bata')}>
                      {m.status === 'disetujui' ? 'Disetujui' : 'Ditolak'} oleh {m.diputusOleh} · {waktu(m.diputusPada)}{m.catatanPutusan && <> — “{m.catatanPutusan}”</>}
                    </p>
                  )}
                  {m.status === 'menunggu' && (
                    <div className="mt-3 flex justify-end gap-2">
                      <Tombol kecil varian="kedua" ikon={<X className="size-4" />} onClick={() => { setTolak(m); setCatatan(''); }}>Tolak</Tombol>
                      <Tombol kecil ikon={<Check className="size-4" />} memuat={putus.isPending && putus.variables?.m.id === m.id && putus.variables.setuju}
                        onClick={() => putus.mutate({ m, setuju: true })}>Setujui</Tombol>
                    </div>
                  )}
                </Kartu>
              </motion.div>
            ))}
          </div>
        )}

      <Jendela buka={!!tolak} tutup={() => setTolak(null)} judul="Tolak absensi manual?" lebar="max-w-md">
        {tolak && <p className="text-sm text-tinta-2">{tolak.pengguna?.nama} · {tglPanjang(tolak.tanggal)} · {tolak.jamDatang}–{tolak.jamPulang}</p>}
        <label className="mt-4 block">
          <span className="mb-1.5 block text-[13px] font-semibold">Alasan penolakan (dibaca petugas)</span>
          <textarea value={catatan} onChange={(e) => setCatatan(e.target.value)} rows={3} maxLength={500} autoFocus
            placeholder="mis. Lampirkan surat tugas yang ditandatangani"
            className="w-full rounded-xl border border-garis bg-white p-3 text-sm outline-none focus:border-hutan focus:ring-4 focus:ring-hutan/10" />
        </label>
        <div className="mt-4 flex justify-end gap-2">
          <Tombol varian="kedua" onClick={() => setTolak(null)}>Batal</Tombol>
          <Tombol varian="bahaya" disabled={catatan.trim().length < 3} memuat={putus.isPending}
            onClick={() => tolak && putus.mutate({ m: tolak, setuju: false, catatan: catatan.trim() })}>Tolak</Tombol>
        </div>
      </Jendela>
    </div>
  );
}
