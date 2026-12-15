import type { Patient, PatientLocation } from '@prisma/client';
import { storage } from './storage';

export const patientCode = (n: number) => `PT-${String(n).padStart(5, '0')}`;

export function ageFrom(dob: Date | null | undefined) {
  if (!dob) return null;
  const now = new Date();
  let a = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) a--;
  return a;
}

export function serializePatient<T extends Patient & { location?: PatientLocation | null }>(p: T) {
  const { photoKey, ...rest } = p;
  return {
    ...rest,
    code: patientCode(p.number),
    age: ageFrom(p.dateOfBirth),
    photoUrl: photoKey ? storage.signedUrl(photoKey) : null,
  };
}

/** Decimal -> number for JSON. */
export const num = (d: unknown) => (d == null ? 0 : Number(d));
