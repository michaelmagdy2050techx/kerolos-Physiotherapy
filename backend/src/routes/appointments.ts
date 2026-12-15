import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { ah, parse, optStr, optInt } from '../lib/http';
import { ownPatient } from '../lib/guards';
import { notify } from '../lib/notify';
import { HttpError, notFound, badRequest } from '../lib/errors';
import { nextSessionNumber } from './sessions';

const r = Router();
const include = { patient: { select: { id: true, fullName: true, phone: true, number: true, address: true, city: true } }, session: { select: { id: true, status: true } } };

const body = z
  .object({
    patientId: z.string().min(1),
    planId: optStr,
    startAt: z.coerce.date(),
    endAt: z.coerce.date(),
    sessionType: optStr,
    sessionNumber: optInt,
    location: optStr,
    notes: optStr,
  })
  .refine((b) => b.endAt > b.startAt, { message: 'End time must be after start time', path: ['endAt'] });

async function assertNoOverlap(doctorId: string, startAt: Date, endAt: Date, ignoreId?: string) {
  const clash = await prisma.appointment.findFirst({
    where: {
      doctorId,
      id: ignoreId ? { not: ignoreId } : undefined,
      status: { in: ['SCHEDULED', 'RESCHEDULED'] },
      startAt: { lt: endAt },
      endAt: { gt: startAt },
    },
    include: { patient: { select: { fullName: true } } },
  });
  if (clash) throw new HttpError(409, 'Time slot overlaps another appointment', { with: clash.patient.fullName, startAt: clash.startAt });
}

async function own(doctorId: string, id: string) {
  const a = await prisma.appointment.findFirst({ where: { id, doctorId }, include });
  if (!a) throw notFound('Appointment');
  return a;
}

r.get(
  '/',
  ah(async (req, res) => {
    const q = req.query as Record<string, string | undefined>;
    const where: Prisma.AppointmentWhereInput = { doctorId: req.userId };
    if (q.from || q.to) where.startAt = { gte: q.from ? new Date(q.from) : undefined, lt: q.to ? new Date(q.to) : undefined };
    if (q.status) where.status = { in: q.status.split(',') as never };
    if (q.patientId) where.patientId = q.patientId;
    const items = await prisma.appointment.findMany({ where, include, orderBy: { startAt: q.order === 'desc' ? 'desc' : 'asc' }, take: 500 });
    res.json(items);
  }),
);

r.get('/:id', ah(async (req, res) => res.json(await own(req.userId, req.params.id))));

r.post(
  '/',
  ah(async (req, res) => {
    const b = parse(body, req.body);
    await ownPatient(req.userId, b.patientId);
    await assertNoOverlap(req.userId, b.startAt, b.endAt);
    const a = await prisma.appointment.create({
      data: { ...b, doctorId: req.userId, sessionNumber: b.sessionNumber ?? (await nextSessionNumber(b.patientId)) },
      include,
    });
    res.status(201).json(a);
  }),
);

r.put(
  '/:id',
  ah(async (req, res) => {
    const prev = await own(req.userId, req.params.id);
    const b = parse(body, req.body);
    await ownPatient(req.userId, b.patientId);
    await assertNoOverlap(req.userId, b.startAt, b.endAt, prev.id);
    const timeChanged = prev.startAt.getTime() !== b.startAt.getTime();
    const a = await prisma.appointment.update({
      where: { id: prev.id },
      data: { ...b, sessionNumber: b.sessionNumber ?? prev.sessionNumber, status: timeChanged && prev.status === 'SCHEDULED' ? 'RESCHEDULED' : undefined },
      include,
    });
    if (timeChanged) await onReschedule(req.userId, a.id, a.patient.fullName, a.startAt);
    res.json(a);
  }),
);

async function onReschedule(userId: string, id: string, patientName: string, startAt: Date) {
  await prisma.session.updateMany({ where: { appointmentId: id, status: 'SCHEDULED' }, data: { startAt } });
  await notify(userId, 'APPOINTMENT_RESCHEDULED', { patientName, startAt }, { link: `/appointments?date=${startAt.toISOString()}` });
}

r.post(
  '/:id/reschedule',
  ah(async (req, res) => {
    const prev = await own(req.userId, req.params.id);
    const b = parse(
      z.object({ startAt: z.coerce.date(), endAt: z.coerce.date() }).refine((x) => x.endAt > x.startAt, { message: 'End time must be after start time', path: ['endAt'] }),
      req.body,
    );
    if (prev.status === 'COMPLETED') throw badRequest('Completed appointments cannot be rescheduled');
    await assertNoOverlap(req.userId, b.startAt, b.endAt, prev.id);
    const a = await prisma.appointment.update({ where: { id: prev.id }, data: { ...b, status: 'RESCHEDULED' }, include });
    await onReschedule(req.userId, a.id, a.patient.fullName, a.startAt);
    res.json(a);
  }),
);

r.post(
  '/:id/status',
  ah(async (req, res) => {
    const prev = await own(req.userId, req.params.id);
    const { status } = parse(z.object({ status: z.enum(['SCHEDULED', 'COMPLETED', 'CANCELLED']) }), req.body);
    const a = await prisma.appointment.update({ where: { id: prev.id }, data: { status }, include });
    if (status === 'CANCELLED') {
      await prisma.session.updateMany({ where: { appointmentId: a.id, status: 'SCHEDULED' }, data: { status: 'CANCELLED' } });
      await notify(req.userId, 'APPOINTMENT_CANCELLED', { patientName: a.patient.fullName, startAt: a.startAt }, { link: `/patients/${a.patientId}` });
    }
    if (status === 'COMPLETED') await prisma.session.updateMany({ where: { appointmentId: a.id }, data: { status: 'COMPLETED' } });
    res.json(a);
  }),
);

/** Open (or create) the session record for an appointment. */
r.post(
  '/:id/session',
  ah(async (req, res) => {
    const a = await own(req.userId, req.params.id);
    if (a.session) return res.json(a.session);
    const activePkg = await prisma.treatmentPackage.findFirst({
      where: { patientId: a.patientId, status: 'ACTIVE', ...(a.planId ? { planId: a.planId } : {}) },
      orderBy: { createdAt: 'desc' },
    });
    const s = await prisma.session.create({
      data: {
        patientId: a.patientId,
        appointmentId: a.id,
        planId: a.planId,
        packageId: activePkg?.id,
        number: a.sessionNumber ?? (await nextSessionNumber(a.patientId)),
        startAt: a.startAt,
        sessionType: a.sessionType,
        status: a.status === 'COMPLETED' ? 'COMPLETED' : 'SCHEDULED',
      },
    });
    res.status(201).json(s);
  }),
);

r.delete(
  '/:id',
  ah(async (req, res) => {
    const a = await own(req.userId, req.params.id);
    await prisma.appointment.delete({ where: { id: a.id } });
    res.json({ ok: true });
  }),
);

export default r;
