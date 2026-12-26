// Password hashing with scrypt (built into Node). Stored as "scrypt$N$salt$hash" (base64url).
import crypto from 'node:crypto';

const N = 16384, R = 8, P = 1, LEN = 32;
const scrypt = (pw, salt, n = N) => new Promise((res, rej) =>
  crypto.scrypt(String(pw).normalize('NFKC'), salt, LEN, { N: n, r: R, p: P, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? rej(e) : res(k))));

export async function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  return `scrypt$${N}$${salt.toString('base64url')}$${(await scrypt(pw, salt)).toString('base64url')}`;
}

export async function checkPassword(pw, stored) {
  const [kind, n, salt, hash] = String(stored || '').split('$');
  if (kind !== 'scrypt' || !salt || !hash) return false;
  const want = Buffer.from(hash, 'base64url');
  const got = await scrypt(pw, Buffer.from(salt, 'base64url'), Number(n) || N);
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

// Rules shown to people when they choose a password
export function passwordProblem(pw) {
  pw = String(pw || '');
  if (pw.length < 8) return 'Use at least 8 characters for your password.';
  if (pw.length > 200) return 'That password is too long.';
  if (/^(.)\1+$/.test(pw) || /^(12345678|password|qwerty)/i.test(pw)) return 'Please choose a less common password.';
  return '';
}
