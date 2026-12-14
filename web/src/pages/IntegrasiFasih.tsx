/**
 * INTEGRASI FASIH SM (untuk Seemitra Lite)
 * Satu alamat API Fasih SM + token untuk seluruh satker (alamatnya sama se-Indonesia); wilayah tiap satker
 * dikenali otomatis dari kode satkernya. Katalog survei per Kedeputian menentukan kegiatan mana yang ditarik
 * (dicocokkan lewat RO dan/atau kata kunci nama kegiatan). Admin satker di Seemitra hanya melihat pemberitahuan.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CloudDownload, Plus, RefreshCw, Settings2, Trash2 } from 'lucide-react';
import { api, type Aplikasi } from '../lib/api';
import { tanggal } from '../lib/format';
import { Isian, Kartu, Lencana, Memuat, Tombol, cx, useNotif } from '../components/ui';
import { Pilih, Sakelar } from '../components/Masukan';

type Entri = { id?: string; nama: string; survei: string; periode: string; kedeputian: string; ro: string; kataKunci: string; aktif: boolean; satker: string };
type Kandidat = { id: number; nama: string; ro: string | null; kedeputian: string; bulan: string | null; mulai: string; selesai: string; entri: string | null; alasan: string | null };
type StatusSatker = { waktu: string; kegiatan: number; baru: number; sama: number; kosong: number; gagal: number; galat: string[] } | null;
type StatusFasih = {
  terhubung: boolean; aktif: boolean; url: string; adaToken: boolean; adaCookie: boolean; selangMenit: number;
  sesi: { status: 'ok' | 'kedaluwarsa' | 'galat'; waktu: string; pesan: string } | null; disimpan: string | null; oleh: string | null;
  katalog: (Omit<Entri, 'kataKunci' | 'satker'> & { id: string; kataKunci: string[]; satker?: string[] })[];
  kedeputian: { kode: string; nama: string }[]; daftarRo: { kode: string; uraian: string }[];
  satker: { id: number; kode: string; nama: string; aktif: boolean; fitur?: boolean; kandidat?: Kandidat[]; status: StatusSatker;
    kegiatan: { id: number; nama: string; ro: string | null; entri: string; alasan: string; terakhir?: string; pesan?: string; berhasil?: number }[] }[];
};
const SELANG = [30, 60, 120, 180, 360, 720, 1440].map((m) => ({ nilai: m, label: m < 60 ? `${m} menit` : m === 1440 ? 'Sehari sekali' : `${m / 60} jam` }));
const entriKosong = (): Entri => ({ nama: '', survei: '', periode: '', kedeputian: '', ro: '', kataKunci: '', aktif: true, satker: '' });

export function TabIntegrasiFasih({ a }: { a: Aplikasi }) {
  const qc = useQueryClient(); const { beri, tanya } = useNotif();
  const q = useQuery({ queryKey: ['integrasi-fasih', a.id], queryFn: () => api<StatusFasih>(`/aplikasi/${a.id}/integrasi-fasih`) });
  const [f, setF] = useState<{ aktif: boolean; url: string; token: string; cookie: string; selangMenit: number; katalog: Entri[] } | null>(null);
  useEffect(() => {
    if (q.data && !f) setF({ aktif: q.data.aktif, url: q.data.url || 'https://', token: '', cookie: '', selangMenit: q.data.selangMenit,
      katalog: q.data.katalog.map((e) => ({ ...e, kataKunci: e.kataKunci.join(', '), satker: (e.satker ?? []).join(', ') })) });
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
  const aturSatker = useMutation({
    mutationFn: (b: { satkerId: number; aktif: boolean }) => api(`/aplikasi/${a.id}/integrasi-fasih/satker`, { body: b }),
    onSuccess: (_d, b) => { beri(b.aktif ? 'Layanan Fasih SM dinyalakan untuk satker ini.' : 'Layanan Fasih SM dimatikan untuk satker ini.'); segar(); },
    onError: (e: Error) => beri(e.message, 'galat'),
  });
  const refKatalog = useRef<HTMLDivElement>(null);
  /** Kegiatan yang terdeteksi di Seemitra Lite → baris katalog baru khusus satker itu (tinggal isi ID survei Fasih SM) */
  const aturDariKegiatan = (kode: string, k: Kandidat) => {
    const kata = k.nama.toLowerCase().replace(/[^a-z0-9\s]+/g, ' ').replace(/\s+/g, ' ').trim();
    setF({ ...f!, katalog: [...f!.katalog, { nama: k.nama, survei: '', periode: k.bulan ?? '', kedeputian: k.kedeputian, ro: '', kataKunci: kata, aktif: true, satker: kode }] });
    beri('Baris katalog ditambahkan. Isi ID survei Fasih SM, lalu Simpan pengaturan.');
    setTimeout(() => refKatalog.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 50);
  };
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
        {s.sesi?.status === 'kedaluwarsa' && (
          <div className="mt-4 flex gap-2 rounded-xl bg-bata-muda px-3 py-2.5 text-sm text-bata">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <div><b>Sesi Fasih SM kedaluwarsa</b> ({tanggal(s.sesi.waktu, true)}) — penarikan di semua satker dihentikan. Login ulang ke Fasih SM di browser, salin XSRF token &amp; cookie yang baru ke kolom di bawah, lalu Simpan.<div className="text-xs opacity-80">{s.sesi.pesan}</div></div>
          </div>
        )}
        {s.sesi?.status === 'ok' && <p className="mt-3 text-xs text-daun">Sesi Fasih SM aktif · {s.sesi.pesan} ({tanggal(s.sesi.waktu, true)})</p>}
        <div className="mt-4 grid gap-3 md:grid-cols-[1fr_200px]">
          <Isian label="Alamat data Fasih SM (hasil crawl)" value={f!.url} onChange={(e) => setF({ ...f!, url: e.target.value })} maxLength={500}
            bantuan={<>Alamat permintaan data yang dipakai halaman Fasih SM (lihat tab Network di browser). Boleh memakai penanda <code>{'{survei}'}</code> <code>{'{periode}'}</code> <code>{'{wilayah}'}</code> <code>{'{prov}'}</code> <code>{'{kab}'}</code>; tanpa penanda, ditambahkan <code>?survei=&periode=&wilayah=</code>.</>} />
          <Pilih label="Tarik setiap" nilai={f!.selangMenit} ubah={(v) => setF({ ...f!, selangMenit: v })} opsi={SELANG} />
          <Isian label="XSRF token" sandi value={f!.token} onChange={(e) => setF({ ...f!, token: e.target.value })} maxLength={4000}
            bantuan={s.adaToken ? 'Tersimpan (terenkripsi) dan diperbarui otomatis tiap penarikan. Kosongkan untuk memakai yang sekarang.' : 'Dari cookie XSRF-TOKEN setelah login ke Fasih SM (boleh dalam bentuk ter-encode).'} />
          <Isian label="Cookie sesi (disarankan)" sandi value={f!.cookie} onChange={(e) => setF({ ...f!, cookie: e.target.value })} maxLength={8000}
            bantuan={s.adaCookie ? 'Tersimpan (terenkripsi). Kosongkan untuk memakai yang sekarang.' : 'Isi header Cookie dari browser yang sudah login (memuat cookie sesi). XSRF token saja biasanya tidak cukup.'} />
        </div>
        <p className="mt-3 text-xs text-tinta-2">Tidak ada API resmi: data diambil memakai sesi login Fasih SM seperti browser. Cookie baru dari Fasih SM disimpan otomatis agar sesi tetap hidup selama penarikan rutin berjalan; bila sesi habis, penarikan berhenti dan muncul peringatan di sini. Data yang bisa ditarik untuk setiap wilayah mengikuti hak akses akun yang login.</p>
      </Kartu>

      <Kartu className="p-5 sm:p-6">
        <div ref={refKatalog} />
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
                    <Isian className="md:col-span-3" label="Kata kunci nama kegiatan" value={e.kataKunci} onChange={(x) => ubahEntri(i, { kataKunci: x.target.value })} maxLength={1000} placeholder="mis. susenas, seruti" />
                    <Isian className="md:col-span-3" label="Khusus satker" value={e.satker} onChange={(x) => ubahEntri(i, { satker: x.target.value })} maxLength={4000} placeholder="kosong = semua satker" />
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

      <div>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <div className="min-w-0 flex-1 basis-64">
            <h3 className="font-display text-lg font-semibold">Satker & kegiatan terdeteksi</h3>
            <p className="text-sm text-tinta-2">Kegiatan yang sudah dibuat lewat <b>Tambah kegiatan</b> di Seemitra Lite setiap satker terdeteksi otomatis di sini. Layanan Fasih SM dinyalakan <b>per satker</b> — hanya satker yang memakai layanan ini yang ditarik. Tekan <b>Atur Fasih SM</b> pada kegiatan untuk menambahkannya ke katalog (khusus satker itu).</p>
          </div>
          <Tombol kecil varian="kedua" ikon={<RefreshCw className={cx('size-4', tarik.isPending && 'animate-spin')} />} disabled={!s.aktif} memuat={tarik.isPending} onClick={() => tarik.mutate()}>Tarik sekarang</Tombol>
        </div>
        <div className="space-y-2">
          {s.satker.map((st) => {
            const nyala = st.fitur !== false;
            const kandidat = st.kandidat ?? [];
            return (
              <Kartu key={st.id} className="p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{st.nama}</span><span className="text-sm text-tinta-2">· wilayah {st.kode}</span>
                  {!st.aktif && <Lencana>Satker nonaktif</Lencana>}
                  {nyala ? <Lencana warna="biru"><CloudDownload className="size-3" />Fasih SM</Lencana> : <Lencana>Layanan Fasih SM nonaktif</Lencana>}
                  <label className="ml-auto flex items-center gap-2 text-xs font-semibold text-tinta-2">
                    <Sakelar nilai={nyala} ubah={(v) => aturSatker.mutate({ satkerId: st.id, aktif: v })} ariaLabel={`Layanan Fasih SM ${st.nama}`} />Layanan Fasih SM
                  </label>
                </div>
                {nyala && (
                  <p className="mt-1 text-xs text-tinta-2">
                    {st.status ? <>Tarikan terakhir {tanggal(st.status.waktu, true)}: {st.status.baru} diperbarui, {st.status.sama} sama{st.status.kosong ? `, ${st.status.kosong} kosong` : ''}{st.status.gagal ? <b className="text-bata">, {st.status.gagal} gagal</b> : ''}</> : 'Belum pernah ditarik'}
                  </p>
                )}
                {!nyala ? (
                  <p className="mt-2 text-xs text-tinta-2">Kegiatan satker ini tidak ditarik dari Fasih SM. Nyalakan layanan bila satker ini memakainya{kandidat.length ? ` (${kandidat.length} kegiatan terdeteksi)` : ''}.</p>
                ) : !kandidat.length ? (
                  <p className="mt-2 text-xs text-tinta-2">Belum ada kegiatan di Seemitra Lite satker ini (120 hari terakhir).</p>
                ) : (
                  <ul className="mt-2 max-h-80 divide-y divide-garis overflow-auto rounded-xl border border-garis text-[13px]">
                    {kandidat.map((k) => {
                      const hasil = st.kegiatan.find((x) => x.id === k.id);
                      const entri = k.entri ? s.katalog.find((e) => e.id === k.entri) : null;
                      return (
                        <li key={k.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 px-3 py-2">
                          <div className="min-w-0 flex-1 basis-56">
                            <div className="font-medium">{k.nama}</div>
                            <div className="text-xs text-tinta-2">{tanggal(k.mulai)} – {tanggal(k.selesai)}{k.ro ? <> · <span className="font-mono">{k.ro}</span></> : ''}</div>
                          </div>
                          {entri ? (
                            <div className="flex flex-col items-end gap-0.5">
                              <Lencana warna="hijau">Tersambung: {entri.nama}</Lencana>
                              <span className={cx('text-xs', hasil?.berhasil === 0 ? 'text-bata' : 'text-tinta-2')}>{hasil?.pesan ?? (k.alasan ? `dicocokkan lewat ${k.alasan}` : '')}</span>
                            </div>
                          ) : (
                            <>
                              <Lencana warna="emas">Belum diatur</Lencana>
                              <Tombol kecil varian="kedua" ikon={<Settings2 className="size-3.5" />} onClick={() => aturDariKegiatan(st.kode, k)}>Atur Fasih SM</Tombol>
                            </>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Kartu>
            );
          })}
        </div>
      </div>
    </div>
  );
}
