'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarCheck, CalendarClock, CalendarX, CheckCircle2, ListTodo, MapPin, Plus, UserPlus, Users, Route, Clock, PlayCircle } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { useFetch } from '@/lib/hooks';
import { api, qs } from '@/lib/api';
import { dayRange, toTimeInput } from '@/lib/utils';
import type { Appointment } from '@/lib/types';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, Empty, PageHeader, Spinner } from '@/components/ui/misc';
import { StatusBadge } from '@/components/shared';
import { AppointmentDialog, TaskDialog } from '@/components/forms';

type Dash = {
  stats: Record<'patients' | 'today' | 'upcoming' | 'completedSessions' | 'pendingTasks' | 'cancelled', number>;
  todaySchedule: Appointment[];
  activity: { type: string; at: string; patientId: string; patientName: string; number?: number; sessionId?: string }[];
};

export default function DashboardPage() {
  const { user } = useAuth();
  const { t, fmt } = useI18n();
  const router = useRouter();
  const range = useMemo(() => dayRange(new Date()), []);
  const { data, reload } = useFetch<Dash>(`/dashboard${qs({ from: range.from.toISOString(), to: range.to.toISOString() })}`);
  const [apptOpen, setApptOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);

  const stats = [
    { key: 'patients', label: t('dashboard.totalPatients'), icon: Users, href: '/patients', tone: 'text-sky-600 bg-sky-50' },
    { key: 'today', label: t('dashboard.today'), icon: CalendarClock, href: '/appointments', tone: 'text-teal-600 bg-teal-50' },
    { key: 'upcoming', label: t('dashboard.upcoming'), icon: CalendarCheck, href: '/appointments?view=list', tone: 'text-indigo-600 bg-indigo-50' },
    { key: 'completedSessions', label: t('dashboard.completed'), icon: CheckCircle2, href: '/plans', tone: 'text-emerald-600 bg-emerald-50' },
    { key: 'pendingTasks', label: t('dashboard.pendingTasks'), icon: ListTodo, href: '/tasks', tone: 'text-amber-600 bg-amber-50' },
    { key: 'cancelled', label: t('dashboard.cancelled'), icon: CalendarX, href: '/appointments?view=list&status=CANCELLED', tone: 'text-rose-600 bg-rose-50' },
  ] as const;

  const openSession = async (a: Appointment) => {
    const s = a.session ?? (await api<{ id: string }>(`/appointments/${a.id}/session`, { method: 'POST' }));
    router.push(`/sessions/${s.id}`);
  };

  return (
    <>
      <PageHeader title={t('dashboard.greeting', { name: user?.name ?? '' })} description={t('dashboard.subtitle')} />
      {!data ? <Spinner /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
            {stats.map((s) => (
              <Link key={s.key} href={s.href}>
                <Card className="p-4 transition-shadow hover:shadow-md">
                  <div className={`mb-3 flex size-9 items-center justify-center rounded-lg ${s.tone}`}><s.icon className="size-4" /></div>
                  <p className="text-2xl font-semibold">{data.stats[s.key]}</p>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                </Card>
              </Link>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader title={t('dashboard.schedule')} description={fmt(new Date(), 'EEEE, d MMMM')}
                action={<Button size="sm" variant="outline" asChild><Link href="/route-planner"><Route />{t('dashboard.planRoute')}</Link></Button>} />
              <CardContent>
                {data.todaySchedule.length === 0 ? <Empty text={t('dashboard.noSchedule')} /> : (
                  <ol className="space-y-2">
                    {data.todaySchedule.map((a) => (
                      <li key={a.id} className="flex items-center gap-4 rounded-lg border p-3">
                        <div className="w-14 shrink-0 text-center">
                          <p className="text-sm font-semibold" dir="ltr">{toTimeInput(a.startAt)}</p>
                          <p className="text-xs text-muted-foreground" dir="ltr">{toTimeInput(a.endAt)}</p>
                        </div>
                        <div className="min-w-0 flex-1">
                          <Link href={`/patients/${a.patient.id}`} className="font-medium hover:text-primary">{a.patient.fullName}</Link>
                          <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                            <MapPin className="size-3 shrink-0" />{a.location ?? [a.patient.address, a.patient.city].filter(Boolean).join(', ')}
                          </p>
                        </div>
                        <StatusBadge value={a.status} />
                        {a.status !== 'CANCELLED' && (
                          <Button size="sm" variant="ghost" onClick={() => openSession(a)} title={t('dashboard.startSession')}><PlayCircle /></Button>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </CardContent>
            </Card>

            <div className="space-y-6">
              <Card>
                <CardHeader title={t('dashboard.quickActions')} />
                <CardContent className="grid grid-cols-2 gap-2">
                  <Button variant="secondary" asChild><Link href="/patients/new"><UserPlus />{t('dashboard.newPatient')}</Link></Button>
                  <Button variant="secondary" onClick={() => setApptOpen(true)}><Plus />{t('dashboard.newAppointment')}</Button>
                  <Button variant="secondary" onClick={() => setTaskOpen(true)}><ListTodo />{t('dashboard.newTask')}</Button>
                  <Button variant="secondary" asChild><Link href="/route-planner"><Route />{t('nav.routes')}</Link></Button>
                </CardContent>
              </Card>
              <Card>
                <CardHeader title={t('dashboard.activity')} />
                <CardContent>
                  {data.activity.length === 0 ? <Empty /> : (
                    <ul className="space-y-3">
                      {data.activity.map((a, i) => (
                        <li key={i} className="flex items-start gap-3">
                          <Avatar name={a.patientName} className="size-8" />
                          <div className="min-w-0 flex-1 text-sm">
                            <Link href={a.sessionId ? `/sessions/${a.sessionId}` : `/patients/${a.patientId}`} className="font-medium hover:text-primary">{a.patientName}</Link>
                            <p className="text-xs text-muted-foreground">{t(`dashboard.act.${a.type}`, { number: a.number })}</p>
                          </div>
                          <span className="flex items-center gap-1 text-xs text-muted-foreground"><Clock className="size-3" />{fmt(a.at, 'd MMM')}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      )}
      <AppointmentDialog open={apptOpen} onOpenChange={setApptOpen} onSaved={reload} />
      <TaskDialog open={taskOpen} onOpenChange={setTaskOpen} onSaved={reload} />
    </>
  );
}
