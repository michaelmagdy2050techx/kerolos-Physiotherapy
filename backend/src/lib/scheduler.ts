import { prisma } from './prisma';
import { notify } from './notify';
import { summarizePackage } from '../routes/packages';

/**
 * Lightweight in-process job: creates time-based notifications.
 * Idempotent via dedupe keys, so running it often (or on several instances) is safe.
 */
export async function runNotificationJobs() {
  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 3600 * 1000);
  const in1h = new Date(now.getTime() + 3600 * 1000);

  const upcoming = await prisma.appointment.findMany({
    where: { startAt: { gt: now, lte: in24h }, status: { in: ['SCHEDULED', 'RESCHEDULED'] } },
    include: { patient: { select: { fullName: true } } },
  });
  for (const a of upcoming) {
    const stamp = a.startAt.toISOString();
    const data = { patientName: a.patient.fullName, startAt: a.startAt };
    const link = `/appointments?date=${stamp}`;
    await notify(a.doctorId, 'UPCOMING_APPOINTMENT', data, { link, dedupeKey: `upcoming:${a.id}:${stamp}` });
    if (a.startAt <= in1h) await notify(a.doctorId, 'APPOINTMENT_REMINDER', data, { link, dedupeKey: `reminder:${a.id}:${stamp}` });
  }

  const overdue = await prisma.sessionTask.findMany({
    where: { dueDate: { lt: now }, status: { not: 'COMPLETED' } },
    include: { patient: { select: { fullName: true } } },
  });
  for (const t of overdue) {
    await notify(t.doctorId, 'OVERDUE_TASK', { title: t.title, patientName: t.patient?.fullName, dueDate: t.dueDate }, { link: '/tasks', dedupeKey: `overdue:${t.id}:${t.dueDate?.toISOString()}` });
  }

  const pkgs = await prisma.treatmentPackage.findMany({
    where: { status: 'ACTIVE', kind: 'PACKAGE' },
    include: { payments: true, sessions: { select: { status: true } }, patient: { select: { fullName: true, doctorId: true } } },
  });
  for (const p of pkgs) {
    const s = summarizePackage(p);
    if (s.remainingBalance > 0 && s.remainingSessions <= 2) {
      await notify(
        p.patient.doctorId,
        'PACKAGE_BALANCE',
        { patientName: p.patient.fullName, packageName: p.name, remaining: s.remainingBalance, remainingSessions: s.remainingSessions },
        { link: `/patients/${p.patientId}?tab=billing`, dedupeKey: `balance:${p.id}:${s.remainingSessions}:${s.remainingBalance}` },
      );
    }
  }
}

export function startScheduler(intervalMs = 5 * 60 * 1000) {
  const tick = () => runNotificationJobs().catch((e) => console.error('[scheduler]', e));
  setTimeout(tick, 5000);
  return setInterval(tick, intervalMs);
}
