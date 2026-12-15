import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { ah, parse, optStr, optDate, pageParams } from '../lib/http';
import { ownPatient } from '../lib/guards';
import { serializePatient } from '../lib/serialize';
import { notify } from '../lib/notify';
import { storage, newKey } from '../lib/storage';
import { uploader, assertFileContent } from '../lib/upload';
import { badRequest } from '../lib/errors';
import { geocode } from '../lib/routing';

const r = Router();

const patientBody = z.object({
  fullName: z.string().trim().min(2).max(150),
  phone: z.string().trim().regex(/^\+?[0-9\s-]{7,20}$/, 'Invalid phone number'),
  email: z.string().trim().toLowerCase().email().optional().nullable().or(z.literal('')).transform((v) => v || null),
  dateOfBirth: optDate,
  gender: z.enum(['MALE', 'FEMALE']),
  country: optStr,
  city: optStr,
  area: optStr,
  address: optStr,
  occupation: optStr,
  doctorReferral: optStr,
  referralSource: optStr,
  notes: optStr,
  lat: z.coerce.number().min(-90).max(90).optional().nullable(),
  lng: z.coerce.number().min(-180).max(180).optional().nullable(),
});

const SORTS: Record<string, Prisma.PatientOrderByWithRelationInput> = {
  newest: { createdAt: 'desc' },
  oldest: { createdAt: 'asc' },
  name: { fullName: 'asc' },
  number: { number: 'asc' },
};

r.get(
  '/',
  ah(async (req, res) => {
    const q = req.query as Record<string, string | undefined>;
    const { page, pageSize, skip, take } = pageParams(req.query);
    const ci = (v: string) => ({ contains: v, mode: 'insensitive' as const });
    const and: Prisma.PatientWhereInput[] = [{ doctorId: req.userId }];
    if (q.search) {
      const s = q.search.trim();
      const num = Number(s.replace(/^PT-?/i, ''));
      and.push({
        OR: [
          { fullName: ci(s) },
          { phone: { contains: s } },
          { email: ci(s) },
          ...(Number.isInteger(num) && num > 0 ? [{ number: num }] : []),
        ],
      });
    }
    if (q.country) and.push({ country: ci(q.country) });
    if (q.city) and.push({ city: ci(q.city) });
    if (q.area) and.push({ area: ci(q.area) });
    if (q.address) and.push({ address: ci(q.address) });
    if (q.gender === 'MALE' || q.gender === 'FEMALE') and.push({ gender: q.gender });
    const where = { AND: and };
    const [items, total] = await Promise.all([
      prisma.patient.findMany({ where, orderBy: SORTS[q.sort ?? 'newest'] ?? SORTS.newest, skip, take, include: { location: true } }),
      prisma.patient.count({ where }),
    ]);
    res.json({ items: items.map(serializePatient), total, page, pageSize });
  }),
);

/** Lightweight list for pickers. */
r.get(
  '/options',
  ah(async (req, res) => {
    const items = await prisma.patient.findMany({
      where: { doctorId: req.userId },
      select: { id: true, fullName: true, number: true, phone: true },
      orderBy: { fullName: 'asc' },
    });
    res.json(items);
  }),
);

async function saveLocation(patientId: string, b: z.infer<typeof patientBody>) {
  if (b.lat != null && b.lng != null) {
    await prisma.patientLocation.upsert({
      where: { patientId },
      create: { patientId, lat: b.lat, lng: b.lng, source: 'manual' },
      update: { lat: b.lat, lng: b.lng, source: 'manual' },
    });
  } else if (b.address || b.city) {
    const g = await geocode([b.address, b.area, b.city, b.country].filter(Boolean).join(', '));
    if (g) {
      await prisma.patientLocation.upsert({
        where: { patientId },
        create: { patientId, ...g, source: 'geocoded' },
        update: { ...g, source: 'geocoded' },
      });
    }
  }
}

r.post(
  '/',
  ah(async (req, res) => {
    const { lat, lng, ...b } = parse(patientBody, req.body);
    const p = await prisma.patient.create({ data: { ...b, doctorId: req.userId } });
    await saveLocation(p.id, { ...b, lat, lng });
    await notify(req.userId, 'NEW_PATIENT', { patientName: p.fullName }, { link: `/patients/${p.id}` });
    const full = await prisma.patient.findUniqueOrThrow({ where: { id: p.id }, include: { location: true } });
    res.status(201).json(serializePatient(full));
  }),
);

r.get(
  '/:id',
  ah(async (req, res) => {
    await ownPatient(req.userId, req.params.id);
    const p = await prisma.patient.findUniqueOrThrow({ where: { id: req.params.id }, include: { location: true } });
    const [latestPain, stats] = await Promise.all([
      prisma.painAssessment.findFirst({ where: { patientId: p.id }, orderBy: { createdAt: 'desc' } }),
      prisma.session.groupBy({ by: ['status'], where: { patientId: p.id }, _count: true }),
    ]);
    res.json({
      ...serializePatient(p),
      latestPain: latestPain?.level ?? null,
      sessionStats: Object.fromEntries(stats.map((s) => [s.status, s._count])),
    });
  }),
);

r.put(
  '/:id',
  ah(async (req, res) => {
    await ownPatient(req.userId, req.params.id);
    const { lat, lng, ...b } = parse(patientBody, req.body);
    await prisma.patient.update({ where: { id: req.params.id }, data: b });
    if (lat == null || lng == null) {
      const loc = await prisma.patientLocation.findUnique({ where: { patientId: req.params.id } });
      if (loc?.source === 'manual' && (req.body.lat === '' || req.body.lat === null)) {
        await prisma.patientLocation.delete({ where: { patientId: req.params.id } });
      }
    }
    await saveLocation(req.params.id, { ...b, lat, lng });
    const full = await prisma.patient.findUniqueOrThrow({ where: { id: req.params.id }, include: { location: true } });
    res.json(serializePatient(full));
  }),
);

r.delete(
  '/:id',
  ah(async (req, res) => {
    await ownPatient(req.userId, req.params.id);
    const files = await prisma.medicalAttachment.findMany({ where: { patientId: req.params.id }, select: { storageKey: true } });
    const p = await prisma.patient.delete({ where: { id: req.params.id } });
    await Promise.all([...files.map((f) => storage.remove(f.storageKey)), p.photoKey ? storage.remove(p.photoKey) : null]);
    res.json({ ok: true });
  }),
);

r.post(
  '/:id/photo',
  uploader(5, true).single('file'),
  ah(async (req, res) => {
    await ownPatient(req.userId, req.params.id);
    if (!req.file) throw badRequest('No file uploaded');
    assertFileContent(req.file);
    const key = newKey(`patients/${req.params.id}/photo`, req.file.originalname);
    await storage.put(key, req.file.buffer, req.file.mimetype);
    const old = await prisma.patient.findUniqueOrThrow({ where: { id: req.params.id }, select: { photoKey: true } });
    await prisma.patient.update({ where: { id: req.params.id }, data: { photoKey: key } });
    if (old.photoKey) await storage.remove(old.photoKey);
    res.json({ photoUrl: storage.signedUrl(key) });
  }),
);

export default r;
