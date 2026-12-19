import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { z, ZodTypeAny } from 'zod';

/** Wrap async handlers so thrown errors reach the error middleware. */
export const ah =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req, res, next).catch(next);
  };

export const parse = <T extends ZodTypeAny>(schema: T, data: unknown): z.infer<T> => schema.parse(data);

/** Common zod helpers: empty strings from forms become null/undefined. */
export const optStr = z
  .string()
  .trim()
  .max(5000)
  .optional()
  .nullable()
  .transform((v) => (v === '' || v == null ? null : v));
export const optDate = z
  .union([z.string(), z.date()])
  .optional()
  .nullable()
  .transform((v) => (v === '' || v == null ? null : new Date(v)))
  .refine((v) => v === null || !isNaN(v.getTime()), 'Invalid date');
export const reqDate = z.coerce.date();
export const optInt = z
  .union([z.number(), z.string()])
  .optional()
  .nullable()
  .transform((v) => (v === '' || v == null ? null : Number(v)))
  .refine((v) => v === null || Number.isFinite(v), 'Invalid number');
export const strList = z.array(z.string().trim().min(1).max(200)).max(100).default([]);

export function pageParams(q: Request['query']) {
  const page = Math.max(1, Number(q.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(q.pageSize) || 20));
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}
