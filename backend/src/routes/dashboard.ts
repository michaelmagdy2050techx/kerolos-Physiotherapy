import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { ah } from '../lib/http';

const r = Router();

r.get(
  '/',
  ah(async (req, res) => {
    const uid = req.userId;
    // Day boundaries come from the browser so "today" matches the doctor's timezone.
    const from = req.query.from ? new Date(String(req.query.from)) : new Date(new Date().setHours(0, 0, 0, 0));
    const to = req.query.to ? new Date(String(req.query.to)) : new Date(from.getTime() + 86400000);
    const now = new Date();
    const [patients, todayAppts, upcoming, completed, pendingTasks, cancelled, recentPatients, recentSessions, recentAppts] = await Promise.all([
      prisma.patient.count({ where: { doctorId: uid } }),
      prisma.appointment.findMany({
        where: { doctorId: uid, startAt: { gte: from, lt: to } },
        include: { patient: { select: { id: true, fullName: true, phone: true, address: true, city: true } }, session: { select: { id: true } } },
        orderBy: { startAt: 'asc' },
      }),
      prisma.appointment.count({ where: { doctorId: uid, startAt: { gte: now }, status: { in: ['SCHEDULED', 'RESCHEDULED'] } } }),
      prisma.session.count({ where: { patient: { doctorId: uid }, status: 'COMPLETED' } }),
      prisma.sessionTask.count({ where: { doctorId: uid, status: { not: 'COMPLETED' } } }),
      prisma.appointment.count({ where: { doctorId: uid, status: 'CANCELLED' } }),
      prisma.patient.findMany({ where: { doctorId: uid }, orderBy: { createdAt: 'desc' }, take: 5, select: { id: true, fullName: true, createdAt: true } }),
      prisma.session.findMany({
        where: { patient: { doctorId: uid }, status: 'COMPLETED' },
        orderBy: { startAt: 'desc' },
        take: 5,
        select: { id: true, number: true, startAt: true, patient: { select: { id: true, fullName: true } } },
      }),
      prisma.appointment.findMany({
        where: { doctorId: uid, status: { in: ['CANCELLED', 'RESCHEDULED'] } },
        orderBy: { updatedAt: 'desc' },
        take: 5,
        select: { id: true, status: true, updatedAt: true, startAt: true, patient: { select: { id: true, fullName: true } } },
      }),
    ]);
    const activity = [
      ...recentPatients.map((p) => ({ type: 'NEW_PATIENT', at: p.createdAt, patientId: p.id, patientName: p.fullName })),
      ...recentSessions.map((s) => ({ type: 'SESSION_COMPLETED', at: s.startAt, patientId: s.patient.id, patientName: s.patient.fullName, sessionId: s.id, number: s.number })),
      ...recentAppts.map((a) => ({ type: `APPOINTMENT_${a.status}`, at: a.updatedAt, patientId: a.patient.id, patientName: a.patient.fullName, startAt: a.startAt })),
    ]
      .sort((a, b) => +b.at - +a.at)
      .slice(0, 8);
    res.json({
      stats: { patients, today: todayAppts.length, upcoming, completedSessions: completed, pendingTasks, cancelled },
      todaySchedule: todayAppts,
      activity,
    });
  }),
);

export default r;
