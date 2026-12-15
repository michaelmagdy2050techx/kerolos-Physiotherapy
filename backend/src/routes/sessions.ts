import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { ah, parse, optStr, optInt, strList } from '../lib/http';
import { ownPatient } from '../lib/guards';
import { notFound } from '../lib/errors';
import { refreshPackageStatus } from './packages';

const r = Router();

export async function nextSessionNumber(patientId: string) {
  const [s, a] = await Promise.all([
    prisma.session.aggregate({ where: { patientId, status: { not: 'CANCELLED' } }, _max: { number: true } }),
    prisma.appointment.aggregate({ where: { patientId, status: { not: 'CANCELLED' } }, _max: { sessionNumber: true } }),
  ]);
  return Math.max(s._max.number ?? 0, a._max.sessionNumber ?? 0) + 1;
}

const include = {
  patient: { select: { id: true, fullName: true, number: true } },
  tasks: { orderBy: { createdAt: 'asc' as const } },
  exercises: { orderBy: { createdAt: 'asc' as const } },
  package: { select: { id: true, name: true, kind: true } },
  plan: { select: { id: true, number: true, diagnosisText: true } },
};

async function own(doctorId: string, id: string) {
  const s = await prisma.session.findFirst({ where: { id, patient: { doctorId } }, include });
  if (!s) throw notFound('Session');
  return s;
}

const body = z.object({
  patientId: z.string().min(1),
  planId: optStr,
  packageId: optStr,
  startAt: z.coerce.date(),
  sessionType: optStr,
  status: z.enum(['SCHEDULED', 'COMPLETED', 'CANCELLED']).default('SCHEDULED'),
  todo: optStr,
  results: optStr,
  treatmentInfo: optStr,
  homeProgram: optStr,
  notes: optStr,
  painLevel: optInt.refine((v) => v === null || (v >= 0 && v <= 10), 'Pain level must be 0-10'),
  techniques: strList,
  number: optInt,
});

r.get(
  '/',
  ah(async (req, res) => {
    const q = req.query as Record<string, string | undefined>;
    const where: Prisma.SessionWhereInput = { patient: { doctorId: req.userId } };
    if (q.patientId) where.patientId = q.patientId;
    if (q.status) where.status = q.status as never;
    res.json(
      await prisma.session.findMany({
        where,
        orderBy: { startAt: 'desc' },
        include: { patient: { select: { id: true, fullName: true, number: true } }, _count: { select: { tasks: true, exercises: true } } },
        take: 200,
      }),
    );
  }),
);

r.get('/:id', ah(async (req, res) => res.json(await own(req.userId, req.params.id))));

/** Context from earlier sessions to prepare this one. */
r.get(
  '/:id/context',
  ah(async (req, res) => {
    const s = await own(req.userId, req.params.id);
    const [previous, openTasks, pain, history] = await Promise.all([
      prisma.session.findFirst({
        where: { patientId: s.patientId, id: { not: s.id }, startAt: { lte: s.startAt }, status: { not: 'CANCELLED' } },
        orderBy: { startAt: 'desc' },
        include: { exercises: true },
      }),
      prisma.sessionTask.findMany({
        where: { patientId: s.patientId, status: { not: 'COMPLETED' }, sessionId: { not: s.id } },
        orderBy: [{ priority: 'desc' }, { dueDate: 'asc' }],
      }),
      prisma.painAssessment.findMany({ where: { patientId: s.patientId }, orderBy: { createdAt: 'asc' }, take: 30 }),
      prisma.session.findMany({
        where: { patientId: s.patientId, status: 'COMPLETED' },
        orderBy: { startAt: 'asc' },
        select: { id: true, number: true, startAt: true, painLevel: true },
      }),
    ]);
    res.json({
      previous,
      openTasks,
      latestPain: pain.at(-1)?.level ?? null,
      painHistory: pain.map((p) => ({ level: p.level, at: p.createdAt })),
      completedSessions: history.length,
      sessionHistory: history,
    });
  }),
);

r.post(
  '/',
  ah(async (req, res) => {
    const b = parse(body, req.body);
    await ownPatient(req.userId, b.patientId);
    const s = await prisma.session.create({ data: { ...b, number: b.number ?? (await nextSessionNumber(b.patientId)) }, include });
    if (b.painLevel != null) await prisma.painAssessment.create({ data: { patientId: s.patientId, sessionId: s.id, level: b.painLevel } });
    if (s.packageId) await refreshPackageStatus(s.packageId);
    res.status(201).json(s);
  }),
);

r.put(
  '/:id',
  ah(async (req, res) => {
    const prev = await own(req.userId, req.params.id);
    const b = parse(body.omit({ patientId: true }), req.body);
    const s = await prisma.session.update({ where: { id: prev.id }, data: { ...b, number: b.number ?? prev.number }, include });
    if (b.painLevel != null && b.painLevel !== prev.painLevel) {
      const existing = await prisma.painAssessment.findFirst({ where: { sessionId: s.id } });
      if (existing) await prisma.painAssessment.update({ where: { id: existing.id }, data: { level: b.painLevel } });
      else await prisma.painAssessment.create({ data: { patientId: s.patientId, sessionId: s.id, level: b.painLevel } });
    }
    if (s.appointmentId && b.status !== prev.status && b.status !== 'SCHEDULED') {
      await prisma.appointment.update({ where: { id: s.appointmentId }, data: { status: b.status } });
    }
    for (const pk of new Set([prev.packageId, s.packageId])) if (pk) await refreshPackageStatus(pk);
    res.json(s);
  }),
);

r.delete(
  '/:id',
  ah(async (req, res) => {
    const s = await own(req.userId, req.params.id);
    await prisma.session.delete({ where: { id: s.id } });
    if (s.packageId) await refreshPackageStatus(s.packageId);
    res.json({ ok: true });
  }),
);

// ---- Session exercises (home exercise program) ----
const exBody = z.object({
  exerciseId: optStr,
  name: z.string().trim().min(1).max(200),
  instructions: optStr,
  sets: optInt,
  reps: optInt,
  frequency: optStr,
  duration: optStr,
  videoUrl: optStr.refine((v) => v === null || /^https?:\/\//.test(v), 'Invalid URL'),
  saveToLibrary: z.boolean().optional(),
});

r.post(
  '/:id/exercises',
  ah(async (req, res) => {
    const s = await own(req.userId, req.params.id);
    const { saveToLibrary, ...b } = parse(exBody, req.body);
    if (b.exerciseId) {
      const ex = await prisma.exercise.findFirst({ where: { id: b.exerciseId, doctorId: req.userId } });
      if (!ex) b.exerciseId = null;
    }
    if (saveToLibrary && !b.exerciseId) {
      const { exerciseId: _e, ...lib } = b;
      b.exerciseId = (await prisma.exercise.create({ data: { ...lib, doctorId: req.userId } })).id;
    }
    res.status(201).json(await prisma.sessionExercise.create({ data: { ...b, sessionId: s.id } }));
  }),
);

/** Copy all exercises from another session of the same patient. */
r.post(
  '/:id/exercises/copy',
  ah(async (req, res) => {
    const s = await own(req.userId, req.params.id);
    const { fromSessionId } = parse(z.object({ fromSessionId: z.string() }), req.body);
    const src = await prisma.session.findFirst({ where: { id: fromSessionId, patientId: s.patientId }, include: { exercises: true } });
    if (!src) throw notFound('Session');
    await prisma.sessionExercise.createMany({
      data: src.exercises.map(({ id: _i, createdAt: _c, sessionId: _s, ...e }) => ({ ...e, sessionId: s.id })),
    });
    res.json(await prisma.sessionExercise.findMany({ where: { sessionId: s.id }, orderBy: { createdAt: 'asc' } }));
  }),
);

r.put(
  '/:id/exercises/:exId',
  ah(async (req, res) => {
    const s = await own(req.userId, req.params.id);
    const { saveToLibrary: _s, ...b } = parse(exBody, req.body);
    const { count } = await prisma.sessionExercise.updateMany({ where: { id: req.params.exId, sessionId: s.id }, data: { ...b, exerciseId: undefined } });
    if (!count) throw notFound('Exercise');
    res.json(await prisma.sessionExercise.findUnique({ where: { id: req.params.exId } }));
  }),
);

r.delete(
  '/:id/exercises/:exId',
  ah(async (req, res) => {
    const s = await own(req.userId, req.params.id);
    await prisma.sessionExercise.deleteMany({ where: { id: req.params.exId, sessionId: s.id } });
    res.json({ ok: true });
  }),
);

export default r;
