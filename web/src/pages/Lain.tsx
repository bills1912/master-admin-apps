import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, Copy, KeyRound, Monitor, MonitorSmartphone, Search, ShieldCheck, ShieldOff, Smartphone, Trash2, UserPlus, Users } from 'lucide-react';
import { api } from '../lib/api';
import { useSesi } from '../lib/sesi';
import { tanggal } from '../lib/format';
import { Isian, Jendela, Judul, Kartu, Lencana, Memuat, Tombol, cx, urut, useNotif } from '../components/ui';
import { KotakKode, LatarJaringan } from './Masuk';
import { Kredit } from '../components/Kredit';

const NAMA_AKSI: Record<string, string> = {
  login: 'Masuk', logout: 'Keluar', login_gagal: 'Gagal masuk', login_2fa_gagal: 'Kode 2 langkah salah', akun_dikunci: 'Akun dikunci',
  ganti_password: 'Ganti password', aktifkan_2fa: 'Aktifkan 2 langkah', matikan_2fa: 'Matikan 2 langkah', login_perangkat_tepercaya: 'Masuk dari perangkat tepercaya', percayai_perangkat: 'Percayai perangkat', hapus_perangkat: 'Hapus perangkat tepercaya', hapus_semua_perangkat: 'Hapus semua perangkat tepercaya', reset_darurat: 'Reset darurat',
  tambah_aplikasi: 'Sambungkan aplikasi', ubah_aplikasi: 'Ubah sambungan', hapus_aplikasi: 'Putuskan aplikasi', buka_aplikasi: 'Buka aplikasi (login sekali klik)',
  tambah_satker: 'Tambah satker', ubah_satker: 'Ubah satker', aktifkan_satker: 'Aktifkan satker', nonaktifkan_satker: 'Nonaktifkan satker', tambah_satker_serentak: 'Tambah satker serentak',
  tambah_pengguna: 'Tambah pengguna', ubah_pengguna: 'Ubah pengguna', reset_password_pengguna: 'Reset password pengguna', hapus_pengguna: 'Hapus akun pengguna',
  tambah_akun_master: 'Tambah akun master', ubah_akun_master: 'Ubah akun master', batal_undangan: 'Batalkan undangan',
  akhiri_sesi: 'Akhiri sesi pengguna', akhiri_semua_sesi_satker: 'Keluarkan semua pengguna satker', ubah_pengaturan_aplikasi: 'Ubah pengaturan aplikasi', ubah_kendali_fitur: 'Ubah kendali fitur aplikasi', hapus_undangan: 'Hapus undangan', tautan_undangan_baru: 'Buat ulang tautan undangan',
  alamat_diperbarui: 'Alamat aplikasi diperbarui otomatis',
  ubah_cash_referral: 'Ubah status cash referral',
  setujui_pesanan: 'Setujui pembayaran pesanan', tolak_pesanan: 'Tolak pesanan', refund_pesanan: 'Refund pesanan',
  edit_kode_promo: 'Edit kode promo atau akses', hapus_kode_promo: 'Hapus kode promo atau akses',
  uji_beban: 'Menjalankan uji beban',
  buat_kode_promo: 'Buat kode promo atau akses', ubah_kode_promo: 'Nyalakan atau matikan kode',
  buat_kunci_integrasi: 'Buat kunci integrasi', ubah_kunci_integrasi: 'Ubah izin kunci integrasi', cabut_kunci_integrasi: 'Cabut kunci integrasi',
  hubungkan_auto_pok: 'Hubungkan Auto POK', putuskan_auto_pok: 'Putuskan Auto POK',
  atur_fasih: 'Atur integrasi Fasih SM', tarik_fasih: 'Tarik Fasih SM sekarang', hapus_fasih: 'Hapus integrasi Fasih SM', atur_fasih_satker: 'Atur layanan Fasih SM per satker',
};

export function FormGantiPassword({ wajib }: { wajib?: boolean }) {
  const { segarkan } = useSesi();
  const { beri } = useNotif();
  const [f, setF] = useState({ lama: '', baru: '', ulang: '' });
  const syarat = [['Minimal 12 karakter', f.baru.length >= 12], ['Mengandung huruf', /[A-Za-z]/.test(f.baru)], ['Mengandung angka', /\d/.test(f.baru)], ['Kedua isian sama', f.baru !== '' && f.baru === f.ulang]] as const;
  const m = useMutation({
    mutationFn: () => api('/auth/ganti-password', { body: { passwordLama: f.lama, passwordBaru: f.baru } }),
    onSuccess: async () => { beri('Password berhasil diganti.'); setF({ lama: '', baru: '', ulang: '' }); await segarkan(); },
    onError: (e: Error) => beri(e.message, 'galat'),
  });
  return (
    <form onSubmit={(e) => { e.preventDefault(); m.mutate(); }} className="space-y-4">
      {wajib && <p className="rounded-xl bg-kuningan-muda px-4 py-3 text-sm text-[#8a6320]">Demi keamanan, ganti password sementara Anda sebelum mulai.</p>}
      <Isian label="Password saat ini" sandi autoComplete="current-password" value={f.lama} onChange={(e) => setF({ ...f, lama: e.target.value })} />
      <Isian label="Password baru" sandi autoComplete="new-password" value={f.baru} onChange={(e) => setF({ ...f, baru: e.target.value })} />
      <Isian label="Ulangi password baru" sandi autoComplete="new-password" value={f.ulang} onChange={(e) => setF({ ...f, ulang: e.target.value })} />
      <ul className="grid grid-cols-2 gap-1.5 text-xs">{syarat.map(([t, ok]) => (
        <li key={t} className={cx('flex items-center gap-1.5', ok ? 'text-daun' : 'text-tinta-2')}>
          <motion.span animate={{ scale: ok ? [1, 1.4, 1] : 1 }} className={cx('grid size-4 place-items-center rounded-full text-[9px] font-bold', ok ? 'bg-daun text-white' : 'bg-kertas-2')}>{ok ? '✓' : ''}</motion.span>{t}</li>))}</ul>
      <Tombol type="submit" memuat={m.isPending} disabled={!syarat.every((x) => x[1]) || !f.lama} ikon={<KeyRound className="size-4" />}>Ganti password</Tombol>
    </form>
  );
}

export function WajibGanti() {
  const { user, keluar } = useSesi();
  return (
    <div className="relative grid min-h-svh place-items-center overflow-hidden bg-hutan p-5">
      <LatarJaringan />
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} className="relative w-full max-w-md">
        <Kartu className="p-7 shadow-[0_40px_80px_-30px_rgb(0_0_0/0.55)] sm:p-8">
          <div className="mb-5 flex items-center gap-3"><span className="grid size-11 place-items-center rounded-2xl bg-hutan-muda text-hutan"><ShieldCheck className="size-6" /></span>
            <div><h1 className="font-display text-2xl font-semibold">Halo, {user?.nama}</h1><p className="text-sm text-tinta-2">Satu langkah lagi sebelum mulai.</p></div></div>
          <FormGantiPassword wajib />
          <button onClick={() => keluar()} className="mt-4 text-sm text-tinta-2 underline hover:text-tinta">Keluar</button>
        </Kartu>
        <Kredit gelap className="mt-5" />
      </motion.div>
    </div>
  );
}

export function AkunKeamanan() {
  return (
    <>
      <Judul judul="Akun & Keamanan" sub="Lindungi akun yang memegang kendali semua aplikasi." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Kartu className="p-6"><h3 className="mb-4 font-display text-lg font-semibold">Ganti password</h3><FormGantiPassword /></Kartu>
        <DuaLangkah />
      </div>
      <AkunMaster />
    </>
  );
}

function DuaLangkah() {
  const { user, segarkan } = useSesi();
  const { beri } = useNotif();
  const [langkah, setLangkah] = useState<{ qr: string; rahasia: string } | null>(null);
  const [kode, setKode] = useState('');
  const [matikan, setMatikan] = useState(false);
  const mulai = useMutation({ mutationFn: () => api<{ qr: string; rahasia: string }>('/auth/2fa/mulai', { method: 'POST' }), onSuccess: (r) => { setLangkah(r); setKode(''); }, onError: (e: Error) => beri(e.message, 'galat') });
  const aktifkan = useMutation({ mutationFn: (k: string) => api('/auth/2fa/aktifkan', { body: { kode: k } }), onSuccess: async () => { beri('Verifikasi 2 langkah aktif.'); setLangkah(null); await segarkan(); }, onError: (e: Error) => { beri(e.message, 'galat'); setKode(''); } });
  const mati = useMutation({ mutationFn: (k: string) => api('/auth/2fa/matikan', { body: { kode: k } }), onSuccess: async () => { beri('Verifikasi 2 langkah dimatikan.'); setMatikan(false); await segarkan(); }, onError: (e: Error) => { beri(e.message, 'galat'); setKode(''); } });
  return (
    <Kartu className="p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="font-display text-lg font-semibold">Verifikasi 2 langkah</h3>
        {user?.totpAktif ? <Lencana warna="hijau"><ShieldCheck className="size-3" />Aktif</Lencana> : <Lencana warna="emas">Belum aktif</Lencana>}
      </div>
      <p className="text-sm text-tinta-2">Selain password, masuk dari perangkat baru juga meminta kode 6 angka dari aplikasi autentikator di HP (Google Authenticator, Microsoft Authenticator, dll.). Perangkat yang sudah Anda percayai tidak dimintai kode lagi.</p>
      <AnimatePresence mode="popLayout" initial={false}>
        {user?.totpAktif ? (
          matikan ? (
            <motion.div key="mati" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 space-y-3">
              <p className="text-sm">Masukkan kode dari aplikasi autentikator untuk mematikan.</p>
              <KotakKode nilai={kode} ubah={(v) => { setKode(v); if (v.length === 6) mati.mutate(v); }} disabled={mati.isPending} />
              <Tombol kecil varian="kedua" onClick={() => setMatikan(false)}>Batal</Tombol>
            </motion.div>
          ) : <motion.div key="aktif" className="mt-4"><Tombol varian="kedua" ikon={<ShieldOff className="size-4" />} onClick={() => { setMatikan(true); setKode(''); }}>Matikan</Tombol><PerangkatTepercaya /></motion.div>
        ) : langkah ? (
          <motion.div key="atur" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 space-y-4">
            <div className="flex flex-col items-center gap-3 rounded-2xl bg-kertas-2/60 p-4 sm:flex-row">
              <img src={langkah.qr} alt="Kode QR verifikasi 2 langkah" className="size-40 rounded-xl bg-white p-2" />
              <ol className="list-decimal space-y-1 pl-5 text-sm text-tinta-2">
                <li>Buka aplikasi autentikator di HP.</li><li>Pindai kode QR ini.</li>
                <li>Atau masukkan kode manual: <code className="font-semibold break-all text-tinta">{langkah.rahasia}</code></li><li>Ketik 6 angka yang muncul.</li>
              </ol>
            </div>
            <KotakKode nilai={kode} ubah={(v) => { setKode(v); if (v.length === 6) aktifkan.mutate(v); }} disabled={aktifkan.isPending} />
            <Tombol kecil varian="kedua" onClick={() => setLangkah(null)}>Batal</Tombol>
          </motion.div>
        ) : <motion.div key="mulai" className="mt-4"><Tombol memuat={mulai.isPending} ikon={<Smartphone className="size-4" />} onClick={() => mulai.mutate()}>Aktifkan sekarang</Tombol></motion.div>}
      </AnimatePresence>
    </Kartu>
  );
}

function PerangkatTepercaya() {
  const qc = useQueryClient(); const { beri, tanya } = useNotif();
  const q = useQuery({ queryKey: ['perangkat'], queryFn: () => api<{ id: number; nama: string; ip: string | null; dibuat: string; dipakaiTerakhir: string; kedaluwarsa: string; perangkatIni: boolean }[]>('/auth/perangkat') });
  const hapus = async (body: { id: number } | { semua: true }, teks: string) => {
    if (!(await tanya({ judul: 'Hapus perangkat tepercaya?', teks, ya: 'Hapus', bahaya: true }))) return;
    try { await api('/auth/perangkat/hapus', { body }); beri('Perangkat dihapus. Masuk berikutnya dari perangkat itu meminta kode lagi.'); qc.invalidateQueries({ queryKey: ['perangkat'] }); }
    catch (e) { beri((e as Error).message, 'galat'); }
  };
  const daftar = q.data ?? [];
  return (
    <div className="mt-6 border-t border-garis pt-5">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h4 className="flex items-center gap-2 font-semibold"><MonitorSmartphone className="size-4 text-hutan" />Perangkat tepercaya</h4>
        {daftar.length > 1 && <Tombol kecil varian="hantu" className="text-bata hover:bg-bata-muda hover:text-bata" onClick={() => hapus({ semua: true }, 'Semua perangkat akan diminta kode 2 langkah lagi saat masuk berikutnya.')}>Hapus semua</Tombol>}
      </div>
      <p className="mb-3 text-[13px] text-tinta-2">Perangkat di bawah ini cukup memakai password saat masuk. Berlaku 90 hari sejak terakhir dipakai, dan otomatis dihapus bila password diganti atau verifikasi 2 langkah dimatikan.</p>
      {q.isLoading ? <Memuat /> : !daftar.length ? <p className="rounded-xl bg-kertas-2/60 px-3 py-3 text-sm text-tinta-2">Belum ada. Centang <b>Percayai perangkat ini</b> saat memasukkan kode 2 langkah.</p> : (
        <ul className="space-y-2">
          <AnimatePresence initial={false}>
            {daftar.map((d, i) => (
              <motion.li key={d.id} layout {...urut(i)} exit={{ opacity: 0, x: 20 }} className={cx('flex flex-wrap items-center gap-3 rounded-2xl border p-3', d.perangkatIni ? 'border-hutan/40 bg-hutan-muda/40' : 'border-garis')}>
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-kertas-2 text-hutan">{/Android|iPhone/.test(d.nama) ? <Smartphone className="size-4" /> : <Monitor className="size-4" />}</span>
                <span className="min-w-0 flex-1 basis-40">
                  <span className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">{d.nama}{d.perangkatIni && <Lencana warna="hijau">Perangkat ini</Lencana>}</span>
                  <span className="block text-xs text-tinta-2">Dipakai {tanggal(d.dipakaiTerakhir, true)}{d.ip ? ` · ${d.ip}` : ''} · dipercaya sejak {tanggal(d.dibuat)}</span>
                </span>
                <Tombol kecil varian="hantu" ikon={<Trash2 className="size-3.5" />} onClick={() => hapus({ id: d.id }, d.perangkatIni ? 'Perangkat ini akan diminta kode 2 langkah lagi saat masuk berikutnya.' : `${d.nama} akan diminta kode 2 langkah lagi saat masuk berikutnya.`)}>Hapus</Tombol>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}

function AkunMaster() {
  const { user } = useSesi();
  const { beri, tanya } = useNotif();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['akun'], queryFn: () => api<any[]>('/akun') });
  const [buka, setBuka] = useState(false);
  const [baru, setBaru] = useState({ username: '', nama: '' });
  const [sandi, setSandi] = useState<{ u: string; pw: string } | null>(null);
  const tambah = useMutation({ mutationFn: () => api<{ passwordSementara: string }>('/akun', { body: baru }),
    onSuccess: (r) => { setBuka(false); setSandi({ u: baru.username, pw: r.passwordSementara }); setBaru({ username: '', nama: '' }); qc.invalidateQueries({ queryKey: ['akun'] }); },
    onError: (e: Error) => beri(e.message, 'galat') });
  const ubah = async (a: any, body: any, konf?: string) => {
    if (konf && !(await tanya({ judul: 'Konfirmasi', teks: konf }))) return;
    try { const r = await api<{ passwordSementara: string | null }>(`/akun/${a.id}`, { method: 'PATCH', body }); if (r.passwordSementara) setSandi({ u: a.username, pw: r.passwordSementara }); else beri('Akun diperbarui.'); qc.invalidateQueries({ queryKey: ['akun'] }); }
    catch (e) { beri((e as Error).message, 'galat'); }
  };
  return (
    <Kartu className="mt-5 p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 font-display text-lg font-semibold"><Users className="size-5" />Akun master</h3>
        <Tombol kecil ikon={<UserPlus className="size-4" />} onClick={() => setBuka(true)}>Tambah akun</Tombol>
      </div>
      <p className="mb-4 text-sm text-tinta-2">Buat satu akun cadangan agar Anda tetap bisa masuk bila lupa password.</p>
      <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-[13px]">
        <thead><tr className="border-b border-garis text-left text-xs text-tinta-2"><th className="py-2">Nama</th><th>Username</th><th>2 langkah</th><th>Masuk terakhir</th><th>Status</th><th /></tr></thead>
        <tbody>{(q.data ?? []).map((a) => (
          <tr key={a.id} className="border-b border-garis/60">
            <td className="py-2.5 font-semibold">{a.nama}{a.id === user?.id && <span className="ml-1 text-xs font-normal text-tinta-2">(Anda)</span>}</td><td>{a.username}</td>
            <td>{a.totpAktif ? <Lencana warna="hijau">Aktif</Lencana> : <Lencana>—</Lencana>}</td>
            <td className="text-tinta-2">{tanggal(a.loginTerakhir, true)}</td>
            <td>{!a.aktif ? <Lencana warna="merah">Nonaktif</Lencana> : a.terkunci ? <Lencana warna="emas">Terkunci</Lencana> : <Lencana warna="hijau">Aktif</Lencana>}</td>
            <td className="space-x-1 text-right whitespace-nowrap">{a.id !== user?.id && <>
              {a.terkunci && <Tombol kecil varian="hantu" onClick={() => ubah(a, { bukaKunci: true })}>Buka kunci</Tombol>}
              {a.totpAktif && <Tombol kecil varian="hantu" onClick={() => ubah(a, { matikan2fa: true }, `Matikan verifikasi 2 langkah ${a.nama}? (mis. HP-nya hilang)`)}>Reset 2 langkah</Tombol>}
              <Tombol kecil varian="hantu" onClick={() => ubah(a, { resetPassword: true }, `Atur ulang password ${a.nama}?`)}>Reset password</Tombol>
              <Tombol kecil varian="hantu" onClick={() => ubah(a, { aktif: !a.aktif }, `${a.aktif ? 'Nonaktifkan' : 'Aktifkan'} ${a.nama}?`)}>{a.aktif ? 'Nonaktifkan' : 'Aktifkan'}</Tombol>
            </>}</td>
          </tr>))}</tbody>
      </table></div>
      <Jendela buka={buka} tutup={() => setBuka(false)} judul="Tambah akun master" kaki={<><Tombol varian="kedua" onClick={() => setBuka(false)}>Batal</Tombol><Tombol memuat={tambah.isPending} onClick={() => tambah.mutate()}>Tambahkan</Tombol></>}>
        <div className="space-y-4">
          <Isian label="Nama" value={baru.nama} onChange={(e) => setBaru({ ...baru, nama: e.target.value })} maxLength={100} autoFocus />
          <Isian label="Username" value={baru.username} onChange={(e) => setBaru({ ...baru, username: e.target.value.toLowerCase() })} maxLength={30} />
          <p className="text-xs text-tinta-2">Akun master punya kendali penuh atas semua aplikasi. Berikan hanya kepada orang yang sangat dipercaya.</p>
        </div>
      </Jendela>
      <Jendela buka={!!sandi} tutup={() => setSandi(null)} judul="Password sementara" kaki={<Tombol onClick={() => setSandi(null)}>Sudah saya catat</Tombol>}>
        <p className="text-sm text-tinta-2">Berikan password ini kepada <b>{sandi?.u}</b> secara langsung. Hanya ditampilkan sekali.</p>
        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-hutan p-4 text-kertas"><code className="flex-1 text-xl font-bold">{sandi?.pw}</code>
          <Tombol kecil varian="emas" ikon={<Copy className="size-3.5" />} onClick={() => { navigator.clipboard?.writeText(sandi!.pw); beri('Disalin.'); }}>Salin</Tombol></div>
      </Jendela>
    </Kartu>
  );
}

export function Riwayat() {
  const [hal, setHal] = useState(1);
  const [cari, setCari] = useState(''); const [aktif, setAktif] = useState('');
  useEffect(() => { const t = setTimeout(() => { setAktif(cari); setHal(1); }, 350); return () => clearTimeout(t); }, [cari]);
  const q = useQuery({ queryKey: ['riwayat', hal, aktif], placeholderData: keepPreviousData, queryFn: () => api<{ baris: any[] }>(`/riwayat?hal=${hal}&cari=${encodeURIComponent(aktif)}`) });
  return (
    <>
      <Judul judul="Riwayat" sub="Semua tindakan di Master Admin tercatat dan tidak dapat diubah." />
      <div className="mb-3 flex h-10 max-w-sm items-center gap-2 rounded-xl border border-garis bg-white px-3"><Search className="size-4 text-tinta-2" />
        <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari akun, aksi, atau aplikasi…" className="h-full w-full bg-transparent text-sm outline-none" /></div>
      <Kartu className="overflow-x-auto">
        {q.isLoading ? <Memuat /> : (
          <table className="w-full min-w-[760px] text-[13px]">
            <thead><tr className="border-b border-garis text-left text-xs text-tinta-2"><th className="px-4 py-3">Waktu</th><th className="px-4 py-3">Akun</th><th className="px-4 py-3">Aksi</th><th className="px-4 py-3">Aplikasi</th><th className="px-4 py-3">IP</th></tr></thead>
            <tbody>{q.data?.baris.map((b, i) => (
              <motion.tr key={b.id} {...urut(i)} className="border-b border-garis/60">
                <td className="px-4 py-2.5 whitespace-nowrap text-tinta-2">{tanggal(b.waktu, true)}</td>
                <td className="px-4 py-2.5 font-semibold">{b.username ?? '-'}</td>
                <td className="px-4 py-2.5"><Lencana warna={/gagal|kunci/.test(b.aksi) ? 'merah' : /hapus|nonaktif|reset/.test(b.aksi) ? 'emas' : /tambah|aktifkan/.test(b.aksi) ? 'hijau' : 'abu'}>{NAMA_AKSI[b.aksi] ?? b.aksi}</Lencana></td>
                <td className="px-4 py-2.5 text-tinta-2">{b.aplikasi ?? '—'}</td>
                <td className="px-4 py-2.5 text-xs text-tinta-2">{b.ip}</td>
              </motion.tr>))}</tbody>
          </table>
        )}
      </Kartu>
      <div className="mt-3 flex items-center gap-2">
        <Tombol kecil varian="kedua" disabled={hal <= 1} onClick={() => setHal(hal - 1)}>Sebelumnya</Tombol><span className="text-sm text-tinta-2">Halaman {hal}</span>
        <Tombol kecil varian="kedua" disabled={(q.data?.baris.length ?? 0) < 50} onClick={() => setHal(hal + 1)}>Berikutnya</Tombol>
      </div>
    </>
  );
}

const BAGIAN: { judul: string; isi: string[] }[] = [
  { judul: 'Menyambungkan aplikasi baru', isi: [
    'Di Railway, buka layanan aplikasi (mis. Auto POK) → Variables → isi MASTER_API_SECRET dengan teks acak minimal 32 karakter.',
    'Di Master Admin: Sambungkan aplikasi → isi nama, alamat (https://…), dan rahasia yang SAMA PERSIS.',
    'Master Admin menguji sambungan dulu sebelum menyimpan. Rahasia disimpan terenkripsi dan tidak pernah ditampilkan lagi.',
  ] },
  { judul: 'Menambah satker baru', isi: [
    'Cara cepat: Beranda → Satker serentak → isi kode SAKTI (6 angka), kode BPS (4 angka), dan nama → pilih aplikasi.',
    'Atau per aplikasi: buka aplikasi → Tambah satker.',
    'Lalu buat akun admin satker lewat tombol Pengguna di kartu satker tersebut.',
    'Tempa tidak memakai satker: penggunanya dikelola langsung di tab Pengguna.',
  ] },
  { judul: 'Membuat & mengelola akun pengguna', isi: [
    'Buka aplikasi → kartu satker → Pengguna → Tambah/Undang pengguna (Tempa: tab Pengguna).',
    'Auto POK memberi password sementara (wajib diganti saat login pertama). Seemitra Lite dan Tempa memberi tautan undangan (pengguna membuat sandinya sendiri).',
    'Reset password, buka kunci, ubah peran, dan nonaktifkan akun juga dari panel ini. Semua sesi pengguna langsung berakhir saat password direset atau akun dinonaktifkan.',
  ] },
  { judul: 'Masuk ke aplikasi (login sekali klik)', isi: [
    'Tidak ada lagi akun master di dalam tiap aplikasi — satu-satunya Master ada di sini.',
    'Klik Buka di kartu satker: Anda langsung masuk sebagai admin aktif pertama satker itu, di tab baru, tanpa login lagi.',
    'Ingin masuk sebagai akun tertentu? Buka daftar Pengguna → Masuk sebagai.',
    'Di aplikasi tujuan muncul pita "Dibuka dari Master Admin", semua tindakan tercatat "(via Master Admin)", dan password pemilik akun tidak bisa diganti dari sesi itu. Sesi pemilik akun sendiri tidak terganggu.',
    'Tautan masuk hanya berlaku 60 detik dan sekali pakai.',
  ] },
  { judul: 'Pengaturan tiap aplikasi', isi: [
    'Ringkasan: angka penting & hal yang perlu perhatian (mis. satker tanpa admin, pendaftar menunggu persetujuan).',
    'Sesi aktif: siapa yang sedang masuk dan dari perangkat apa; bisa diakhiri satu per satu atau semua pengguna satu satker.',
    'Catatan masuk: setiap percobaan masuk, berhasil maupun gagal.',
    'Pengaturan (mis. mode pendaftaran Tempa), Integrasi Auto POK (Seemitra Lite → Sambungkan otomatis), dan Kunci integrasi (Auto POK).',
  ] },
  { judul: 'Keamanan', isi: [
    'Aktifkan verifikasi 2 langkah di menu Akun & Keamanan.',
    'Buat satu akun master cadangan untuk berjaga-jaga.',
    'Keluar otomatis setelah 20 menit tanpa aktivitas. Akun terkunci 15 menit setelah 5 kali salah password.',
    'Lupa password dan tidak ada akun cadangan: isi variabel RESET_ADMIN_PASSWORD di Railway (lihat PANDUAN-PEMELIHARAAN.md).',
  ] },
];
export function Panduan() {
  const [buka, setBuka] = useState<number | null>(0);
  return (
    <>
      <Judul judul="Panduan" sub="Langkah-langkah singkat memakai Master Admin." />
      <div className="max-w-3xl space-y-3">
        {BAGIAN.map((b, i) => (
          <Kartu key={b.judul} className="overflow-hidden">
            <button onClick={() => setBuka(buka === i ? null : i)} className="flex w-full items-center gap-3 px-5 py-4 text-left">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-hutan-muda text-sm font-bold text-hutan">{i + 1}</span>
              <span className="flex-1 font-semibold">{b.judul}</span>
              <motion.span animate={{ rotate: buka === i ? 180 : 0 }}><ChevronDown className="size-5 text-tinta-2" /></motion.span>
            </button>
            <AnimatePresence initial={false}>
              {buka === i && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
                <ol className="list-decimal space-y-2 px-5 pb-5 pl-16 text-[15px] leading-relaxed text-tinta-2">{b.isi.map((t, j) => <li key={j}>{t}</li>)}</ol>
              </motion.div>}
            </AnimatePresence>
          </Kartu>
        ))}
      </div>
    </>
  );
}
