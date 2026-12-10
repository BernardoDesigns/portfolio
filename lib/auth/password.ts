import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

// Only builtin imports: `npm run hash-password` loads this file straight into Node.

type Env = Record<string, string | undefined>;

/** 2^15 needs 32 MiB, Node's default cap, so the cap is raised for headroom. */
const N = 2 ** 15;
const R = 8;
const P = 1;
const maxmem = 64 * 1024 * 1024;

/**
 * Async, so a sign-in doesn't hold the event loop for the ~50ms scrypt takes. NFC, so an accented password hashes the
 * same from a terminal and a browser.
 */
const derive = (password: string, salt: Buffer, length: number, options: ScryptOptions) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize("NFC"), salt, length, { ...options, maxmem }, (error, key) =>
      error ? reject(error) : resolve(key),
    ),
  );

/** `scrypt:N:r:p:salt:hash`, base64url. No `$`, so dotenv expansion in `.env.local` leaves it whole. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await derive(password, salt, 32, { N, r: R, p: P });
  return ["scrypt", N, R, P, salt.toString("base64url"), hash.toString("base64url")].join(":");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, n, r, p, salt, hash, ...rest] = stored.split(":");
  if (scheme !== "scrypt" || !salt || !hash || rest.length) return false;
  const expected = Buffer.from(hash, "base64url");
  if (expected.length < 16) return false;
  try {
    const actual = await derive(password, Buffer.from(salt, "base64url"), expected.length, {
      N: Number(n),
      r: Number(r),
      p: Number(p),
    });
    return timingSafeEqual(actual, expected);
  } catch {
    return false; // bad parameters in the stored string
  }
}

/**
 * The dev/CI password only counts off Vercel, or in `vercel dev`. Previews and production never take it, and neither
 * does a Vercel runtime missing VERCEL_ENV (system env vars switched off), so a gap fails shut.
 */
export function testPasswordAllowed(env: Env = process.env): boolean {
  if (env.VERCEL_ENV) return env.VERCEL_ENV === "development";
  return !env.VERCEL;
}

function sameText(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function checkPassword(password: string, env: Env = process.env): Promise<boolean> {
  if (!password) return false;
  const stored = env.EDIT_PASSWORD_HASH;
  if (stored && (await verifyPassword(password, stored))) return true;
  const test = env.EDIT_TEST_PASSWORD;
  return Boolean(test) && testPasswordAllowed(env) && sameText(password, test!);
}
