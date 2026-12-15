import type { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../lib/auth';
import { HttpError } from '../lib/errors';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId: string;
    }
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const h = req.headers.authorization;
  const token = h?.startsWith('Bearer ') ? h.slice(7) : null;
  const uid = token ? verifyToken(token) : null;
  if (!uid) return next(new HttpError(401, 'Unauthorized'));
  req.userId = uid;
  next();
}
