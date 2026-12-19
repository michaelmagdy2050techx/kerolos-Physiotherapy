import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const at = (dayOffset: number, h: number, m = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(h, m, 0, 0);
  return d;
};

async function main() {
  // --if-empty: used on hosted deploys so restarts never wipe real data.
  if (process.argv.includes('--if-empty') && (await prisma.user.count()) > 0) {
    console.log('Database already has users, skipping seed.');
    return;
  }
  await prisma.user.deleteMany({ where: { email: 'doctor@physio.test' } });
  const doctor = await prisma.user.create({
    data: {
      name: 'د. كيرلس مجدي',
      email: 'doctor@physio.test',
      phone: '+201000000000',
      passwordHash: await bcrypt.hash('Password123', 12),
      language: 'ar',
      locations: { create: [{ label: 'العيادة', address: 'Mohandessin, Giza', lat: 30.0566, lng: 31.2003, isDefault: true }, { label: 'المنزل', address: 'Nasr City, Cairo', lat: 30.0561, lng: 31.3301 }] },
    },
  });

  const people = [
    { fullName: 'أحمد محمود علي', gender: 'MALE', phone: '+201001112233', city: 'Cairo', area: 'Zamalek', address: '12 Abu El Feda St', lat: 30.0626, lng: 31.2197, occupation: 'Engineer', dob: '1985-04-12', complaint: 'ألم أسفل الظهر يمتد للساق اليسرى', dx: 'Lumbar disc herniation L4-L5' },
    { fullName: 'سارة إبراهيم حسن', gender: 'FEMALE', phone: '+201002223344', city: 'Cairo', area: 'Dokki', address: '5 Mosadak St', lat: 30.0385, lng: 31.2118, occupation: 'Teacher', dob: '1990-09-03', complaint: 'تيبس وألم في الكتف الأيمن', dx: 'Adhesive capsulitis (frozen shoulder)' },
    { fullName: 'Omar Khaled', gender: 'MALE', phone: '+201003334455', city: 'Giza', area: 'Sheikh Zayed', address: 'Beverly Hills compound', lat: 30.0444, lng: 30.9760, occupation: 'Football player', dob: '1999-01-20', complaint: 'Knee pain after ACL reconstruction', dx: 'Post-op ACL reconstruction rehab' },
    { fullName: 'منى عبد الرحمن', gender: 'FEMALE', phone: '+201004445566', city: 'Cairo', area: 'Heliopolis', address: '20 El Merghany St', lat: 30.0890, lng: 31.3240, occupation: 'Accountant', dob: '1978-11-30', complaint: 'ألم في الرقبة وصداع', dx: 'Cervical spondylosis' },
    { fullName: 'Youssef Adel', gender: 'MALE', phone: '+201005556677', city: 'Cairo', area: 'Maadi', address: 'Road 9', lat: 29.9602, lng: 31.2569, occupation: 'Developer', dob: '1993-06-15', complaint: 'Ankle instability after sprain', dx: 'Chronic lateral ankle instability' },
    { fullName: 'هدى سمير', gender: 'FEMALE', phone: '+201006667788', city: 'Cairo', area: 'Nasr City', address: 'Abbas El Akkad St', lat: 30.0590, lng: 31.3400, occupation: 'Retired', dob: '1955-02-08', complaint: 'ألم في الركبتين عند صعود السلم', dx: 'Bilateral knee osteoarthritis' },
  ] as const;

  const patients = [];
  for (const [i, p] of people.entries()) {
    const patient = await prisma.patient.create({
      data: {
        doctorId: doctor.id,
        fullName: p.fullName,
        gender: p.gender,
        phone: p.phone,
        country: 'Egypt',
        city: p.city,
        area: p.area,
        address: p.address,
        occupation: p.occupation,
        dateOfBirth: new Date(p.dob),
        referralSource: ['Facebook', 'Friend', 'Doctor', 'Google'][i % 4],
        doctorReferral: i % 2 ? 'Dr. Hany Fawzy (Ortho)' : null,
        createdAt: at(-30 + i * 4, 10),
        location: { create: { lat: p.lat, lng: p.lng } },
        medicalRecord: {
          create: {
            mainComplaint: p.complaint,
            symptoms: 'Pain, stiffness, reduced range of motion',
            symptomsDuration: `${2 + i} months`,
            chronicConditions: i === 5 ? 'Hypertension, Diabetes type 2' : null,
            medications: i === 5 ? 'Metformin, Amlodipine' : null,
            techniques: ['Manual therapy', 'Therapeutic exercise', ...(i % 2 ? ['Dry needling'] : ['TENS'])],
            muscleTightness: i % 2 ? 'Upper trapezius, Levator scapulae' : 'Hamstrings, Hip flexors',
            muscleWeakness: 'Gluteus medius, Deep neck flexors',
          },
        },
        diagnoses: { create: { primaryDiagnosis: p.dx, clinicalFindings: 'Limited ROM, tenderness on palpation', assessment: 'Good prognosis with adherence to program' } },
        painAssessments: { create: [{ level: 7, createdAt: at(-20, 10) }, { level: 5, createdAt: at(-10, 10) }, { level: 4 - (i % 3), createdAt: at(-3, 10) }] },
      },
      include: { diagnoses: true },
    });
    patients.push(patient);
  }

  const exercises = await Promise.all(
    [
      { name: 'Bridging', instructions: 'Lie on your back, knees bent, lift hips and hold 3 seconds.', sets: 3, reps: 12, frequency: 'Daily', videoUrl: 'https://www.youtube.com/watch?v=wPM8icPu6H8' },
      { name: 'Cat-Camel', instructions: 'On hands and knees, slowly arch and round your back.', sets: 2, reps: 10, frequency: 'Twice daily', videoUrl: 'https://www.youtube.com/watch?v=K9bK0BwKFjs' },
      { name: 'Pendulum swings', instructions: 'Lean forward and let the arm swing gently in circles.', sets: 3, reps: 15, frequency: 'Daily' },
      { name: 'Chin tucks', instructions: 'Draw the chin straight back, hold 5 seconds.', sets: 3, reps: 10, frequency: '3x daily' },
      { name: 'Straight leg raise', instructions: 'Tighten thigh, lift straight leg to 45°, lower slowly.', sets: 3, reps: 15, frequency: 'Daily' },
    ].map((e) => prisma.exercise.create({ data: { ...e, doctorId: doctor.id } })),
  );

  // Plans, packages, past sessions, today's and upcoming appointments.
  for (const [i, p] of patients.entries()) {
    const plan = await prisma.treatmentPlan.create({
      data: {
        patientId: p.id,
        diagnosisId: p.diagnoses[0].id,
        diagnosisText: p.diagnoses[0].primaryDiagnosis,
        goals: 'Reduce pain below 3/10, restore full ROM, return to daily activities',
        techniques: ['Manual therapy', 'Therapeutic exercise'],
        plannedSessions: 10,
        startDate: at(-21, 9),
        expectedEndDate: at(30, 9),
      },
    });
    const pkg = await prisma.treatmentPackage.create({
      data: {
        patientId: p.id,
        planId: plan.id,
        kind: i % 3 === 2 ? 'SINGLE' : 'PACKAGE',
        name: i % 3 === 2 ? 'Single session' : '10 sessions package',
        totalSessions: i % 3 === 2 ? 1 : 10,
        price: i % 3 === 2 ? 500 : 4500,
        startDate: at(-21, 9),
        payments: { create: { patientId: p.id, planId: plan.id, amount: i % 3 === 2 ? 500 : 2000, method: 'Cash', paidAt: at(-21, 9) } },
      },
    });
    for (let n = 1; n <= 3; n++) {
      const start = at(-21 + n * 6 + (i % 3), 9 + i, 0);
      const appt = await prisma.appointment.create({
        data: { doctorId: doctor.id, patientId: p.id, planId: plan.id, startAt: start, endAt: new Date(start.getTime() + 45 * 60000), sessionType: 'Home visit', sessionNumber: n, location: p.address, status: 'COMPLETED' },
      });
      const s = await prisma.session.create({
        data: {
          number: n,
          patientId: p.id,
          appointmentId: appt.id,
          planId: plan.id,
          packageId: pkg.kind === 'PACKAGE' || n === 1 ? pkg.id : null,
          startAt: start,
          sessionType: 'Home visit',
          status: 'COMPLETED',
          todo: 'Re-assess ROM and pain',
          results: n === 3 ? 'Pain decreased, ROM improved by ~15°' : 'Tolerated treatment well',
          treatmentInfo: 'Manual therapy 15 min, TENS 15 min, exercise 15 min',
          painLevel: 7 - n,
          techniques: ['Manual therapy', 'TENS'],
          exercises: { create: [{ exerciseId: exercises[i % 5].id, name: exercises[i % 5].name, instructions: exercises[i % 5].instructions, sets: 3, reps: 12, frequency: 'Daily', videoUrl: exercises[i % 5].videoUrl }] },
        },
      });
      if (n === 3) {
        await prisma.sessionTask.create({
          data: { doctorId: doctor.id, patientId: p.id, sessionId: s.id, title: 'Progress exercise load', description: 'Add resistance band if pain ≤ 3', priority: i % 2 ? 'HIGH' : 'MEDIUM', dueDate: at(i % 2 ? -1 : 2, 12) },
        });
      }
    }
    // Today: home visits spread across the day (route planner demo).
    const todayStart = new Date(at(0, 9).getTime() + i * 90 * 60000);
    await prisma.appointment.create({
      data: { doctorId: doctor.id, patientId: p.id, planId: plan.id, startAt: todayStart, endAt: new Date(todayStart.getTime() + 45 * 60000), sessionType: 'Home visit', sessionNumber: 4, location: p.address },
    });
    const next = at(2 + (i % 4), 11 + i);
    await prisma.appointment.create({
      data: { doctorId: doctor.id, patientId: p.id, planId: plan.id, startAt: next, endAt: new Date(next.getTime() + 45 * 60000), sessionType: 'Home visit', sessionNumber: 5, location: p.address },
    });
  }

  await prisma.sessionTask.create({ data: { doctorId: doctor.id, title: 'Order new TENS electrodes', priority: 'LOW', dueDate: at(5, 12) } });
  await prisma.notification.create({ data: { userId: doctor.id, type: 'SYSTEM', data: { message: 'welcome' } } });
  console.log('Seeded. Login: doctor@physio.test / Password123');
}

main().finally(() => prisma.$disconnect());
