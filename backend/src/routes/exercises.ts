import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { ah, parse, optStr, optInt } from '../lib/http';
import { notFound } from '../lib/errors';

const r = Router();
const body = z.object({
  name: z.string().trim().min(1).max(200),
  instructions: optStr,
  sets: optInt,
  reps: optInt,
  frequency: optStr,
  duration: optStr,
  videoUrl: optStr.refine((v) => v === null || /^https?:\/\//.test(v), 'Invalid URL'),
});

r.get(
  '/',
  ah(async (req, res) => {
    const s = (req.query.search as string | undefined)?.trim();
    res.json(
      await prisma.exercise.findMany({
        where: { doctorId: req.userId, ...(s ? { name: { contains: s, mode: 'insensitive' } } : {}) },
        orderBy: { name: 'asc' },
        include: { _count: { select: { usages: true } } },
      }),
    );
  }),
);
r.post('/', ah(async (req, res) => res.status(201).json(await prisma.exercise.create({ data: { ...parse(body, req.body), doctorId: req.userId } }))));
r.put(
  '/:id',
  ah(async (req, res) => {
    const { count } = await prisma.exercise.updateMany({ where: { id: req.params.id, doctorId: req.userId }, data: parse(body, req.body) });
    if (!count) throw notFound('Exercise');
    res.json(await prisma.exercise.findUnique({ where: { id: req.params.id } }));
  }),
);
r.delete(
  '/:id',
  ah(async (req, res) => {
    const { count } = await prisma.exercise.deleteMany({ where: { id: req.params.id, doctorId: req.userId } });
    if (!count) throw notFound('Exercise');
    res.json({ ok: true });
  }),
);

export default r;
