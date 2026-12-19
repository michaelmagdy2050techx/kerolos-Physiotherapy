import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { ah, parse, optStr, optDate, strList } from '../lib/http';
import { ownPatient } from '../lib/guards';
import { notFound } from '../lib/errors';

const r = Router();
const include = {
  patient: { select: { id: true, fullName: true, number: true } },
  diagnosis: { select: { id: true, primaryDiagnosis: true } },
  _count: { select: { sessions: { where: { status: 'COMPLETED' as const } } } },
};

const body = z.object({
  patientId: z.string().min(1),
  diagnosisId: optStr,
  diagnosisText: optStr,
  goals: optStr,
  techniques: strList,
  plannedSessions: z.coerce.number().int().min(1).max(500),
  startDate: z.coerce.date(),
  expectedEndDate: optDate,
  notes: optStr,
  status: z.enum(['ACTIVE', 'COMPLETED', 'PAUSED']).default('ACTIVE'),
});

async function checkDiagnosis(patientId: string, diagnosisId: string | null) {
  if (!diagnosisId) return null;
  const d = await prisma.diagnosis.findFirst({ where: { id: diagnosisId, patientId } });
  return d ? d.id : null;
}

r.get(
  '/',
  ah(async (req, res) => {
    const q = req.query as Record<string, string | undefined>;
    res.json(
      await prisma.treatmentPlan.findMany({
        where: {
          patient: { doctorId: req.userId },
          ...(q.patientId ? { patientId: q.patientId } : {}),
          ...(q.status ? { status: q.status as never } : {}),
        },
        include,
        orderBy: { createdAt: 'desc' },
      }),
    );
  }),
);

r.get(
  '/:id',
  ah(async (req, res) => {
    const p = await prisma.treatmentPlan.findFirst({ where: { id: req.params.id, patient: { doctorId: req.userId } }, include });
    if (!p) throw notFound('Plan');
    res.json(p);
  }),
);

r.post(
  '/',
  ah(async (req, res) => {
    const b = parse(body, req.body);
    await ownPatient(req.userId, b.patientId);
    b.diagnosisId = await checkDiagnosis(b.patientId, b.diagnosisId);
    res.status(201).json(await prisma.treatmentPlan.create({ data: b, include }));
  }),
);

r.put(
  '/:id',
  ah(async (req, res) => {
    const prev = await prisma.treatmentPlan.findFirst({ where: { id: req.params.id, patient: { doctorId: req.userId } } });
    if (!prev) throw notFound('Plan');
    const { patientId: _p, ...b } = parse(body, { ...req.body, patientId: prev.patientId });
    b.diagnosisId = await checkDiagnosis(prev.patientId, b.diagnosisId);
    res.json(await prisma.treatmentPlan.update({ where: { id: prev.id }, data: b, include }));
  }),
);

r.delete(
  '/:id',
  ah(async (req, res) => {
    const { count } = await prisma.treatmentPlan.deleteMany({ where: { id: req.params.id, patient: { doctorId: req.userId } } });
    if (!count) throw notFound('Plan');
    res.json({ ok: true });
  }),
);

export default r;
