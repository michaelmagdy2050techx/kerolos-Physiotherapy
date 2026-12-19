/**
 * End-to-end API test against a real database (DATABASE_URL).
 * Run: npm test   — creates its own user and cleans up afterwards.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'net';
import type { Server } from 'http';
import { app } from '../src/index';
import { prisma } from '../src/lib/prisma';
import { runNotificationJobs } from '../src/lib/scheduler';
import { optimize, evaluate } from '../src/lib/optimizer';

let server: Server;
let base = '';
let token = '';
const email = `test-${Date.now()}@physio.test`;

async function call<T = any>(method: string, path: string, body?: unknown, auth = true): Promise<{ status: number; data: T }> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const headers: Record<string, string> = {};
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  let payload: BodyInit | undefined;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(base + path, { method, headers, body: payload });
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : await res.arrayBuffer();
  return { status: res.status, data: data as T };
}

before(async () => {
  server = app.listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});
after(async () => {
  await prisma.user.deleteMany({ where: { email: { in: [email, `other-${email}`] } } });
  await prisma.$disconnect();
  server.close();
});

test('optimizer respects time windows, not just distance', () => {
  // Visit 1 is far but early; visit 2 is close but late. Pure nearest-neighbour would go to 2 first.
  const dur = [
    [0, 1800, 300],
    [1800, 0, 1600],
    [300, 1600, 0],
  ];
  const dist = dur.map((r) => r.map((x) => x * 10));
  const t0 = 0;
  const visits = [
    { target: 1800, earliest: 1800 - 600, latest: 1800 + 600, service: 2700 },
    { target: 9000, earliest: 9000 - 600, latest: 9000 + 600, service: 2700 },
  ];
  const best = optimize(visits, dur, dist, t0);
  assert.deepEqual(best.order, [1, 2]);
  assert.equal(best.lateness, 0);
  assert.ok(evaluate([2, 1], visits, dur, dist, t0).lateness > 0);
});

test('auth: register, login by email/phone, validation, reset', async () => {
  const bad = await call('POST', '/auth/register', { name: 'X', email: 'nope', password: '1' }, false);
  assert.equal(bad.status, 400);
  assert.ok(bad.data.fields.email);

  const r = await call('POST', '/auth/register', { name: 'Dr Test', email, phone: `+2010${Date.now() % 1e8}`, password: 'Password123', language: 'en' }, false);
  assert.equal(r.status, 201);
  token = r.data.token;

  const dup = await call('POST', '/auth/register', { name: 'Dr Test', email, password: 'Password123' }, false);
  assert.equal(dup.status, 409);

  const byPhone = await call('POST', '/auth/login', { identifier: r.data.user.phone, password: 'Password123' }, false);
  assert.equal(byPhone.status, 200);
  const wrong = await call('POST', '/auth/login', { identifier: email, password: 'wrongpass' }, false);
  assert.equal(wrong.status, 401);

  const forgot = await call('POST', '/auth/forgot-password', { identifier: email }, false);
  const resetToken = new URL(forgot.data.devResetUrl).searchParams.get('token');
  assert.equal((await call('POST', '/auth/reset-password', { token: resetToken, password: 'NewPassword1' }, false)).status, 200);
  assert.equal((await call('POST', '/auth/reset-password', { token: resetToken, password: 'NewPassword2' }, false)).status, 400);
  assert.equal((await call('POST', '/auth/login', { identifier: email, password: 'NewPassword1' }, false)).status, 200);

  assert.equal((await call('GET', '/patients', undefined, false)).status, 401);
});

test('full clinical workflow', async () => {
  // Patient
  const p = await call('POST', '/patients', { fullName: 'Mona Test', phone: '+201234567890', gender: 'FEMALE', dateOfBirth: '1990-01-15', city: 'Cairo', lat: 30.05, lng: 31.23 });
  assert.equal(p.status, 201);
  assert.match(p.data.code, /^PT-\d{5}$/);
  assert.ok(p.data.age >= 35);
  const pid = p.data.id;

  assert.equal((await call('GET', '/patients/options')).data[0].id, pid);
  const search = await call('GET', `/patients?search=${p.data.code}`);
  assert.equal(search.data.items[0].id, pid);
  assert.equal((await call('GET', '/patients?gender=MALE&search=Mona Test')).data.total, 0);

  // Medical record, pain, diagnosis, annotations
  assert.equal((await call('PUT', `/patients/${pid}/medical-record`, { mainComplaint: 'Neck pain', techniques: ['TENS', 'Cupping'] })).status, 200);
  assert.equal((await call('POST', `/patients/${pid}/pain`, { level: 11 })).status, 400);
  assert.equal((await call('POST', `/patients/${pid}/pain`, { level: 6 })).status, 201);
  const dx = await call('POST', `/patients/${pid}/diagnoses`, { primaryDiagnosis: 'Cervical strain' });
  assert.equal(dx.status, 201);
  const ann = await call('PUT', `/patients/${pid}/annotations/FRONT`, { regions: ['front.neck'], markers: [{ x: 0.5, y: 0.2, level: 6 }], strokes: [{ color: '#f00', points: [[0.1, 0.1], [0.2, 0.2]] }] });
  assert.equal(ann.status, 200);
  assert.equal((await call('GET', `/patients/${pid}/annotations`)).data[0].data.regions[0], 'front.neck');

  // Attachments: valid PDF accepted, disguised file rejected, signed URL works, tampered fails
  const fd = new FormData();
  fd.append('file', new Blob([Buffer.from('%PDF-1.4 test')], { type: 'application/pdf' }), 'mri.pdf');
  fd.append('category', 'MRI');
  const up = await call('POST', `/patients/${pid}/attachments`, fd);
  assert.equal(up.status, 201);
  const fileUrl = base.replace('/api', '') + up.data.url;
  assert.equal((await fetch(fileUrl)).status, 200);
  assert.equal((await fetch(fileUrl.replace(/sig=.{4}/, 'sig=0000'))).status, 403);
  const fake = new FormData();
  fake.append('file', new Blob([Buffer.from('MZ not a pdf')], { type: 'application/pdf' }), 'evil.pdf');
  assert.equal((await call('POST', `/patients/${pid}/attachments`, fake)).status, 400);

  // Plan + package with deposit
  const plan = await call('POST', '/plans', { patientId: pid, diagnosisId: dx.data.id, plannedSessions: 2, startDate: new Date().toISOString(), techniques: ['TENS'] });
  assert.equal(plan.status, 201);
  const pkg = await call('POST', '/packages', { patientId: pid, planId: plan.data.id, kind: 'PACKAGE', name: '2 sessions', totalSessions: 2, price: 1000, initialPayment: 400 });
  assert.equal(pkg.data.remainingBalance, 600);
  assert.equal(pkg.data.paymentStatus, 'PARTIAL');

  // Appointments: create, overlap rejected, reschedule, open session
  const start = new Date(Date.now() + 2 * 3600e3);
  const a = await call('POST', '/appointments', { patientId: pid, planId: plan.data.id, startAt: start, endAt: new Date(+start + 45 * 60e3) });
  assert.equal(a.status, 201);
  assert.equal(a.data.sessionNumber, 1);
  const clash = await call('POST', '/appointments', { patientId: pid, startAt: new Date(+start + 15 * 60e3), endAt: new Date(+start + 60 * 60e3) });
  assert.equal(clash.status, 409);
  const later = new Date(+start + 3600e3);
  const rs = await call('POST', `/appointments/${a.data.id}/reschedule`, { startAt: later, endAt: new Date(+later + 45 * 60e3) });
  assert.equal(rs.data.status, 'RESCHEDULED');
  const s = await call('POST', `/appointments/${a.data.id}/session`);
  assert.equal(s.status, 201);
  assert.equal(s.data.packageId, pkg.data.id);

  // Session: tasks, exercises (library), complete → package progress
  const task = await call('POST', '/tasks', { title: 'Check ROM', sessionId: s.data.id, priority: 'HIGH', dueDate: new Date(Date.now() - 86400e3).toISOString() });
  assert.equal(task.data.patientId, pid);
  const ex = await call('POST', `/sessions/${s.data.id}/exercises`, { name: 'Chin tuck', sets: 3, reps: 10, videoUrl: 'https://youtu.be/dQw4w9WgXcQ', saveToLibrary: true });
  assert.ok(ex.data.exerciseId);
  assert.equal((await call('POST', `/sessions/${s.data.id}/exercises`, { name: 'x', videoUrl: 'javascript:alert(1)' })).status, 400);
  const done = await call('PUT', `/sessions/${s.data.id}`, { startAt: later, status: 'COMPLETED', painLevel: 3, results: 'Better', techniques: ['TENS'], packageId: pkg.data.id, planId: plan.data.id });
  assert.equal(done.status, 200);
  assert.equal((await call('GET', `/appointments/${a.data.id}`)).data.status, 'COMPLETED');
  const pk = (await call('GET', `/packages?patientId=${pid}`)).data[0];
  assert.equal(pk.completedSessions, 1);
  assert.equal(pk.remainingSessions, 1);

  // Second session sees previous context and open task; copy exercises
  const s2 = await call('POST', '/sessions', { patientId: pid, startAt: new Date(Date.now() + 86400e3) });
  assert.equal(s2.data.number, 2);
  const ctx = await call('GET', `/sessions/${s2.data.id}/context`);
  assert.equal(ctx.data.previous.id, s.data.id);
  assert.equal(ctx.data.openTasks.length, 1);
  assert.equal(ctx.data.latestPain, 3);
  const copied = await call('POST', `/sessions/${s2.data.id}/exercises/copy`, { fromSessionId: s.data.id });
  assert.equal(copied.data.length, 1);

  // Payment completes balance
  const paid = await call('POST', `/packages/${pkg.data.id}/payments`, { amount: 600 });
  assert.equal(paid.data.paymentStatus, 'PAID');

  // Notifications: event + scheduled (overdue task, upcoming appointment)
  await runNotificationJobs();
  const notes = await call('GET', '/notifications?pageSize=50');
  const types = notes.data.items.map((n: { type: string }) => n.type);
  for (const tp of ['NEW_PATIENT', 'APPOINTMENT_RESCHEDULED', 'NEW_TASK', 'OVERDUE_TASK']) assert.ok(types.includes(tp), tp);
  await runNotificationJobs();
  assert.equal((await call('GET', '/notifications?pageSize=50')).data.total, notes.data.total, 'jobs are idempotent');
  await call('POST', '/notifications/read-all');
  assert.equal((await call('GET', '/notifications/unread-count')).data.unread, 0);

  // Route planner (fallback provider in tests) + doctor location
  assert.equal((await call('POST', '/route-planner/locations', { label: 'Clinic', lat: 30.06, lng: 31.2 })).status, 201);
  const day0 = new Date(start); day0.setHours(0, 0, 0, 0);
  const plan2 = await call('POST', '/route-planner/plan', { from: day0, to: new Date(+day0 + 2 * 86400e3), startTime: new Date(+start - 3600e3) });
  assert.equal(plan2.status, 200);
  assert.ok(Array.isArray(plan2.data.stops));

  // Dashboard
  const dash = await call('GET', '/dashboard');
  assert.equal(dash.data.stats.patients, 1);

  // Cancellation
  const a2 = await call('POST', '/appointments', { patientId: pid, startAt: new Date(+start + 5 * 86400e3), endAt: new Date(+start + 5 * 86400e3 + 1800e3) });
  assert.equal((await call('POST', `/appointments/${a2.data.id}/status`, { status: 'CANCELLED' })).data.status, 'CANCELLED');
});

test('records are isolated between doctors', async () => {
  const mine = (await call('GET', '/patients')).data.items[0].id;
  const other = await call('POST', '/auth/register', { name: 'Other Doc', email: `other-${email}`, password: 'Password123' }, false);
  const saved = token;
  token = other.data.token;
  assert.equal((await call('GET', `/patients/${mine}`)).status, 404);
  assert.equal((await call('GET', `/patients/${mine}/medical-record`)).status, 404);
  assert.equal((await call('GET', '/patients')).data.total, 0);
  assert.equal((await call('POST', '/appointments', { patientId: mine, startAt: new Date(), endAt: new Date(Date.now() + 1e6) })).status, 404);
  token = saved;
});
