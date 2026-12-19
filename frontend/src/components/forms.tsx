'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { formValues, useFetch, useSubmit } from '@/lib/hooks';
import { combineDateTime, toDateInput, toTimeInput } from '@/lib/utils';
import type { Appointment, Diagnosis, Package, Plan, Task, Session } from '@/lib/types';
import { Dialog } from './ui/dialog';
import { Button } from './ui/button';
import { Field, Input, Select, Textarea } from './ui/input';
import { PatientSelect, TechniquePicker } from './shared';

const SESSION_TYPES = ['Home visit', 'Clinic session', 'Assessment', 'Follow-up', 'Online'];

type DialogProps<T> = { open: boolean; onOpenChange: (o: boolean) => void; onSaved: (x: T) => void };

function Footer({ formId, pending, onCancel }: { formId: string; pending: boolean; onCancel: () => void }) {
  const { t } = useI18n();
  return (
    <>
      <Button variant="outline" type="button" onClick={onCancel}>{t('common.cancel')}</Button>
      <Button form={formId} loading={pending}>{t('common.save')}</Button>
    </>
  );
}

export function SessionTypeSelect({ name = 'sessionType', defaultValue }: { name?: string; defaultValue?: string | null }) {
  const { tv } = useI18n();
  return (
    <Select name={name} defaultValue={defaultValue ?? 'Home visit'}>
      {SESSION_TYPES.map((s) => <option key={s} value={s}>{tv('appointments.types', s)}</option>)}
    </Select>
  );
}

// ---------------- Appointment ----------------
export function AppointmentDialog({ open, onOpenChange, onSaved, appointment, defaults }: DialogProps<Appointment> & {
  appointment?: Appointment | null; defaults?: { patientId?: string; start?: Date };
}) {
  const { t } = useI18n();
  const [patientId, setPatientId] = useState('');
  const { data: plans } = useFetch<Plan[]>(patientId ? `/plans?patientId=${patientId}` : null);
  useEffect(() => {
    if (open) setPatientId(appointment?.patientId ?? defaults?.patientId ?? '');
  }, [open, appointment, defaults?.patientId]);

  const start = appointment ? new Date(appointment.startAt) : defaults?.start ?? (() => { const d = new Date(); d.setHours(d.getHours() + 1, 0, 0, 0); return d; })();
  const duration = appointment ? Math.round((+new Date(appointment.endAt) - +new Date(appointment.startAt)) / 60000) : 45;

  const { run, pending, errors } = useSubmit(async (v: Record<string, string>) => {
    const s = combineDateTime(v.date, v.time);
    const body = { ...v, startAt: s.toISOString(), endAt: new Date(s.getTime() + Number(v.duration) * 60000).toISOString() };
    return appointment ? api<Appointment>(`/appointments/${appointment.id}`, { method: 'PUT', body }) : api<Appointment>('/appointments', { body });
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={appointment ? t('appointments.edit') : t('appointments.add')}
      footer={<Footer formId="appt-form" pending={pending} onCancel={() => onOpenChange(false)} />}>
      <form id="appt-form" key={appointment?.id ?? String(open)} className="grid grid-cols-2 gap-4"
        onSubmit={async (e) => { e.preventDefault(); const r = await run(formValues(e.currentTarget) as Record<string, string>); if (r) { onSaved(r); onOpenChange(false); } }}>
        <Field label={t('common.patient')} error={errors.patientId} className="col-span-2">
          <PatientSelect value={patientId} onChange={setPatientId} disabled={!!appointment} />
          {appointment && <input type="hidden" name="patientId" value={patientId} />}
        </Field>
        <Field label={t('appointments.date')}><Input type="date" name="date" defaultValue={toDateInput(start)} required /></Field>
        <Field label={t('appointments.start')}><Input type="time" name="time" defaultValue={toTimeInput(start)} required /></Field>
        <Field label={t('appointments.duration')} error={errors.endAt}><Input type="number" name="duration" min={5} max={480} step={5} defaultValue={duration} required /></Field>
        <Field label={t('appointments.type')}><SessionTypeSelect defaultValue={appointment?.sessionType} /></Field>
        <Field label={t('appointments.number')}><Input type="number" name="sessionNumber" min={1} defaultValue={appointment?.sessionNumber ?? ''} placeholder="auto" /></Field>
        <Field label={t('appointments.plan')}>
          <Select name="planId" defaultValue={appointment?.planId ?? ''} key={plans?.length}>
            <option value="">—</option>
            {plans?.map((p) => <option key={p.id} value={p.id}>#{p.number} {p.diagnosisText ?? ''}</option>)}
          </Select>
        </Field>
        <Field label={t('appointments.location')} className="col-span-2"><Input name="location" defaultValue={appointment?.location ?? ''} /></Field>
        <Field label={t('appointments.notes')} className="col-span-2"><Textarea name="notes" defaultValue={appointment?.notes ?? ''} /></Field>
      </form>
    </Dialog>
  );
}

// ---------------- Task ----------------
export function TaskDialog({ open, onOpenChange, onSaved, task, defaults }: DialogProps<Task> & { task?: Task | null; defaults?: { patientId?: string; sessionId?: string } }) {
  const { t } = useI18n();
  const sessionId = task?.sessionId ?? defaults?.sessionId;
  const [patientId, setPatientId] = useState('');
  useEffect(() => { if (open) setPatientId(task?.patientId ?? defaults?.patientId ?? ''); }, [open, task, defaults?.patientId]);
  const { data: sessions } = useFetch<Session[]>(patientId && !defaults?.sessionId ? `/sessions?patientId=${patientId}` : null);
  const { run, pending, errors } = useSubmit((v: Record<string, unknown>) =>
    task ? api<Task>(`/tasks/${task.id}`, { method: 'PUT', body: v }) : api<Task>('/tasks', { body: v }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={task ? t('tasks.edit') : t('tasks.add')}
      footer={<Footer formId="task-form" pending={pending} onCancel={() => onOpenChange(false)} />}>
      <form id="task-form" key={task?.id ?? String(open)} className="grid grid-cols-2 gap-4"
        onSubmit={async (e) => { e.preventDefault(); const r = await run(formValues(e.currentTarget)); if (r) { onSaved(r); onOpenChange(false); } }}>
        <Field label={t('tasks.taskTitle')} error={errors.title} className="col-span-2"><Input name="title" defaultValue={task?.title} required /></Field>
        <Field label={t('tasks.description')} className="col-span-2"><Textarea name="description" defaultValue={task?.description ?? ''} /></Field>
        <Field label={t('tasks.priority')}>
          <Select name="priority" defaultValue={task?.priority ?? 'MEDIUM'}>
            {['LOW', 'MEDIUM', 'HIGH'].map((p) => <option key={p} value={p}>{t(`priority.${p}`)}</option>)}
          </Select>
        </Field>
        <Field label={t('common.status')}>
          <Select name="status" defaultValue={task?.status ?? 'PENDING'}>
            {['PENDING', 'IN_PROGRESS', 'COMPLETED'].map((p) => <option key={p} value={p}>{t(`status.${p}`)}</option>)}
          </Select>
        </Field>
        <Field label={t('tasks.due')}><Input type="date" name="dueDate" defaultValue={toDateInput(task?.dueDate)} /></Field>
        {defaults?.sessionId ? (
          <input type="hidden" name="sessionId" value={sessionId} />
        ) : (
          <>
            <Field label={`${t('common.patient')} (${t('common.optional')})`}><PatientSelect name="patientId" value={patientId} onChange={setPatientId} required={false} /></Field>
            <Field label={t('tasks.related')} className="col-span-2">
              <Select name="sessionId" defaultValue={task?.sessionId ?? ''} key={sessions?.length}>
                <option value="">—</option>
                {sessions?.map((s) => <option key={s.id} value={s.id}>{t('sessions.number', { n: s.number })} · {toDateInput(s.startAt)}</option>)}
              </Select>
            </Field>
          </>
        )}
      </form>
    </Dialog>
  );
}

// ---------------- Treatment plan ----------------
export function PlanDialog({ open, onOpenChange, onSaved, plan, patientId: fixedPatient }: DialogProps<Plan> & { plan?: Plan | null; patientId?: string }) {
  const { t } = useI18n();
  const [patientId, setPatientId] = useState('');
  const [techniques, setTechniques] = useState<string[]>([]);
  useEffect(() => {
    if (open) {
      setPatientId(plan?.patientId ?? fixedPatient ?? '');
      setTechniques(plan?.techniques ?? []);
    }
  }, [open, plan, fixedPatient]);
  const { data: diagnoses } = useFetch<Diagnosis[]>(patientId ? `/patients/${patientId}/diagnoses` : null);
  const { run, pending, errors } = useSubmit((v: Record<string, unknown>) => {
    const body = { ...v, patientId, techniques };
    return plan ? api<Plan>(`/plans/${plan.id}`, { method: 'PUT', body }) : api<Plan>('/plans', { body });
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={plan ? t('plans.edit') : t('plans.add')} className="max-w-2xl"
      footer={<Footer formId="plan-form" pending={pending} onCancel={() => onOpenChange(false)} />}>
      <form id="plan-form" key={plan?.id ?? String(open)} className="grid grid-cols-2 gap-4"
        onSubmit={async (e) => { e.preventDefault(); const r = await run(formValues(e.currentTarget)); if (r) { onSaved(r); onOpenChange(false); } }}>
        <Field label={t('common.patient')} error={errors.patientId} className="col-span-2">
          <PatientSelect name="_p" value={patientId} onChange={setPatientId} disabled={!!plan || !!fixedPatient} />
        </Field>
        <Field label={t('plans.linkDiagnosis')}>
          <Select name="diagnosisId" defaultValue={plan?.diagnosisId ?? ''} key={diagnoses?.length}
            onChange={(e) => {
              const d = diagnoses?.find((x) => x.id === e.target.value);
              const txt = e.currentTarget.form?.elements.namedItem('diagnosisText') as HTMLInputElement | null;
              if (d && txt && !txt.value) txt.value = d.primaryDiagnosis;
            }}>
            <option value="">—</option>
            {diagnoses?.map((d) => <option key={d.id} value={d.id}>{d.primaryDiagnosis}</option>)}
          </Select>
        </Field>
        <Field label={t('plans.diagnosis')}><Input name="diagnosisText" defaultValue={plan?.diagnosisText ?? ''} /></Field>
        <Field label={t('plans.goals')} className="col-span-2"><Textarea name="goals" defaultValue={plan?.goals ?? ''} /></Field>
        <Field label={t('plans.techniques')} className="col-span-2"><TechniquePicker value={techniques} onChange={setTechniques} /></Field>
        <Field label={t('plans.planned')} error={errors.plannedSessions}><Input type="number" name="plannedSessions" min={1} defaultValue={plan?.plannedSessions ?? 10} required /></Field>
        <Field label={t('common.status')}>
          <Select name="status" defaultValue={plan?.status ?? 'ACTIVE'}>
            {['ACTIVE', 'PAUSED', 'COMPLETED'].map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
          </Select>
        </Field>
        <Field label={t('plans.start')}><Input type="date" name="startDate" defaultValue={toDateInput(plan?.startDate ?? new Date())} required /></Field>
        <Field label={t('plans.end')}><Input type="date" name="expectedEndDate" defaultValue={toDateInput(plan?.expectedEndDate)} /></Field>
        <Field label={t('plans.notes')} className="col-span-2"><Textarea name="notes" defaultValue={plan?.notes ?? ''} /></Field>
      </form>
    </Dialog>
  );
}

// ---------------- Package / single session ----------------
export function PackageDialog({ open, onOpenChange, onSaved, pkg, patientId }: DialogProps<Package> & { pkg?: Package | null; patientId: string }) {
  const { t } = useI18n();
  const [kind, setKind] = useState<'SINGLE' | 'PACKAGE'>('PACKAGE');
  const [price, setPrice] = useState(0);
  const [deposit, setDeposit] = useState(0);
  useEffect(() => {
    if (open) { setKind(pkg?.kind ?? 'PACKAGE'); setPrice(pkg?.price ?? 0); setDeposit(0); }
  }, [open, pkg]);
  const { data: plans } = useFetch<Plan[]>(open ? `/plans?patientId=${patientId}` : null);
  const { run, pending, errors } = useSubmit((v: Record<string, unknown>) => {
    const body = { ...v, patientId, kind, initialPayment: deposit };
    return pkg ? api<Package>(`/packages/${pkg.id}`, { method: 'PUT', body }) : api<Package>('/packages', { body });
  });
  const remaining = Math.max(0, price - (pkg ? pkg.paid : deposit));

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={t('billing.add')}
      footer={<Footer formId="pkg-form" pending={pending} onCancel={() => onOpenChange(false)} />}>
      <form id="pkg-form" key={pkg?.id ?? String(open)} className="grid grid-cols-2 gap-4"
        onSubmit={async (e) => { e.preventDefault(); const r = await run(formValues(e.currentTarget)); if (r) { onSaved(r); onOpenChange(false); } }}>
        <Field label={t('billing.kind')} className="col-span-2">
          <div className="grid grid-cols-2 gap-2">
            {(['SINGLE', 'PACKAGE'] as const).map((k) => (
              <button key={k} type="button" disabled={!!pkg} onClick={() => setKind(k)}
                className={`rounded-lg border p-3 text-sm font-medium ${kind === k ? 'border-primary bg-accent text-accent-foreground' : 'hover:bg-muted'}`}>
                {t(`billing.${k}`)}
              </button>
            ))}
          </div>
        </Field>
        {kind === 'PACKAGE' && (
          <>
            <Field label={t('billing.name')} className="col-span-2"><Input name="name" defaultValue={pkg?.name ?? ''} required /></Field>
            <Field label={t('billing.totalSessions')} error={errors.totalSessions}><Input type="number" name="totalSessions" min={1} defaultValue={pkg?.totalSessions ?? 10} required /></Field>
          </>
        )}
        <Field label={kind === 'PACKAGE' ? t('billing.price') : t('billing.sessionPrice')} error={errors.price}>
          <Input type="number" name="price" min={0} step="0.01" value={price || ''} onChange={(e) => setPrice(Number(e.target.value))} required />
        </Field>
        {!pkg && (
          <Field label={kind === 'PACKAGE' ? t('billing.deposit') : t('billing.paymentAmount')}>
            <Input type="number" min={0} max={price} step="0.01" value={deposit || ''} onChange={(e) => setDeposit(Number(e.target.value))} />
          </Field>
        )}
        <Field label={t('billing.method')}>
          <Select name="paymentMethod">
            {['Cash', 'Card', 'Transfer', 'Wallet'].map((m) => <option key={m} value={m}>{t(`billing.methods.${m}`)}</option>)}
          </Select>
        </Field>
        <Field label={t('billing.start')}><Input type="date" name="startDate" defaultValue={toDateInput(pkg?.startDate ?? new Date())} /></Field>
        <Field label={t('billing.plan')}>
          <Select name="planId" defaultValue={pkg?.planId ?? ''} key={plans?.length}>
            <option value="">—</option>
            {plans?.map((p) => <option key={p.id} value={p.id}>#{p.number} {p.diagnosisText ?? ''}</option>)}
          </Select>
        </Field>
        {pkg && (
          <Field label={t('common.status')}>
            <Select name="status" defaultValue={pkg.status}>
              {['ACTIVE', 'COMPLETED', 'CANCELLED'].map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
            </Select>
          </Field>
        )}
        <div className="col-span-2 rounded-lg bg-muted px-4 py-3 text-sm">
          {t('billing.remaining')}: <span className="font-semibold">{remaining.toFixed(2)} {t('billing.currency')}</span>
        </div>
      </form>
    </Dialog>
  );
}
