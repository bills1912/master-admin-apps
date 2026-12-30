import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, Reorder, motion, useDragControls } from 'motion/react';
import {
  Activity, AlertTriangle, CalendarCheck, ClipboardCheck, ArrowLeft, Building2, CheckCircle2, ChevronDown, CloudDownload, Copy, ExternalLink, Gauge, History, KeyRound, Link2, LogIn, LogOut, Monitor, MonitorSmartphone,
  ReceiptText, Banknote, Pencil, Plug, Plus, RefreshCw, Search, Settings2, ShieldCheck, Smartphone, TicketPercent, ToggleRight, Trash2, Unlock, UserPlus, Users, X, XCircle, Zap,
  ArrowDown, ArrowUp, GripVertical, Minus,
} from 'lucide-react';
import {
  api, pakaiSatker, punya, type Aplikasi, type Angka, type FiturApp, type IsianPengaturan, type KendaliFitur, type PengecualianFitur, type KunciApp, type LogMasukApp, type PantauanApp, type PenggunaApp, type SatkerApp, type SesiApp, type SkemaPengaturan,
} from '../lib/api';
import { tanggal } from '../lib/format';
import { Isian, Jendela, Judul, Kartu, Kosong, Lencana, Memuat, Tombol, cx, urut, useNotif } from '../components/ui';
import { Pilih, Sakelar } from '../components/Masukan';
import { JendelaSatker, PilihWarna, bukaAplikasi } from './Aplikasi';
import { LogoAplikasi } from '../components/LogoAplikasi';
import { ChipVersiAplikasi } from '../components/ChipVersi';
import { TabPesanan, usePesanan } from './Pesanan';
import { TabKodePromo, useKodePromo } from './KodePromo';
import { TabReferral } from './Referral';
import { TabUjiBeban } from './UjiBeban';
import { TabIntegrasiFasih } from './IntegrasiFasih';
import { TabRekapPresensi } from './RekapPresensi';
import { TabAbsensiManual } from './AbsensiManual';
import { PetaTitik } from '../components/PetaTitik';

type Tab = 'ringkasan' | 'pantauan' | 'satker' | 'pengguna' | 'rekap' | 'manual' | 'sesi' | 'masuk' | 'riwayat' | 'fitur' | 'pesanan' | 'referral' | 'promo' | 'beban' | 'pengaturan' | 'integrasi' | 'fasih' | 'kunci' | 'sambungan';
const TAB_INFO: Record<Tab, { label: string; ikon: ReactNode }> = {
  ringkasan: { label: 'Ringkasan', ikon: <Gauge className="size-4" /> },
  pantauan: { label: 'Pantauan', ikon: <Activity className="size-4" /> },
  satker: { label: 'Satker & pengguna', ikon: <Building2 className="size-4" /> },
  pengguna: { label: 'Pengguna', ikon: <Users className="size-4" /> },
  rekap: { label: 'Rekap presensi', ikon: <CalendarCheck className="size-4" /> },
  manual: { label: 'Absensi manual', ikon: <ClipboardCheck className="size-4" /> },
  sesi: { label: 'Sesi aktif', ikon: <MonitorSmartphone className="size-4" /> },
  masuk: { label: 'Catatan masuk', ikon: <LogIn className="size-4" /> },
  riwayat: { label: 'Riwayat', ikon: <History className="size-4" /> },
  fitur: { label: 'Kendali fitur', ikon: <ToggleRight className="size-4" /> },
  pesanan: { label: 'Pesanan', ikon: <ReceiptText className="size-4" /> },
  referral: { label: 'Referral', ikon: <Banknote className="size-4" /> },
  promo: { label: 'Kode promo', ikon: <TicketPercent className="size-4" /> },
  beban: { label: 'Uji beban', ikon: <Zap className="size-4" /> },
  pengaturan: { label: 'Pengaturan', ikon: <Settings2 className="size-4" /> },
  integrasi: { label: 'Integrasi Auto POK', ikon: <Plug className="size-4" /> },
  fasih: { label: 'Fasih SM', ikon: <CloudDownload className="size-4" /> },
  kunci: { label: 'Kunci integrasi', ikon: <KeyRound className="size-4" /> },
  sambungan: { label: 'Sambungan', ikon: <Link2 className="size-4" /> },
};

function perangkat(ua?: string | null) {
  const u = ua ?? '';
  if (!u) return '—';
  if (/^Aplikasi seluler/.test(u)) return u.split(' · ')[0];
  if (/^Dart\//.test(u)) return 'Aplikasi seluler';
  if (!/Mozilla|Opera/.test(u)) return u.slice(0, 40);
  const b = /Edg\//.test(u) ? 'Edge' : /OPR\//.test(u) ? 'Opera' : /Firefox\//.test(u) ? 'Firefox' : /Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : 'Peramban';
  const os = /Android/.test(u) ? 'Android' : /iPhone|iPad/.test(u) ? 'iPhone/iPad' : /Windows/.test(u) ? 'Windows' : /Mac OS X/.test(u) ? 'Mac' : /Linux/.test(u) ? 'Linux' : '';
  return os ? `${b} · ${os}` : b;
}

export function DetailAplikasi() {
  const { id } = useParams();
  const qc = useQueryClient();
  const { beri } = useNotif();
  const daftar = useQuery({ queryKey: ['aplikasi'], queryFn: () => api<Aplikasi[]>('/aplikasi') });
  const a = daftar.data?.find((x) => x.id === Number(id));
  const [tab, setTab] = useState<Tab>(() => { const t = sessionStorage.getItem('ma-tab-awal'); sessionStorage.removeItem('ma-tab-awal'); return (t as Tab) || 'ringkasan'; });
  const cek = useMutation({ mutationFn: () => api<{ ok: boolean; pesan?: string }>(`/aplikasi/${id}/cek`, { method: 'POST' }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ['aplikasi'] }); beri(r.ok ? 'Sambungan normal.' : r.pesan ?? 'Gagal', r.ok ? 'ok' : 'galat'); } });

  const tabs = useMemo<Tab[]>(() => {
    if (!a) return [];
    const t: Tab[] = ['ringkasan', ...(punya(a, 'pantauan') ? ['pantauan' as Tab] : []), pakaiSatker(a) ? 'satker' : 'pengguna'];
    if (punya(a, 'pesanan')) t.push('pesanan');
    if (punya(a, 'kode-promo')) t.push('referral');
    if (punya(a, 'rekap-presensi')) t.push('rekap');
    if (punya(a, 'absensi-manual')) t.push('manual');
    if (punya(a, 'sesi')) t.push('sesi');
    if (punya(a, 'log-masuk')) t.push('masuk');
    if (punya(a, 'riwayat')) t.push('riwayat');
    if (punya(a, 'kendali-fitur')) t.push('fitur');
    if (punya(a, 'kode-promo')) t.push('promo');
    if (a.info?.aplikasi === 'tempa') t.push('beban');
    if (punya(a, 'pengaturan')) t.push('pengaturan');
    if (punya(a, 'integrasi-pok')) t.push('integrasi');
    if (punya(a, 'integrasi-fasih')) t.push('fasih');
    if (punya(a, 'kunci-integrasi')) t.push('kunci');
    t.push('sambungan');
    return t;
  }, [a]);
  const pesanan = usePesanan(a).data?.perlu ?? 0, kode = useKodePromo(a).data, cash = (kode?.hadiah.filter((x) => x.status === 'menunggu').length ?? 0) + (kode?.mendatang?.length ?? 0);
  const lencana: Partial<Record<Tab, [number, string]>> = { pesanan: [pesanan, 'perlu disetujui'], referral: [cash, 'perlu ditransfer'] };
  useEffect(() => { if (tabs.length && !tabs.includes(tab)) setTab(tabs[0]); }, [tabs, tab]);

  if (daftar.isLoading) return <Memuat />;
  if (!a) return <Kartu className="p-8 text-center text-tinta-2">Aplikasi tidak ditemukan. <Link to="/aplikasi" className="text-hutan underline">Kembali</Link></Kartu>;
  const siap = a.aktif && a.status === 'ok';
  return (
    <>
      <Link to="/aplikasi" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-tinta-2 hover:text-hutan"><ArrowLeft className="size-4" />Aplikasi</Link>
      <Judul judul={<span className="flex flex-wrap items-center gap-3"><LogoAplikasi a={a} ukuran={40} />{a.nama}<ChipVersiAplikasi a={a} className="text-[12px]" />{a.info?.jenis === 'seluler' && <Lencana warna="biru"><Smartphone className="mr-1 inline size-3" />Seluler</Lencana>}{a.info?.jenis === 'desktop' && <Lencana warna="biru"><Monitor className="mr-1 inline size-3" />Desktop</Lencana>}</span>}
        sub={<span className="flex flex-wrap items-center gap-x-2 gap-y-1">{a.status === 'ok' ? <Lencana warna="hijau">Normal</Lencana> : a.status === 'galat' ? <Lencana warna="merah">Bermasalah</Lencana> : <Lencana>Belum dicek</Lencana>}
          <a href={a.url} target="_blank" rel="noreferrer noopener" className="break-all hover:underline">{a.url.replace(/^https?:\/\//, '')}</a><span className="hidden sm:inline">· dicek {tanggal(a.dicekPada, true)}</span></span>}
        aksi={<>
          <Tombol varian="kedua" ikon={<RefreshCw className={cx('size-4', cek.isPending && 'animate-spin')} />} onClick={() => cek.mutate()} disabled={cek.isPending}>Periksa</Tombol>
          {!pakaiSatker(a) && (a.info?.jenis ?? 'web') === 'web' && <TombolBuka a={a} disabled={!siap}>Buka</TombolBuka>}
        </>} />
      {a.status === 'galat' && <div className="mb-5 rounded-2xl bg-bata-muda px-4 py-3 text-sm text-bata">{a.pesanStatus}</div>}

      <div className="-mx-4 mb-5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" style={{ scrollbarWidth: 'none' }}>
        <div className="flex w-max gap-1 rounded-2xl border border-garis bg-white p-1 text-sm font-semibold">
          {tabs.map((k) => (
            <button key={k} onClick={(e) => { setTab(k); e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }); }} className="relative flex items-center gap-1.5 rounded-xl px-3.5 py-2 whitespace-nowrap">
              {tab === k && <motion.span layoutId="tab-aplikasi" className="absolute inset-0 rounded-xl bg-hutan" transition={{ type: 'spring', stiffness: 450, damping: 34 }} />}
              <span className={cx('relative flex items-center gap-1.5', tab === k ? 'text-kertas' : 'text-tinta-2')}>{TAB_INFO[k].ikon}{k === 'pengguna' && a.info?.istilah?.pengguna ? a.info.istilah.pengguna : k === 'pengguna' && a.info?.jenis === 'desktop' ? 'Laptop terpasang' : k === 'masuk' && a.info?.jenis === 'desktop' ? 'Login KipApp' : TAB_INFO[k].label}{(lencana[k]?.[0] ?? 0) > 0 && <span className="angka grid h-5 min-w-5 place-items-center rounded-full bg-kuningan px-1.5 text-[11px] text-white" aria-label={lencana[k]!.join(' ')}>{lencana[k]![0]}</span>}</span>
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.16 }}>
          {tab !== 'sambungan' && !siap ? <Kartu className="p-8 text-center text-sm text-tinta-2">Sambungan sedang bermasalah atau nonaktif. Periksa tab Sambungan.</Kartu> : <>
            {tab === 'ringkasan' && <TabRingkasan a={a} pindah={setTab} />}
            {tab === 'pantauan' && <TabPantauan a={a} />}
            {tab === 'satker' && <TabSatker a={a} />}
            {tab === 'pengguna' && <Kartu className="p-4 sm:p-6"><IsiPengguna a={a} satker={null} /></Kartu>}
            {tab === 'rekap' && <TabRekapPresensi a={a} />}
            {tab === 'manual' && <TabAbsensiManual a={a} />}
            {tab === 'sesi' && <TabSesi a={a} />}
            {tab === 'masuk' && <TabLogMasuk a={a} />}
            {tab === 'riwayat' && <TabRiwayat a={a} />}
            {tab === 'fitur' && <TabFitur a={a} />}
            {tab === 'pesanan' && <TabPesanan a={a} />}
            {tab === 'referral' && <TabReferral a={a} />}
            {tab === 'promo' && <TabKodePromo a={a} />}
            {tab === 'beban' && <TabUjiBeban a={a} />}
            {tab === 'pengaturan' && <TabPengaturan a={a} />}
            {tab === 'integrasi' && <TabIntegrasiPok a={a} />}
            {tab === 'fasih' && <TabIntegrasiFasih a={a} />}
            {tab === 'kunci' && <TabKunci a={a} />}
          </>}
          {tab === 'sambungan' && <TabSambungan a={a} />}
        </motion.div>
      </AnimatePresence>
    </>
  );
}

export function TombolBuka({ a, satkerId = null, penggunaId = null, disabled, children, kecil, varian }:
  { a: Aplikasi; satkerId?: number | null; penggunaId?: number | string | null; disabled?: boolean; children: ReactNode; kecil?: boolean; varian?: 'utama' | 'kedua' | 'hantu' }) {
  const { beri } = useNotif();
  const [p, setP] = useState(false);
  return <Tombol kecil={kecil} varian={varian ?? (kecil ? 'hantu' : 'utama')} memuat={p} disabled={disabled} ikon={<ExternalLink className="size-4" />}
    onClick={async () => {
      setP(true);
      try { const r = await bukaAplikasi(a.id, satkerId, penggunaId); if (r?.akun) beri(`${a.nama} dibuka sebagai ${r.akun.nama} (${r.akun.username}).`); }
      catch (e) { beri((e as Error).message, 'galat'); } finally { setP(false); }
    }}>{children}</Tombol>;
}

function DaftarResponsif<T>({ baris, kunci, kolom, kosong = 'Belum ada data.', aksi }: {
  baris: T[]; kunci: (t: T) => string | number; kosong?: string;
  kolom: { judul: string; isi: (t: T) => ReactNode; kelas?: string; utama?: boolean }[]; aksi?: (t: T) => ReactNode;
}) {
  if (!baris.length) return <Kartu className="px-4 py-12 text-center text-sm text-tinta-2">{kosong}</Kartu>;
  return (
    <>
      <Kartu className="hidden overflow-x-auto md:block">
        <table className="w-full text-[13px]">
          <thead><tr className="border-b border-garis bg-kertas-2/50 text-left text-[11px] font-bold tracking-wide text-tinta-2 uppercase">
            {kolom.map((k) => <th key={k.judul} className="px-4 py-3">{k.judul}</th>)}{aksi && <th className="px-4 py-3" />}
          </tr></thead>
          <tbody>{baris.map((b, i) => (
            <tr key={kunci(b)} style={{ animationDelay: `${Math.min(i, 20) * 15}ms` }} className="animate-masuk border-b border-garis/60 last:border-0">
              {kolom.map((k) => <td key={k.judul} className={cx('px-4 py-2.5 align-top', k.kelas)}>{k.isi(b)}</td>)}
              {aksi && <td className="px-4 py-2 text-right whitespace-nowrap">{aksi(b)}</td>}
            </tr>
          ))}</tbody>
        </table>
      </Kartu>
      <div className="space-y-2 md:hidden">
        {baris.map((b, i) => {
          const utama = kolom.find((k) => k.utama) ?? kolom[0];
          return (
            <motion.div key={kunci(b)} {...urut(i)}>
              <Kartu className="p-3.5 text-[13px]">
                <div className="font-semibold">{utama.isi(b)}</div>
                <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                  {kolom.filter((k) => k !== utama).map((k) => <div key={k.judul} className="contents"><dt className="text-tinta-2">{k.judul}</dt><dd className="min-w-0 break-words">{k.isi(b)}</dd></div>)}
                </dl>
                {aksi && <div className="mt-2.5 flex flex-wrap justify-end gap-1 border-t border-garis/60 pt-2">{aksi(b)}</div>}
              </Kartu>
            </motion.div>
          );
        })}
      </div>
    </>
  );
}

function KartuAngka({ label, nilai, peringatan, i = 0 }: { label: string; nilai: ReactNode; peringatan?: boolean; i?: number }) {
  return (
    <motion.div {...urut(i)} className={cx('rounded-2xl border p-4', peringatan ? 'border-kuningan/40 bg-kuningan-muda/60' : 'border-garis bg-kartu')}>
      <div className="flex items-center gap-1.5 text-[12px] text-tinta-2">{peringatan && <AlertTriangle className="size-3.5 text-kuningan" />}{label}</div>
      <div className="mt-1 font-display text-2xl font-semibold angka">{nilai}</div>
    </motion.div>
  );
}

function PilihSatkerFilter({ a, nilai, ubah }: { a: Aplikasi; nilai: number; ubah: (n: number) => void }) {
  const s = useQuery({ queryKey: ['satker', a.id], enabled: pakaiSatker(a), queryFn: () => api<SatkerApp[]>(`/aplikasi/${a.id}/satker`) });
  if (!pakaiSatker(a)) return null;
  return <Pilih className="w-full sm:w-80" nilai={nilai} ubah={ubah} ariaLabel="Pilih satker" opsi={[{ nilai: 0, label: 'Semua satker' }, ...(s.data ?? []).map((x) => ({ nilai: x.id, label: x.nama, teks: x.nama, keterangan: x.kode }))]} />;
}

function JendelaRahasia({ data, tutup }: { data: { judul: string; nilai: string; ket: string } | null; tutup: () => void }) {
  const { beri } = useNotif();
  return (
    <Jendela buka={!!data} tutup={tutup} judul={data?.judul} kaki={<Tombol onClick={tutup}>Sudah saya catat</Tombol>}>
      <p className="text-sm text-tinta-2">{data?.ket} Hanya ditampilkan sekali.</p>
      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl bg-hutan p-4 text-kertas">
        <code className="min-w-0 flex-1 text-base font-bold break-all">{data?.nilai}</code>
        <Tombol kecil varian="emas" ikon={<Copy className="size-3.5" />} onClick={() => { navigator.clipboard?.writeText(data!.nilai); beri('Disalin.'); }}>Salin</Tombol>
      </div>
    </Jendela>
  );
}

function TabRingkasan({ a, pindah }: { a: Aplikasi; pindah: (t: Tab) => void }) {
  const multi = pakaiSatker(a);
  const satker = useQuery({ queryKey: ['satker', a.id], enabled: multi, queryFn: () => api<SatkerApp[]>(`/aplikasi/${a.id}/satker`) });
  const stat = useQuery({ queryKey: ['statistik', a.id], enabled: !multi && punya(a, 'statistik'), queryFn: () => api<{ kartu: Angka[] }>(`/aplikasi/${a.id}/statistik`) });
  const log = useQuery({ queryKey: ['log-masuk', a.id, 0], enabled: punya(a, 'log-masuk'), queryFn: () => api<LogMasukApp[]>(`/aplikasi/${a.id}/log-masuk`) });

  const kartu: Angka[] = useMemo(() => {
    if (!multi) return stat.data?.kartu ?? [];
    const s = satker.data ?? [];
    const total = new Map<string, number>();
    for (const x of s) for (const n of x.angka ?? []) if (typeof n.nilai === 'number') total.set(n.label, (total.get(n.label) ?? 0) + n.nilai);
    return [
      { label: 'Satker aktif', nilai: `${s.filter((x) => x.aktif).length} / ${s.length}` },
      { label: 'Pengguna', nilai: s.reduce((t, x) => t + (x.jumlahPengguna ?? 0), 0) },
      ...[...total].map(([label, nilai]) => ({ label, nilai, peringatan: s.some((x) => x.angka?.some((n) => n.label === label && n.peringatan)) })),
    ];
  }, [multi, satker.data, stat.data]);

  const perhatian = multi
    ? (satker.data ?? []).filter((x) => x.aktif && x.angka?.some((n) => n.peringatan)).map((x) => ({ judul: x.nama, isi: x.angka!.filter((n) => n.peringatan).map((n) => `${n.label}: ${n.nilai}`).join(' · ') }))
    : kartu.filter((k) => k.peringatan).map((k) => ({ judul: k.label, isi: String(k.nilai) }));
  const gagal = (log.data ?? []).filter((x) => !x.berhasil).slice(0, 5);
  if (satker.isLoading || stat.isLoading) return <Memuat />;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {kartu.map((k, i) => <KartuAngka key={k.label} i={i} label={k.label} nilai={k.nilai} peringatan={k.peringatan} />)}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Kartu className="p-5">
          <h3 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold"><AlertTriangle className="size-5 text-kuningan" />Perlu perhatian</h3>
          {perhatian.length ? (
            <ul className="space-y-2">{perhatian.map((p, i) => (
              <motion.li key={p.judul} {...urut(i)} className="rounded-xl bg-kuningan-muda/60 px-3 py-2 text-sm"><b>{p.judul}</b><div className="text-xs text-tinta-2">{p.isi}</div></motion.li>
            ))}</ul>
          ) : <p className="flex items-center gap-2 text-sm text-daun"><CheckCircle2 className="size-4" />Semua aman.</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <Tombol kecil varian="kedua" onClick={() => pindah(multi ? 'satker' : 'pengguna')}>{multi ? 'Kelola satker' : 'Kelola pengguna'}</Tombol>
            {punya(a, 'pesanan') && <Tombol kecil varian="kedua" onClick={() => pindah('pesanan')}>Lihat pesanan</Tombol>}
            {punya(a, 'kode-promo') && <Tombol kecil varian="kedua" onClick={() => pindah('referral')}>Cash referral</Tombol>}
            {punya(a, 'pengaturan') && <Tombol kecil varian="kedua" onClick={() => pindah('pengaturan')}>Pengaturan</Tombol>}
          </div>
        </Kartu>
        {punya(a, 'log-masuk') && (
          <Kartu className="p-5">
            <h3 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold"><ShieldCheck className="size-5 text-hutan" />Percobaan masuk gagal terbaru</h3>
            {gagal.length ? (
              <ul className="divide-y divide-garis/60 text-sm">{gagal.map((g) => (
                <li key={g.id} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2"><span><b>{g.username}</b> <span className="text-tinta-2">· {g.hasil}</span></span><span className="text-xs text-tinta-2">{tanggal(g.waktu, true)}</span></li>
              ))}</ul>
            ) : <p className="flex items-center gap-2 text-sm text-daun"><CheckCircle2 className="size-4" />Tidak ada percobaan gagal di catatan terbaru.</p>}
            <Tombol kecil varian="kedua" className="mt-4" onClick={() => pindah('masuk')}>Semua catatan masuk</Tombol>
          </Kartu>
        )}
      </div>
    </div>
  );
}

const WARNA_STATUS: Record<string, 'hijau' | 'emas' | 'merah' | 'abu'> = { sehat: 'hijau', baik: 'hijau', lambat: 'emas', bermasalah: 'merah', gangguan: 'merah', sepi: 'abu' };
const NAMA_STATUS: Record<string, string> = { sehat: 'Sehat', baik: 'Baik', lambat: 'Lambat', bermasalah: 'Bermasalah', gangguan: 'Gangguan', sepi: 'Sepi' };

function GrafikTrafik({ seri, satuan, desktop = false }: { seri: PantauanApp['seri']; satuan: 'jam' | 'hari'; desktop?: boolean }) {
  const [sorot, setSorot] = useState<number | null>(null);
  const maks = Math.max(1, ...seri.map((x) => x.permintaan));
  const W = 720, H = 180, kiri = 34, bawah = 22, lebar = (W - kiri) / Math.max(1, seri.length);
  const label = (iso: string) => { const d = new Date(iso); return satuan === 'jam' ? `${String(d.getHours()).padStart(2, '0')}.00` : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }); };
  const langkahLabel = Math.max(1, Math.ceil(seri.length / 8));
  const x = sorot !== null ? seri[sorot] : null;
  return (
    <div className="relative">
      <div className="-mx-1 overflow-x-auto px-1">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-48 w-full min-w-[560px]" role="img" aria-label="Grafik permintaan dan galat">
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <line x1={kiri} x2={W} y1={(H - bawah) * (1 - t) + 4} y2={(H - bawah) * (1 - t) + 4} stroke="var(--color-garis)" strokeDasharray={t ? '3 4' : undefined} />
            <text x={kiri - 6} y={(H - bawah) * (1 - t) + 8} textAnchor="end" fontSize="10" fill="var(--color-tinta-2)">{Math.round(maks * t)}</text>
          </g>
        ))}
        {seri.map((s, i) => {
          const h = ((H - bawah - 8) * s.permintaan) / maks, hg = ((H - bawah - 8) * s.galat) / maks;
          const bx = kiri + i * lebar + lebar * 0.15, bw = Math.max(1.5, lebar * 0.7), dasar = H - bawah + 4;
          return (
            <g key={s.waktu} onMouseEnter={() => setSorot(i)} onMouseLeave={() => setSorot(null)} onClick={() => setSorot(i)}>
              <rect x={kiri + i * lebar} y={0} width={lebar} height={H} fill="transparent" />
              <motion.rect initial={{ height: 0, y: dasar }} animate={{ height: h, y: dasar - h }} transition={{ delay: i * 0.012, type: 'spring', stiffness: 220, damping: 26 }}
                x={bx} width={bw} rx={Math.min(3, bw / 2)} fill={sorot === i ? 'var(--color-hutan-2)' : 'var(--color-hutan)'} opacity={sorot === null || sorot === i ? 1 : 0.55} />
              {s.galat > 0 && <rect x={bx} y={dasar - hg} width={bw} height={hg} rx={Math.min(3, bw / 2)} fill="var(--color-bata)" />}
              {i % langkahLabel === 0 && <text x={bx + bw / 2} y={H - 4} textAnchor="middle" fontSize="10" fill="var(--color-tinta-2)">{label(s.waktu)}</text>}
            </g>
          );
        })}
      </svg>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-tinta-2">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-hutan" />{desktop ? 'Proses' : 'Permintaan'}</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-bata" />{desktop ? 'Gagal' : 'Galat server'}</span>
        {x && <span className="ml-auto font-medium text-tinta">{label(x.waktu)} · {x.permintaan} permintaan{x.galat ? ` · ${x.galat} galat` : ''}</span>}
      </div>
    </div>
  );
}

function BatangBagian({ judul, data }: { judul: string; data: { nama: string; permintaan: number }[] }) {
  const total = data.reduce((t, x) => t + x.permintaan, 0);
  return (
    <Kartu className="p-5">
      <h3 className="mb-3 font-display text-lg font-semibold">{judul}</h3>
      {total ? <ul className="space-y-2.5">{data.map((x, i) => {
        const p = (x.permintaan / total) * 100;
        return (
          <li key={x.nama} className="text-sm">
            <div className="flex justify-between gap-3"><span className="font-medium">{x.nama}</span><span className="text-tinta-2 angka">{x.permintaan} · {p.toFixed(0)}%</span></div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-kertas-2"><motion.div initial={{ width: 0 }} animate={{ width: `${p}%` }} transition={{ delay: i * 0.05, type: 'spring', stiffness: 160, damping: 24 }} className="h-full rounded-full bg-hutan" /></div>
          </li>
        );
      })}</ul> : <p className="text-sm text-tinta-2">Belum ada data.</p>}
    </Kartu>
  );
}

function TabPantauan({ a }: { a: Aplikasi }) {
  const [jam, setJam] = useState(24);
  const q = useQuery({ queryKey: ['pantauan', a.id, jam], refetchInterval: 60_000, queryFn: () => api<PantauanApp>(`/aplikasi/${a.id}/pantauan?jam=${jam}`) });
  const d = q.data;
  const durasi = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(1)} dtk` : `${ms} ms`);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {[{ n: 1, l: '1 jam' }, { n: 24, l: '24 jam' }, { n: 168, l: '7 hari' }, { n: 720, l: '30 hari' }].map((o) => (
          <button key={o.n} onClick={() => setJam(o.n)} className={cx('relative rounded-xl px-3 py-1.5 text-sm font-medium transition', jam === o.n ? 'text-kertas' : 'text-tinta-2 hover:bg-kertas-2')}>
            {jam === o.n && <motion.span layoutId="rentang-pantauan" className="absolute inset-0 rounded-xl bg-hutan" transition={{ type: 'spring', stiffness: 450, damping: 34 }} />}
            <span className="relative">{o.l}</span>
          </button>
        ))}
        <Tombol kecil varian="hantu" className="ml-auto" ikon={<RefreshCw className={cx('size-3.5', q.isFetching && 'animate-spin')} />} onClick={() => q.refetch()}>Segarkan</Tombol>
      </div>
      {q.isLoading ? <Memuat /> : q.isError ? <Kartu className="p-6 text-sm text-bata">{(q.error as Error).message}</Kartu> : d && <>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {d.ringkasan.map((k, i) => <KartuAngka key={k.label} i={i} label={k.label} nilai={k.nilai} peringatan={k.peringatan} />)}
        </div>
        <Kartu className="p-5">
          <h3 className="mb-2 font-display text-lg font-semibold">Trafik per {d.satuan}</h3>
          <GrafikTrafik seri={d.seri} satuan={d.satuan} desktop={a.info?.jenis === 'desktop'} />
        </Kartu>
        <div className="grid gap-5 lg:grid-cols-3">
          <Kartu className="p-5 lg:col-span-2">
            <h3 className="mb-3 font-display text-lg font-semibold">Kesehatan fitur</h3>
            <DaftarResponsif baris={d.fitur} kunci={(f) => f.kode} kosong="Belum ada permintaan pada rentang ini."
              kolom={[
                { judul: 'Fitur', utama: true, isi: (f) => <span><b>{f.nama}</b><div className="text-xs font-normal text-tinta-2">{f.catatan}</div></span> },
                { judul: 'Status', isi: (f) => <Lencana warna={WARNA_STATUS[f.status] ?? 'abu'}>{NAMA_STATUS[f.status] ?? f.status}</Lencana> },
                { judul: 'Permintaan', isi: (f) => <span className="angka">{f.permintaan}</span> },
                { judul: 'Galat / 404', isi: (f) => <span className={cx('angka', (f.galat > 0 || f.tidakDitemukan > 0) && 'text-bata')}>{f.galat} / {f.tidakDitemukan}</span> },
                { judul: 'Rata-rata', isi: (f) => <span className="angka text-tinta-2">{durasi(f.rataMs)}</span> },
              ]} />
          </Kartu>
          <div className="space-y-5">
            <Kartu className="p-5">
              <h3 className="mb-3 font-display text-lg font-semibold">Komponen</h3>
              <ul className="space-y-2">{d.kesehatan.map((k, i) => (
                <motion.li key={k.nama} {...urut(i)} className="flex items-start justify-between gap-3 text-sm">
                  <span><b>{k.nama}</b><div className="text-xs text-tinta-2">{k.keterangan}</div></span>
                  <Lencana warna={WARNA_STATUS[k.status] ?? 'abu'}>{NAMA_STATUS[k.status] ?? k.status}</Lencana>
                </motion.li>
              ))}</ul>
            </Kartu>
            <BatangBagian judul="Platform" data={d.platform} />
            {d.versiKlien.length > 0 && <BatangBagian judul="Versi aplikasi di lapangan" data={d.versiKlien} />}
          </div>
        </div>
        <Kartu className="p-5">
          <h3 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold"><AlertTriangle className="size-5 text-bata" />Galat terbaru</h3>
          {d.galatTerakhir.length ? (
            <ul className="divide-y divide-garis/60 text-sm">{d.galatTerakhir.slice(0, 15).map((g, i) => (
              <li key={`${g.waktu}-${i}`} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2">
                <span className="min-w-0"><Lencana warna={g.status >= 500 ? 'merah' : 'emas'}>{a.info?.jenis === 'desktop' ? 'Gagal' : g.status}</Lencana> <code className="text-xs break-all">{g.metode} {g.path}</code>
                  <span className="text-xs text-tinta-2"> · {g.fitur}{g.pesan ? ` · ${g.pesan}` : ''}</span></span>
                <span className="text-xs whitespace-nowrap text-tinta-2">{tanggal(g.waktu, true)}</span>
              </li>
            ))}</ul>
          ) : <p className="flex items-center gap-2 text-sm text-daun"><CheckCircle2 className="size-4" />Tidak ada galat tercatat.</p>}
          <p className="mt-3 text-xs text-tinta-2">{a.info?.jenis === 'desktop' ? 'Data dikirim aplikasi di tiap laptop (bila pengguna mengizinkan) dan disimpan 120 hari; isi kegiatan, password, dan token tidak pernah dikirim.' : `Pemantauan berjalan sejak ${tanggal(d.aktifSejak, true)} (server terakhir dinyalakan). Data per jam disimpan 35 hari; isi permintaan tidak pernah disimpan.`}</p>
        </Kartu>
      </>}
    </div>
  );
}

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
  const segar = () => qc.invalidateQueries({ queryKey: ['satker', a.id] });
  const alihAktif = async (s: SatkerApp) => {
    if (s.aktif && !(await tanya({ judul: `Nonaktifkan ${s.nama}?`, bahaya: true, ya: 'Nonaktifkan', teks: 'Semua pengguna satker ini langsung keluar dan tidak bisa masuk sampai diaktifkan kembali. Data tetap aman.' }))) return;
    try { await api(`/aplikasi/${a.id}/satker/${s.id}`, { method: 'PATCH', body: { aktif: !s.aktif } }); beri(s.aktif ? 'Satker dinonaktifkan.' : 'Satker diaktifkan.'); segar(); }
    catch (e) { beri((e as Error).message, 'galat'); }
  };
  const keluarkan = async (s: SatkerApp) => {
    if (!(await tanya({ judul: `Keluarkan semua pengguna ${s.nama}?`, ya: 'Keluarkan', teks: 'Semua sesi yang sedang masuk di satker ini diakhiri. Pengguna bisa masuk lagi seperti biasa.' }))) return;
    try { await api(`/aplikasi/${a.id}/sesi/cabut`, { body: { semuaSatker: s.id } }); beri('Semua sesi satker diakhiri.'); segar(); } catch (e) { beri((e as Error).message, 'galat'); }
  };
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border border-garis bg-white px-3 sm:max-w-sm"><Search className="size-4 shrink-0 text-tinta-2" />
          <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama atau kode satker…" className="h-full w-full min-w-0 bg-transparent text-sm outline-none" /></div>
        <Tombol ikon={<Plus className="size-4" />} onClick={() => setEdit('baru')} className="sm:ml-auto">Tambah satker</Tombol>
      </div>
      {q.isLoading ? <Memuat /> : q.isError ? <Kartu className="p-6 text-sm text-bata">{(q.error as Error).message}</Kartu> : !daftar.length ? (
        <Kartu><Kosong ikon={<Building2 className="size-8" />} judul={cari ? 'Tidak ada yang cocok' : 'Belum ada satker'} teks={cari ? undefined : 'Tambahkan satker pertama, lalu buat akun admin satkernya.'} /></Kartu>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
          {daftar.map((s, i) => <KartuSatker key={s.id} i={i} a={a} s={s} alihAktif={() => alihAktif(s)} pengguna={() => setPengguna(s)} ubah={() => setEdit(s)} keluarkan={() => keluarkan(s)} />)}
        </div>
      )}
      <JendelaSatker a={a} satker={edit} tutup={() => setEdit(null)} />
      <PanelPengguna a={a} satker={pengguna} tutup={() => setPengguna(null)} />
    </>
  );
}

function KartuSatker({ a, s, i, alihAktif, pengguna, ubah, keluarkan }: { a: Aplikasi; s: SatkerApp; i: number; alihAktif: () => void; pengguna: () => void; ubah: () => void; keluarkan: () => void }) {
  const [semua, setSemua] = useState(false);
  const angka = s.angka ?? [];
  const tampil = semua ? angka : angka.slice(0, 4);
  return (
    <motion.div {...urut(i)}>
      <Kartu className={cx('flex h-full flex-col p-4', !s.aktif && 'opacity-70')}>
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hutan-muda text-hutan"><Building2 className="size-5" /></span>
          <div className="min-w-0 flex-1">
            <div className="font-semibold leading-snug">{s.nama}</div>
            <div className="text-[12px] text-tinta-2 angka">{s.kode}{s.kodeBps && s.kodeBps !== s.kode && ` · BPS ${s.kodeBps}`} · {s.jumlahPengguna} pengguna</div>
          </div>
          <Sakelar nilai={s.aktif} ubah={alihAktif} ariaLabel={`Aktifkan ${s.nama}`} />
        </div>
        {(s.versiBerlaku || (!angka.length && s.ringkas)) && <div className="mt-2 text-[12px] text-tinta-2">{s.versiBerlaku ? `POK berlaku: ${s.versiBerlaku}` : s.ringkas}</div>}
        {angka.length > 0 && (
          <div className="mt-3 grid grid-cols-2 gap-1.5">
            <AnimatePresence initial={false}>
              {tampil.map((n) => (
                <motion.div key={n.label} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                  className={cx('rounded-lg px-2.5 py-1.5', n.peringatan ? 'bg-kuningan-muda text-[#8a6320]' : 'bg-kertas-2/70')}>
                  <div className="truncate text-[10.5px] opacity-80">{n.label}</div><div className="text-sm font-semibold angka">{n.nilai}</div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
        {angka.length > 4 && (
          <button onClick={() => setSemua(!semua)} className="mt-1.5 flex items-center gap-1 self-start text-[12px] font-semibold text-hutan">
            <motion.span animate={{ rotate: semua ? 180 : 0 }}><ChevronDown className="size-3.5" /></motion.span>{semua ? 'Ringkas' : `Lihat ${angka.length - 4} angka lainnya`}
          </button>
        )}
        <div className="mt-2 text-[11px] text-tinta-2">Aktivitas terakhir {tanggal(s.aktivitasTerakhir ?? null, true)}</div>
        <div className="mt-auto flex flex-wrap items-center gap-1 pt-3">
          <Tombol kecil varian="kedua" ikon={<Users className="size-4" />} onClick={pengguna}>Pengguna</Tombol>
          <TombolBuka kecil varian="kedua" a={a} satkerId={s.id} disabled={!s.aktif}>Buka</TombolBuka>
          <span className="ml-auto flex gap-0.5">
            <Tombol kecil varian="hantu" ikon={<Pencil className="size-4" />} onClick={ubah} aria-label="Ubah satker" title="Ubah satker" />
            {punya(a, 'sesi') && <Tombol kecil varian="hantu" ikon={<LogOut className="size-4" />} onClick={keluarkan} aria-label="Keluarkan semua pengguna" title="Keluarkan semua pengguna" />}
          </span>
        </div>
      </Kartu>
    </motion.div>
  );
}

function PanelPengguna({ a, satker, tutup }: { a: Aplikasi; satker: SatkerApp | null; tutup: () => void }) {
  return (
    <AnimatePresence>
      {satker && (
        <motion.div className="fixed inset-0 z-40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, pointerEvents: 'none' }}>
          <div className="absolute inset-0 bg-tinta/25" onClick={tutup} />
          <motion.aside initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', stiffness: 340, damping: 36 }}
            className="absolute inset-y-0 right-0 flex w-full max-w-xl flex-col bg-kartu shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-garis px-4 py-4 sm:px-6 sm:py-5">
              <div className="min-w-0"><div className="text-xs font-semibold text-tinta-2">{a.nama} · {satker.kode}</div><h2 className="mt-0.5 font-display text-xl font-semibold">{satker.nama}</h2></div>
              <button onClick={tutup} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-kertas-2" aria-label="Tutup"><X className="size-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6"><IsiPengguna a={a} satker={satker} /></div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function IsiPengguna({ a, satker }: { a: Aplikasi; satker: SatkerApp | null }) {
  const qc = useQueryClient(); const { beri, tanya } = useNotif();
  const peran = a.info?.peran ?? [];
  const dasar = satker ? `/aplikasi/${a.id}/satker/${satker.id}/pengguna` : `/aplikasi/${a.id}/pengguna`;
  const kunci = ['pengguna', a.id, satker?.id ?? 0];
  const q = useQuery({ queryKey: kunci, queryFn: () => api<PenggunaApp[]>(dasar) });
  const [form, setForm] = useState(false);
  const [cari, setCari] = useState('');
  const [baru, setBaru] = useState({ nama: '', username: '', peran: peran[0]?.kode ?? 'admin', tugas: 'kebersihan' });
  const [rahasia, setRahasia] = useState<{ judul: string; nilai: string; ket: string } | null>(null);
  const viaUndangan = a.info?.caraBuatPengguna === 'undangan';
  const tanpaAkun = a.info?.caraBuatPengguna === 'tidak';
  const akun = a.info?.isianAkun;
  const sso = punya(a, 'sso-pengguna');
  const segar = () => { qc.invalidateQueries({ queryKey: kunci }); qc.invalidateQueries({ queryKey: ['satker', a.id] }); qc.invalidateQueries({ queryKey: ['statistik', a.id] }); };
  const tambah = useMutation({
    mutationFn: () => api<{ passwordSementara?: string; tautanUndangan?: string; berlakuJam?: number }>(dasar, { body: baru }),
    onSuccess: (r) => {
      segar(); setForm(false);
      if (r.passwordSementara) setRahasia({ judul: 'Password sementara', nilai: r.passwordSementara, ket: `Berikan ke ${baru.nama} (${akun?.label?.toLowerCase() ?? 'username'} ${baru.username}) secara langsung.${akun?.jenis === 'email' ? '' : ' Wajib diganti saat login pertama.'}` });
      else if (r.tautanUndangan) setRahasia({ judul: 'Tautan undangan', nilai: r.tautanUndangan, ket: `Kirim tautan ini ke ${baru.nama}. Ia akan membuat kata sandinya sendiri. Berlaku ${r.berlakuJam ?? 72} jam.` });
      setBaru({ nama: '', username: '', peran: peran[0]?.kode ?? 'admin', tugas: 'kebersihan' });
    },
    onError: (e: Error) => beri(e.message, 'galat'),
  });
  const ubah = async (u: PenggunaApp, body: Record<string, unknown>, konfirmasi?: string) => {
    if (konfirmasi && !(await tanya({ judul: 'Konfirmasi', teks: konfirmasi }))) return;
    try {
      const r = await api<{ passwordSementara?: string | null }>(`/aplikasi/${a.id}/pengguna/${u.id}`, { method: 'PATCH', body: { ...(satker ? { satkerId: satker.id } : {}), ...body } });
      if (r.passwordSementara) setRahasia({ judul: 'Password sementara baru', nilai: r.passwordSementara, ket: `Berikan ke ${u.nama} secara langsung. Semua sesinya sudah diakhiri.` }); else beri('Pengguna diperbarui.');
      segar();
    } catch (e) { beri((e as Error).message, 'galat'); }
  };
  const [hapus, setHapus] = useState<PenggunaApp | null>(null);
  const [edit, setEdit] = useState<PenggunaApp | null>(null);
  const bisaUbahData = !tanpaAkun && !viaUndangan;
  const batal = async (u: PenggunaApp) => {
    if (!(await tanya({ judul: 'Batalkan undangan?', teks: `Tautan undangan untuk ${u.nama} tidak bisa dipakai lagi.`, bahaya: true, ya: 'Batalkan' }))) return;
    try { await api(`/aplikasi/${a.id}/undangan/batal`, { body: { id: u.id } }); beri('Undangan dibatalkan.'); segar(); } catch (e) { beri((e as Error).message, 'galat'); }
  };
  const kelolaUndangan = punya(a, 'kelola-undangan');
  const idUndangan = (u: PenggunaApp) => ({ id: Number(u.id), ...(satker ? { satkerId: satker.id } : {}) });
  const hapusUndangan = async (u: PenggunaApp) => {
    if (!(await tanya({ judul: 'Hapus undangan?', teks: `Undangan untuk ${u.nama} dihapus permanen dan tautannya tidak bisa dipakai lagi.`, bahaya: true, ya: 'Hapus' }))) return;
    try { await api(`/aplikasi/${a.id}/undangan/hapus`, { body: idUndangan(u) }); beri('Undangan dihapus.'); segar(); } catch (e) { beri((e as Error).message, 'galat'); }
  };
  const tautanBaru = async (u: PenggunaApp) => {
    if (!(await tanya({ judul: 'Buat tautan undangan baru?', teks: `Demi keamanan, tautan lama tidak disimpan dan tidak bisa ditampilkan lagi. Tautan baru akan dibuat untuk ${u.nama} dan tautan lama langsung tidak berlaku. Masa berlakunya juga diperpanjang.`, ya: 'Buat tautan baru' }))) return;
    try {
      const r = await api<{ tautanUndangan: string; berlakuJam?: number }>(`/aplikasi/${a.id}/undangan/tautan`, { body: idUndangan(u) });
      setRahasia({ judul: 'Tautan undangan baru', nilai: r.tautanUndangan, ket: `Kirim tautan ini ke ${u.nama}. Tautan sebelumnya sudah tidak berlaku. Berlaku ${r.berlakuJam ?? 72} jam.` });
      segar();
    } catch (e) { beri((e as Error).message, 'galat'); }
  };
  const daftar = (q.data ?? []).filter((u) => { const k = cari.trim().toLowerCase(); return !k || u.nama.toLowerCase().includes(k) || u.username.toLowerCase().includes(k); });
  const namaPeran = (k: string) => peran.find((p) => p.kode === k)?.nama ?? k;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <AnimatePresence initial={false} mode="popLayout">
          {!form && !tanpaAkun && <motion.div key="t" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><Tombol kecil ikon={<UserPlus className="size-4" />} onClick={() => setForm(true)}>{viaUndangan ? 'Undang pengguna' : 'Tambah pengguna'}</Tombol></motion.div>}
        </AnimatePresence>
        {(q.data?.length ?? 0) > 6 && (
          <div className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-xl border border-garis bg-white px-2.5 sm:max-w-xs"><Search className="size-3.5 shrink-0 text-tinta-2" />
            <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari pengguna…" className="h-full w-full min-w-0 bg-transparent text-[13px] outline-none" /></div>
        )}
      </div>
      <AnimatePresence initial={false}>
        {form && (
          <motion.div key="f" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mb-5 overflow-hidden">
            <div className="space-y-3 rounded-2xl border border-garis p-4">
              <Isian label="Nama lengkap" value={baru.nama} onChange={(e) => setBaru({ ...baru, nama: e.target.value })} maxLength={100} autoFocus />
              {(!viaUndangan || a.info?.aplikasi === 'seemitra-lite') && (
                <Isian label={akun?.label ?? (viaUndangan ? 'Username (opsional)' : 'Username')} value={baru.username} onChange={(e) => setBaru({ ...baru, username: e.target.value.toLowerCase().trim() })}
                  maxLength={akun?.jenis === 'email' ? 120 : 30} type={akun?.jenis === 'email' ? 'email' : 'text'} inputMode={akun?.jenis === 'email' ? 'email' : undefined}
                  bantuan={akun?.bantuan ?? (viaUndangan ? 'Kosongkan bila username dipilih sendiri saat mendaftar.' : 'Huruf kecil, angka, titik, strip. Berlaku untuk semua satker.')} />
              )}
              {peran.length > 1 && <Pilih label="Peran" nilai={baru.peran} ubah={(v) => setBaru({ ...baru, peran: v })} opsi={peran.map((p) => ({ nilai: p.kode, label: p.nama, keterangan: p.keterangan }))} />}
              {punya(a, 'jenis-tugas') && baru.peran === 'outsourcing' && <Pilih label="Jenis tugas" nilai={baru.tugas} ubah={(v) => setBaru({ ...baru, tugas: v })} lebarMenu={300}
                opsi={[{ nilai: 'penjaga', label: 'Penjaga', keterangan: 'Shift pagi / malam. Datang mulai 18.00 = shift malam, pulang keesokan pagi.' }, { nilai: 'kebersihan', label: 'Petugas kebersihan', keterangan: 'Jam kerja siang, tanpa shift.' }]} />}
              <div className="flex justify-end gap-2 pt-1">
                <Tombol kecil varian="kedua" onClick={() => setForm(false)}>Batal</Tombol>
                <Tombol kecil memuat={tambah.isPending} disabled={baru.nama.length < 2 || (!viaUndangan && baru.username.length < 3)} onClick={() => tambah.mutate()}>{viaUndangan ? 'Buat undangan' : 'Buat akun'}</Tombol>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {q.isLoading ? <Memuat /> : q.isError ? <p className="text-sm text-bata">{(q.error as Error).message}</p> : (
        <div className="space-y-2">
          {daftar.map((u, i) => (
            <motion.div key={u.id} {...urut(i)} className={cx('rounded-2xl border border-garis p-3', u.undangan && 'border-dashed')}>
              <div className="flex flex-wrap items-center gap-3">
                <span className={cx('grid size-9 shrink-0 place-items-center rounded-full font-bold text-white', u.undangan ? 'bg-tinta-2/40' : u.aktif ? 'bg-kuningan' : 'bg-tinta-2/50')}>{u.nama.slice(0, 1).toUpperCase()}</span>
                <div className="min-w-0 flex-1 basis-40">
                  <div className="flex flex-wrap items-center gap-1.5"><span className="font-semibold">{u.nama}</span>
                    {u.undangan ? <Lencana>Undangan · {namaPeran(u.peran)}</Lencana> : u.menunggu ? <Lencana warna="emas">Menunggu</Lencana> : !u.aktif ? <Lencana warna="merah">{tanpaAkun ? (a.info?.istilah?.nonaktif ?? 'Pengiriman dijeda') : 'Nonaktif'}</Lencana> : u.terkunci ? <Lencana warna="emas">Terkunci</Lencana> : null}</div>
                  <div className="truncate text-xs text-tinta-2">{u.username}{u.loginTerakhir ? ` · ${tanpaAkun ? (a.info?.istilah?.terakhir ?? 'lapor terakhir') : 'masuk'} ${tanggal(u.loginTerakhir, true)}` : ''}{u.keterangan ? ` · ${u.keterangan}` : ''}</div>
                </div>
                {!u.undangan && !tanpaAkun && peran.length > 1 && <Pilih kecil className="w-full sm:w-[140px]" nilai={u.peran} ubah={(v) => ubah(u, { peran: v })} ariaLabel={`Peran ${u.nama}`} lebarMenu={260}
                  opsi={peran.map((p) => ({ nilai: p.kode, label: p.nama, keterangan: p.keterangan }))} />}
              </div>
              {u.progres && (
                <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                  <Lencana warna="biru">Rating {u.progres.rating}</Lencana><Lencana>{u.progres.dikuasai}/{u.progres.total} dikuasai</Lencana>
                  <Lencana>{u.progres.beruntun} hari beruntun</Lencana><Lencana>{u.progres.menit7} menit minggu ini</Lencana>
                  {u.progres.tier > 0 && <Lencana warna="emas">{u.progres.tier} tier tersertifikasi</Lencana>}
                </div>
              )}
              <div className="mt-2 flex flex-wrap justify-end gap-1">
                {u.undangan ? (kelolaUndangan ? <>
                  <Tombol kecil varian="hantu" ikon={<Copy className="size-3.5" />} onClick={() => tautanBaru(u)}>Salin tautan baru</Tombol>
                  <Tombol kecil varian="hantu" ikon={<Trash2 className="size-3.5" />} className="text-bata hover:bg-bata-muda hover:text-bata" onClick={() => hapusUndangan(u)}>Hapus undangan</Tombol>
                </> : punya(a, 'batal-undangan') && <Tombol kecil varian="hantu" ikon={<XCircle className="size-3.5" />} onClick={() => batal(u)}>Batalkan undangan</Tombol>) : <>
                  {bisaUbahData && <Tombol kecil varian="hantu" ikon={<Pencil className="size-3.5" />} onClick={() => setEdit(u)}>Ubah data</Tombol>}
                  {sso && u.aktif && <TombolBuka kecil a={a} satkerId={satker?.id ?? null} penggunaId={u.id}>Masuk sebagai</TombolBuka>}
                  {u.terkunci && <Tombol kecil varian="hantu" ikon={<Unlock className="size-3.5" />} onClick={() => ubah(u, { bukaKunci: true })}>Buka kunci</Tombol>}
                  {!tanpaAkun && <Tombol kecil varian="hantu" ikon={<KeyRound className="size-3.5" />} onClick={() => ubah(u, { resetPassword: true }, `Atur ulang password ${u.nama}? Password sementara baru dibuat dan semua sesinya diakhiri.`)}>Reset password</Tombol>}
                  {tanpaAkun ? <Tombol kecil varian="hantu" onClick={() => ubah(u, { aktif: !u.aktif }, u.aktif ? (a.info?.istilah?.konfirmasiNonaktif ?? `Jeda pengiriman KipApp di laptop ${u.nama}? Agen tetap membuat draf, tetapi tidak mengirim apa pun sampai dilanjutkan.`) : undefined)}>{u.aktif ? (a.info?.istilah?.aksiNonaktif ?? 'Jeda pengiriman') : (a.info?.istilah?.aksiAktif ?? 'Lanjutkan pengiriman')}</Tombol>
                  : u.menunggu ? <Tombol kecil varian="hantu" ikon={<CheckCircle2 className="size-3.5" />} onClick={() => ubah(u, { aktif: true })}>Setujui</Tombol>
                    : <Tombol kecil varian="hantu" onClick={() => ubah(u, { aktif: !u.aktif }, `${u.aktif ? 'Nonaktifkan' : 'Aktifkan'} akun ${u.nama}?`)}>{u.aktif ? 'Nonaktifkan' : 'Aktifkan'}</Tombol>}
                  {punya(a, 'hapus-pengguna') && <Tombol kecil varian="hantu" ikon={<Trash2 className="size-3.5" />} className="text-bata hover:bg-bata-muda hover:text-bata" onClick={() => setHapus(u)}>Hapus</Tombol>}
                </>}
              </div>
            </motion.div>
          ))}
          {!daftar.length && <p className="py-8 text-center text-sm text-tinta-2">{cari ? 'Tidak ada yang cocok.' : 'Belum ada pengguna.'}</p>}
        </div>
      )}
      <JendelaRahasia data={rahasia} tutup={() => setRahasia(null)} />
      <JendelaHapusPengguna a={a} satker={satker} u={hapus} tutup={() => setHapus(null)} selesai={() => { setHapus(null); segar(); }} />
      <JendelaUbahPengguna a={a} satker={satker} u={edit} tutup={() => setEdit(null)} selesai={() => { setEdit(null); segar(); }} />
    </>
  );
}

function JendelaUbahPengguna({ a, satker, u, tutup, selesai }: { a: Aplikasi; satker: SatkerApp | null; u: PenggunaApp | null; tutup: () => void; selesai: () => void }) {
  const { beri } = useNotif();
  const peran = a.info?.peran ?? [];
  const lengkap = punya(a, 'ubah-data-pengguna');
  const labelAkun = a.info?.isianAkun?.label ?? 'Username';
  const adaTugas = punya(a, 'jenis-tugas');
  const [d, setD] = useState({ nama: '', username: '', jabatan: '', peran: '', tugas: '' });
  const [memuat, setMemuat] = useState(false);
  useEffect(() => { if (u) setD({ nama: u.nama, username: u.username, jabatan: u.jabatan ?? '', peran: u.peran, tugas: u.tugas ?? '' }); }, [u]);
  if (!u) return <Jendela buka={false} tutup={tutup} judul="">{null}</Jendela>;
  const un = d.username.trim().toLowerCase();
  const body: Record<string, unknown> = {};
  if (d.nama.trim() !== u.nama) body.nama = d.nama.trim();
  if (peran.length > 1 && d.peran !== u.peran) body.peran = d.peran;
  if (lengkap && un !== u.username) body.username = un;
  if (lengkap && u.jabatan !== undefined && d.jabatan.trim() !== (u.jabatan ?? '')) body.jabatan = d.jabatan.trim();
  if (adaTugas && u.tugas && d.tugas && d.tugas !== u.tugas) body.tugas = d.tugas;
  const salah = d.nama.trim().length < 2 ? 'Nama minimal 2 karakter.'
    : lengkap && !/^[a-z0-9._]{3,30}$/.test(un) ? `${labelAkun} 3–30 karakter: huruf kecil, angka, titik, atau garis bawah.` : null;
  const kosong = !Object.keys(body).length;
  const simpan = async () => {
    if (salah || kosong) return;
    setMemuat(true);
    try {
      await api(`/aplikasi/${a.id}/pengguna/${u.id}`, { method: 'PATCH', body: { ...(satker ? { satkerId: satker.id } : {}), ...body } });
      beri(`Data ${d.nama.trim()} diperbarui.`); selesai();
    } catch (e) { beri((e as Error).message, 'galat'); } finally { setMemuat(false); }
  };
  return (
    <Jendela buka={!!u} tutup={tutup} judul="Ubah data pengguna" lebar="max-w-md"
      kaki={<><Tombol varian="kedua" onClick={tutup}>Batal</Tombol>
        <Tombol ikon={<CheckCircle2 className="size-4" />} memuat={memuat} disabled={!!salah || kosong} onClick={simpan}>Simpan</Tombol></>}>
      <div className="space-y-4">
        <Isian label="Nama lengkap" value={d.nama} onChange={(e) => setD({ ...d, nama: e.target.value })} maxLength={100} autoFocus />
        {lengkap ? (
          <Isian label={labelAkun} value={d.username} onChange={(e) => setD({ ...d, username: e.target.value.toLowerCase().replace(/\s/g, '') })} maxLength={30}
            autoComplete="off" spellCheck={false}
            bantuan={un !== u.username ? `Login berikutnya memakai “${un}”. Sesi yang sedang aktif tetap berjalan.` : 'Huruf kecil, angka, titik, atau garis bawah.'} />
        ) : <p className="text-xs text-tinta-2">{labelAkun}: <b>{u.username}</b> (tidak bisa diubah dari Master Admin untuk aplikasi ini).</p>}
        {lengkap && u.jabatan !== undefined && (
          <Isian label="Jabatan / keterangan" value={d.jabatan} onChange={(e) => setD({ ...d, jabatan: e.target.value })} maxLength={100} placeholder="mis. Petugas Kebersihan" />
        )}
        {adaTugas && u.tugas && <Pilih label="Jenis tugas" nilai={d.tugas} ubah={(v) => setD({ ...d, tugas: v })} lebarMenu={300}
          opsi={[{ nilai: 'penjaga', label: 'Penjaga', keterangan: 'Shift pagi / malam. Datang mulai 18.00 = shift malam, pulang keesokan pagi.' }, { nilai: 'kebersihan', label: 'Petugas kebersihan', keterangan: 'Jam kerja siang, tanpa shift.' }]} />}
        {peran.length > 1 && <Pilih label="Peran" nilai={d.peran} ubah={(v) => setD({ ...d, peran: v })} opsi={peran.map((p) => ({ nilai: p.kode, label: p.nama, keterangan: p.keterangan }))} />}
        {salah && <p className="text-xs text-bata">{salah}</p>}
      </div>
    </Jendela>
  );
}

function JendelaHapusPengguna({ a, satker, u, tutup, selesai }: { a: Aplikasi; satker: SatkerApp | null; u: PenggunaApp | null; tutup: () => void; selesai: () => void }) {
  const { beri } = useNotif();
  const [ketik, setKetik] = useState('');
  const [memuat, setMemuat] = useState(false);
  useEffect(() => { setKetik(''); }, [u?.id]);
  const label = a.info?.isianAkun?.label?.toLowerCase() ?? 'username';
  const cocok = !!u && ketik.trim().toLowerCase() === u.username.toLowerCase();
  const kirim = async () => {
    if (!u || !cocok) return;
    setMemuat(true);
    try {
      await api(`/aplikasi/${a.id}/pengguna/${u.id}/hapus`, { body: { ...(satker ? { satkerId: satker.id } : {}), konfirmasi: ketik.trim() } });
      beri(`Akun ${u.nama} dihapus.`); selesai();
    } catch (e) { beri((e as Error).message, 'galat'); } finally { setMemuat(false); }
  };
  return (
    <Jendela buka={!!u} tutup={tutup} judul={a.info?.istilah?.hapus ? `${a.info.istilah.hapus}?` : a.info?.jenis === 'desktop' ? 'Hapus data instalasi?' : 'Hapus akun permanen?'} lebar="max-w-md"
      kaki={<><Tombol varian="kedua" onClick={tutup}>Batal</Tombol>
        <Tombol varian="bahaya" ikon={<Trash2 className="size-4" />} memuat={memuat} disabled={!cocok} onClick={kirim}>{a.info?.istilah?.hapus ?? 'Hapus akun'}</Tombol></>}>
      {u && (
        <div className="space-y-4 text-sm">
          <div className="flex items-start gap-3 rounded-2xl bg-bata-muda p-3 text-bata">
            <AlertTriangle className="mt-0.5 size-5 shrink-0" />
            <p>{a.info?.istilah?.pengguna ?? (a.info?.jenis === 'desktop' ? 'Data instalasi' : 'Akun')} <b>{u.nama}</b> ({u.username}){satker ? ` di ${satker.nama}` : ''} di {a.nama} akan dihapus dan tidak bisa dikembalikan. Semua sesinya langsung berakhir.
              {a.info?.aplikasi === 'linkku' ? ' Halaman, tautan, dan statistiknya ikut terhapus.' : a.info?.aplikasi === 'english-days' ? ' Seluruh catatan latihan, kamus, dan sesi hariannya ikut terhapus; tokennya tidak bisa dipakai lagi.' : a.info?.aplikasi === 'ibt-sim' ? ' Statistik perangkat ini di server terhapus (riwayat di browsernya tetap ada); perangkat muncul lagi saat aplikasi dibuka. Pakai Blokir perangkat untuk menghentikannya.' : a.info?.jenis === 'desktop' ? ' Riwayat lapornya ikut terhapus. Aplikasi di laptop tetap terpasang dan akan muncul lagi saat melapor berikutnya; pakai Jeda pengiriman untuk menghentikannya.' : a.info?.aplikasi === 'presensi-outsourcing' ? ' Seluruh riwayat presensi, laporan, dan fotonya ikut terhapus.' : a.info?.jenis === 'seluler' ? ' Riwayat percakapannya ikut terhapus.' : ' Data kerja yang pernah dibuatnya tetap ada.'}</p>
          </div>
          <p className="text-tinta-2">Jika hanya ingin menghentikan akses sementara, pakai <b>{a.info?.caraBuatPengguna === 'tidak' ? (a.info?.istilah?.aksiNonaktif ?? 'Jeda pengiriman') : 'Nonaktifkan'}</b>.</p>
          <Isian label={`Ketik ${label} "${u.username}" untuk konfirmasi`} value={ketik} onChange={(e) => setKetik(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') kirim(); }} autoFocus autoComplete="off" spellCheck={false} />
        </div>
      )}
    </Jendela>
  );
}

function TabSesi({ a }: { a: Aplikasi }) {
  const qc = useQueryClient(); const { beri, tanya } = useNotif();
  const [satker, setSatker] = useState(0);
  const q = useQuery({ queryKey: ['sesi', a.id, satker], queryFn: () => api<SesiApp[]>(`/aplikasi/${a.id}/sesi${satker ? `?satker=${satker}` : ''}`), refetchInterval: 30_000 });
  const akhiri = async (s: SesiApp) => {
    if (!(await tanya({ judul: 'Akhiri sesi ini?', teks: `${s.username} akan keluar dari perangkat ${perangkat(s.perangkat)}.`, ya: 'Akhiri' }))) return;
    try { await api(`/aplikasi/${a.id}/sesi/cabut`, { body: { id: s.id } }); beri('Sesi diakhiri.'); qc.invalidateQueries({ queryKey: ['sesi', a.id] }); } catch (e) { beri((e as Error).message, 'galat'); }
  };
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2"><PilihSatkerFilter a={a} nilai={satker} ubah={setSatker} />
        <span className="text-sm text-tinta-2">{q.data ? `${q.data.length} sesi sedang masuk` : ''}</span></div>
      {q.isLoading ? <Memuat /> : q.isError ? <Kartu className="p-6 text-sm text-bata">{(q.error as Error).message}</Kartu> : (
        <DaftarResponsif baris={q.data ?? []} kunci={(s) => s.id} kosong="Tidak ada yang sedang masuk."
          kolom={[
            { judul: 'Pengguna', utama: true, isi: (s) => <span className="flex flex-wrap items-center gap-1.5 font-semibold">{s.username}{s.lewatMasterAdmin && <Lencana warna="emas">via Master Admin</Lencana>}</span> },
            ...(pakaiSatker(a) ? [{ judul: 'Satker', isi: (s: SesiApp) => <span className="text-tinta-2">{s.satkerKode ?? '—'}</span> }] : []),
            { judul: 'Perangkat', isi: (s) => perangkat(s.perangkat) },
            { judul: 'IP', isi: (s) => <span className="angka text-tinta-2">{s.ip ?? '—'}</span> },
            { judul: 'Masuk', isi: (s) => <span className="whitespace-nowrap text-tinta-2">{tanggal(s.dibuat, true)}</span> },
            { judul: 'Aktif terakhir', isi: (s) => <span className="whitespace-nowrap">{tanggal(s.terakhirAktif, true)}</span> },
          ]}
          aksi={(s) => <Tombol kecil varian="hantu" ikon={<LogOut className="size-3.5" />} onClick={() => akhiri(s)}>Akhiri</Tombol>} />
      )}
    </>
  );
}

function TabLogMasuk({ a }: { a: Aplikasi }) {
  const [satker, setSatker] = useState(0);
  const [gagal, setGagal] = useState(false);
  const q = useQuery({ queryKey: ['log-masuk', a.id, satker], queryFn: () => api<LogMasukApp[]>(`/aplikasi/${a.id}/log-masuk${satker ? `?satker=${satker}` : ''}`) });
  const baris = (q.data ?? []).filter((x) => !gagal || !x.berhasil);
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-3"><PilihSatkerFilter a={a} nilai={satker} ubah={setSatker} />
        <label className="flex items-center gap-2 text-sm"><Sakelar nilai={gagal} ubah={setGagal} ariaLabel="Hanya yang gagal" />Hanya yang gagal</label></div>
      {q.isLoading ? <Memuat /> : q.isError ? <Kartu className="p-6 text-sm text-bata">{(q.error as Error).message}</Kartu> : (
        <DaftarResponsif baris={baris} kunci={(x) => x.id} kosong="Belum ada catatan."
          kolom={[
            { judul: 'Waktu', isi: (x) => <span className="whitespace-nowrap text-tinta-2">{tanggal(x.waktu, true)}</span> },
            { judul: 'Username', utama: true, isi: (x) => <span className="font-semibold">{x.username}</span> },
            { judul: 'Hasil', isi: (x) => <Lencana warna={x.berhasil ? 'hijau' : 'merah'}>{x.hasil}</Lencana> },
            ...(pakaiSatker(a) ? [{ judul: 'Satker', isi: (x: LogMasukApp) => <span className="text-tinta-2">{x.satkerKode ?? '—'}</span> }] : []),
            { judul: 'Perangkat', isi: (x) => <span className="text-tinta-2">{perangkat(x.perangkat)}{x.ip ? ` · ${x.ip}` : ''}</span> },
          ]} />
      )}
    </>
  );
}

function TabRiwayat({ a }: { a: Aplikasi }) {
  const [satker, setSatker] = useState(0);
  const q = useQuery({ queryKey: ['riwayat-app', a.id, satker], queryFn: () => api<any[]>(`/aplikasi/${a.id}/riwayat${satker ? `?satker=${satker}` : ''}`) });
  return (
    <>
      <div className="mb-3"><PilihSatkerFilter a={a} nilai={satker} ubah={setSatker} /></div>
      {q.isLoading ? <Memuat /> : q.isError ? <Kartu className="p-6 text-sm text-bata">{(q.error as Error).message}</Kartu> : (
        <DaftarResponsif baris={(q.data ?? []).map((r, i) => ({ ...r, _k: `${r.id}-${i}` }))} kunci={(r) => r._k} kosong="Belum ada riwayat."
          kolom={[
            { judul: 'Waktu', isi: (r) => <span className="whitespace-nowrap text-tinta-2">{tanggal(r.waktu, true)}</span> },
            { judul: 'Pengguna', isi: (r) => <span className="font-semibold">{r.username ?? '-'}</span> },
            { judul: 'Aksi', utama: true, isi: (r) => <span>{String(r.aksi).replace(/_/g, ' ')}{r.objek && <span className="font-normal text-tinta-2"> · {String(r.objek).slice(0, 80)}</span>}</span> },
            ...(pakaiSatker(a) ? [{ judul: 'Satker', isi: (r: any) => <span className="text-tinta-2">{r.satkerKode ?? '—'}</span> }] : []),
          ]} />
      )}
    </>
  );
}

function TabFitur({ a }: { a: Aplikasi }) {
  const qc = useQueryClient(); const { beri } = useNotif();
  const q = useQuery({ queryKey: ['kendali-fitur', a.id], queryFn: () => api<KendaliFitur>(`/aplikasi/${a.id}/kendali-fitur`) });
  const [atur, setAtur] = useState<string | null>(null);
  const [cari, setCari] = useState('');
  const simpan = useMutation({
    mutationFn: (b: { kode: string; aktif: boolean; pengecualian: PengecualianFitur[] }) => api(`/aplikasi/${a.id}/kendali-fitur`, { method: 'PATCH', body: b }),
    onSuccess: () => { beri('Kendali fitur disimpan. Berlaku pada permintaan berikutnya.'); qc.invalidateQueries({ queryKey: ['kendali-fitur', a.id] }); },
    onError: (e: Error) => beri(e.message, 'galat'),
  });
  if (q.isLoading) return <Memuat />;
  if (q.isError) return <Kartu className="p-6 text-sm text-bata">{(q.error as Error).message}</Kartu>;
  const d = q.data!;
  const kata = cari.trim().toLowerCase();
  const daftar = d.fitur.filter((f) => !kata || `${f.nama} ${f.keterangan ?? ''} ${f.grup ?? ''}`.toLowerCase().includes(kata));
  const grup = [...new Set(daftar.map((f) => f.grup || 'Umum'))];
  const nonaktif = d.fitur.filter((f) => !f.aktif).length, khusus = d.fitur.filter((f) => f.pengecualian.length).length;
  const fiturAtur = d.fitur.find((f) => f.kode === atur) ?? null;
  const satuan = a.info?.istilah?.jamak ?? (a.info?.jenis === 'desktop' ? 'laptop' : 'pengguna');
  const urutan = [d.cakupan.includes('pengguna') && satuan, d.cakupan.includes('satker') && d.cakupan.includes('peran') && 'satker + peran',
    d.cakupan.includes('satker') && 'satker', d.cakupan.includes('peran') && 'peran'].filter(Boolean) as string[];
  const cakupanTeks = [d.cakupan.includes('satker') && 'satker', d.cakupan.includes('peran') && 'peran', d.cakupan.includes('pengguna') && satuan].filter(Boolean).join(', ');
  return (
    <div className="space-y-5">
      <Kartu className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 max-w-2xl">
            <h3 className="font-display text-lg font-semibold">Kendali fitur {a.nama}</h3>
            <p className="mt-1 text-sm text-tinta-2">Matikan fitur untuk semua, lalu buka lagi untuk {cakupanTeks || 'pihak tertentu'} — atau sebaliknya. {urutan.length > 1 && <> Pengaturan yang paling khusus yang berlaku: {urutan.map((u, i) => <span key={u}><b>{u}</b> › </span>)}<b>semua</b>.</>}</p>
            {d.catatan && <p className="mt-2 text-xs text-tinta-2">{d.catatan}</p>}
          </div>
          <div className="flex flex-wrap gap-2 text-xs"><Lencana warna={nonaktif ? 'merah' : 'hijau'}>{nonaktif ? `${nonaktif} nonaktif untuk semua` : 'Semua fitur aktif'}</Lencana>{khusus > 0 && <Lencana warna="emas">{khusus} dengan pengecualian</Lencana>}</div>
        </div>
        {d.fitur.length > 8 && (
          <div className="relative mt-4 sm:max-w-sm"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-tinta-2" />
            <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari fitur…" className="h-11 w-full rounded-xl border border-garis bg-white pl-9 pr-3 text-sm outline-none focus:border-hutan focus:ring-4 focus:ring-hutan/10" /></div>
        )}
      </Kartu>
      {grup.map((g, gi) => (
        <motion.div key={g} {...urut(gi)}>
          <Kartu className="p-2 sm:p-3">
            <h4 className="px-3 pb-1 pt-2 text-xs font-bold uppercase tracking-wide text-tinta-2">{g}</h4>
            <ul className="divide-y divide-garis">
              {daftar.filter((f) => (f.grup || 'Umum') === g).map((f) => {
                const mati = f.pengecualian.filter((p) => !p.aktif).length, hidup = f.pengecualian.length - mati;
                return (
                  <li key={f.kode} className="flex flex-wrap items-center gap-3 px-3 py-3">
                    <div className="min-w-0 flex-1 basis-56">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">{f.nama}{!f.aktif && <Lencana warna="merah">Nonaktif</Lencana>}
                        {mati > 0 && <Lencana warna="merah">{mati} dimatikan khusus</Lencana>}{hidup > 0 && <Lencana warna="hijau">{hidup} dibuka khusus</Lencana>}</p>
                      {f.keterangan && <p className="mt-0.5 text-xs text-tinta-2">{f.keterangan}</p>}
                      {f.catatan && <p className="mt-0.5 text-xs text-[#8a6320]">{f.catatan}</p>}
                    </div>
                    <Tombol kecil varian="kedua" ikon={<Users className="size-3.5" />} onClick={() => setAtur(f.kode)}>Atur khusus</Tombol>
                    <Sakelar nilai={f.aktif} disabled={simpan.isPending} ariaLabel={`${f.nama}: aktif untuk semua`}
                      ubah={(v) => simpan.mutate({ kode: f.kode, aktif: v, pengecualian: f.pengecualian })} />
                  </li>
                );
              })}
            </ul>
          </Kartu>
        </motion.div>
      ))}
      {!daftar.length && <Kartu className="p-8 text-center text-sm text-tinta-2">Tidak ada fitur yang cocok.</Kartu>}
      <JendelaFitur a={a} d={d} f={fiturAtur} tutup={() => setAtur(null)} memuat={simpan.isPending}
        simpan={(b) => simpan.mutate(b, { onSuccess: () => setAtur(null) })} />
    </div>
  );
}

function JendelaFitur({ a, d, f, tutup, simpan, memuat }: {
  a: Aplikasi; d: KendaliFitur; f: FiturApp | null; tutup: () => void; memuat: boolean;
  simpan: (b: { kode: string; aktif: boolean; pengecualian: PengecualianFitur[] }) => void;
}) {
  const pakaiS = d.cakupan.includes('satker'), pakaiP = d.cakupan.includes('peran'), pakaiU = d.cakupan.includes('pengguna');
  const desktop = a.info?.jenis === 'desktop';
  const satuanU = a.info?.istilah?.pengguna ?? (desktop ? 'Laptop' : 'Pengguna');
  const [aktif, setAktif] = useState(true);
  const [daftar, setDaftar] = useState<PengecualianFitur[]>([]);
  const [baru, setBaru] = useState<{ satkerId: number; peran: string; penggunaId: string; aktif: boolean }>({ satkerId: 0, peran: '', penggunaId: '', aktif: false });
  useEffect(() => {
    if (!f) return;
    setAktif(f.aktif); setDaftar(f.pengecualian.map((p) => ({ ...p })));
    setBaru({ satkerId: 0, peran: '', penggunaId: '', aktif: !f.aktif });
  }, [f]);
  const satker = useQuery({ queryKey: ['satker', a.id], enabled: !!f && pakaiS, queryFn: () => api<SatkerApp[]>(`/aplikasi/${a.id}/satker`) });
  const sumberU = pakaiS ? (baru.satkerId ? `/aplikasi/${a.id}/satker/${baru.satkerId}/pengguna` : null) : `/aplikasi/${a.id}/pengguna`;
  const pengguna = useQuery({ queryKey: ['pengguna-fitur', a.id, sumberU], enabled: !!f && pakaiU && !!sumberU, queryFn: () => api<PenggunaApp[]>(sumberU!) });
  const namaSatker = (id?: number | null) => (id ? satker.data?.find((s) => s.id === id)?.nama ?? `Satker #${id}` : null);
  const namaPeran = (k?: string | null) => (k ? d.peran.find((p) => p.kode === k)?.nama ?? k : null);
  const uraian = (p: PengecualianFitur) => [namaSatker(p.satkerId), namaPeran(p.peran), p.penggunaId != null ? (p.label || `${satuanU} #${p.penggunaId}`) : null].filter(Boolean).join(' · ');
  const opsiU = (pengguna.data ?? []).filter((u) => !u.undangan && (!baru.peran || u.peran === baru.peran));
  const kunciP = (p: PengecualianFitur) => `${p.satkerId ?? ''}|${p.peran ?? ''}|${p.penggunaId ?? ''}`;
  const kosongBaru = !baru.satkerId && !baru.peran && !baru.penggunaId;
  const tambah = () => {
    const u = opsiU.find((x) => String(x.id) === baru.penggunaId);
    const p: PengecualianFitur = {
      satkerId: baru.satkerId || null, peran: baru.peran || null, aktif: baru.aktif,
      penggunaId: baru.penggunaId ? (typeof u?.id === 'number' ? u.id : baru.penggunaId) : null,
      label: u ? `${u.nama}${u.username && u.username !== u.nama ? ` (${u.username})` : ''}` : null,
    };
    setDaftar((l) => [...l.filter((x) => kunciP(x) !== kunciP(p)), p]);
    setBaru((b) => ({ ...b, penggunaId: '' }));
  };
  const berubah = !!f && (aktif !== f.aktif || JSON.stringify(daftar) !== JSON.stringify(f.pengecualian));
  return (
    <Jendela buka={!!f} tutup={tutup} lebar="max-w-2xl" judul={f ? `Atur fitur: ${f.nama}` : ''}
      kaki={<><Tombol varian="kedua" onClick={tutup}>Batal</Tombol><Tombol memuat={memuat} disabled={!berubah} onClick={() => f && simpan({ kode: f.kode, aktif, pengecualian: daftar })}>Simpan</Tombol></>}>
      {f && (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-garis p-4">
            <span><span className="block text-sm font-semibold">Aktif untuk semua</span><span className="text-xs text-tinta-2">Berlaku bagi yang tidak punya pengaturan khusus di bawah.</span></span>
            <Sakelar nilai={aktif} ubah={setAktif} ariaLabel="Aktif untuk semua" />
          </div>

          <div>
            <h4 className="mb-2 text-sm font-semibold">Pengaturan khusus ({daftar.length})</h4>
            {daftar.length === 0 ? <p className="rounded-2xl bg-kertas-2 p-4 text-sm text-tinta-2">Belum ada. Semua mengikuti pengaturan “aktif untuk semua”.</p> : (
              <ul className="divide-y divide-garis rounded-2xl border border-garis">
                {daftar.map((p) => (
                  <li key={kunciP(p)} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <span className="min-w-0 flex-1 basis-48 text-sm font-semibold [overflow-wrap:anywhere]">{uraian(p)}</span>
                    <button type="button" onClick={() => setDaftar((l) => l.map((x) => (kunciP(x) === kunciP(p) ? { ...x, aktif: !x.aktif } : x)))}>
                      <Lencana warna={p.aktif ? 'hijau' : 'merah'}>{p.aktif ? 'Aktif' : 'Nonaktif'} · ubah</Lencana></button>
                    <button type="button" aria-label="Hapus pengaturan khusus" className="rounded-lg p-1.5 text-tinta-2 hover:bg-bata-muda hover:text-bata" onClick={() => setDaftar((l) => l.filter((x) => kunciP(x) !== kunciP(p)))}><Trash2 className="size-4" /></button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-2xl border border-dashed border-garis p-4">
            <h4 className="mb-3 text-sm font-semibold">Tambah pengaturan khusus</h4>
            <div className="grid gap-3 sm:grid-cols-2">
              {pakaiS && <Pilih label="Satker" nilai={baru.satkerId} ubah={(v) => setBaru((b) => ({ ...b, satkerId: v, penggunaId: '' }))}
                opsi={[{ nilai: 0, label: 'Semua satker' }, ...(satker.data ?? []).map((s) => ({ nilai: s.id, label: s.nama, teks: s.nama, keterangan: s.kode }))]} />}
              {pakaiP && d.peran.length > 1 && <Pilih label="Peran" nilai={baru.peran} ubah={(v) => setBaru((b) => ({ ...b, peran: v, penggunaId: '' }))}
                opsi={[{ nilai: '', label: 'Semua peran' }, ...d.peran.map((p) => ({ nilai: p.kode, label: p.nama, keterangan: p.keterangan }))]} />}
              {pakaiU && <Pilih label={desktop ? 'Laptop / pegawai (opsional)' : `${satuanU} (opsional)`} nilai={baru.penggunaId} disabled={!sumberU}
                placeholder={!sumberU ? 'Pilih satker dulu' : pengguna.isLoading ? 'Memuat…' : 'Semua pengguna'}
                ubah={(v) => setBaru((b) => ({ ...b, penggunaId: v }))}
                opsi={[{ nilai: '', label: desktop ? 'Semua laptop' : `Semua ${satuanU.toLowerCase()}` }, ...opsiU.map((u) => ({ nilai: String(u.id), label: u.nama, teks: `${u.nama} ${u.username}`, keterangan: [u.username, namaPeran(u.peran)].filter(Boolean).join(' · ') }))]} />}
              <div className="flex items-end justify-between gap-3 sm:col-span-2">
                <label className="flex items-center gap-3 text-sm font-semibold"><Sakelar nilai={baru.aktif} ubah={(v) => setBaru((b) => ({ ...b, aktif: v }))} ariaLabel="Status khusus" />{baru.aktif ? 'Aktifkan untuk mereka' : 'Nonaktifkan untuk mereka'}</label>
                <Tombol kecil ikon={<Plus className="size-4" />} disabled={kosongBaru} onClick={tambah}>Tambah</Tombol>
              </div>
            </div>
            {kosongBaru && <p className="mt-2 text-xs text-tinta-2">Pilih setidaknya satu: {[pakaiS && 'satker', pakaiP && d.peran.length > 1 && 'peran', pakaiU && satuanU.toLowerCase()].filter(Boolean).join(', ')}.</p>}
          </div>
        </div>
      )}
    </Jendela>
  );
}

const desimal = (n: number) => n.toLocaleString('id-ID');
function Geser({ i, nilai, ubah }: { i: IsianPengaturan; nilai: number; ubah: (v: number) => void }) {
  const { min = 0, max = 100, langkah = 1, satuan = '' } = i, bawaan = typeof i.bawaan === 'number' ? i.bawaan : undefined, id = `geser-${i.kunci}`;
  const geser = (n: number) => ubah(Math.min(max, Math.max(min, n)));
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3"><label htmlFor={id} className="text-[13px] font-semibold">{i.label}</label><output htmlFor={id} className="font-semibold tabular-nums">{desimal(nilai)}{satuan === '%' ? '%' : ` ${satuan}`}</output></div>
      <div className="mt-1.5 flex items-center gap-2">
        <button type="button" aria-label={`Kurangi ${i.label.toLowerCase()}`} disabled={nilai <= min} onClick={() => geser(nilai - langkah)} className="grid size-10 shrink-0 place-items-center rounded-xl border border-garis transition hover:border-tinta-2/40 disabled:opacity-40"><Minus className="size-4" /></button>
        <input id={id} type="range" min={min} max={max} step={langkah} value={nilai} onChange={(e) => ubah(Number(e.target.value))} className="h-10 min-w-0 flex-1 cursor-pointer accent-hutan" />
        <button type="button" aria-label={`Tambah ${i.label.toLowerCase()}`} disabled={nilai >= max} onClick={() => geser(nilai + langkah)} className="grid size-10 shrink-0 place-items-center rounded-xl border border-garis transition hover:border-tinta-2/40 disabled:opacity-40"><Plus className="size-4" /></button>
      </div>
      <p className="mt-1 flex flex-wrap items-center justify-between gap-x-3 text-xs text-tinta-2"><span>{i.bantuan}</span>{bawaan !== undefined && nilai !== bawaan && <button type="button" onClick={() => ubah(bawaan)} className="font-semibold text-hutan underline underline-offset-2">Kembalikan ke {desimal(bawaan)}{satuan === '%' ? '%' : ` ${satuan}`}</button>}</p>
    </div>
  );
}
type ItemUrutan = NonNullable<IsianPengaturan['item']>[number];
function BarisUrutan({ m, tampil, awal, akhir, geser, ubah }: { m: ItemUrutan; tampil: boolean; awal: boolean; akhir: boolean; geser: (n: number) => void; ubah: (v: boolean) => void }) {
  const seret = useDragControls(), tombol = 'grid size-10 place-items-center rounded-lg text-tinta-2 transition hover:bg-kertas-2 hover:text-tinta disabled:opacity-30';
  return (
    <Reorder.Item value={m.kunci} dragListener={false} dragControls={seret} className="flex items-center gap-1 border-b border-garis/60 bg-kartu py-1.5 pr-3 last:border-0">
      <span aria-hidden onPointerDown={(e) => seret.start(e)} className="hidden size-10 cursor-grab touch-none place-items-center text-tinta-2/60 active:cursor-grabbing sm:grid"><GripVertical className="size-4" /></span>
      <span className={cx('min-w-0 flex-1 pl-3 text-sm sm:pl-0', !tampil && 'text-tinta-2')}><span className="font-semibold">{m.label}</span>{(m.keterangan || m.tetap) && <span className="block text-xs text-tinta-2">{m.tetap ? 'Selalu tampil' : m.keterangan}</span>}</span>
      <button type="button" aria-label={`Naikkan ${m.label}`} disabled={awal} onClick={() => geser(-1)} className={tombol}><ArrowUp className="size-4" /></button>
      <button type="button" aria-label={`Turunkan ${m.label}`} disabled={akhir} onClick={() => geser(1)} className={tombol}><ArrowDown className="size-4" /></button>
      <Sakelar nilai={tampil} disabled={m.tetap} ubah={ubah} ariaLabel={`Tampilkan ${m.label}`} />
    </Reorder.Item>
  );
}
function Urutan({ i, nilai, ubah }: { i: IsianPengaturan; nilai: string; ubah: (v: string) => void }) {
  const daftar = nilai.split(',').map((x) => ({ kunci: x.replace(/^-/, ''), tampil: !x.startsWith('-') }));
  const tulis = (d: typeof daftar) => ubah(d.map((x) => (x.tampil ? '' : '-') + x.kunci).join(','));
  const pindah = (n: number, arah: number) => { const d = [...daftar], [x] = d.splice(n, 1); d.splice(n + arah, 0, x!); tulis(d); };
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 text-xs text-tinta-2"><span>{daftar.filter((x) => x.tampil).length} dari {daftar.length} menu tampil</span>
        {typeof i.bawaan === 'string' && nilai !== i.bawaan && <button type="button" onClick={() => ubah(String(i.bawaan))} className="py-1 font-semibold text-hutan underline underline-offset-2">Kembalikan ke susunan awal</button>}</div>
      <Reorder.Group axis="y" values={daftar.map((x) => x.kunci)} onReorder={(k: string[]) => tulis(k.map((y) => daftar.find((x) => x.kunci === y)!))} className="overflow-hidden rounded-2xl border border-garis">
        {daftar.map((x, n) => { const m = i.item?.find((y) => y.kunci === x.kunci); return m && <BarisUrutan key={x.kunci} m={m} tampil={x.tampil} awal={n === 0} akhir={n === daftar.length - 1} geser={(a) => pindah(n, a)} ubah={(v) => tulis(daftar.map((y) => (y.kunci === x.kunci ? { ...y, tampil: v } : y)))} />; })}
      </Reorder.Group>
    </div>
  );
}
function PratinjauMenu({ susunan, nilai, lebar, ringkas, huruf, ikon, jarak, kotak }: { kotak: { tinggi: number; huruf: number; ikon: number; sudut: number }; susunan?: IsianPengaturan; nilai: string; lebar: number; ringkas: number; huruf: number; ikon: number; jarak: number }) {
  const label = nilai.split(',').filter((x) => !x.startsWith('-')).slice(0, 6).map((x) => susunan?.item?.find((m) => m.kunci === x)?.label ?? x);
  const rapat = (r: boolean) => (r ? ringkas < 72 : lebar < 200);
  const kolom = (r: boolean) => (
    <div className="shrink-0 overflow-hidden rounded-2xl border border-garis bg-kartu py-3" style={{ width: r ? ringkas : lebar, paddingInline: rapat(r) ? 8 : 12 }}>
      <div className={cx('mb-3 flex items-center gap-2 border border-garis text-tinta-2', r ? 'mx-auto justify-center' : 'px-3')} style={{ height: kotak.tinggi, width: r ? Math.min(kotak.tinggi, ringkas - 14) : undefined, fontSize: kotak.huruf, borderRadius: kotak.sudut }}><Search size={kotak.ikon} className="shrink-0" />{!r && 'Cari…'}</div>
      {label.map((l, n) => (
        <div key={l} className={cx('flex items-center rounded-xl font-semibold', r ? 'justify-center' : rapat(r) ? 'gap-2 px-2' : 'gap-3 px-3', n === 1 ? 'bg-hutan-muda text-hutan' : 'text-tinta-2')} style={{ fontSize: huruf, paddingBlock: jarak, lineHeight: 1.5 }}>
          <span className="shrink-0 rounded-md border-2 border-current" style={{ width: ikon, height: ikon }} />{!r && <span className="truncate">{l}</span>}
        </div>
      ))}
    </div>
  );
  return (
    <div>
      <span className="mb-1.5 block text-[13px] font-semibold">Pratinjau ukuran sebenarnya</span>
      <div className="flex items-start gap-3 overflow-x-auto rounded-2xl border border-garis bg-kertas-2/60 p-3">{kolom(false)}{kolom(true)}</div>
      <p className="mt-1.5 text-xs text-tinta-2">Di laptop 1.366 px, isi halaman mendapat {desimal(1366 - lebar)} px, atau {desimal(1366 - ringkas)} px saat menu diringkas.</p>
    </div>
  );
}
function PratinjauSoal({ lebar, huruf, hurufKode }: { lebar: number; huruf: number; hurufKode: number }) {
  return (
    <div>
      <span className="mb-1.5 block text-[13px] font-semibold">Pratinjau</span>
      <div className="overflow-x-auto rounded-2xl border border-garis bg-kertas-2/60 p-3">
        <div className="grid min-w-[640px] items-stretch gap-3" style={{ gridTemplateColumns: `minmax(0, ${lebar}fr) minmax(0, ${100 - lebar}fr)` }}>
          <div className="rounded-2xl border border-garis bg-kartu p-4 leading-[1.6]" style={{ fontSize: huruf }}>
            <b className="block" style={{ fontSize: '1.08em' }}>Situasinya</b>
            <p className="mt-1.5">Seorang nasabah memulai bulan dengan saldo 200000. Ia menyetor 75000, lalu beberapa hari kemudian menarik 50000. Buku tabungannya mencatat saldo setelah setiap transaksi.</p>
          </div>
          <pre className="overflow-hidden rounded-2xl bg-[#0f1117] p-4 font-mono leading-[1.65] whitespace-pre-wrap text-[#eef0f4]" style={{ fontSize: hurufKode }}>{'saldo = 200_000\nprint(f"Saldo awal: {saldo}")\n# Tentukan perubahan nilai saldo.\nsaldo += ...'}</pre>
        </div>
      </div>
      <p className="mt-1.5 text-xs text-tinta-2">Petunjuk {desimal(lebar)}%, command line {desimal(100 - lebar)}%. Ukuran hurufnya sama dengan yang tampil di Tempa.</p>
    </div>
  );
}

function PratinjauVisual({ semua, materi, tinggi, lebar, huruf }: { semua: number; materi: number; tinggi: number; lebar: number; huruf: number }) {
  const [layar, setLayar] = useState(768);
  const pakai = Math.min(tinggi, Math.max(200, layar - 100 - 330)), k = 0.6;
  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2"><span className="text-[13px] font-semibold">Pratinjau</span>
        <span className="flex gap-1">{[768, 900, 1080].map((t) => <button key={t} type="button" aria-pressed={layar === t} onClick={() => setLayar(t)} className={cx('rounded-lg border px-2.5 py-1.5 text-xs font-semibold', layar === t ? 'border-hutan bg-hutan-muda text-hutan' : 'border-garis text-tinta-2')}>Layar {t}</button>)}</span></div>
      <div className="overflow-x-auto rounded-2xl border border-garis bg-kertas-2/60 p-3">
        <div className="min-w-[560px] rounded-2xl border border-garis bg-kartu p-4">
          <b className="block leading-tight" style={{ fontSize: 28 * k * semua / 100 }}>Output pertama</b>
          <p className="mt-1.5 leading-relaxed" style={{ fontSize: materi * k }}>Program adalah daftar perintah. Komputer menjalankannya satu per satu, dari atas ke bawah.</p>
          <div className="mx-auto mt-3 overflow-hidden rounded-xl border border-garis" style={{ width: `${lebar}%` }}>
            <p className="border-b border-garis px-3 py-1.5 font-bold" style={{ fontSize: huruf * k }}>Program dibaca dari atas ke bawah</p>
            <div className="flex items-center justify-center p-2" style={{ height: pakai * k }}><svg viewBox="0 0 400 300" className="h-full w-full" aria-hidden><rect x="90" y="8" width="220" height="92" rx="6" fill="#141a33" />{['print("Baris pertama")', 'print("Baris kedua")', 'print()', 'print("Selesai")'].map((t, n) => <text key={t} x="112" y={30 + n * 20} fontSize="11" fontFamily="monospace" fill="#eef0f4">{t}</text>)}<rect x="90" y="116" width="220" height="110" rx="6" fill="none" stroke="currentColor" strokeWidth="1.5" /><text x="102" y="136" fontSize="10" fill="currentColor">Output</text></svg></div>
            <p className="border-t border-garis px-3 py-2 leading-relaxed" style={{ fontSize: huruf * k }}>Program ini punya empat baris. <b>Interpreter</b> membacanya satu per satu mulai dari baris 1. Ia tidak melompat dan tidak mengintip baris berikutnya.</p>
          </div>
        </div>
      </div>
      <p className="mt-1.5 text-xs text-tinta-2">Diperkecil menjadi 60%. {pakai < tinggi ? `Di layar setinggi ${layar} px, gambarnya dibatasi ${desimal(pakai)} px supaya penjelasannya terlihat.` : `Di layar setinggi ${layar} px, tinggi gambarnya ${desimal(pakai)} px.`}</p>
    </div>
  );
}

function TabPengaturan({ a }: { a: Aplikasi }) {
  const qc = useQueryClient(); const { beri } = useNotif();
  const q = useQuery({ queryKey: ['pengaturan', a.id], queryFn: () => api<SkemaPengaturan>(`/aplikasi/${a.id}/pengaturan`) });
  const [ubahan, setUbahan] = useState<Record<string, string | number | boolean>>({});
  useEffect(() => setUbahan({}), [q.data]);
  const simpan = useMutation({
    mutationFn: () => api(`/aplikasi/${a.id}/pengaturan`, { method: 'PATCH', body: { nilai: ubahan } }),
    onSuccess: () => { beri('Pengaturan disimpan.'); qc.invalidateQueries({ queryKey: ['pengaturan', a.id] }); },
    onError: (e: Error) => beri(e.message, 'galat'),
  });
  if (q.isLoading) return <Memuat />;
  if (q.isError) return <Kartu className="p-6 text-sm text-bata">{(q.error as Error).message}</Kartu>;
  const nilai = (i: IsianPengaturan) => (i.kunci in ubahan ? ubahan[i.kunci] : i.nilai);
  const set = (i: IsianPengaturan, v: string | number | boolean) => setUbahan((u) => { const x = { ...u }; if (v === i.nilai) delete x[i.kunci]; else x[i.kunci] = v; return x; });
  const semuaIsian = q.data!.bagian.flatMap((b) => b.isian);
  const cari = (k?: string) => (k ? semuaIsian.find((x) => x.kunci === k) : undefined);
  const angka = (i?: IsianPengaturan) => (i ? Number(String(nilai(i) ?? '').replace(',', '.')) : NaN);
  return (
    <div className="space-y-5">
      {q.data!.bagian.map((b, bi) => (
        <motion.div key={b.judul} {...urut(bi)}>
          <Kartu className="p-5 sm:p-6">
            <h3 className="font-display text-lg font-semibold">{b.judul}</h3>
            {b.keterangan && <p className="mt-0.5 text-sm text-tinta-2">{b.keterangan}</p>}
            <div className="mt-4 space-y-5">
              {b.isian.map((i) => (
                <div key={i.kunci}>
                  {i.jenis === 'pilihan' && (
                    <div>
                      <span className="mb-2 block text-[13px] font-semibold">{i.label}</span>
                      <div className="grid gap-2 sm:grid-cols-3">
                        {(i.opsi ?? []).map((o) => {
                          const aktif = nilai(i) === o.nilai;
                          return (
                            <motion.button key={o.nilai} type="button" whileTap={{ scale: 0.98 }} onClick={() => set(i, o.nilai)}
                              className={cx('rounded-2xl border p-3 text-left transition', aktif ? 'border-hutan bg-hutan-muda/50 ring-4 ring-hutan/10' : 'border-garis hover:border-tinta-2/40')}>
                              <span className="flex items-center gap-2 text-sm font-semibold">{aktif ? <CheckCircle2 className="size-4 text-hutan" /> : <span className="size-4 rounded-full border-2 border-garis" />}{o.label}</span>
                              {o.keterangan && <span className="mt-1 block text-xs text-tinta-2">{o.keterangan}</span>}
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  {(i.jenis === 'teks' || i.jenis === 'angka') && (
                    <Isian label={i.label} bantuan={i.bantuan} type={i.jenis === 'angka' ? 'number' : 'text'} min={i.min} max={i.max} value={String(nilai(i) ?? '')}
                      onChange={(e) => set(i, i.jenis === 'angka' ? Number(e.target.value) : e.target.value)} />
                  )}
                  {i.jenis === 'urutan' && <Urutan i={i} nilai={String(nilai(i))} ubah={(v) => set(i, v)} />}
                  {i.jenis === 'geser' && <Geser i={i} nilai={Number(nilai(i))} ubah={(v) => set(i, v)} />}
                  {i.jenis === 'peta' && (() => {
                    const iLat = cari(i.kunciLat), iLng = cari(i.kunciLng), iRad = cari(i.kunciRadius), iTol = cari(i.kunciToleransi);
                    if (!iLat || !iLng) return null;
                    return (
                      <div>
                        <span className="mb-1.5 block text-[13px] font-semibold">{i.label}</span>
                        <PetaTitik lat={angka(iLat)} lng={angka(iLng)} radius={iRad ? angka(iRad) : 0} toleransi={iTol ? angka(iTol) : 0}
                          awal={{ lat: Number(String(iLat.nilai)), lng: Number(String(iLng.nilai)) }}
                          ubah={(la, ln) => { set(iLat, typeof iLat.nilai === 'number' ? la : String(la)); set(iLng, typeof iLng.nilai === 'number' ? ln : String(ln)); }} />
                        {i.bantuan && <p className="mt-1.5 text-xs text-tinta-2">{i.bantuan}</p>}
                      </div>
                    );
                  })()}
                  {i.jenis === 'saklar' && (
                    <div className="flex items-center justify-between gap-3"><span><span className="block text-sm font-semibold">{i.label}</span>{i.bantuan && <span className="text-xs text-tinta-2">{i.bantuan}</span>}</span>
                      <Sakelar nilai={Boolean(nilai(i))} ubah={(v) => set(i, v)} ariaLabel={i.label} /></div>
                  )}
                  {i.jenis === 'pilihan' && i.bantuan && <p className="mt-1.5 text-xs text-tinta-2">{i.bantuan}</p>}
                </div>
              ))}
              {b.isian.some((i) => i.kunci === 'menu_lebar') && <PratinjauMenu susunan={cari('menu_samping')} nilai={String(nilai(cari('menu_samping')!))} lebar={angka(cari('menu_lebar'))} ringkas={angka(cari('menu_ringkas'))} huruf={angka(cari('menu_huruf'))} ikon={angka(cari('menu_ikon'))} jarak={angka(cari('menu_jarak'))} kotak={{ tinggi: angka(cari('cari_tinggi')), huruf: angka(cari('cari_huruf')), ikon: angka(cari('cari_ikon')), sudut: angka(cari('cari_sudut')) }} />}
              {b.isian.some((i) => i.kunci === 'soal_lebar') && <PratinjauSoal lebar={angka(cari('soal_lebar'))} huruf={angka(cari('soal_huruf'))} hurufKode={angka(cari('kode_huruf'))} />}
              {b.isian.some((i) => i.kunci === 'visual_tinggi') && <PratinjauVisual semua={angka(cari('huruf_semua'))} materi={angka(cari('materi_huruf'))} tinggi={angka(cari('visual_tinggi'))} lebar={angka(cari('visual_lebar'))} huruf={angka(cari('visual_huruf'))} />}
            </div>
          </Kartu>
        </motion.div>
      ))}
      <AnimatePresence>
        {Object.keys(ubahan).length > 0 && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} className="sticky bottom-4 z-10 flex flex-wrap items-center justify-end gap-2 rounded-2xl border border-garis bg-kartu/95 p-3 shadow-xl backdrop-blur">
            <span className="mr-auto text-sm text-tinta-2">{Object.keys(ubahan).length} perubahan belum disimpan</span>
            <Tombol varian="kedua" onClick={() => setUbahan({})}>Batal</Tombol>
            <Tombol memuat={simpan.isPending} onClick={() => simpan.mutate()}>Simpan</Tombol>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const OPSI_IZIN = [
  { nilai: 'baca' as const, label: 'Baca saja', keterangan: 'Membaca POK berlaku (MAK, volume, satuan, jumlah) & melaporkan pemakaian' },
  { nilai: 'unggah' as const, label: 'Baca + unggah draf', keterangan: 'Boleh mengunggah PDF POK sebagai draf (PPK tetap menetapkan di Auto POK)' },
  { nilai: 'tetapkan' as const, label: 'Baca + unggah + tetapkan', keterangan: 'Boleh langsung menetapkan PDF yang diunggah menjadi POK berlaku' },
];
type StatusPok = { terhubung: false } | {
  terhubung: true; alamat: string; disimpan: string; oleh: string | null; galat?: string; aplikasi?: { izin?: string; namaKunci?: string } | null;
  satker: { id: number; kode: string; nama: string; dikenali: boolean; satkerPok?: { kode: string; nama: string }; berlaku?: string | null; draf?: string | null; galat?: string | null }[];
};
function TabIntegrasiPok({ a }: { a: Aplikasi }) {
  const qc = useQueryClient(); const { beri, tanya } = useNotif();
  const q = useQuery({ queryKey: ['integrasi-pok', a.id], queryFn: () => api<StatusPok>(`/aplikasi/${a.id}/integrasi-pok`) });
  const semua = useQuery({ queryKey: ['aplikasi'], queryFn: () => api<Aplikasi[]>('/aplikasi') });
  const sumber = (semua.data ?? []).filter((x) => x.id !== a.id && x.aktif && punya(x, 'kunci-integrasi'));
  const [pilih, setPilih] = useState<number | null>(null);
  const [izin, setIzin] = useState<'baca' | 'unggah' | 'tetapkan'>('baca');
  const [manual, setManual] = useState(false);
  const [f, setF] = useState({ url: 'https://', kunci: '' });
  useEffect(() => { if (pilih === null && sumber[0]) setPilih(sumber[0].id); }, [sumber, pilih]);
  const segar = () => qc.invalidateQueries({ queryKey: ['integrasi-pok', a.id] });
  const otomatis = useMutation({ mutationFn: () => api(`/aplikasi/${a.id}/integrasi-pok/otomatis`, { body: { sumber: pilih, izin } }),
    onSuccess: () => { beri('Seemitra tersambung ke Auto POK.'); segar(); }, onError: (e: Error) => beri(e.message, 'galat') });
  const simpanManual = useMutation({ mutationFn: () => api(`/aplikasi/${a.id}/integrasi-pok`, { body: f }),
    onSuccess: () => { beri('Sambungan disimpan.'); setManual(false); setF({ url: 'https://', kunci: '' }); segar(); }, onError: (e: Error) => beri(e.message, 'galat') });
  const putus = async () => {
    if (!(await tanya({ judul: 'Putuskan sambungan Auto POK?', bahaya: true, ya: 'Putuskan', teks: 'Seemitra tidak bisa lagi membaca POK dan mengirim pemakaian honor. Kunci di Auto POK sebaiknya dicabut juga.' }))) return;
    try { await api(`/aplikasi/${a.id}/integrasi-pok/putus`, { method: 'POST' }); beri('Sambungan diputus.'); segar(); } catch (e) { beri((e as Error).message, 'galat'); }
  };
  if (q.isLoading) return <Memuat />;
  if (q.isError) return <Kartu className="p-6 text-sm text-bata">{(q.error as Error).message}</Kartu>;
  const s = q.data!;
  const formManual = (
    <div className="space-y-3">
      <Isian label="Alamat Auto POK" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} maxLength={200} />
      <Isian label="Kunci API" sandi value={f.kunci} onChange={(e) => setF({ ...f, kunci: e.target.value })} maxLength={200} bantuan={s.terhubung ? 'Kosongkan untuk memakai kunci yang sekarang.' : 'Diawali "apok_". Buat di tab Kunci integrasi pada aplikasi Auto POK.'} />
      <div className="flex justify-end gap-2"><Tombol kecil varian="kedua" onClick={() => setManual(false)}>Batal</Tombol><Tombol kecil memuat={simpanManual.isPending} disabled={f.url.length < 10} onClick={() => simpanManual.mutate()}>Uji & simpan</Tombol></div>
    </div>
  );
  return (
    <div className="space-y-5">
      {s.terhubung ? (
        <Kartu className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start gap-3">
            <span className={cx('grid size-11 place-items-center rounded-2xl', s.galat ? 'bg-bata-muda text-bata' : 'bg-daun-muda text-daun')}>{s.galat ? <AlertTriangle className="size-5" /> : <Plug className="size-5" />}</span>
            <div className="min-w-0 flex-1 basis-52">
              <h3 className="font-display text-lg font-semibold">{s.galat ? 'Sambungan bermasalah' : 'Tersambung ke Auto POK'}</h3>
              <div className="text-sm break-all text-tinta-2">{s.alamat}</div>
              <div className="text-xs text-tinta-2">Disimpan {tanggal(s.disimpan, true)}{s.oleh ? ` oleh ${s.oleh}` : ''}{s.aplikasi?.izin ? ` · izin ${s.aplikasi.izin}` : ''}</div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Tombol kecil varian="kedua" onClick={() => { setManual(!manual); setF({ url: s.alamat, kunci: '' }); }}>Ubah</Tombol>
              <Tombol kecil varian="hantu" className="text-bata hover:bg-bata-muda hover:text-bata" onClick={putus}>Putuskan</Tombol>
            </div>
          </div>
          {s.galat && <p className="mt-3 rounded-xl bg-bata-muda px-3 py-2 text-sm text-bata">{s.galat}</p>}
          <AnimatePresence>{manual && <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mt-4 overflow-hidden border-t border-garis pt-4">{formManual}</motion.div>}</AnimatePresence>
        </Kartu>
      ) : (
        <Kartu className="p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-kuningan-muda text-kuningan"><Zap className="size-5" /></span>
            <div><h3 className="font-display text-lg font-semibold">Sambungkan otomatis</h3>
              <p className="text-sm text-tinta-2">Master Admin membuat kunci di Auto POK lalu langsung memasangnya di {a.nama}. Kunci tidak perlu disalin-tempel dan tidak pernah tampil di layar.</p></div>
          </div>
          {sumber.length ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Pilih label="Aplikasi Auto POK" nilai={pilih} ubah={setPilih} opsi={sumber.map((x) => ({ nilai: x.id, label: x.nama, keterangan: x.url.replace(/^https?:\/\//, '') }))} />
              <Pilih label="Izin" nilai={izin} ubah={setIzin} opsi={OPSI_IZIN} lebarMenu={340} />
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <Tombol memuat={otomatis.isPending} disabled={!pilih} ikon={<Zap className="size-4" />} onClick={() => otomatis.mutate()}>Sambungkan otomatis</Tombol>
                <Tombol varian="hantu" onClick={() => setManual(!manual)}>Isi manual</Tombol>
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-xl bg-kertas-2/70 p-3 text-sm text-tinta-2">Belum ada aplikasi Auto POK yang tersambung ke Master Admin. Sambungkan Auto POK dulu, atau <button onClick={() => setManual(true)} className="font-semibold text-hutan underline">isi manual</button>.</div>
          )}
          <AnimatePresence>{manual && <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mt-4 overflow-hidden border-t border-garis pt-4">{formManual}</motion.div>}</AnimatePresence>
        </Kartu>
      )}
      {s.terhubung && s.satker?.length > 0 && (
        <div>
          <h3 className="mb-2 font-display text-lg font-semibold">Pengenalan satker</h3>
          <p className="mb-3 text-sm text-tinta-2">Setiap satker {a.nama} dikenali otomatis oleh Auto POK lewat kode BPS atau namanya.</p>
          <DaftarResponsif baris={s.satker} kunci={(x) => x.id}
            kolom={[
              { judul: 'Satker', utama: true, isi: (x) => <span className="font-semibold">{x.nama} <span className="font-normal text-tinta-2">· {x.kode}</span></span> },
              { judul: 'Status', isi: (x) => x.dikenali ? <Lencana warna="hijau">Dikenali{x.satkerPok ? ` · ${x.satkerPok.kode}` : ''}</Lencana> : x.galat ? <Lencana warna="merah">{x.galat}</Lencana> : <Lencana>Belum ada di Auto POK</Lencana> },
              { judul: 'POK berlaku', isi: (x) => <span>{x.dikenali ? (x.berlaku ?? 'belum ditetapkan') : '—'}{x.draf && <span className="text-xs text-kuningan"> · draf {x.draf}</span>}</span> },
            ]} />
        </div>
      )}
    </div>
  );
}

function TabKunci({ a }: { a: Aplikasi }) {
  const qc = useQueryClient(); const { beri, tanya } = useNotif();
  const q = useQuery({ queryKey: ['kunci', a.id], queryFn: () => api<KunciApp[]>(`/aplikasi/${a.id}/kunci-integrasi`) });
  const [buka, setBuka] = useState(false);
  const [baru, setBaru] = useState<{ nama: string; izin: 'baca' | 'unggah' | 'tetapkan' }>({ nama: '', izin: 'baca' });
  const [rahasia, setRahasia] = useState<{ judul: string; nilai: string; ket: string } | null>(null);
  const segar = () => qc.invalidateQueries({ queryKey: ['kunci', a.id] });
  const buat = useMutation({ mutationFn: () => api<{ kunci: string }>(`/aplikasi/${a.id}/kunci-integrasi`, { body: baru }),
    onSuccess: (r) => { setBuka(false); setBaru({ nama: '', izin: 'baca' }); segar(); setRahasia({ judul: 'Kunci API baru', nilai: r.kunci, ket: 'Tempel di aplikasi yang akan membaca POK. Perlakukan seperti password; bila hilang, cabut lalu buat yang baru.' }); },
    onError: (e: Error) => beri(e.message, 'galat') });
  const ubah = async (k: KunciApp, body: Record<string, unknown>, konfirmasi?: string) => {
    if (konfirmasi && !(await tanya({ judul: 'Cabut kunci?', teks: konfirmasi, bahaya: true, ya: 'Cabut' }))) return;
    try { await api(`/aplikasi/${a.id}/kunci-integrasi/${k.id}`, { method: 'PATCH', body }); beri(body.cabut ? 'Kunci dicabut.' : 'Izin diperbarui.'); segar(); } catch (e) { beri((e as Error).message, 'galat'); }
  };
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <p className="min-w-0 flex-1 basis-64 text-sm text-tinta-2">Kunci dipakai aplikasi lain (mis. Seemitra Lite) untuk membaca POK. Satu kunci berlaku untuk semua satker; satker dikenali dari kodenya.</p>
        <Tombol ikon={<Plus className="size-4" />} onClick={() => setBuka(true)}>Buat kunci</Tombol>
      </div>
      {q.isLoading ? <Memuat /> : q.isError ? <Kartu className="p-6 text-sm text-bata">{(q.error as Error).message}</Kartu> : (
        <DaftarResponsif baris={q.data ?? []} kunci={(k) => k.id} kosong="Belum ada kunci integrasi."
          kolom={[
            { judul: 'Nama', utama: true, isi: (k) => <span className={cx('font-semibold', k.dicabutPada && 'text-tinta-2 line-through')}>{k.nama}</span> },
            { judul: 'Kunci', isi: (k) => <code className="text-xs">apok_{k.awalan}_…</code> },
            { judul: 'Izin', isi: (k) => k.dicabutPada ? <Lencana warna="merah">Dicabut</Lencana> : <Pilih kecil className="w-full min-w-[160px]" nilai={k.izin} ubah={(v) => ubah(k, { izin: v })} opsi={OPSI_IZIN} lebarMenu={340} ariaLabel={`Izin ${k.nama}`} /> },
            { judul: 'Terakhir dipakai', isi: (k) => <span className="text-tinta-2">{k.dipakaiPada ? `${tanggal(k.dipakaiPada, true)}${k.dipakaiIp ? ` · ${k.dipakaiIp}` : ''}` : 'belum pernah'}</span> },
          ]}
          aksi={(k) => !k.dicabutPada && <Tombol kecil varian="hantu" ikon={<Trash2 className="size-3.5" />} className="text-bata hover:bg-bata-muda hover:text-bata" onClick={() => ubah(k, { cabut: true }, `Aplikasi yang memakai "${k.nama}" langsung tidak bisa membaca POK.`)}>Cabut</Tombol>} />
      )}
      <Jendela buka={buka} tutup={() => setBuka(false)} judul="Buat kunci integrasi" kaki={<><Tombol varian="kedua" onClick={() => setBuka(false)}>Batal</Tombol><Tombol memuat={buat.isPending} disabled={baru.nama.trim().length < 3} onClick={() => buat.mutate()}>Buat</Tombol></>}>
        <div className="space-y-4">
          <Isian label="Nama kunci" value={baru.nama} onChange={(e) => setBaru({ ...baru, nama: e.target.value })} maxLength={80} placeholder="mis. Seemitra Lite" autoFocus />
          <Pilih label="Izin" nilai={baru.izin} ubah={(v) => setBaru({ ...baru, izin: v })} opsi={OPSI_IZIN} />
        </div>
      </Jendela>
      <JendelaRahasia data={rahasia} tutup={() => setRahasia(null)} />
    </>
  );
}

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
      <Kartu className="space-y-4 p-5 sm:p-6">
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
          <dl className="space-y-1 text-tinta-2">
            <div>Kode: <b className="text-tinta">{a.info?.aplikasi ?? '-'}</b></div>
            <div>Versi: <b className="text-tinta">{a.info?.versi ? `v${a.info.versi}` : 'belum dilaporkan'}</b>{a.info?.komit && <span> · build <code className="text-xs">{a.info.komit}</code></span>}</div>
            <div>Protokol: <b className="text-tinta">{a.info?.protokol ?? '-'}</b> · {pakaiSatker(a) ? 'multi-satker' : 'tanpa satker'}</div>
            <div>Peran: <b className="text-tinta">{a.info?.peran.map((p) => p.nama).join(', ') ?? '-'}</b></div>
            {a.info?.fitur && <div className="flex flex-wrap gap-1 pt-1">{a.info.fitur.map((x) => <Lencana key={x}>{x}</Lencana>)}</div>}
          </dl>
        </Kartu>
        <Tombol varian="hantu" ikon={<Trash2 className="size-4" />} onClick={hapus} className="w-full text-bata hover:bg-bata-muda hover:text-bata">Putuskan sambungan</Tombol>
      </div>
    </div>
  );
}

export function JendelaBukaSatker({ a, tutup }: { a: Aplikasi | null; tutup: () => void }) {
  const [cari, setCari] = useState('');
  const q = useQuery({ queryKey: ['satker', a?.id], enabled: !!a, queryFn: () => api<SatkerApp[]>(`/aplikasi/${a!.id}/satker`) });
  useEffect(() => { setCari(''); }, [a]);
  const daftar = (q.data ?? []).filter((s) => s.aktif && (!cari.trim() || `${s.nama} ${s.kode} ${s.kodeBps ?? ''}`.toLowerCase().includes(cari.trim().toLowerCase())));
  return (
    <Jendela buka={!!a} tutup={tutup} judul={a ? `Buka ${a.nama}` : ''}>
      <p className="mb-3 text-sm text-tinta-2">Pilih satker. Anda masuk sebagai admin aktif pertama di satker itu; untuk akun lain pakai <b>Masuk sebagai</b> di daftar pengguna.</p>
      <div className="mb-3 flex h-10 items-center gap-2 rounded-xl border border-garis bg-white px-3"><Search className="size-4 text-tinta-2" />
        <input autoFocus value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari satker…" className="h-full w-full min-w-0 bg-transparent text-sm outline-none" /></div>
      {q.isLoading ? <Memuat /> : (
        <div className="space-y-1.5">
          {daftar.map((s, i) => (
            <motion.div key={s.id} {...urut(i)} className="flex items-center gap-3 rounded-2xl border border-garis p-3">
              <Building2 className="size-5 shrink-0 text-hutan" />
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{s.nama}</span><span className="text-xs text-tinta-2">{s.kode} · {s.jumlahPengguna} pengguna</span></span>
              {a && <TombolBuka kecil varian="kedua" a={a} satkerId={s.id}>Buka</TombolBuka>}
            </motion.div>
          ))}
          {!daftar.length && <p className="py-6 text-center text-sm text-tinta-2">Tidak ada satker aktif{cari ? ' yang cocok' : ''}.</p>}
        </div>
      )}
    </Jendela>
  );
}
