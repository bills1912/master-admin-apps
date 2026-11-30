import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Building2, CheckCircle2, Copy, ExternalLink, KeyRound, Link2, Pencil, Plus, RefreshCw, Search, Trash2, Unlock, UserPlus, Users, X, XCircle } from 'lucide-react';
import { api, type Aplikasi, type PenggunaApp, type SatkerApp } from '../lib/api';
import { tanggal } from '../lib/format';
import { Isian, Jendela, Judul, Kartu, Kosong, Lencana, Memuat, Tombol, cx, urut, useNotif } from '../components/ui';
import { Pilih, Sakelar } from '../components/Masukan';

/** Buka aplikasi sebagai master (login sekali klik) di tab baru. */
export async function bukaAplikasi(id: number, satkerId: number | null) {
  const tab = window.open('', '_blank'); // dibuka langsung saat klik agar tidak diblokir browser
  try {
    const r = await api<{ url: string }>(`/aplikasi/${id}/sso`, { body: { satkerId } });
    if (tab) { tab.opener = null; tab.location.href = r.url; } else window.location.href = r.url;
  } catch (e) { tab?.close(); throw e; }
}

const WARNA = ['#22473a', '#b8862f', '#2f6150', '#6b4fa0', '#b4513a', '#2d5f8b', '#3a855a', '#1d2b24'];

/* ===================== Daftar aplikasi ===================== */
export function DaftarAplikasi() {
  const q = useQuery({ queryKey: ['aplikasi'], queryFn: () => api<Aplikasi[]>('/aplikasi') });
  const [tambah, setTambah] = useState(false);
  const qc = useQueryClient(); const nav = useNavigate();
  return (
    <>
      <Judul judul="Aplikasi" sub="Aplikasi yang tersambung ke Master Admin." aksi={<Tombol ikon={<Plus className="size-4" />} onClick={() => setTambah(true)}>Sambungkan aplikasi</Tombol>} />
      {q.isLoading ? <Memuat /> : !q.data?.length ? (
        <Kartu><Kosong ikon={<Link2 className="size-8" />} judul="Belum ada aplikasi" teks="Sambungkan aplikasi pertama Anda." aksi={<Tombol onClick={() => setTambah(true)}>Sambungkan aplikasi</Tombol>} /></Kartu>
      ) : (
        <div className="space-y-3">
          {q.data.map((a, i) => (
            <motion.div key={a.id} {...urut(i)}>
              <Link to={`/aplikasi/${a.id}`} className="group flex items-center gap-4 rounded-2xl border border-garis bg-kartu p-4 transition hover:border-hutan/40 hover:shadow-md">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl font-display text-xl font-bold text-white" style={{ background: a.warna }}>{a.nama.slice(0, 1)}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2"><span className="font-display text-lg font-semibold">{a.nama}</span>
                    {!a.aktif ? <Lencana>Nonaktif</Lencana> : a.status === 'ok' ? <Lencana warna="hijau">Normal</Lencana> : a.status === 'galat' ? <Lencana warna="merah">Bermasalah</Lencana> : null}</div>
                  <div className="truncate text-sm text-tinta-2">{a.info?.keterangan ?? a.url}</div>
                </div>
                <div className="hidden text-right text-sm sm:block"><b>{a.info?.jumlahSatker ?? 0}</b> satker · <b>{a.info?.jumlahPengguna ?? 0}</b> pengguna</div>
              </Link>
            </motion.div>
          ))}
        </div>
      )}
      <JendelaTambahAplikasi buka={tambah} tutup={() => setTambah(false)} selesai={(a) => { setTambah(false); qc.invalidateQueries({ queryKey: ['aplikasi'] }); nav(`/aplikasi/${a.id}`); }} />
    </>
  );
}

export function JendelaTambahAplikasi({ buka, tutup, selesai }: { buka: boolean; tutup: () => void; selesai: (a: Aplikasi) => void }) {
  const { beri } = useNotif();
  const [f, setF] = useState({ nama: '', url: 'https://', rahasia: '', warna: WARNA[0] });
  useEffect(() => { if (buka) setF({ nama: '', url: 'https://', rahasia: '', warna: WARNA[Math.floor(Math.random() * WARNA.length)] }); }, [buka]);
  const m = useMutation({ mutationFn: () => api<Aplikasi>('/aplikasi', { body: f }), onSuccess: (a) => { beri(`${a.nama} tersambung.`); selesai(a); }, onError: (e: Error) => beri(e.message, 'galat') });
  return (
    <Jendela buka={buka} tutup={tutup} judul="Sambungkan aplikasi" kaki={<><Tombol varian="kedua" onClick={tutup}>Batal</Tombol><Tombol memuat={m.isPending} disabled={f.nama.length < 2 || f.rahasia.length < 32} onClick={() => m.mutate()}>Uji & sambungkan</Tombol></>}>
      <div className="space-y-4">
        <Isian label="Nama aplikasi" value={f.nama} onChange={(e) => setF({ ...f, nama: e.target.value })} placeholder="mis. Auto POK" maxLength={60} autoFocus />
        <Isian label="Alamat aplikasi" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} placeholder="https://auto-pok-production.up.railway.app" maxLength={200} />
        <Isian label="Rahasia sambungan" sandi value={f.rahasia} onChange={(e) => setF({ ...f, rahasia: e.target.value })} maxLength={256}
          bantuan="Sama persis dengan isi variabel MASTER_API_SECRET di Railway aplikasi tersebut (minimal 32 karakter). Disimpan terenkripsi." />
        <PilihWarna nilai={f.warna} ubah={(w) => setF({ ...f, warna: w })} />
      </div>
    </Jendela>
  );
}

function PilihWarna({ nilai, ubah }: { nilai: string; ubah: (w: string) => void }) {
  return (
    <div>
      <span className="mb-1.5 block text-[13px] font-semibold">Warna penanda</span>
      <div className="flex flex-wrap gap-2">
        {WARNA.map((w) => (
          <motion.button key={w} type="button" whileTap={{ scale: 0.85 }} onClick={() => ubah(w)} aria-label={`Warna ${w}`}
            className={cx('grid size-9 place-items-center rounded-full ring-offset-2 transition', nilai === w && 'ring-2 ring-tinta')} style={{ background: w }}>
            {nilai === w && <CheckCircle2 className="size-4 text-white" />}
          </motion.button>
        ))}
      </div>
    </div>
  );
}

/* ===================== Satker serentak ===================== */
export function JendelaSatkerSerentak({ buka, tutup, aplikasi }: { buka: boolean; tutup: () => void; aplikasi: Aplikasi[] }) {
  const { beri } = useNotif();
  const qc = useQueryClient();
  const [f, setF] = useState({ kode: '', kodeBps: '', nama: '' });
  const [pilih, setPilih] = useState<number[]>([]);
  const [hasil, setHasil] = useState<{ id: number; nama?: string; ok: boolean; pesan?: string }[] | null>(null);
  useEffect(() => { if (buka) { setF({ kode: '', kodeBps: '', nama: '' }); setPilih(aplikasi.map((a) => a.id)); setHasil(null); } }, [buka, aplikasi]);
  const m = useMutation({
    mutationFn: () => api<{ hasil: typeof hasil }>('/aplikasi/satker-serentak', { body: { ...f, aplikasi: pilih } }),
    onSuccess: (r) => { setHasil(r.hasil); qc.invalidateQueries(); }, onError: (e: Error) => beri(e.message, 'galat'),
  });
  return (
    <Jendela buka={buka} tutup={tutup} judul="Tambah satker di beberapa aplikasi sekaligus" lebar="max-w-xl"
      kaki={hasil ? <Tombol onClick={tutup}>Selesai</Tombol> : <><Tombol varian="kedua" onClick={tutup}>Batal</Tombol><Tombol memuat={m.isPending} disabled={!pilih.length || f.nama.length < 3 || !/^\d{6}$/.test(f.kode) || !/^\d{4}$/.test(f.kodeBps)} onClick={() => m.mutate()}>Buat satker</Tombol></>}>
      {hasil ? (
        <div className="space-y-2">
          {hasil.map((h, i) => (
            <motion.div key={h.id} {...urut(i)} className={cx('flex items-start gap-3 rounded-xl p-3 text-sm', h.ok ? 'bg-daun-muda' : 'bg-bata-muda')}>
              {h.ok ? <CheckCircle2 className="mt-0.5 size-4 text-daun" /> : <XCircle className="mt-0.5 size-4 text-bata" />}
              <span><b>{h.nama ?? `Aplikasi ${h.id}`}</b> — {h.ok ? 'satker berhasil dibuat' : h.pesan}</span>
            </motion.div>
          ))}
          <p className="pt-2 text-xs text-tinta-2">Lanjutkan dengan membuat akun admin satker di halaman masing-masing aplikasi.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Isian label="Kode satker (6 angka SAKTI)" value={f.kode} onChange={(e) => setF({ ...f, kode: e.target.value.replace(/\D/g, '').slice(0, 6) })} inputMode="numeric" placeholder="673517" />
            <Isian label="Kode BPS (4 angka)" value={f.kodeBps} onChange={(e) => setF({ ...f, kodeBps: e.target.value.replace(/\D/g, '').slice(0, 4) })} inputMode="numeric" placeholder="1220" />
          </div>
          <Isian label="Nama satker" value={f.nama} onChange={(e) => setF({ ...f, nama: e.target.value })} maxLength={150} placeholder="BPS Kabupaten …" />
          <div>
            <span className="mb-1.5 block text-[13px] font-semibold">Buat di aplikasi</span>
            <div className="space-y-1.5">
              {aplikasi.map((a) => (
                <button key={a.id} type="button" onClick={() => setPilih((p) => (p.includes(a.id) ? p.filter((x) => x !== a.id) : [...p, a.id]))}
                  className={cx('flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition', pilih.includes(a.id) ? 'border-hutan bg-hutan-muda/50' : 'border-garis')}>
                  <span className="size-3 rounded-full" style={{ background: a.warna }} /><span className="flex-1 font-semibold">{a.nama}</span>
                  <span className="text-xs text-tinta-2">{a.info?.kolomSatker?.kodeBps ? 'pakai kode SAKTI + BPS' : 'pakai kode BPS'}</span>
                  <span className={cx('grid size-5 place-items-center rounded-md border', pilih.includes(a.id) ? 'border-hutan bg-hutan text-white' : 'border-garis')}>{pilih.includes(a.id) && '✓'}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </Jendela>
  );
}

/* ===================== Detail aplikasi ===================== */
type Tab = 'satker' | 'riwayat' | 'sambungan';

export function DetailAplikasi() {
  const { id } = useParams();
  const qc = useQueryClient();
  const { beri } = useNotif();
  const [tab, setTab] = useState<Tab>('satker');
  const daftar = useQuery({ queryKey: ['aplikasi'], queryFn: () => api<Aplikasi[]>('/aplikasi') });
  const a = daftar.data?.find((x) => x.id === Number(id));
  const cek = useMutation({ mutationFn: () => api<{ ok: boolean; pesan?: string }>(`/aplikasi/${id}/cek`, { method: 'POST' }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ['aplikasi'] }); beri(r.ok ? 'Sambungan normal.' : r.pesan ?? 'Gagal', r.ok ? 'ok' : 'galat'); } });
  if (daftar.isLoading) return <Memuat />;
  if (!a) return <Kartu className="p-8 text-center text-tinta-2">Aplikasi tidak ditemukan. <Link to="/aplikasi" className="text-hutan underline">Kembali</Link></Kartu>;
  return (
    <>
      <Link to="/aplikasi" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-tinta-2 hover:text-hutan"><ArrowLeft className="size-4" />Aplikasi</Link>
      <Judul judul={a.nama}
        sub={<span className="flex flex-wrap items-center gap-2">{a.status === 'ok' ? <Lencana warna="hijau">Normal</Lencana> : a.status === 'galat' ? <Lencana warna="merah">Bermasalah</Lencana> : <Lencana>Belum dicek</Lencana>}
          <a href={a.url} target="_blank" rel="noreferrer noopener" className="hover:underline">{a.url.replace(/^https?:\/\//, '')}</a> · dicek {tanggal(a.dicekPada, true)}</span>}
        aksi={<>
          <Tombol varian="kedua" ikon={<RefreshCw className={cx('size-4', cek.isPending && 'animate-spin')} />} onClick={() => cek.mutate()} disabled={cek.isPending}>Periksa</Tombol>
          <TombolBuka id={a.id} satkerId={null} disabled={!a.aktif || a.status !== 'ok'}>Buka sebagai master</TombolBuka>
        </>} />
      {a.status === 'galat' && <div className="mb-5 rounded-2xl bg-bata-muda px-4 py-3 text-sm text-bata">{a.pesanStatus}</div>}
      <div className="mb-5 flex w-fit gap-1 rounded-2xl border border-garis bg-white p-1 text-sm font-semibold">
        {([['satker', 'Satker & pengguna'], ['riwayat', 'Riwayat'], ['sambungan', 'Sambungan']] as [Tab, string][]).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className="relative rounded-xl px-4 py-2">
            {tab === k && <motion.span layoutId="tab-aplikasi" className="absolute inset-0 rounded-xl bg-hutan" transition={{ type: 'spring', stiffness: 450, damping: 34 }} />}
            <span className={cx('relative', tab === k && 'text-kertas')}>{l}</span>
          </button>
        ))}
      </div>
      {tab === 'satker' && (a.aktif && a.status === 'ok' ? <TabSatker a={a} /> : <Kartu className="p-8 text-center text-sm text-tinta-2">Sambungan sedang bermasalah atau nonaktif. Periksa tab Sambungan.</Kartu>)}
      {tab === 'riwayat' && (a.aktif && a.status === 'ok' ? <TabRiwayat a={a} /> : <Kartu className="p-8 text-center text-sm text-tinta-2">Sambungan sedang bermasalah atau nonaktif.</Kartu>)}
      {tab === 'sambungan' && <TabSambungan a={a} />}
    </>
  );
}

function TombolBuka({ id, satkerId, disabled, children, kecil }: { id: number; satkerId: number | null; disabled?: boolean; children: React.ReactNode; kecil?: boolean }) {
  const { beri } = useNotif();
  const [p, setP] = useState(false);
  return <Tombol kecil={kecil} varian={kecil ? 'hantu' : 'utama'} memuat={p} disabled={disabled} ikon={<ExternalLink className="size-4" />}
    onClick={async () => { setP(true); try { await bukaAplikasi(id, satkerId); } catch (e) { beri((e as Error).message, 'galat'); } finally { setP(false); } }}>{children}</Tombol>;
}

/* ---------- Tab satker ---------- */
function TabSatker({ a }: { a: Aplikasi }) {
  const qc = useQueryClient();
  const { beri, tanya } = useNotif();
  const [cari, setCari] = useState('');
  const [edit, setEdit] = useState<SatkerApp | 'baru' | null>(null);
  const [pengguna, setPengguna] = useState<SatkerApp | null>(null);
  const q = useQuery({ queryKey: ['satker', a.id], queryFn: () => api<SatkerApp[]>(`/aplikasi/${a.id}/satker`) });
  const daftar = useMemo(() => {
    const k = cari.trim().toLowerCase();
    return (q.data ?? []).filter((s) => !k || s.nama.toLowerCase().includes(k) || s.kode.includes(k) || (s.kodeBps ?? '').includes(k));
  }, [q.data, cari]);
  const alihAktif = async (s: SatkerApp) => {
    if (s.aktif && !(await tanya({ judul: `Nonaktifkan ${s.nama}?`, bahaya: true, ya: 'Nonaktifkan', teks: 'Semua pengguna satker ini langsung keluar dan tidak bisa masuk sampai diaktifkan kembali. Data tetap aman.' }))) return;
    try { await api(`/aplikasi/${a.id}/satker/${s.id}`, { method: 'PATCH', body: { aktif: !s.aktif } }); beri(s.aktif ? 'Satker dinonaktifkan.' : 'Satker diaktifkan.'); qc.invalidateQueries({ queryKey: ['satker', a.id] }); }
    catch (e) { beri((e as Error).message, 'galat'); }
  };
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex h-10 min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-garis bg-white px-3 sm:max-w-sm"><Search className="size-4 text-tinta-2" />
          <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari satker…" className="h-full w-full bg-transparent text-sm outline-none" /></div>
        <div className="ml-auto"><Tombol ikon={<Plus className="size-4" />} onClick={() => setEdit('baru')}>Tambah satker</Tombol></div>
      </div>
      {q.isLoading ? <Memuat /> : q.isError ? <Kartu className="p-6 text-sm text-bata">{(q.error as Error).message}</Kartu> : (
        <div className="overflow-x-auto rounded-2xl border border-garis bg-kartu">
          <table className="w-full min-w-[820px] text-[13px]">
            <thead><tr className="bg-hutan text-left text-[11px] font-bold tracking-wide text-kertas uppercase">
              <th className="px-4 py-3">Satker</th><th className="px-4 py-3">Kode</th><th className="px-4 py-3">Pengguna</th><th className="px-4 py-3">Keterangan</th><th className="px-4 py-3">Aktif</th><th className="px-4 py-3 text-right">Aksi</th>
            </tr></thead>
            <tbody>
              {daftar.map((s, i) => (
                <tr key={s.id} style={{ animationDelay: `${Math.min(i, 20) * 20}ms` }} className={cx('animate-masuk border-b border-garis/70', !s.aktif && 'opacity-60')}>
                  <td className="px-4 py-3"><div className="font-semibold">{s.nama}</div><div className="text-[11px] text-tinta-2">Aktivitas terakhir {tanggal(s.aktivitasTerakhir ?? null, true)}</div></td>
                  <td className="px-4 py-3 angka">{s.kode}{s.kodeBps && s.kodeBps !== s.kode && <div className="text-[11px] text-tinta-2">BPS {s.kodeBps}</div>}</td>
                  <td className="px-4 py-3">{s.jumlahPengguna}</td>
                  <td className="px-4 py-3 text-tinta-2">{s.versiBerlaku ?? s.ringkas ?? '—'}</td>
                  <td className="px-4 py-3"><Sakelar nilai={s.aktif} ubah={() => alihAktif(s)} ariaLabel={`Aktifkan ${s.nama}`} /></td>
                  <td className="px-4 py-2 text-right whitespace-nowrap">
                    <Tombol kecil varian="hantu" ikon={<Users className="size-4" />} onClick={() => setPengguna(s)}>Pengguna</Tombol>
                    <Tombol kecil varian="hantu" ikon={<Pencil className="size-4" />} onClick={() => setEdit(s)} aria-label="Ubah" />
                    <TombolBuka kecil id={a.id} satkerId={s.id} disabled={!s.aktif}>Buka</TombolBuka>
                  </td>
                </tr>
              ))}
              {!daftar.length && <tr><td colSpan={6} className="px-4 py-12 text-center text-tinta-2">Belum ada satker.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      <JendelaSatker a={a} satker={edit} tutup={() => setEdit(null)} />
      <PanelPengguna a={a} satker={pengguna} tutup={() => setPengguna(null)} />
    </>
  );
}

function JendelaSatker({ a, satker, tutup }: { a: Aplikasi; satker: SatkerApp | 'baru' | null; tutup: () => void }) {
  const qc = useQueryClient(); const { beri } = useNotif();
  const baru = satker === 'baru';
  const pakaiBps = Boolean(a.info?.kolomSatker?.kodeBps); // Auto POK: kode SAKTI + kode BPS
  const [f, setF] = useState({ kode: '', kodeBps: '', nama: '' });
  useEffect(() => { if (satker) setF(baru ? { kode: '', kodeBps: '', nama: '' } : { kode: satker.kode, kodeBps: satker.kodeBps ?? '', nama: satker.nama }); }, [satker, baru]);
  const m = useMutation({
    mutationFn: () => {
      if (baru) return api(`/aplikasi/${a.id}/satker`, { body: pakaiBps ? f : { kode: f.kode, nama: f.nama } });
      const s = satker as SatkerApp; const ubah: Record<string, string> = {};
      if (f.nama !== s.nama) ubah.nama = f.nama;
      if (pakaiBps && f.kode !== s.kode) ubah.kode = f.kode;
      if (pakaiBps && f.kodeBps !== (s.kodeBps ?? '')) ubah.kodeBps = f.kodeBps;
      return api(`/aplikasi/${a.id}/satker/${s.id}`, { method: 'PATCH', body: ubah });
    },
    onSuccess: () => { beri(baru ? 'Satker dibuat.' : 'Satker diperbarui.'); qc.invalidateQueries({ queryKey: ['satker', a.id] }); qc.invalidateQueries({ queryKey: ['aplikasi'] }); tutup(); },
    onError: (e: Error) => beri(e.message, 'galat'),
  });
  const labelKode = a.info?.kolomSatker?.kode ?? 'Kode satker';
  return (
    <Jendela buka={!!satker} tutup={tutup} judul={baru ? `Tambah satker di ${a.nama}` : 'Ubah satker'} kaki={<><Tombol varian="kedua" onClick={tutup}>Batal</Tombol><Tombol memuat={m.isPending} disabled={f.nama.length < 3 || !f.kode} onClick={() => m.mutate()}>Simpan</Tombol></>}>
      <div className="space-y-4">
        <div className={cx('grid gap-3', pakaiBps && 'grid-cols-2')}>
          <Isian label={labelKode} value={f.kode} disabled={!baru && !pakaiBps} inputMode="numeric" onChange={(e) => setF({ ...f, kode: e.target.value.replace(/\D/g, '').slice(0, pakaiBps ? 6 : 4) })}
            bantuan={!baru && !pakaiBps ? 'Kode satker aplikasi ini tidak dapat diubah.' : undefined} />
          {pakaiBps && <Isian label={a.info?.kolomSatker?.kodeBps ?? 'Kode BPS'} value={f.kodeBps} inputMode="numeric" onChange={(e) => setF({ ...f, kodeBps: e.target.value.replace(/\D/g, '').slice(0, 4) })} />}
        </div>
        <Isian label="Nama satker" value={f.nama} onChange={(e) => setF({ ...f, nama: e.target.value })} maxLength={150} />
      </div>
    </Jendela>
  );
}

/* ---------- Panel pengguna satker ---------- */
function PanelPengguna({ a, satker, tutup }: { a: Aplikasi; satker: SatkerApp | null; tutup: () => void }) {
  const qc = useQueryClient(); const { beri, tanya } = useNotif();
  const peran = a.info?.peran ?? [];
  const q = useQuery({ queryKey: ['pengguna', a.id, satker?.id], enabled: !!satker, queryFn: () => api<PenggunaApp[]>(`/aplikasi/${a.id}/satker/${satker!.id}/pengguna`) });
  const [form, setForm] = useState(false);
  const [baru, setBaru] = useState({ nama: '', username: '', peran: 'admin' });
  const [kredensial, setKredensial] = useState<{ judul: string; nilai: string; ket: string } | null>(null);
  useEffect(() => { setForm(false); setBaru({ nama: '', username: '', peran: peran[0]?.kode ?? 'admin' }); }, [satker?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const segar = () => { qc.invalidateQueries({ queryKey: ['pengguna', a.id, satker?.id] }); qc.invalidateQueries({ queryKey: ['satker', a.id] }); };
  const tambah = useMutation({
    mutationFn: () => api<{ passwordSementara?: string; tautanUndangan?: string; berlakuJam?: number }>(`/aplikasi/${a.id}/satker/${satker!.id}/pengguna`, { body: baru }),
    onSuccess: (r) => {
      segar(); setForm(false);
      if (r.passwordSementara) setKredensial({ judul: 'Password sementara', nilai: r.passwordSementara, ket: `Berikan ke ${baru.nama} (username ${baru.username}) secara langsung. Wajib diganti saat login pertama.` });
      else if (r.tautanUndangan) setKredensial({ judul: 'Tautan undangan', nilai: r.tautanUndangan, ket: `Kirim tautan ini ke ${baru.nama}. Ia akan membuat kata sandinya sendiri. Berlaku ${r.berlakuJam ?? 72} jam.` });
      setBaru({ nama: '', username: '', peran: peran[0]?.kode ?? 'admin' });
    },
    onError: (e: Error) => beri(e.message, 'galat'),
  });
  const ubah = async (u: PenggunaApp, body: Record<string, unknown>, konfirmasi?: string) => {
    if (konfirmasi && !(await tanya({ judul: 'Konfirmasi', teks: konfirmasi }))) return;
    try {
      const r = await api<{ passwordSementara?: string | null }>(`/aplikasi/${a.id}/pengguna/${u.id}`, { method: 'PATCH', body: { satkerId: satker!.id, ...body } });
      if (r.passwordSementara) setKredensial({ judul: 'Password sementara baru', nilai: r.passwordSementara, ket: `Berikan ke ${u.nama} secara langsung. Semua sesinya sudah diakhiri.` }); else beri('Pengguna diperbarui.');
      segar();
    } catch (e) { beri((e as Error).message, 'galat'); }
  };
  const viaUndangan = a.info?.caraBuatPengguna === 'undangan';
  return (
    <AnimatePresence>
      {satker && (
        <motion.div className="fixed inset-0 z-40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-tinta/25" onClick={tutup} />
          <motion.aside initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', stiffness: 340, damping: 36 }}
            className="absolute inset-y-0 right-0 flex w-full max-w-xl flex-col bg-kartu shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-garis px-6 py-5">
              <div><div className="text-xs font-semibold text-tinta-2">{a.nama} · {satker.kode}</div><h2 className="mt-0.5 font-display text-xl font-semibold">{satker.nama}</h2></div>
              <button onClick={tutup} className="grid size-9 place-items-center rounded-full hover:bg-kertas-2" aria-label="Tutup"><X className="size-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-5">
              <AnimatePresence initial={false}>
                {form ? (
                  <motion.div key="f" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mb-5 overflow-hidden">
                    <div className="space-y-3 rounded-2xl border border-garis p-4">
                      <Isian label="Nama lengkap" value={baru.nama} onChange={(e) => setBaru({ ...baru, nama: e.target.value })} maxLength={100} autoFocus />
                      <Isian label={viaUndangan ? 'Username (opsional)' : 'Username'} value={baru.username} onChange={(e) => setBaru({ ...baru, username: e.target.value.toLowerCase() })} maxLength={30}
                        bantuan={viaUndangan ? 'Kosongkan bila username dipilih sendiri saat mendaftar.' : 'Huruf kecil, angka, titik, strip. Berlaku untuk semua satker.'} />
                      <Pilih label="Peran" nilai={baru.peran} ubah={(v) => setBaru({ ...baru, peran: v })} opsi={peran.map((p) => ({ nilai: p.kode, label: p.nama, keterangan: p.keterangan }))} />
                      <div className="flex justify-end gap-2 pt-1">
                        <Tombol kecil varian="kedua" onClick={() => setForm(false)}>Batal</Tombol>
                        <Tombol kecil memuat={tambah.isPending} disabled={baru.nama.length < 2 || (!viaUndangan && baru.username.length < 3)} onClick={() => tambah.mutate()}>{viaUndangan ? 'Buat undangan' : 'Buat akun'}</Tombol>
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div key="t" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mb-4">
                    <Tombol kecil ikon={<UserPlus className="size-4" />} onClick={() => setForm(true)}>Tambah pengguna</Tombol>
                  </motion.div>
                )}
              </AnimatePresence>
              {q.isLoading ? <Memuat /> : q.isError ? <p className="text-sm text-bata">{(q.error as Error).message}</p> : (
                <div className="space-y-2">
                  {(q.data ?? []).map((u, i) => (
                    <motion.div key={u.id} {...urut(i)} className={cx('rounded-2xl border border-garis p-3', u.undangan && 'border-dashed')}>
                      <div className="flex items-center gap-3">
                        <span className={cx('grid size-9 shrink-0 place-items-center rounded-full font-bold text-white', u.undangan ? 'bg-tinta-2/40' : 'bg-kuningan')}>{u.nama.slice(0, 1).toUpperCase()}</span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5"><span className="font-semibold">{u.nama}</span>
                            {u.undangan ? <Lencana>Undangan</Lencana> : !u.aktif ? <Lencana warna="merah">Nonaktif</Lencana> : u.terkunci ? <Lencana warna="emas">Terkunci</Lencana> : null}</div>
                          <div className="truncate text-xs text-tinta-2">{u.username}{u.loginTerakhir ? ` · masuk ${tanggal(u.loginTerakhir, true)}` : ''}{u.keterangan ? ` · ${u.keterangan}` : ''}</div>
                        </div>
                        {!u.undangan && <Pilih kecil className="w-[130px]" nilai={u.peran} ubah={(v) => ubah(u, { peran: v })} ariaLabel={`Peran ${u.nama}`} lebarMenu={240}
                          opsi={peran.map((p) => ({ nilai: p.kode, label: p.nama, keterangan: p.keterangan }))} />}
                      </div>
                      {!u.undangan && (
                        <div className="mt-2 flex flex-wrap justify-end gap-1">
                          {u.terkunci && <Tombol kecil varian="hantu" ikon={<Unlock className="size-3.5" />} onClick={() => ubah(u, { bukaKunci: true })}>Buka kunci</Tombol>}
                          <Tombol kecil varian="hantu" ikon={<KeyRound className="size-3.5" />} onClick={() => ubah(u, { resetPassword: true }, `Atur ulang password ${u.nama}? Password sementara baru dibuat dan semua sesinya diakhiri.`)}>Reset password</Tombol>
                          <Tombol kecil varian="hantu" onClick={() => ubah(u, { aktif: !u.aktif }, `${u.aktif ? 'Nonaktifkan' : 'Aktifkan'} akun ${u.nama}?`)}>{u.aktif ? 'Nonaktifkan' : 'Aktifkan'}</Tombol>
                        </div>
                      )}
                    </motion.div>
                  ))}
                  {!q.data?.length && <p className="py-8 text-center text-sm text-tinta-2">Belum ada pengguna di satker ini.</p>}
                </div>
              )}
            </div>
          </motion.aside>
          <Jendela buka={!!kredensial} tutup={() => setKredensial(null)} judul={kredensial?.judul} kaki={<Tombol onClick={() => setKredensial(null)}>Sudah saya catat</Tombol>}>
            <p className="text-sm text-tinta-2">{kredensial?.ket} Hanya ditampilkan sekali.</p>
            <div className="mt-4 flex items-center gap-2 rounded-2xl bg-hutan p-4 text-kertas">
              <code className="flex-1 text-base font-bold break-all">{kredensial?.nilai}</code>
              <Tombol kecil varian="emas" ikon={<Copy className="size-3.5" />} onClick={() => { navigator.clipboard?.writeText(kredensial!.nilai); beri('Disalin.'); }}>Salin</Tombol>
            </div>
          </Jendela>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------- Tab riwayat ---------- */
function TabRiwayat({ a }: { a: Aplikasi }) {
  const [satker, setSatker] = useState<number>(0);
  const s = useQuery({ queryKey: ['satker', a.id], queryFn: () => api<SatkerApp[]>(`/aplikasi/${a.id}/satker`) });
  const q = useQuery({ queryKey: ['riwayat-app', a.id, satker], queryFn: () => api<any[]>(`/aplikasi/${a.id}/riwayat${satker ? `?satker=${satker}` : ''}`) });
  return (
    <>
      <div className="mb-3 w-full sm:w-80">
        <Pilih nilai={satker} ubah={setSatker} ariaLabel="Pilih satker" opsi={[{ nilai: 0, label: 'Semua satker' }, ...(s.data ?? []).map((x) => ({ nilai: x.id, label: x.nama, keterangan: x.kode }))]} />
      </div>
      <Kartu className="overflow-x-auto">
        {q.isLoading ? <Memuat /> : (
          <table className="w-full min-w-[720px] text-[13px]">
            <thead><tr className="border-b border-garis text-left text-xs text-tinta-2"><th className="px-4 py-3">Waktu</th><th className="px-4 py-3">Pengguna</th><th className="px-4 py-3">Aksi</th><th className="px-4 py-3">Satker</th></tr></thead>
            <tbody>{(q.data ?? []).map((r, i) => (
              <tr key={`${r.id}-${i}`} className="border-b border-garis/60">
                <td className="px-4 py-2.5 whitespace-nowrap text-tinta-2">{tanggal(r.waktu, true)}</td>
                <td className="px-4 py-2.5 font-semibold">{r.username ?? '-'}</td>
                <td className="px-4 py-2.5">{String(r.aksi).replace(/_/g, ' ')}{r.objek && <span className="text-tinta-2"> · {String(r.objek).slice(0, 80)}</span>}</td>
                <td className="px-4 py-2.5 text-tinta-2">{r.satkerKode ?? '—'}</td>
              </tr>
            ))}{!q.data?.length && <tr><td colSpan={4} className="px-4 py-10 text-center text-tinta-2">Belum ada riwayat.</td></tr>}</tbody>
          </table>
        )}
      </Kartu>
    </>
  );
}

/* ---------- Tab sambungan ---------- */
function TabSambungan({ a }: { a: Aplikasi }) {
  const qc = useQueryClient(); const { beri, tanya } = useNotif(); const nav = useNavigate();
  const [f, setF] = useState({ nama: a.nama, url: a.url, rahasia: '', warna: a.warna });
  useEffect(() => { setF({ nama: a.nama, url: a.url, rahasia: '', warna: a.warna }); }, [a]);
  const simpan = useMutation({
    mutationFn: (body: Record<string, unknown>) => api(`/aplikasi/${a.id}`, { method: 'PATCH', body }),
    onSuccess: () => { beri('Sambungan diperbarui.'); qc.invalidateQueries({ queryKey: ['aplikasi'] }); setF((x) => ({ ...x, rahasia: '' })); },
    onError: (e: Error) => beri(e.message, 'galat'),
  });
  const hapus = async () => {
    if (!(await tanya({ judul: `Putuskan ${a.nama}?`, bahaya: true, ya: 'Putuskan', teks: 'Sambungan dihapus dari Master Admin. Aplikasinya sendiri dan datanya tidak terpengaruh. Anda bisa menyambungkan lagi kapan saja.' }))) return;
    try { await api(`/aplikasi/${a.id}`, { method: 'DELETE' }); beri('Sambungan dihapus.'); qc.invalidateQueries({ queryKey: ['aplikasi'] }); nav('/aplikasi'); } catch (e) { beri((e as Error).message, 'galat'); }
  };
  const ubahan: Record<string, unknown> = {};
  if (f.nama !== a.nama) ubahan.nama = f.nama;
  if (f.url !== a.url) ubahan.url = f.url;
  if (f.warna !== a.warna) ubahan.warna = f.warna;
  if (f.rahasia) ubahan.rahasia = f.rahasia;
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
      <Kartu className="space-y-4 p-6">
        <Isian label="Nama aplikasi" value={f.nama} onChange={(e) => setF({ ...f, nama: e.target.value })} maxLength={60} />
        <Isian label="Alamat aplikasi" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} maxLength={200} />
        <Isian label="Ganti rahasia sambungan" sandi value={f.rahasia} onChange={(e) => setF({ ...f, rahasia: e.target.value })} maxLength={256}
          bantuan={`Rahasia saat ini berakhiran sidik ${a.sidik}. Isi hanya bila MASTER_API_SECRET di aplikasi diganti.`} />
        <PilihWarna nilai={f.warna} ubah={(w) => setF({ ...f, warna: w })} />
        <Tombol memuat={simpan.isPending} disabled={!Object.keys(ubahan).length} onClick={() => simpan.mutate(ubahan)}>Simpan perubahan</Tombol>
      </Kartu>
      <div className="space-y-4">
        <Kartu className="flex items-center justify-between gap-3 p-5">
          <span><span className="block text-sm font-semibold">Sambungan aktif</span><span className="text-xs text-tinta-2">Matikan sementara bila aplikasi sedang dirawat.</span></span>
          <Sakelar nilai={a.aktif} ubah={(v) => simpan.mutate({ aktif: v })} ariaLabel="Sambungan aktif" />
        </Kartu>
        <Kartu className="p-5 text-sm">
          <div className="mb-2 flex items-center gap-2 font-semibold"><Building2 className="size-4 text-hutan" />Info aplikasi</div>
          <dl className="space-y-1 text-tinta-2"><div>Kode: <b className="text-tinta">{a.info?.aplikasi ?? '-'}</b></div><div>Protokol: <b className="text-tinta">{a.info?.protokol ?? '-'}</b></div>
            <div>Peran: <b className="text-tinta">{a.info?.peran.map((p) => p.nama).join(', ') ?? '-'}</b></div></dl>
        </Kartu>
        <Tombol varian="hantu" ikon={<Trash2 className="size-4" />} onClick={hapus} className="w-full text-bata hover:bg-bata-muda hover:text-bata">Putuskan sambungan</Tombol>
      </div>
    </div>
  );
}
