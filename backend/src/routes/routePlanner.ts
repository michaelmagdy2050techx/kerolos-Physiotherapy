import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { ah, parse } from '../lib/http';
import { badRequest } from '../lib/errors';
import { routingProvider, fallbackProvider, geocode, LatLng, RoutingProvider } from '../lib/routing';
import { optimize, evaluate, Visit } from '../lib/optimizer';

const r = Router();

const planBody = z.object({
  from: z.coerce.date(),
  to: z.coerce.date(),
  startLocationId: z.string().optional(),
  start: z.object({ lat: z.number(), lng: z.number() }).optional(),
  startTime: z.coerce.date(),
  flexMinutes: z.coerce.number().int().min(0).max(240).default(30),
  order: z.array(z.string()).optional(), // manual order of appointment ids
});

r.post(
  '/plan',
  ah(async (req, res) => {
    const b = parse(planBody, req.body);
    let start: (LatLng & { label?: string }) | undefined = b.start;
    if (!start) {
      const loc = await prisma.doctorLocation.findFirst({
        where: { userId: req.userId, ...(b.startLocationId ? { id: b.startLocationId } : {}) },
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
      });
      if (!loc) throw badRequest('Add a starting location (home or clinic) in Settings first');
      start = { lat: loc.lat, lng: loc.lng, label: loc.label };
    }

    const appts = await prisma.appointment.findMany({
      where: { doctorId: req.userId, startAt: { gte: b.from, lt: b.to }, status: { in: ['SCHEDULED', 'RESCHEDULED'] } },
      include: { patient: { select: { id: true, fullName: true, phone: true, address: true, area: true, city: true, country: true, location: true } } },
      orderBy: { startAt: 'asc' },
    });

    // Resolve coordinates: saved GPS first, then geocode the address (cached on the patient).
    const located: (typeof appts[number] & { pos: LatLng })[] = [];
    const unlocated: { appointmentId: string; patientId: string; patientName: string; startAt: Date }[] = [];
    for (const a of appts) {
      let pos: LatLng | null = a.patient.location ? { lat: a.patient.location.lat, lng: a.patient.location.lng } : null;
      if (!pos) {
        pos = await geocode([a.patient.address, a.patient.area, a.patient.city, a.patient.country].filter(Boolean).join(', '));
        if (pos) await prisma.patientLocation.create({ data: { patientId: a.patient.id, ...pos, source: 'geocoded' } }).catch(() => null);
      }
      if (pos) located.push({ ...a, pos });
      else unlocated.push({ appointmentId: a.id, patientId: a.patient.id, patientName: a.patient.fullName, startAt: a.startAt });
    }

    const points: LatLng[] = [start, ...located.map((a) => a.pos)];
    let provider: RoutingProvider = routingProvider;
    let matrix;
    try {
      matrix = await provider.matrix(points);
    } catch {
      provider = fallbackProvider;
      matrix = await provider.matrix(points);
    }

    const sec = (d: Date) => d.getTime() / 1000;
    const flex = b.flexMinutes * 60;
    const visits: Visit[] = located.map((a) => ({
      target: sec(a.startAt),
      earliest: sec(a.startAt) - flex,
      latest: sec(a.startAt) + flex,
      service: Math.max(0, sec(a.endAt) - sec(a.startAt)),
    }));

    let result;
    let manual = false;
    if (b.order?.length) {
      const idx = new Map(located.map((a, i) => [a.id, i + 1]));
      const order = b.order.map((id) => idx.get(id)).filter((x): x is number => !!x);
      for (let i = 1; i <= located.length; i++) if (!order.includes(i)) order.push(i);
      result = evaluate(order, visits, matrix.durations, matrix.distances, sec(b.startTime));
      manual = true;
    } else {
      result = optimize(visits, matrix.durations, matrix.distances, sec(b.startTime));
    }
    const timeOrder = evaluate(
      [...visits.keys()].map((i) => i + 1).sort((x, y) => visits[x - 1].target - visits[y - 1].target),
      visits, matrix.durations, matrix.distances, sec(b.startTime),
    );

    let geometry: [number, number][];
    const routePts = [start, ...result.order.map((n) => points[n])];
    try {
      geometry = routePts.length > 1 ? await provider.geometry(routePts) : [];
    } catch {
      geometry = await fallbackProvider.geometry(routePts);
    }

    res.json({
      provider: provider.name,
      approximate: provider.approximate,
      manual,
      start,
      stops: result.legs.map((leg, i) => {
        const a = located[leg.to - 1];
        return {
          seq: i + 1,
          appointmentId: a.id,
          patient: { id: a.patient.id, fullName: a.patient.fullName, phone: a.patient.phone, address: [a.patient.address, a.patient.area, a.patient.city].filter(Boolean).join(', ') },
          lat: a.pos.lat,
          lng: a.pos.lng,
          scheduledAt: a.startAt,
          endAt: a.endAt,
          eta: new Date(leg.arrival * 1000),
          serviceStart: new Date(leg.serviceStart * 1000),
          lateMinutes: Math.round(leg.late / 60),
          waitMinutes: Math.round(leg.wait / 60),
          legDistanceKm: +(leg.distance / 1000).toFixed(2),
          legDurationMin: Math.round(leg.duration / 60),
        };
      }),
      totals: {
        distanceKm: +(result.distance / 1000).toFixed(2),
        travelMin: Math.round(result.travel / 60),
        lateStops: result.legs.filter((l) => l.late > 0).length,
        finishAt: new Date(result.endTime * 1000),
        savedKmVsTimeOrder: +((timeOrder.distance - result.distance) / 1000).toFixed(2),
      },
      geometry,
      unlocated,
    });
  }),
);

// ---- Doctor start locations ----
const locBody = z.object({
  label: z.string().trim().min(1).max(100),
  address: z.string().trim().max(500).optional().nullable(),
  lat: z.coerce.number().min(-90).max(90).optional().nullable(),
  lng: z.coerce.number().min(-180).max(180).optional().nullable(),
  isDefault: z.boolean().default(false),
});

async function resolveLoc(b: z.infer<typeof locBody>) {
  if (b.lat != null && b.lng != null) return { lat: b.lat, lng: b.lng };
  const g = b.address ? await geocode(b.address) : null;
  if (!g) throw badRequest('Could not locate this address. Enter latitude and longitude, or pick the point on the map.');
  return g;
}

r.get('/locations', ah(async (req, res) => res.json(await prisma.doctorLocation.findMany({ where: { userId: req.userId }, orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }] }))));
r.post(
  '/locations',
  ah(async (req, res) => {
    const b = parse(locBody, req.body);
    const pos = await resolveLoc(b);
    const count = await prisma.doctorLocation.count({ where: { userId: req.userId } });
    const isDefault = b.isDefault || count === 0;
    if (isDefault) await prisma.doctorLocation.updateMany({ where: { userId: req.userId }, data: { isDefault: false } });
    res.status(201).json(await prisma.doctorLocation.create({ data: { ...b, ...pos, isDefault, userId: req.userId } }));
  }),
);
r.put(
  '/locations/:id',
  ah(async (req, res) => {
    const b = parse(locBody, req.body);
    const pos = await resolveLoc(b);
    if (b.isDefault) await prisma.doctorLocation.updateMany({ where: { userId: req.userId }, data: { isDefault: false } });
    const { count } = await prisma.doctorLocation.updateMany({ where: { id: req.params.id, userId: req.userId }, data: { ...b, ...pos } });
    if (!count) throw badRequest('Location not found');
    res.json({ ok: true });
  }),
);
r.delete(
  '/locations/:id',
  ah(async (req, res) => {
    await prisma.doctorLocation.deleteMany({ where: { id: req.params.id, userId: req.userId } });
    res.json({ ok: true });
  }),
);

r.get(
  '/geocode',
  ah(async (req, res) => {
    const g = await geocode(String(req.query.q ?? ''));
    res.json(g ? { found: true, ...g } : { found: false });
  }),
);

export default r;
