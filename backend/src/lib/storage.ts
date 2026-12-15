import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { env } from './env';

/**
 * Storage abstraction. Local disk for development; implement the same
 * interface for S3/GCS/R2 and select it with STORAGE_DRIVER.
 */
export interface StorageDriver {
  put(key: string, data: Buffer, mimeType: string): Promise<void>;
  get(key: string): Promise<Buffer>;
  remove(key: string): Promise<void>;
  /** Short-lived URL the browser can use to fetch the file. */
  signedUrl(key: string, ttlSeconds?: number): string;
}

const sign = (key: string, exp: number) =>
  crypto.createHmac('sha256', env.fileSecret).update(`${key}:${exp}`).digest('hex');

export function verifyFileSignature(key: string, exp: number, sig: string) {
  if (!exp || exp < Math.floor(Date.now() / 1000)) return false;
  const expected = sign(key, exp);
  return expected.length === sig.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
}

class LocalStorage implements StorageDriver {
  private root = path.resolve(env.uploadDir);
  private resolve(key: string) {
    const p = path.resolve(this.root, key);
    if (!p.startsWith(this.root + path.sep)) throw new Error('Invalid key');
    return p;
  }
  async put(key: string, data: Buffer) {
    const p = this.resolve(key);
    await fs.mkdir(path.dirname(p), { recursive: true });
    await fs.writeFile(p, data);
  }
  get(key: string) {
    return fs.readFile(this.resolve(key));
  }
  async remove(key: string) {
    await fs.rm(this.resolve(key), { force: true });
  }
  signedUrl(key: string, ttl = 3600) {
    const exp = Math.floor(Date.now() / 1000) + ttl;
    return `/api/files/${encodeURIComponent(key)}?exp=${exp}&sig=${sign(key, exp)}`;
  }
}

export const storage: StorageDriver = new LocalStorage();

export const newKey = (prefix: string, originalName: string) => {
  const ext = path.extname(originalName).toLowerCase().replace(/[^.a-z0-9]/g, '').slice(0, 8);
  return `${prefix}/${crypto.randomUUID()}${ext}`;
};
