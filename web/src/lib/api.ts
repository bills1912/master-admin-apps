let csrf = '';
export const setCsrf = (t: string) => { csrf = t; };

export class ApiError extends Error {
  status: number;
  kode?: string;
  constructor(pesan: string, status: number, kode?: string) { super(pesan); this.status = status; this.kode = kode; }
}

type Opsi = { method?: string; body?: unknown; form?: FormData; signal?: AbortSignal };

export async function api<T = any>(path: string, o: Opsi = {}): Promise<T> {
  const method = o.method ?? (o.body || o.form ? 'POST' : 'GET');
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (method !== 'GET') headers['X-CSRF-Token'] = csrf;
  if (o.body !== undefined) headers['Content-Type'] = 'application/json';
  let res: Response;
  try {
    res = await fetch('/api' + path, {
      method, headers, credentials: 'same-origin', signal: o.signal,
      body: o.form ?? (o.body !== undefined ? JSON.stringify(o.body) : undefined),
    });
  } catch {
    throw new ApiError('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.', 0);
  }
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('json') ? await res.json().catch(() => ({})) : null;
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event('sesi-habis'));
    if (data?.kode === 'GANTI_PASSWORD') window.dispatchEvent(new Event('wajib-ganti'));
    if (data?.kode === 'PILIH_SATKER') window.dispatchEvent(new Event('pilih-satker'));
    throw new ApiError(data?.pesan || `Terjadi kesalahan (${res.status}).`, res.status, data?.kode);
  }
  return data as T;
}

export async function unduh(path: string, namaFile: string) {
  const res = await fetch('/api' + path, { credentials: 'same-origin' });
  if (!res.ok) throw new ApiError('Gagal mengunduh file.', res.status);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = namaFile; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export interface Akun { id: number; username: string; nama: string; wajibGantiPassword: boolean; totpAktif: boolean }

export interface PeranApp { kode: string; nama: string; keterangan?: string }
export interface InfoApp {
  aplikasi: string; nama: string; protokol: number; keterangan?: string; peran: PeranApp[];
  versi?: string | null; komit?: string | null;
  jumlahSatker: number; jumlahSatkerAktif?: number; jumlahPengguna: number; aktivitasTerakhir?: string | null;
  kolomSatker?: { kode: string; kodeBps?: string }; caraBuatPengguna?: 'sandi' | 'undangan' | 'tidak';
  multiSatker?: boolean;
  fitur?: string[];
  jenis?: 'web' | 'seluler' | 'desktop';
  isianAkun?: { label: string; bantuan?: string; jenis?: 'email' | 'teks' };
  logo?: string;
  istilah?: { pengguna?: string; jamak?: string; nonaktif?: string; aksiNonaktif?: string; aksiAktif?: string; terakhir?: string; konfirmasiNonaktif?: string; hapus?: string };
}
export interface Aplikasi {
  id: number; nama: string; url: string; sidik: string; warna: string; urutan: number; aktif: boolean;
  info: InfoApp | null; status: 'ok' | 'galat' | 'belum'; pesanStatus: string | null; dicekPada: string | null;
}
export interface PantauanApp {
  jam: number; satuan: 'jam' | 'hari'; ringkasan: Angka[];
  kesehatan: { nama: string; status: 'baik' | 'lambat' | 'gangguan'; keterangan: string }[];
  seri: { waktu: string; permintaan: number; galat: number }[];
  fitur: { kode: string; nama: string; permintaan: number; galat: number; tidakDitemukan: number; ditolak: number; rataMs: number; maksMs: number; lambat: number; status: 'sehat' | 'lambat' | 'bermasalah' | 'sepi'; catatan: string }[];
  platform: { nama: string; permintaan: number }[]; versiKlien: { nama: string; permintaan: number }[];
  galatTerakhir: { waktu: string; metode: string; path: string; status: number; fitur: string; pesan?: string; ms?: number }[];
  aktifSejak: string;
}
export interface Angka { label: string; nilai: number | string; peringatan?: boolean }
export interface SatkerApp { id: number; kode: string; kodeBps?: string; nama: string; aktif: boolean; jumlahPengguna: number; versiBerlaku?: string | null; ringkas?: string; aktivitasTerakhir?: string | null; dibuatPada?: string; angka?: Angka[] }
export interface PenggunaApp {
  id: number | string; username: string; nama: string; peran: string; aktif: boolean; terkunci?: boolean; jabatan?: string; tugas?: 'penjaga' | 'kebersihan'; loginTerakhir?: string | null; undangan?: boolean; keterangan?: string; menunggu?: boolean;
  progres?: { rating: number; dikuasai: number; total: number; beruntun: number; menit7: number; tier: number; terakhir: string | null } | null;
}
export interface SesiApp { id: string; username: string; satkerKode?: string; satkerNama?: string; ip?: string | null; perangkat?: string | null; dibuat: string; terakhirAktif: string; lewatMasterAdmin?: boolean }
export interface LogMasukApp { id: number; waktu: string; username: string; ip?: string | null; perangkat?: string | null; hasil: string; berhasil: boolean; satkerKode?: string | null; satkerNama?: string | null }
export interface KunciApp { id: number; nama: string; awalan: string; izin: 'baca' | 'unggah' | 'tetapkan'; dibuatPada: string; dipakaiPada: string | null; dipakaiIp: string | null; dicabutPada: string | null }
export interface IsianPengaturan { kunci: string; label: string; jenis: 'pilihan' | 'teks' | 'angka' | 'saklar' | 'peta' | 'geser' | 'urutan'; nilai: string | number | boolean; bantuan?: string; opsi?: { nilai: string; label: string; keterangan?: string }[]; min?: number; max?: number;
  langkah?: number; satuan?: string; bawaan?: number | string;
  item?: { kunci: string; label: string; keterangan?: string; tetap?: boolean }[];
  kunciLat?: string; kunciLng?: string; kunciRadius?: string; kunciToleransi?: string }
export interface PengecualianFitur { satkerId?: number | null; peran?: string | null; penggunaId?: number | string | null; aktif: boolean; label?: string | null }
export interface FiturApp { kode: string; nama: string; keterangan?: string; grup?: string; aktif: boolean; pengecualian: PengecualianFitur[]; catatan?: string }
export interface KendaliFitur { cakupan: ('satker' | 'peran' | 'pengguna')[]; peran: PeranApp[]; fitur: FiturApp[]; catatan?: string }
export interface KodePromo { kode: string; jenis: 'diskon' | 'akses'; nilai: number; varian: string; periode: string | null; untuk: string | null; paket: string; berlaku: string; kuota: number; terpakai: number; sampai: number | null; organisasi: string | null; catatan: string | null; aktif: boolean; tampil?: boolean; tautan: string }
export interface CashReferral { id: number; username: string; tahap: number; dasar: number; jumlah: number; status: 'menunggu' | 'dibayar' | 'batal'; dibuat: number; dibayar: number | null; rekening: { layanan: string; nomor: string; nama: string } | null; teman: { username: string; paket: string; jumlah: number }[] }
export interface CashMendatang { username: string; tahap: number; persen: number; dasar: number; jumlah: number; siap: number; rekening: CashReferral['rekening']; teman: CashReferral['teman'] }
export interface KodePromoApp { mendatang?: CashMendatang[]; aturan: { teman: number; awal: number; tahap: number; batas: number }; hadiah: CashReferral[]; kode: KodePromo[]; paket: { nilai: string; label: string }[]; periode: { nilai: string; label: string }[]; pengajak: { username: string; kode: string | null; teman: number; belanja: number; dikirim?: number; ada_rekening?: number }[] }
export interface PesananApp { kode: string; username: string; nama: string | null; email: string | null; akunAda: boolean; paket: string; hari: number; jumlah: number; potongan: number; kodeDiskon: string | null; status: 'menunggu' | 'lunas' | 'batal' | 'refund'; gerbang: string; metode: string | null; dibuat: number; dibayar: number | null; oleh: string | null }
export interface DaftarPesananApp { perlu: number; menunggu: PesananApp[]; riwayat: PesananApp[] }
export interface SkemaPengaturan { bagian: { judul: string; keterangan?: string; isian: IsianPengaturan[] }[] }
export const punya = (a: Aplikasi | undefined, f: string) => (a?.info?.fitur ? a.info.fitur.includes(f) : f === 'riwayat');
export const pakaiSatker = (a: Aplikasi | undefined) => a?.info?.multiSatker !== false;
