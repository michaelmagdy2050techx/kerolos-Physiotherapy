import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { ah, parse, optStr } from '../lib/http';
import { ownPatient } from '../lib/guards';
import { notFound } from '../lib/errors';
import { num } from '../lib/serialize';

const r = Router();

type PkgWithRel = Prisma.TreatmentPackageGetPayload<{ include: { payments: true; sessions: { select: { status: true } } } }>;

export function summarizePackage(p: PkgWithRel) {
  const paid = p.payments.reduce((s, x) => s + num(x.amount), 0);
  const completed = p.sessions.filter((s) => s.status === 'COMPLETED').length;
  const price = num(p.price);
  const remaining = Math.max(0, +(price - paid).toFixed(2));
  const { payments, sessions: _s, ...rest } = p;
  return {
    ...rest,
    price,
    paid,
    remainingBalance: remaining,
    paymentStatus: remaining === 0 ? 'PAID' : paid > 0 ? 'PARTIAL' : 'UNPAID',
    completedSessions: completed,
    remainingSessions: Math.max(0, p.totalSessions - completed),
    payments: payments.map((x) => ({ ...x, amount: num(x.amount) })),
  };
}

const include = { payments: { orderBy: { paidAt: 'desc' as const } }, sessions: { select: { status: true } } };

/** Mark package completed when all sessions are done (and reopen otherwise). */
export async function refreshPackageStatus(packageId: string) {
  const p = await prisma.treatmentPackage.findUnique({ where: { id: packageId }, include });
  if (!p || p.status === 'CANCELLED') return;
  const done = p.sessions.filter((s) => s.status === 'COMPLETED').length >= p.totalSessions;
  const status = done ? 'COMPLETED' : 'ACTIVE';
  if (status !== p.status) await prisma.treatmentPackage.update({ where: { id: p.id }, data: { status } });
}

const body = z
  .object({
    patientId: z.string().min(1),
    planId: optStr,
    kind: z.enum(['SINGLE', 'PACKAGE']),
    name: z.string().trim().max(150).optional().default(''),
    totalSessions: z.coerce.number().int().min(1).max(500).default(1),
    price: z.coerce.number().min(0).max(1_000_000),
    startDate: z.coerce.date().default(() => new Date()),
    status: z.enum(['ACTIVE', 'COMPLETED', 'CANCELLED']).default('ACTIVE'),
    initialPayment: z.coerce.number().min(0).optional(),
    paymentMethod: optStr,
  })
  .transform((b) => (b.kind === 'SINGLE' ? { ...b, totalSessions: 1, name: b.name || 'Single session' } : { ...b, name: b.name || 'Package' }));

async function own(doctorId: string, id: string) {
  const p = await prisma.treatmentPackage.findFirst({ where: { id, patient: { doctorId } }, include });
  if (!p) throw notFound('Package');
  return p;
}

r.get(
  '/',
  ah(async (req, res) => {
    const q = req.query as Record<string, string | undefined>;
    const items = await prisma.treatmentPackage.findMany({
      where: { patient: { doctorId: req.userId }, ...(q.patientId ? { patientId: q.patientId } : {}), ...(q.planId ? { planId: q.planId } : {}) },
      include: { ...include, patient: { select: { id: true, fullName: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json(items.map((p) => ({ ...summarizePackage(p), patient: p.patient })));
  }),
);

r.post(
  '/',
  ah(async (req, res) => {
    const { initialPayment, paymentMethod, ...b } = parse(body, req.body);
    await ownPatient(req.userId, b.patientId);
    const p = await prisma.treatmentPackage.create({ data: b });
    if (initialPayment && initialPayment > 0) {
      await prisma.payment.create({
        data: { patientId: b.patientId, packageId: p.id, planId: b.planId, amount: Math.min(initialPayment, b.price), method: paymentMethod },
      });
    }
    res.status(201).json(summarizePackage(await own(req.userId, p.id)));
  }),
);

r.put(
  '/:id',
  ah(async (req, res) => {
    const prev = await own(req.userId, req.params.id);
    const { initialPayment: _i, paymentMethod: _m, patientId: _p, ...b } = parse(body, { ...req.body, patientId: prev.patientId });
    await prisma.treatmentPackage.update({ where: { id: prev.id }, data: b });
    await refreshPackageStatus(prev.id);
    res.json(summarizePackage(await own(req.userId, prev.id)));
  }),
);

r.delete(
  '/:id',
  ah(async (req, res) => {
    const p = await own(req.userId, req.params.id);
    await prisma.treatmentPackage.delete({ where: { id: p.id } });
    res.json({ ok: true });
  }),
);

// ---- Payments ----
r.post(
  '/:id/payments',
  ah(async (req, res) => {
    const p = await own(req.userId, req.params.id);
    const b = parse(
      z.object({ amount: z.coerce.number().positive().max(1_000_000), method: optStr, notes: optStr, paidAt: z.coerce.date().optional() }),
      req.body,
    );
    await prisma.payment.create({ data: { ...b, patientId: p.patientId, packageId: p.id, planId: p.planId } });
    res.status(201).json(summarizePackage(await own(req.userId, p.id)));
  }),
);

r.delete(
  '/:id/payments/:paymentId',
  ah(async (req, res) => {
    const p = await own(req.userId, req.params.id);
    await prisma.payment.deleteMany({ where: { id: req.params.paymentId, packageId: p.id } });
    res.json(summarizePackage(await own(req.userId, p.id)));
  }),
);

export default r;
