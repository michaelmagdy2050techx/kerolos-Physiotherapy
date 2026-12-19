import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { ah, pageParams } from '../lib/http';

const r = Router();

r.get(
  '/',
  ah(async (req, res) => {
    const { skip, take, page, pageSize } = pageParams(req.query);
    const where = { userId: req.userId, ...(req.query.unread === '1' ? { read: false } : {}) };
    const [items, total, unread] = await Promise.all([
      prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take }),
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { userId: req.userId, read: false } }),
    ]);
    res.json({ items, total, unread, page, pageSize });
  }),
);
r.get(
  '/unread-count',
  ah(async (req, res) => res.json({ unread: await prisma.notification.count({ where: { userId: req.userId, read: false } }) })),
);
r.post(
  '/read-all',
  ah(async (req, res) => {
    await prisma.notification.updateMany({ where: { userId: req.userId, read: false }, data: { read: true } });
    res.json({ ok: true });
  }),
);
r.patch(
  '/:id',
  ah(async (req, res) => {
    await prisma.notification.updateMany({ where: { id: req.params.id, userId: req.userId }, data: { read: req.body?.read !== false } });
    res.json({ ok: true });
  }),
);
r.delete(
  '/:id',
  ah(async (req, res) => {
    await prisma.notification.deleteMany({ where: { id: req.params.id, userId: req.userId } });
    res.json({ ok: true });
  }),
);

export default r;
