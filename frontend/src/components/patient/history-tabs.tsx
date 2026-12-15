'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useFetch } from '@/lib/hooks';
import type { Appointment, Session } from '@/lib/types';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Empty, Spinner, Table } from '@/components/ui/misc';
import { PainDot, StatusBadge } from '@/components/shared';
import { AppointmentActions } from '@/components/appointment-actions';

export function SessionsTab({ patientId }: { patientId: string }) {
  const { t, tv, fmt } = useI18n();
  const router = useRouter();
  const { data } = useFetch<Session[]>(`/sessions?patientId=${patientId}`);
  const create = async () => {
    const s = await api<Session>('/sessions', { body: { patientId, startAt: new Date().toISOString(), sessionType: 'Home visit' } });
    router.push(`/sessions/${s.id}`);
  };
  return (
    <Card>
      <div className="flex justify-end p-4"><Button onClick={create}><Plus />{t('sessions.add')}</Button></div>
      {!data ? <Spinner /> : !data.length ? <Empty /> : (
        <Table>
          <thead><tr><th>#</th><th>{t('sessions.date')}</th><th>{t('sessions.type')}</th><th>{t('sessions.pain')}</th><th>{t('sessions.results')}</th><th>{t('common.status')}</th></tr></thead>
          <tbody>
            {data.map((s) => (
              <tr key={s.id} className="cursor-pointer" onClick={() => router.push(`/sessions/${s.id}`)}>
                <td className="font-medium">{s.number}</td>
                <td>{fmt(s.startAt, 'PPp')}</td>
                <td>{tv('appointments.types', s.sessionType)}</td>
                <td><PainDot level={s.painLevel} /></td>
                <td className="max-w-xs truncate text-muted-foreground">{s.results}</td>
                <td><StatusBadge value={s.status} /></td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}

export function AppointmentsTab({ patientId }: { patientId: string }) {
  const { t, tv, fmt } = useI18n();
  const { data, reload } = useFetch<Appointment[]>(`/appointments?patientId=${patientId}&order=desc`);
  const [, force] = useState(0);
  return (
    <Card>
      {!data ? <Spinner /> : !data.length ? <Empty /> : (
        <Table>
          <thead><tr><th>#</th><th>{t('appointments.date')}</th><th>{t('appointments.type')}</th><th>{t('appointments.location')}</th><th>{t('common.status')}</th><th /></tr></thead>
          <tbody>
            {data.map((a) => (
              <tr key={a.id}>
                <td>{a.sessionNumber}</td>
                <td>{fmt(a.startAt, 'PPp')}</td>
                <td>{tv('appointments.types', a.sessionType)}</td>
                <td className="max-w-xs truncate">{a.location}</td>
                <td><StatusBadge value={a.status} /></td>
                <td className="text-end"><AppointmentActions appointment={a} onChanged={() => { reload(); force((x) => x + 1); }} compact /></td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <p className="sr-only"><Link href="/appointments">{t('nav.appointments')}</Link></p>
    </Card>
  );
}
