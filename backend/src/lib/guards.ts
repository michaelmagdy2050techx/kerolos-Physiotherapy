import { prisma } from './prisma';
import { notFound } from './errors';

/** Every patient-scoped resource is reachable only through a patient the doctor owns. */
export async function ownPatient(doctorId: string, patientId: string) {
  const p = await prisma.patient.findFirst({ where: { id: patientId, doctorId }, select: { id: true, fullName: true } });
  if (!p) throw notFound('Patient');
  return p;
}

export const patientScope = (doctorId: string) => ({ patient: { doctorId } });
