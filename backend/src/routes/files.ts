import { Router } from 'express';
import path from 'path';
import { storage, verifyFileSignature } from '../lib/storage';
import { ah } from '../lib/http';
import { HttpError } from '../lib/errors';
import { prisma } from '../lib/prisma';

/** Serves stored files only with a valid, unexpired signature (issued to the owning doctor). */
const r = Router();
const TYPES: Record<string, string> = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.pdf': 'application/pdf' };

r.get(
  '/:key(*)',
  ah(async (req, res) => {
    const key = req.params.key;
    if (!verifyFileSignature(key, Number(req.query.exp), String(req.query.sig ?? ''))) throw new HttpError(403, 'Link expired or invalid');
    const att = await prisma.medicalAttachment.findUnique({ where: { storageKey: key }, select: { fileName: true, mimeType: true } });
    const data = await storage.get(key).catch(() => {
      throw new HttpError(404, 'File not found');
    });
    res.setHeader('Content-Type', att?.mimeType ?? TYPES[path.extname(key)] ?? 'application/octet-stream');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (att) res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(att.fileName)}`);
    res.send(data);
  }),
);

export default r;
