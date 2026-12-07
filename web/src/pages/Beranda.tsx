import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { Activity, AlertTriangle, ArrowRight, Building2, CheckCircle2, ExternalLink, Loader2, Plus, RefreshCw, Monitor, Smartphone, Users } from 'lucide-react';
import { api, pakaiSatker, type Aplikasi } from '../lib/api';
import { useSesi } from '../lib/sesi';
import { tanggal } from '../lib/format';
import { Hitung, Judul, Kartu, Kosong, Lencana, Tombol, cx, urut, useNotif } from '../components/ui';
import { JendelaTambahAplikasi, JendelaSatkerSerentak, bukaAplikasi } from './Aplikasi';
import { JendelaBukaSatker } from './AplikasiDetail';
import { LogoAplikasi } from '../components/LogoAplikasi';
import { ChipVersiAplikasi } from '../components/ChipVersi';

const salam = () => { const h = Number(new Date().toLocaleString('en-US', { hour: 'numeric', hour12: false, timeZone: 'Asia/Jakarta' })); return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam'; };

export default function Beranda() {
  const { user } = useSesi();
  const qc = useQueryClient();
  const { beri } = useNotif();
  const nav = useNavigate();
  const [tambah, setTambah] = useState(false);
  const [serentak, setSerentak] = useState(false);
  const q = useQuery({ queryKey: ['aplikasi'], queryFn: () => api<Aplikasi[]>('/aplikasi') });
  const cekSemua = useMutation({
    mutationFn: () => api<Aplikasi[]>('/aplikasi/cek-semua', { method: 'POST' }),
    onSuccess: (d) => qc.setQueryData(['aplikasi'], d),
    onError: (e: Error) => beri(e.message, 'galat'),
  });
  // periksa status semua aplikasi setiap kali Beranda dibuka
  useEffect(() => { if (q.data?.length) cekSemua.mutate(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [q.data?.length]);

  const daftar = q.data ?? [];
  const ok = daftar.filter((a) => a.status === 'ok').length;
  const totalSatker = daftar.reduce((p, a) => p + (a.info?.jumlahSatker ?? 0), 0);
  const totalPengguna = daftar.reduce((p, a) => p + (a.info?.jumlahPengguna ?? 0), 0);

  return (
    <>
      <Judul judul={`${salam()}, ${user!.nama.split(' ')[0]}`} sub="Ringkasan seluruh aplikasi yang Anda kendalikan."
        aksi={<>
          {daftar.length > 0 && <Tombol varian="kedua" ikon={<RefreshCw className={cx('size-4', cekSemua.isPending && 'animate-spin')} />} onClick={() => cekSemua.mutate()} disabled={cekSemua.isPending}>Periksa status</Tombol>}
          {daftar.length > 0 && <Tombol varian="kedua" ikon={<Building2 className="size-4" />} onClick={() => setSerentak(true)}>Satker serentak</Tombol>}
          <Tombol ikon={<Plus className="size-4" />} onClick={() => setTambah(true)}>Sambungkan aplikasi</Tombol>
        </>} />

      {!user!.totpAktif && (
        <motion.div {...urut(0)}>
          <Link to="/akun" className="mb-5 flex items-center gap-3 rounded-2xl border border-kuningan/40 bg-kuningan-muda/60 px-4 py-3 text-sm transition hover:bg-kuningan-muda">
            <AlertTriangle className="size-4 text-kuningan" /><span className="flex-1">Aktifkan <b>verifikasi 2 langkah</b> — akun ini memegang kendali semua aplikasi.</span><ArrowRight className="size-4" />
          </Link>
        </motion.div>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {[
          ['Aplikasi terhubung', daftar.length, `${ok} berjalan normal`, CheckCircle2],
          ['Total satker', totalSatker, 'di semua aplikasi', Building2],
          ['Total pengguna', totalPengguna, 'akun aktif di semua aplikasi', Users],
        ].map(([j, n, k, I]: any, i) => (
          <motion.div key={j} {...urut(i + 1)}>
            <Kartu className={cx('p-5', i === 0 && 'bg-hutan text-kertas')}>
              <div className="flex items-start justify-between">
                <div>
                  <div className={cx('text-xs font-semibold', i === 0 ? 'text-kertas/70' : 'text-tinta-2')}>{j}</div>
                  <div className="mt-2 font-display text-[34px] leading-none font-semibold"><Hitung nilai={n} /></div>
                  <div className={cx('mt-2 text-xs', i === 0 ? 'text-kertas/70' : 'text-tinta-2')}>{k}</div>
                </div>
                <span className={cx('grid size-10 place-items-center rounded-xl', i === 0 ? 'bg-kertas/10' : 'bg-hutan-muda text-hutan')}><I className="size-5" /></span>
              </div>
            </Kartu>
          </motion.div>
        ))}
      </div>

      {!q.isLoading && daftar.length === 0 ? (
        <Kartu><Kosong ikon={<Plus className="size-8" />} judul="Belum ada aplikasi yang disambungkan"
          teks="Sambungkan Auto POK, Seemitra Lite, atau aplikasi Anda yang lain. Anda cukup memasukkan alamat aplikasi dan rahasia sambungan (MASTER_API_SECRET)."
          aksi={<Tombol ikon={<Plus className="size-4" />} onClick={() => setTambah(true)}>Sambungkan aplikasi</Tombol>} /></Kartu>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {daftar.map((a, i) => (
            <motion.div key={a.id} {...urut(i + 4)}>
              <KartuAplikasi a={a} memeriksa={cekSemua.isPending} buka={() => nav(`/aplikasi/${a.id}`)} />
            </motion.div>
          ))}
        </div>
      )}
      <JendelaTambahAplikasi buka={tambah} tutup={() => setTambah(false)} selesai={(a) => { setTambah(false); qc.invalidateQueries({ queryKey: ['aplikasi'] }); nav(`/aplikasi/${a.id}`); }} />
      <JendelaSatkerSerentak buka={serentak} tutup={() => setSerentak(false)} aplikasi={daftar.filter((a) => a.aktif && a.status === 'ok' && pakaiSatker(a))} />
    </>
  );
}

function KartuAplikasi({ a, memeriksa, buka }: { a: Aplikasi; memeriksa: boolean; buka: () => void }) {
  const { beri } = useNotif();
  const [membuka, setMembuka] = useState(false);
  const [pilihSatker, setPilihSatker] = useState(false);
  const multi = pakaiSatker(a);
  return (
    <Kartu className="group relative overflow-hidden p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="absolute inset-x-0 top-0 h-1.5" style={{ background: a.warna }} />
      <div className="flex items-start gap-3">
        <LogoAplikasi a={a} ukuran={44} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 title={a.nama} className="line-clamp-2 min-w-0 font-display text-lg leading-snug font-semibold">{a.nama}</h3>
            <ChipVersiAplikasi a={a} />
            {a.info?.jenis === 'seluler' && <Lencana warna="biru"><Smartphone className="mr-1 inline size-3" />Seluler</Lencana>}{a.info?.jenis === 'desktop' && <Lencana warna="biru"><Monitor className="mr-1 inline size-3" />Desktop</Lencana>}
            {!a.aktif ? <Lencana>Nonaktif</Lencana> : memeriksa ? <Loader2 className="size-3.5 animate-spin text-tinta-2" /> : a.status === 'ok' ? <Lencana warna="hijau">Normal</Lencana> : a.status === 'galat' ? <Lencana warna="merah">Bermasalah</Lencana> : <Lencana>Belum dicek</Lencana>}
          </div>
          <div className="truncate text-xs text-tinta-2">{a.url.replace(/^https?:\/\//, '')}</div>
        </div>
      </div>
      {a.status === 'galat' && a.pesanStatus && <p className="mt-3 rounded-xl bg-bata-muda px-3 py-2 text-xs text-bata">{a.pesanStatus}</p>}
      <div className="mt-4 grid grid-cols-2 gap-2">
        {multi ? <div className="rounded-xl bg-kertas-2/70 p-3"><div className="text-[11px] text-tinta-2">Satker</div><div className="font-display text-xl font-semibold"><Hitung nilai={a.info?.jumlahSatker ?? 0} /></div></div>
          : <div className="rounded-xl bg-kertas-2/70 p-3"><div className="text-[11px] text-tinta-2">Peran</div><div className="font-display text-xl font-semibold"><Hitung nilai={a.info?.peran?.length ?? 0} /></div></div>}
        <div className="rounded-xl bg-kertas-2/70 p-3"><div className="text-[11px] text-tinta-2">Pengguna</div><div className="font-display text-xl font-semibold"><Hitung nilai={a.info?.jumlahPengguna ?? 0} /></div></div>
      </div>
      <div className="mt-3 text-[11px] text-tinta-2">Aktivitas terakhir: {tanggal(a.info?.aktivitasTerakhir ?? null, true)}</div>
      <div className="mt-4 flex gap-2">
        <Tombol kecil varian="kedua" className="flex-1" onClick={buka}>Kelola</Tombol>
        {a.info?.jenis === 'seluler' || a.info?.jenis === 'desktop' ? <Tombol kecil className="flex-1" ikon={<Activity className="size-3.5" />} onClick={() => { sessionStorage.setItem('ma-tab-awal', 'pantauan'); buka(); }}>Pantauan</Tombol> :
        <Tombol kecil className="flex-1" memuat={membuka} disabled={!a.aktif || a.status !== 'ok'} ikon={<ExternalLink className="size-3.5" />}
          onClick={async () => { if (multi) { setPilihSatker(true); return; } setMembuka(true); try { await bukaAplikasi(a.id, null); } catch (e) { beri((e as Error).message, 'galat'); } finally { setMembuka(false); } }}>Buka</Tombol>}
      </div>
      <JendelaBukaSatker a={pilihSatker ? a : null} tutup={() => setPilihSatker(false)} />
    </Kartu>
  );
}
