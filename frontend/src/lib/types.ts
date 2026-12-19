export type User = { id: string; name: string; email: string; phone: string | null; language: 'ar' | 'en'; notificationPrefs: Record<string, boolean> };

export type Patient = {
  id: string; number: number; code: string; fullName: string; phone: string; email: string | null; dateOfBirth: string | null; age: number | null;
  gender: 'MALE' | 'FEMALE'; country: string | null; city: string | null; area: string | null; address: string | null; occupation: string | null;
  doctorReferral: string | null; referralSource: string | null; notes: string | null; createdAt: string; photoUrl: string | null;
  location: { lat: number; lng: number; source: string } | null; latestPain?: number | null; sessionStats?: Record<string, number>;
};
export type PatientOption = { id: string; fullName: string; number: number; phone: string };

export type MedicalRecord = Record<string, string | null> & { techniques: string[] };
export type Diagnosis = { id: string; primaryDiagnosis: string; secondaryDiagnosis: string | null; symptoms: string | null; clinicalFindings: string | null; assessment: string | null; notes: string | null; createdAt: string; updatedAt: string };
export type Attachment = { id: string; category: string; fileName: string; mimeType: string; size: number; notes: string | null; createdAt: string; url: string };
export type Pain = { id: string; level: number; note: string | null; createdAt: string };

export type AppointmentStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'RESCHEDULED';
export type Appointment = {
  id: string; patientId: string; planId: string | null; startAt: string; endAt: string; sessionType: string | null; sessionNumber: number | null;
  location: string | null; status: AppointmentStatus; notes: string | null;
  patient: { id: string; fullName: string; phone: string; address?: string | null; city?: string | null }; session: { id: string; status: string } | null;
};

export type Plan = {
  id: string; number: number; patientId: string; diagnosisId: string | null; diagnosisText: string | null; goals: string | null; techniques: string[];
  plannedSessions: number; startDate: string; expectedEndDate: string | null; notes: string | null; status: 'ACTIVE' | 'COMPLETED' | 'PAUSED';
  patient: { id: string; fullName: string; number: number }; diagnosis: { id: string; primaryDiagnosis: string } | null; _count: { sessions: number };
};

export type Payment = { id: string; amount: number; method: string | null; notes: string | null; paidAt: string };
export type Package = {
  id: string; patientId: string; planId: string | null; kind: 'SINGLE' | 'PACKAGE'; name: string; totalSessions: number; price: number; startDate: string;
  status: 'ACTIVE' | 'COMPLETED' | 'CANCELLED'; paid: number; remainingBalance: number; paymentStatus: 'PAID' | 'PARTIAL' | 'UNPAID';
  completedSessions: number; remainingSessions: number; payments: Payment[];
};

export type Task = {
  id: string; title: string; description: string | null; priority: 'LOW' | 'MEDIUM' | 'HIGH'; status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';
  dueDate: string | null; patientId: string | null; sessionId: string | null; createdAt: string;
  patient?: { id: string; fullName: string } | null; session?: { id: string; number: number; startAt: string } | null;
};

export type SessionExercise = { id: string; exerciseId: string | null; name: string; instructions: string | null; sets: number | null; reps: number | null; frequency: string | null; duration: string | null; videoUrl: string | null };
export type Exercise = SessionExercise & { _count?: { usages: number } };

export type Session = {
  id: string; number: number; patientId: string; appointmentId: string | null; planId: string | null; packageId: string | null; startAt: string;
  sessionType: string | null; status: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED'; todo: string | null; results: string | null; treatmentInfo: string | null;
  homeProgram: string | null; notes: string | null; painLevel: number | null; techniques: string[];
  patient: { id: string; fullName: string; number: number }; tasks: Task[]; exercises: SessionExercise[];
  package: { id: string; name: string; kind: string } | null; plan: { id: string; number: number; diagnosisText: string | null } | null;
  _count?: { tasks: number; exercises: number };
};

export type Notification = { id: string; type: string; data: Record<string, string | number | null>; link: string | null; read: boolean; createdAt: string };
export type DoctorLocation = { id: string; label: string; address: string | null; lat: number; lng: number; isDefault: boolean };
export type Paged<T> = { items: T[]; total: number; page: number; pageSize: number };
