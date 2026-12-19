import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { env } from './env';

/**
 * Storage abstraction: local disk (development) or Supabase Storage (hosting),
 * selected with STORAGE_DRIVER. Browsers always fetch through /api/files with a
 * short-lived signature, so the bucket stays private.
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

/** Supabase Storage over its REST API, using the service-role key (server side only). */
class SupabaseStorage implements StorageDriver {
  private bucketReady = false;
  private headers(extra: Record<string, string> = {}) {
    return { Authorization: `Bearer ${env.supabaseKey}`, apikey: env.supabaseKey, ...extra };
  }
  private url(key: string) {
    return `${env.supabaseUrl}/storage/v1/object/${env.supabaseBucket}/${key.split('/').map(encodeURIComponent).join('/')}`;
  }
  private async ensureBucket() {
    if (this.bucketReady) return;
    const res = await fetch(`${env.supabaseUrl}/storage/v1/bucket`, {
      method: 'POST',
      headers: this.headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ id: env.supabaseBucket, name: env.supabaseBucket, public: false }),
    });
    // 200 = created; 400/409 = already exists
    if (!res.ok && res.status !== 400 && res.status !== 409) throw new Error(`Supabase bucket: HTTP ${res.status} ${await res.text()}`);
    this.bucketReady = true;
  }
  async put(key: string, data: Buffer, mimeType: string) {
    await this.ensureBucket();
    const res = await fetch(this.url(key), {
      method: 'POST',
      headers: this.headers({ 'Content-Type': mimeType, 'x-upsert': 'true' }),
      body: new Uint8Array(data),
    });
    if (!res.ok) throw new Error(`Supabase upload: HTTP ${res.status} ${await res.text()}`);
  }
  async get(key: string) {
    const res = await fetch(this.url(key), { headers: this.headers() });
    if (!res.ok) throw new Error(`Supabase download: HTTP ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  }
  async remove(key: string) {
    await fetch(`${env.supabaseUrl}/storage/v1/object/${env.supabaseBucket}`, {
      method: 'DELETE',
      headers: this.headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ prefixes: [key] }),
    });
  }
  signedUrl = LocalStorage.prototype.signedUrl;
}

function createStorage(): StorageDriver {
  if (env.storageDriver === 'supabase') {
    if (!env.supabaseUrl || !env.supabaseKey) throw new Error('STORAGE_DRIVER=supabase needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
    return new SupabaseStorage();
  }
  return new LocalStorage();
}

export const storage: StorageDriver = createStorage();

export const newKey = (prefix: string, originalName: string) => {
  const ext = path.extname(originalName).toLowerCase().replace(/[^.a-z0-9]/g, '').slice(0, 8);
  return `${prefix}/${crypto.randomUUID()}${ext}`;
};
