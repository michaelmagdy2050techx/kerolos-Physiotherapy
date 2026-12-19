import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { ah, parse, optStr, strList } from '../lib/http';
import { ownPatient } from '../lib/guards';
import { storage, newKey } from '../lib/storage';
import { uploader, assertFileContent } from '../lib/upload';
import { badRequest, notFound } from '../lib/errors';

/** Mounted at /api/patients/:patientId — medical record, pain, diagnoses, attachments, body map. */
const r = Router({ mergeParams: true });

r.use(
  ah(async (req, _res, next) => {
    await ownPatient(req.userId, (req.params as { patientId: string }).patientId);
    next();
  }),
);
const pid = (req: { params: unknown }) => (req.params as { patientId: string }).patientId;

// ---- Medical record (complaint, history, techniques, muscles) ----
const recordBody = z.object({
  mainComplaint: optStr,
  symptoms: optStr,
  symptomsDuration: optStr,
  observations: optStr,
  previousInjuries: optStr,
  previousSurgeries: optStr,
  chronicConditions: optStr,
  medications: optStr,
  allergies: optStr,
  previousTreatments: optStr,
  otherNotes: optStr,
  techniques: strList,
  overactiveMuscles: optStr,
  inhibitedMuscles: optStr,
  muscleWeakness: optStr,
  muscleTightness: optStr,
  mobilityLimitations: optStr,
});

r.get(
  '/medical-record',
  ah(async (req, res) => {
    const rec = await prisma.patientMedicalRecord.findUnique({ where: { patientId: pid(req) } });
    res.json(rec ?? { patientId: pid(req), techniques: [] });
  }),
);

r.put(
  '/medical-record',
  ah(async (req, res) => {
    const b = parse(recordBody, req.body);
    const rec = await prisma.patientMedicalRecord.upsert({
      where: { patientId: pid(req) },
      create: { ...b, patientId: pid(req) },
      update: b,
    });
    res.json(rec);
  }),
);

// ---- Pain assessments ----
r.get(
  '/pain',
  ah(async (req, res) => {
    res.json(await prisma.painAssessment.findMany({ where: { patientId: pid(req) }, orderBy: { createdAt: 'desc' }, take: 50 }));
  }),
);
r.post(
  '/pain',
  ah(async (req, res) => {
    const b = parse(z.object({ level: z.coerce.number().int().min(0).max(10), note: optStr }), req.body);
    res.status(201).json(await prisma.painAssessment.create({ data: { ...b, patientId: pid(req) } }));
  }),
);

// ---- Diagnoses (history kept; each record editable) ----
const diagBody = z.object({
  primaryDiagnosis: z.string().trim().min(1).max(500),
  secondaryDiagnosis: optStr,
  symptoms: optStr,
  clinicalFindings: optStr,
  assessment: optStr,
  notes: optStr,
});
r.get(
  '/diagnoses',
  ah(async (req, res) => {
    res.json(await prisma.diagnosis.findMany({ where: { patientId: pid(req) }, orderBy: { createdAt: 'desc' } }));
  }),
);
r.post(
  '/diagnoses',
  ah(async (req, res) => {
    res.status(201).json(await prisma.diagnosis.create({ data: { ...parse(diagBody, req.body), patientId: pid(req) } }));
  }),
);
r.put(
  '/diagnoses/:id',
  ah(async (req, res) => {
    const d = await prisma.diagnosis.findFirst({ where: { id: req.params.id, patientId: pid(req) } });
    if (!d) throw notFound('Diagnosis');
    res.json(await prisma.diagnosis.update({ where: { id: d.id }, data: parse(diagBody, req.body) }));
  }),
);
r.delete(
  '/diagnoses/:id',
  ah(async (req, res) => {
    const { count } = await prisma.diagnosis.deleteMany({ where: { id: req.params.id, patientId: pid(req) } });
    if (!count) throw notFound('Diagnosis');
    res.json({ ok: true });
  }),
);

// ---- Attachments ----
r.get(
  '/attachments',
  ah(async (req, res) => {
    const items = await prisma.medicalAttachment.findMany({ where: { patientId: pid(req) }, orderBy: { createdAt: 'desc' } });
    res.json(items.map(({ storageKey, ...a }) => ({ ...a, url: storage.signedUrl(storageKey) })));
  }),
);
r.post(
  '/attachments',
  uploader(20).single('file'),
  ah(async (req, res) => {
    if (!req.file) throw badRequest('No file uploaded');
    assertFileContent(req.file);
    const b = parse(
      z.object({ category: z.enum(['XRAY', 'MRI', 'CT', 'REPORT', 'IMAGE', 'OTHER']).default('OTHER'), notes: optStr }),
      req.body,
    );
    const key = newKey(`patients/${pid(req)}/attachments`, req.file.originalname);
    await storage.put(key, req.file.buffer, req.file.mimetype);
    const a = await prisma.medicalAttachment.create({
      data: {
        ...b,
        patientId: pid(req),
        fileName: req.file.originalname.slice(0, 200),
        storageKey: key,
        mimeType: req.file.mimetype,
        size: req.file.size,
      },
    });
    const { storageKey, ...rest } = a;
    res.status(201).json({ ...rest, url: storage.signedUrl(storageKey) });
  }),
);
r.delete(
  '/attachments/:id',
  ah(async (req, res) => {
    const a = await prisma.medicalAttachment.findFirst({ where: { id: req.params.id, patientId: pid(req) } });
    if (!a) throw notFound('Attachment');
    await prisma.medicalAttachment.delete({ where: { id: a.id } });
    await storage.remove(a.storageKey);
    res.json({ ok: true });
  }),
);

// ---- Body annotations (one record per view) ----
const point = z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]);
const annotationBody = z.object({
  regions: z.array(z.string().max(60)).max(100).default([]),
  markers: z
    .array(z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1), level: z.number().int().min(0).max(10), note: z.string().max(300).optional() }))
    .max(100)
    .default([]),
  strokes: z.array(z.object({ color: z.string().max(20), points: z.array(point).max(2000) })).max(200).default([]),
});
r.get(
  '/annotations',
  ah(async (req, res) => {
    res.json(await prisma.bodyAnnotation.findMany({ where: { patientId: pid(req) } }));
  }),
);
r.put(
  '/annotations/:view',
  ah(async (req, res) => {
    const view = parse(z.enum(['FRONT', 'BACK', 'MUSCLE']), req.params.view);
    const data = parse(annotationBody, req.body) as Prisma.InputJsonValue;
    res.json(
      await prisma.bodyAnnotation.upsert({
        where: { patientId_view: { patientId: pid(req), view } },
        create: { patientId: pid(req), view, data },
        update: { data },
      }),
    );
  }),
);

export default r;
