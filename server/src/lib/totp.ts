/** Verifikasi 2 langkah (TOTP, aplikasi autentikator seperti Google Authenticator). */
import * as OTPAuth from 'otpauth';

export const buatRahasiaTotp = () => new OTPAuth.Secret({ size: 20 }).base32;
export function uriTotp(rahasia: string, akun: string) {
  return new OTPAuth.TOTP({ issuer: 'Master Admin', label: akun, secret: OTPAuth.Secret.fromBase32(rahasia), digits: 6, period: 30 }).toString();
}
export function cekTotp(rahasia: string, kode: string) {
  if (!/^\d{6}$/.test(kode)) return false;
  const t = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(rahasia), digits: 6, period: 30 });
  return t.validate({ token: kode, window: 1 }) !== null;
}
