import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { ah, parse, optStr, optDate } from '../lib/http';
import { ownPatient } from '../lib/guards';
import { notify } from '../lib/notify';
import { notFound } from '../lib/errors';

const r = Router();
const include = {
  patient: { select: { id: true, fullName: true } },
  session: { select: { id: true, number: true, startAt: true } },
};

const body = z.object({
  title: z.string().trim().min(1).max(200),
  description: optStr,
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).default('MEDIUM'),
  status: z.enum(['PENDING', 'IN_PROGRESS', 'COMPLETED']).default('PENDING'),
  dueDate: optDate,
  patientId: optStr,
  sessionId: optStr,
});

async function resolveLinks<T extends { patientId: string | null; sessionId: string | null }>(doctorId: string, b: T): Promise<T> {
  if (b.sessionId) {
    const s = await prisma.session.findFirst({ where: { id: b.sessionId, patient: { doctorId } } });
    if (!s) throw notFound('Session');
    b.patientId = s.patientId;
  } else if (b.patientId) await ownPatient(doctorId, b.patientId);
  return b;
}

r.get(
  '/',
  ah(async (req, res) => {
    const q = req.query as Record<string, string | undefined>;
    const where: Prisma.SessionTaskWhereInput = { doctorId: req.userId };
    if (q.status === 'open') where.status = { not: 'COMPLETED' };
    else if (q.status) where.status = q.status as never;
    if (q.priority) where.priority = q.priority as never;
    if (q.patientId) where.patientId = q.patientId;
    if (q.sessionId) where.sessionId = q.sessionId;
    if (q.overdue === '1') Object.assign(where, { dueDate: { lt: new Date() }, status: { not: 'COMPLETED' } });
    res.json(await prisma.sessionTask.findMany({ where, include, orderBy: [{ status: 'asc' }, { dueDate: 'asc' }, { createdAt: 'desc' }], take: 300 }));
  }),
);

r.post(
  '/',
  ah(async (req, res) => {
    const b = await resolveLinks(req.userId, parse(body, req.body));
    const t = await prisma.sessionTask.create({ data: { ...b, doctorId: req.userId }, include });
    await notify(req.userId, 'NEW_TASK', { title: t.title, patientName: t.patient?.fullName }, { link: '/tasks' });
    res.status(201).json(t);
  }),
);

r.put(
  '/:id',
  ah(async (req, res) => {
    const prev = await prisma.sessionTask.findFirst({ where: { id: req.params.id, doctorId: req.userId } });
    if (!prev) throw notFound('Task');
    const b = await resolveLinks(req.userId, parse(body, req.body));
    res.json(await prisma.sessionTask.update({ where: { id: prev.id }, data: b, include }));
  }),
);

r.patch(
  '/:id/status',
  ah(async (req, res) => {
    const { status } = parse(z.object({ status: z.enum(['PENDING', 'IN_PROGRESS', 'COMPLETED']) }), req.body);
    const { count } = await prisma.sessionTask.updateMany({ where: { id: req.params.id, doctorId: req.userId }, data: { status } });
    if (!count) throw notFound('Task');
    res.json(await prisma.sessionTask.findUnique({ where: { id: req.params.id }, include }));
  }),
);

r.delete(
  '/:id',
  ah(async (req, res) => {
    const { count } = await prisma.sessionTask.deleteMany({ where: { id: req.params.id, doctorId: req.userId } });
    if (!count) throw notFound('Task');
    res.json({ ok: true });
  }),
);

export default r;
