/** Penghubung ke server. Semua permintaan lewat fungsi `api`. */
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

/** Unduh file (misal Excel) dengan sesi yang sedang aktif. */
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
  jumlahSatker: number; jumlahSatkerAktif?: number; jumlahPengguna: number; aktivitasTerakhir?: string | null;
  kolomSatker?: { kode: string; kodeBps?: string }; caraBuatPengguna?: 'sandi' | 'undangan';
}
export interface Aplikasi {
  id: number; nama: string; url: string; sidik: string; warna: string; urutan: number; aktif: boolean;
  info: InfoApp | null; status: 'ok' | 'galat' | 'belum'; pesanStatus: string | null; dicekPada: string | null;
}
export interface SatkerApp { id: number; kode: string; kodeBps?: string; nama: string; aktif: boolean; jumlahPengguna: number; versiBerlaku?: string | null; ringkas?: string; aktivitasTerakhir?: string | null; dibuatPada?: string }
export interface PenggunaApp { id: number; username: string; nama: string; peran: string; aktif: boolean; terkunci?: boolean; loginTerakhir?: string | null; undangan?: boolean; keterangan?: string }
