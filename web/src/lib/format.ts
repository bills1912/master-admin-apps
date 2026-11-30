const fmt = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const fmtDes = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });

export const rupiah = (n: number | null | undefined) => (n === null || n === undefined ? '' : fmt.format(Math.round(n)));
export const angkaDes = (n: number | null | undefined) => (n === null || n === undefined ? '' : fmtDes.format(n));

/** Ubah teks "1.234.567,5" menjadi angka. */
export const bacaAngka = (s: string): number | null => {
  const t = s.replace(/\s|Rp/gi, '').replace(/\./g, '').replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};

/** Tanggal Indonesia. Menerima ISO maupun "YYYY-MM-DD HH:MM:SS" (waktu lokal dari SQLite). */
export const tanggal = (s: string | null | undefined, jam = false) => {
  if (!s) return '-';
  const d = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(s) ? new Date(s.replace(' ', 'T') + '+07:00') : new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  return d.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'long', year: 'numeric', ...(jam ? { hour: '2-digit', minute: '2-digit' } : {}) });
};
