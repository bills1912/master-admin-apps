import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Building2, CheckCircle2, Copy, ExternalLink, KeyRound, Link2, Pencil, Plus, RefreshCw, Search, Trash2, Unlock, UserPlus, Users, X, XCircle } from 'lucide-react';
import { api, pakaiSatker, type Aplikasi, type SatkerApp } from '../lib/api';
import { tanggal } from '../lib/format';
import { Isian, Jendela, Judul, Kartu, Kosong, Lencana, Memuat, Tombol, cx, urut, useNotif } from '../components/ui';
import { Pilih, Sakelar } from '../components/Masukan';
import { LogoAplikasi } from '../components/LogoAplikasi';
import { ChipVersiAplikasi } from '../components/ChipVersi';

/**
 * Login sekali klik ke SATU akun nyata di aplikasi (tab baru).
 * Tanpa penggunaId, aplikasi memilih admin aktif pertama di satker itu.
 */
export async function bukaAplikasi(id: number, satkerId: number | null, penggunaId: number | string | null = null) {
  const tab = window.open('', '_blank'); // dibuka langsung saat klik agar tidak diblokir browser
  try {
    const r = await api<{ url: string; akun?: { username: string; nama: string } | null }>(`/aplikasi/${id}/sso`, { body: { satkerId, penggunaId } });
    if (tab) { tab.opener = null; tab.location.href = r.url; } else window.location.href = r.url;
    return r;
  } catch (e) { tab?.close(); throw e; }
}

export { DetailAplikasi } from './AplikasiDetail';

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
                <LogoAplikasi a={a} ukuran={48} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="font-display text-lg font-semibold">{a.nama}</span><ChipVersiAplikasi a={a} />
                    {!a.aktif ? <Lencana>Nonaktif</Lencana> : a.status === 'ok' ? <Lencana warna="hijau">Normal</Lencana> : a.status === 'galat' ? <Lencana warna="merah">Bermasalah</Lencana> : null}</div>
                  <div className="truncate text-sm text-tinta-2">{a.info?.keterangan ?? a.url}</div>
                </div>
                <div className="hidden text-right text-sm sm:block">{pakaiSatker(a) && <><b>{a.info?.jumlahSatker ?? 0}</b> satker · </>}<b>{a.info?.jumlahPengguna ?? 0}</b> pengguna</div>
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

export function PilihWarna({ nilai, ubah }: { nilai: string; ubah: (w: string) => void }) {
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
                  <LogoAplikasi a={a} ukuran={22} /><span className="flex-1 font-semibold">{a.nama}</span>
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

/* ===================== Ubah / tambah satker ===================== */
export function JendelaSatker({ a, satker, tutup }: { a: Aplikasi; satker: SatkerApp | 'baru' | null; tutup: () => void }) {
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
