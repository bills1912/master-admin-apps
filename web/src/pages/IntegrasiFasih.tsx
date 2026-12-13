/**
 * INTEGRASI FASIH SM (untuk Seemitra Lite)
 * Satu alamat API Fasih SM + token untuk seluruh satker (alamatnya sama se-Indonesia); wilayah tiap satker
 * dikenali otomatis dari kode satkernya. Katalog survei per Kedeputian menentukan kegiatan mana yang ditarik
 * (dicocokkan lewat RO dan/atau kata kunci nama kegiatan). Admin satker di Seemitra hanya melihat pemberitahuan.
 */
import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CloudDownload, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { api, type Aplikasi } from '../lib/api';
import { tanggal } from '../lib/format';
import { Isian, Kartu, Lencana, Memuat, Tombol, cx, useNotif } from '../components/ui';
import { Pilih, Sakelar } from '../components/Masukan';

type Entri = { id?: string; nama: string; survei: string; periode: string; kedeputian: string; ro: string; kataKunci: string; aktif: boolean };
type StatusSatker = { waktu: string; kegiatan: number; baru: number; sama: number; kosong: number; gagal: number; galat: string[] } | null;
type StatusFasih = {
  terhubung: boolean; aktif: boolean; url: string; adaToken: boolean; selangMenit: number; disimpan: string | null; oleh: string | null;
  katalog: (Omit<Entri, 'kataKunci'> & { id: string; kataKunci: string[] })[];
  kedeputian: { kode: string; nama: string }[]; daftarRo: { kode: string; uraian: string }[];
  satker: { id: number; kode: string; nama: string; aktif: boolean; status: StatusSatker;
    kegiatan: { id: number; nama: string; ro: string | null; entri: string; alasan: string; terakhir?: string; pesan?: string; berhasil?: number }[] }[];
};
const SELANG = [30, 60, 120, 180, 360, 720, 1440].map((m) => ({ nilai: m, label: m < 60 ? `${m} menit` : m === 1440 ? 'Sehari sekali' : `${m / 60} jam` }));
const entriKosong = (): Entri => ({ nama: '', survei: '', periode: '', kedeputian: '', ro: '', kataKunci: '', aktif: true });

export function TabIntegrasiFasih({ a }: { a: Aplikasi }) {
  const qc = useQueryClient(); const { beri, tanya } = useNotif();
  const q = useQuery({ queryKey: ['integrasi-fasih', a.id], queryFn: () => api<StatusFasih>(`/aplikasi/${a.id}/integrasi-fasih`) });
  const [f, setF] = useState<{ aktif: boolean; url: string; token: string; selangMenit: number; katalog: Entri[] } | null>(null);
  useEffect(() => {
    if (q.data && !f) setF({ aktif: q.data.aktif, url: q.data.url || 'https://', token: '', selangMenit: q.data.selangMenit,
      katalog: q.data.katalog.map((e) => ({ ...e, kataKunci: e.kataKunci.join(', ') })) });
  }, [q.data, f]);
  const segar = () => qc.invalidateQueries({ queryKey: ['integrasi-fasih', a.id] });
  // ambil data terbaru DULU, baru isi ulang formulir (agar formulir tidak terisi data lama)
  const muatUlangForm = async () => { await qc.refetchQueries({ queryKey: ['integrasi-fasih', a.id] }); setF(null); };
  const simpan = useMutation({
    mutationFn: () => api(`/aplikasi/${a.id}/integrasi-fasih`, { body: { ...f!, katalog: f!.katalog.map((e) => ({ ...e, id: e.id || undefined })) } }),
    onSuccess: async () => { beri('Pengaturan Fasih SM disimpan.'); await muatUlangForm(); }, onError: (e: Error) => beri(e.message, 'galat'),
  });
  const tarik = useMutation({
    mutationFn: () => api(`/aplikasi/${a.id}/integrasi-fasih/tarik`, { method: 'POST' }),
    onSuccess: () => { beri('Penarikan dimulai untuk semua satker. Muat ulang sebentar lagi untuk melihat hasilnya.'); setTimeout(segar, 8000); }, onError: (e: Error) => beri(e.message, 'galat'),
  });
  const hapus = async () => {
    if (!(await tanya({ judul: 'Hapus integrasi Fasih SM?', bahaya: true, ya: 'Hapus', teks: 'Alamat, token, dan katalog survei dihapus. Penarikan otomatis berhenti di semua satker; data progres yang sudah ditarik tetap ada.' }))) return;
    try { await api(`/aplikasi/${a.id}/integrasi-fasih/putus`, { method: 'POST' }); beri('Integrasi Fasih SM dihapus.'); await muatUlangForm(); } catch (e) { beri((e as Error).message, 'galat'); }
  };
  const opsiDep = useMemo(() => [{ nilai: '', label: '— Pilih Kedeputian —' }, ...(q.data?.kedeputian ?? []).map((d) => ({ nilai: d.kode, label: d.nama }))], [q.data]);
  const opsiRo = useMemo(() => [{ nilai: '', label: '— tanpa RO (pakai kata kunci) —' }, ...(q.data?.daftarRo ?? []).map((r) => ({ nilai: r.kode, label: r.kode, keterangan: r.uraian }))], [q.data]);

  if (q.isLoading || (!f && q.data)) return <Memuat />;
  if (q.isError) return <Kartu className="p-6 text-sm text-bata">{(q.error as Error).message}</Kartu>;
  const s = q.data!;
  const ubahEntri = (i: number, p: Partial<Entri>) => setF({ ...f!, katalog: f!.katalog.map((e, j) => (j === i ? { ...e, ...p } : e)) });
  const namaDep = (k: string) => s.kedeputian.find((d) => d.kode === k)?.nama ?? 'Tanpa Kedeputian';
  const kelompok = [...new Set(f!.katalog.map((e) => e.kedeputian))].sort((x, y) => (x ? 0 : 1) - (y ? 0 : 1) || namaDep(x).localeCompare(namaDep(y)));

  return (
    <div className="space-y-5">
      <Kartu className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start gap-3">
          <span className={cx('grid size-11 place-items-center rounded-2xl', s.aktif ? 'bg-daun-muda text-daun' : 'bg-kertas-2 text-tinta-2')}><CloudDownload className="size-5" /></span>
          <div className="min-w-0 flex-1 basis-60">
            <h3 className="font-display text-lg font-semibold">Penarikan data Fasih SM</h3>
            <p className="text-sm text-tinta-2">Satu alamat untuk semua satker. Wilayah setiap satker dikenali otomatis dari kode satkernya, sehingga semua satker bisa ditarik bersamaan. Admin satker hanya melihat pemberitahuan hasil penarikan.</p>
            {s.disimpan && <p className="mt-1 text-xs text-tinta-2">Disimpan {tanggal(s.disimpan, true)}{s.oleh ? ` oleh ${s.oleh}` : ''}</p>}
          </div>
          <div className="flex items-center gap-2 text-sm font-semibold"><Sakelar nilai={f!.aktif} ubah={(v) => setF({ ...f!, aktif: v })} ariaLabel="Aktifkan penarikan" />{f!.aktif ? 'Aktif' : 'Nonaktif'}</div>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-[1fr_260px_200px]">
          <Isian label="Alamat API Fasih SM" value={f!.url} onChange={(e) => setF({ ...f!, url: e.target.value })} maxLength={500}
            bantuan={<>Boleh memakai penanda <code>{'{survei}'}</code> <code>{'{periode}'}</code> <code>{'{wilayah}'}</code> <code>{'{prov}'}</code> <code>{'{kab}'}</code>. Tanpa penanda, ditambahkan sebagai <code>?survei=&periode=&wilayah=</code>.</>} />
          <Isian label="Token akses" sandi value={f!.token} onChange={(e) => setF({ ...f!, token: e.target.value })} maxLength={4000}
            bantuan={s.adaToken ? 'Tersimpan (terenkripsi). Kosongkan untuk memakai token yang sekarang.' : 'Dikirim sebagai Authorization: Bearer.'} />
          <Pilih label="Tarik setiap" nilai={f!.selangMenit} ubah={(v) => setF({ ...f!, selangMenit: v })} opsi={SELANG} />
        </div>
      </Kartu>

      <Kartu className="p-5 sm:p-6">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="min-w-0 flex-1 basis-64">
            <h3 className="font-display text-lg font-semibold">Katalog survei per Kedeputian</h3>
            <p className="text-sm text-tinta-2">Kegiatan Seemitra yang sedang berjalan di setiap satker otomatis dicocokkan ke survei di sini: lewat <b>RO</b> (dari kegiatan/MAK) dan/atau <b>kata kunci</b> nama kegiatan (pisahkan dengan koma). Periode berbentuk <code>2026-03</code> hanya berlaku untuk kegiatan bulan itu.</p>
          </div>
          <Tombol kecil varian="kedua" ikon={<Plus className="size-4" />} onClick={() => setF({ ...f!, katalog: [...f!.katalog, entriKosong()] })}>Tambah survei</Tombol>
        </div>
        {!f!.katalog.length && <p className="rounded-xl bg-kertas-2/70 p-4 text-center text-sm text-tinta-2">Belum ada survei. Tambahkan survei Fasih SM yang akan ditarik.</p>}
        <div className="space-y-5">
          {kelompok.map((dep) => (
            <div key={dep || 'tanpa'}>
              <div className="mb-2 text-xs font-bold tracking-wide text-tinta-2 uppercase">{namaDep(dep)}</div>
              <div className="space-y-2">
                {f!.katalog.map((e, i) => e.kedeputian !== dep ? null : (
                  <div key={e.id ?? `baru-${i}`} className={cx('grid gap-2 rounded-2xl border border-garis p-3 md:grid-cols-12', !e.aktif && 'opacity-60')}>
                    <Isian className="md:col-span-3" label="Nama survei" value={e.nama} onChange={(x) => ubahEntri(i, { nama: x.target.value })} maxLength={160} placeholder="mis. Susenas Maret 2026" />
                    <Isian className="md:col-span-3" label="ID survei di Fasih SM" value={e.survei} onChange={(x) => ubahEntri(i, { survei: x.target.value })} maxLength={200} />
                    <Isian className="md:col-span-2" label="Periode" value={e.periode} onChange={(x) => ubahEntri(i, { periode: x.target.value })} maxLength={60} placeholder="mis. 2026-03" />
                    <div className="md:col-span-4"><Pilih label="Kedeputian" nilai={e.kedeputian} ubah={(v) => ubahEntri(i, { kedeputian: v })} opsi={opsiDep} /></div>
                    <div className="md:col-span-4"><Pilih label="RO" nilai={e.ro} ubah={(v) => ubahEntri(i, { ro: v })} opsi={opsiRo} lebarMenu={420} /></div>
                    <Isian className="md:col-span-6" label="Kata kunci nama kegiatan" value={e.kataKunci} onChange={(x) => ubahEntri(i, { kataKunci: x.target.value })} maxLength={1000} placeholder="mis. susenas, seruti" />
                    <div className="flex items-end justify-end gap-2 md:col-span-2">
                      <label className="flex items-center gap-2 pb-2 text-xs font-semibold text-tinta-2"><Sakelar nilai={e.aktif} ubah={(v) => ubahEntri(i, { aktif: v })} ariaLabel="Aktif" />Aktif</label>
                      <Tombol kecil varian="hantu" ikon={<Trash2 className="size-3.5" />} className="mb-1 text-bata hover:bg-bata-muda hover:text-bata" onClick={() => setF({ ...f!, katalog: f!.katalog.filter((_, j) => j !== i) })}>Hapus</Tombol>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-garis pt-4">
          {s.terhubung && <Tombol varian="hantu" className="mr-auto text-bata hover:bg-bata-muda hover:text-bata" onClick={hapus}>Hapus integrasi</Tombol>}
          <Tombol varian="kedua" onClick={() => setF(null)}>Batalkan perubahan</Tombol>
          <Tombol memuat={simpan.isPending} disabled={f!.aktif && f!.url.length < 12} onClick={() => simpan.mutate()}>Simpan pengaturan</Tombol>
        </div>
      </Kartu>

      {s.terhubung && (
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-lg font-semibold">Satker & kegiatan yang ditarik</h3>
              <p className="text-sm text-tinta-2">Kegiatan yang sedang berjalan (mulai ≤ 3 hari lagi s.d. 14 hari setelah selesai) dan cocok dengan katalog.</p>
            </div>
            <Tombol kecil varian="kedua" ikon={<RefreshCw className={cx('size-4', tarik.isPending && 'animate-spin')} />} disabled={!s.aktif} memuat={tarik.isPending} onClick={() => tarik.mutate()}>Tarik sekarang</Tombol>
          </div>
          <div className="space-y-2">
            {s.satker.map((st) => (
              <Kartu key={st.id} className="p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{st.nama}</span><span className="text-sm text-tinta-2">· wilayah {st.kode}</span>
                  {!st.aktif && <Lencana>Nonaktif</Lencana>}
                  <span className="ml-auto text-xs text-tinta-2">
                    {st.status ? <>Terakhir {tanggal(st.status.waktu, true)}: {st.status.baru} diperbarui, {st.status.sama} sama{st.status.kosong ? `, ${st.status.kosong} kosong` : ''}{st.status.gagal ? <b className="text-bata">, {st.status.gagal} gagal</b> : ''}</> : 'Belum pernah ditarik'}
                  </span>
                </div>
                {st.kegiatan.length ? (
                  <ul className="mt-2 space-y-1 text-[13px]">
                    {st.kegiatan.map((k) => (
                      <li key={k.id} className="flex flex-wrap gap-x-2">
                        <span className="font-medium">{k.nama}</span>
                        <span className="text-tinta-2">← {s.katalog.find((e) => e.id === k.entri)?.nama ?? 'survei'} ({k.alasan})</span>
                        <span className={cx('ml-auto text-xs', k.berhasil === 0 ? 'text-bata' : 'text-tinta-2')}>{k.berhasil === 0 && <AlertTriangle className="mr-1 inline size-3" />}{k.pesan ?? 'belum ditarik'}</span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-1 text-xs text-tinta-2">Tidak ada kegiatan berjalan yang cocok dengan katalog.</p>}
              </Kartu>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
