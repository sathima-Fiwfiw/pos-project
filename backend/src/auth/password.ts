import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

// One of OWASP's scrypt settings (32 MiB, p=3).
const options: ScryptOptions = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password, salt, 64, options, (error, key) => (error ? reject(error) : resolve(key))),
  );
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await derive(password, salt)).toString('hex')}`;
}

export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  const [salt, hash] = (stored ?? '').split(':');
  // An unknown account still costs one derivation, so timing does not reveal usernames.
  const key = await derive(password, Buffer.from(salt || '00', 'hex'));
  const expected = Buffer.from(hash ?? '', 'hex');
  return expected.length === key.length && timingSafeEqual(key, expected);
}
