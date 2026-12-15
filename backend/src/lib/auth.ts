import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { env } from './env';

export const hashPassword = (pw: string) => bcrypt.hash(pw, 12);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);

export const signToken = (userId: string) =>
  jwt.sign({ sub: userId }, env.jwtSecret, { expiresIn: '7d', algorithm: 'HS256' });

export function verifyToken(token: string): string | null {
  try {
    const p = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] }) as jwt.JwtPayload;
    return typeof p.sub === 'string' ? p.sub : null;
  } catch {
    return null;
  }
}

export const randomToken = () => crypto.randomBytes(32).toString('hex');
export const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
