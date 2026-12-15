'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarClock, CheckCircle2, Pencil, PlayCircle, Trash2, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { api, ApiError } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { formValues, useSubmit } from '@/lib/hooks';
import { combineDateTime, toDateInput, toTimeInput } from '@/lib/utils';
import type { Appointment } from '@/lib/types';
import { Button } from './ui/button';
import { Dialog } from './ui/dialog';
import { Field, Input } from './ui/input';
import { ConfirmButton } from './ui/confirm';
import { AppointmentDialog } from './forms';

export function AppointmentActions({ appointment: a, onChanged, compact }: { appointment: Appointment; onChanged: () => void; compact?: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const [edit, setEdit] = useState(false);
  const [resched, setResched] = useState(false);
  const active = a.status === 'SCHEDULED' || a.status === 'RESCHEDULED';
  const label = (s: string) => (compact ? undefined : s);

  const setStatus = async (status: string) => {
    try {
      await api(`/appointments/${a.id}/status`, { body: { status } });
      toast.success(t('common.saved'));
      onChanged();
    } catch (e) { toast.error((e as ApiError).message); }
  };
  const openSession = async () => {
    const s = a.session ?? (await api<{ id: string }>(`/appointments/${a.id}/session`, { method: 'POST' }));
    router.push(`/sessions/${s.id}`);
  };
  const duration = +new Date(a.endAt) - +new Date(a.startAt);
  const rs = useSubmit((v: Record<string, string>) => {
    const s = combineDateTime(v.date, v.time);
    return api(`/appointments/${a.id}/reschedule`, { body: { startAt: s.toISOString(), endAt: new Date(s.getTime() + duration).toISOString() } });
  });

  return (
    <div className="flex flex-wrap items-center justify-end gap-1">
      {a.status !== 'CANCELLED' && (
        <Button size="sm" variant="secondary" onClick={openSession} title={t('appointments.openSession')}><PlayCircle />{label(t('appointments.openSession'))}</Button>
      )}
      {active && (
        <>
          <Button size="sm" variant="ghost" onClick={() => setStatus('COMPLETED')} title={t('appointments.complete')}><CheckCircle2 className="text-emerald-600" />{label(t('appointments.complete'))}</Button>
          <Button size="sm" variant="ghost" onClick={() => setResched(true)} title={t('appointments.reschedule')}><CalendarClock />{label(t('appointments.reschedule'))}</Button>
          <ConfirmButton title={t('appointments.cancelAppt')} message={t('appointments.cancelConfirm')} confirmLabel={t('appointments.cancelAppt')} onConfirm={() => setStatus('CANCELLED')}>
            <XCircle className="text-rose-600" />{label(t('appointments.cancelAppt'))}
          </ConfirmButton>
        </>
      )}
      <Button size="sm" variant="ghost" onClick={() => setEdit(true)} title={t('common.edit')}><Pencil /></Button>
      <ConfirmButton onConfirm={async () => { await api(`/appointments/${a.id}`, { method: 'DELETE' }); onChanged(); }}><Trash2 className="text-destructive" /></ConfirmButton>

      <AppointmentDialog open={edit} onOpenChange={setEdit} appointment={a} onSaved={onChanged} />
      <Dialog open={resched} onOpenChange={setResched} title={t('appointments.reschedule')} description={a.patient.fullName}
        footer={<><Button variant="outline" onClick={() => setResched(false)}>{t('common.cancel')}</Button><Button form={`rs-${a.id}`} loading={rs.pending}>{t('common.save')}</Button></>}>
        <form id={`rs-${a.id}`} className="grid grid-cols-2 gap-4"
          onSubmit={async (e) => { e.preventDefault(); if (await rs.run(formValues(e.currentTarget) as Record<string, string>)) { setResched(false); onChanged(); } }}>
          <Field label={t('appointments.date')}><Input type="date" name="date" defaultValue={toDateInput(a.startAt)} required /></Field>
          <Field label={t('appointments.start')}><Input type="time" name="time" defaultValue={toTimeInput(a.startAt)} required /></Field>
        </form>
      </Dialog>
    </div>
  );
}
