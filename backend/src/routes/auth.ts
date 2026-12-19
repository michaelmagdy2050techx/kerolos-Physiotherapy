import { Router } from 'express';
import { z } from 'zod';
import { rateLimit } from 'express-rate-limit';
import { prisma } from '../lib/prisma';
import { ah, parse } from '../lib/http';
import { hashPassword, verifyPassword, signToken, randomToken, sha256 } from '../lib/auth';
import { HttpError } from '../lib/errors';
import { requireAuth } from '../middleware/auth';
import { env } from '../lib/env';

const r = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 50, standardHeaders: true, legacyHeaders: false });

const password = z.string().min(8, 'Password must be at least 8 characters').max(128);
const phone = z.string().trim().regex(/^\+?[0-9\s-]{7,20}$/, 'Invalid phone number');
const publicUser = { id: true, name: true, email: true, phone: true, language: true, notificationPrefs: true, createdAt: true } as const;

r.post(
  '/register',
  limiter,
  ah(async (req, res) => {
    const b = parse(
      z.object({
        name: z.string().trim().min(2).max(100),
        email: z.string().trim().toLowerCase().email(),
        phone: phone.optional().or(z.literal('')).transform((v) => v || null),
        password,
        language: z.enum(['ar', 'en']).default('ar'),
      }),
      req.body,
    );
    const exists = await prisma.user.findFirst({
      where: { OR: [{ email: b.email }, ...(b.phone ? [{ phone: b.phone }] : [])] },
    });
    if (exists) throw new HttpError(409, 'Email or phone already registered');
    const user = await prisma.user.create({
      data: { name: b.name, email: b.email, phone: b.phone, language: b.language, passwordHash: await hashPassword(b.password) },
      select: publicUser,
    });
    res.status(201).json({ token: signToken(user.id), user });
  }),
);

r.post(
  '/login',
  limiter,
  ah(async (req, res) => {
    const b = parse(z.object({ identifier: z.string().trim().min(3), password: z.string().min(1) }), req.body);
    const id = b.identifier.includes('@') ? b.identifier.toLowerCase() : b.identifier;
    const user = await prisma.user.findFirst({ where: { OR: [{ email: id }, { phone: id }] } });
    if (!user || !(await verifyPassword(b.password, user.passwordHash))) throw new HttpError(401, 'Invalid credentials');
    const { passwordHash: _p, resetTokenHash: _r, resetTokenExpires: _e, ...safe } = user;
    res.json({ token: signToken(user.id), user: safe });
  }),
);

r.post(
  '/forgot-password',
  limiter,
  ah(async (req, res) => {
    const b = parse(z.object({ identifier: z.string().trim().min(3) }), req.body);
    const id = b.identifier.includes('@') ? b.identifier.toLowerCase() : b.identifier;
    const user = await prisma.user.findFirst({ where: { OR: [{ email: id }, { phone: id }] } });
    let devResetUrl: string | undefined;
    if (user) {
      const token = randomToken();
      await prisma.user.update({
        where: { id: user.id },
        data: { resetTokenHash: sha256(token), resetTokenExpires: new Date(Date.now() + 60 * 60 * 1000) },
      });
      const url = `${env.appUrl}/reset-password?token=${token}`;
      // No email provider configured: log the link (and return it outside production).
      console.log(`[password-reset] ${user.email}: ${url}`);
      if (!env.isProd) devResetUrl = url;
    }
    res.json({ ok: true, devResetUrl });
  }),
);

r.post(
  '/reset-password',
  limiter,
  ah(async (req, res) => {
    const b = parse(z.object({ token: z.string().min(10), password }), req.body);
    const user = await prisma.user.findFirst({
      where: { resetTokenHash: sha256(b.token), resetTokenExpires: { gt: new Date() } },
    });
    if (!user) throw new HttpError(400, 'Reset link is invalid or expired');
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(b.password), resetTokenHash: null, resetTokenExpires: null },
    });
    res.json({ ok: true });
  }),
);

r.get(
  '/me',
  requireAuth,
  ah(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.userId }, select: publicUser });
    if (!user) throw new HttpError(401, 'Unauthorized');
    res.json(user);
  }),
);

r.patch(
  '/me',
  requireAuth,
  ah(async (req, res) => {
    const b = parse(
      z.object({
        name: z.string().trim().min(2).max(100).optional(),
        email: z.string().trim().toLowerCase().email().optional(),
        phone: phone.optional().nullable().or(z.literal('')).transform((v) => (v === '' ? null : v)),
        language: z.enum(['ar', 'en']).optional(),
        notificationPrefs: z.record(z.boolean()).optional(),
      }),
      req.body,
    );
    const user = await prisma.user.update({ where: { id: req.userId }, data: b, select: publicUser });
    res.json(user);
  }),
);

r.post(
  '/change-password',
  requireAuth,
  ah(async (req, res) => {
    const b = parse(z.object({ currentPassword: z.string(), newPassword: password }), req.body);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.userId } });
    if (!(await verifyPassword(b.currentPassword, user.passwordHash))) throw new HttpError(400, 'Current password is incorrect');
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(b.newPassword) } });
    res.json({ ok: true });
  }),
);

export default r;
