'use client';
import Link from 'next/link';
import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, History, ListTodo, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { formValues, useFetch, useSubmit } from '@/lib/hooks';
import { combineDateTime, toDateInput, toTimeInput } from '@/lib/utils';
import type { Package, Plan, Session, Task } from '@/lib/types';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { Empty, Spinner } from '@/components/ui/misc';
import { ConfirmButton } from '@/components/ui/confirm';
import { PainDot, PainScale, Sparkline, StatusBadge, TechniquePicker } from '@/components/shared';
import { SessionTypeSelect, TaskDialog } from '@/components/forms';
import { TaskList } from '@/components/task-list';
import { ExerciseCard, SessionExercises } from '@/components/exercises';

type Context = {
  previous: (Session & { exercises: Session['exercises'] }) | null;
  openTasks: Task[];
  latestPain: number | null;
  painHistory: { level: number; at: string }[];
  completedSessions: number;
};

export default function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t, tv, fmt } = useI18n();
  const router = useRouter();
  const { data: s, reload } = useFetch<Session>(`/sessions/${id}`);
  const { data: ctx, reload: reloadCtx } = useFetch<Context>(`/sessions/${id}/context`);
  const { data: plans } = useFetch<Plan[]>(s ? `/plans?patientId=${s.patientId}` : null);
  const { data: pkgs } = useFetch<Package[]>(s ? `/packages?patientId=${s.patientId}` : null);
  const [pain, setPain] = useState<number | null>(null);
  const [techniques, setTechniques] = useState<string[]>([]);
  const [taskOpen, setTaskOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  useEffect(() => {
    if (s) { setPain(s.painLevel); setTechniques(s.techniques); }
  }, [s]);

  const save = useSubmit(async (v: Record<string, string>) => {
    const body = { ...v, startAt: combineDateTime(v.date, v.time).toISOString(), painLevel: pain, techniques };
    await api(`/sessions/${id}`, { method: 'PUT', body });
    reload();
    reloadCtx();
  });

  if (!s) return <Spinner />;
  const prev = ctx?.previous;
  const refresh = () => { reload(); reloadCtx(); };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href={`/patients/${s.patientId}?tab=sessions`} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
            <ArrowRight className="size-4 ltr:rotate-180" />{s.patient.fullName}
          </Link>
          <h1 className="mt-1 flex items-center gap-3 text-2xl font-semibold">{t('sessions.number', { n: s.number })} <StatusBadge value={s.status} /></h1>
          <p className="text-sm text-muted-foreground">{fmt(s.startAt, 'PPPPp')}</p>
        </div>
        <ConfirmButton variant="outline" onConfirm={async () => { await api(`/sessions/${id}`, { method: 'DELETE' }); toast.success(t('common.deleted')); router.replace(`/patients/${s.patientId}?tab=sessions`); }}>
          <Trash2 className="text-destructive" />{t('common.delete')}
        </ConfirmButton>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <form onSubmit={(e) => { e.preventDefault(); save.run(formValues(e.currentTarget) as Record<string, string>); }}>
            <Card>
              <CardHeader title={t('common.details')} action={<Button loading={save.pending}>{t('common.save')}</Button>} />
              <CardContent className="grid gap-4 md:grid-cols-3">
                <Field label={t('common.date')}><Input type="date" name="date" defaultValue={toDateInput(s.startAt)} required /></Field>
                <Field label={t('appointments.start')}><Input type="time" name="time" defaultValue={toTimeInput(s.startAt)} required /></Field>
                <Field label={t('sessions.status')}>
                  <Select name="status" defaultValue={s.status}>
                    {['SCHEDULED', 'COMPLETED', 'CANCELLED'].map((x) => <option key={x} value={x}>{t(`status.${x}`)}</option>)}
                  </Select>
                </Field>
                <Field label={t('sessions.type')}><SessionTypeSelect defaultValue={s.sessionType} /></Field>
                <Field label={t('sessions.plan')}>
                  <Select name="planId" defaultValue={s.planId ?? ''} key={`p${plans?.length}`}>
                    <option value="">—</option>
                    {plans?.map((p) => <option key={p.id} value={p.id}>#{p.number} {p.diagnosisText}</option>)}
                  </Select>
                </Field>
                <Field label={t('sessions.package')}>
                  <Select name="packageId" defaultValue={s.packageId ?? ''} key={`k${pkgs?.length}`}>
                    <option value="">—</option>
                    {pkgs?.map((p) => <option key={p.id} value={p.id}>{p.kind === 'SINGLE' ? t('billing.SINGLE') : p.name} ({p.completedSessions}/{p.totalSessions})</option>)}
                  </Select>
                </Field>
                <Field label={t('sessions.pain')} className="md:col-span-3"><PainScale value={pain} onChange={setPain} /></Field>
                <Field label={t('sessions.techniques')} className="md:col-span-3"><TechniquePicker value={techniques} onChange={setTechniques} /></Field>
                <Field label={t('sessions.todo')} className="md:col-span-3"><Textarea name="todo" defaultValue={s.todo ?? ''} /></Field>
                <Field label={t('sessions.ttt')} className="md:col-span-3"><Textarea name="treatmentInfo" defaultValue={s.treatmentInfo ?? ''} /></Field>
                <Field label={t('sessions.results')} className="md:col-span-3"><Textarea name="results" defaultValue={s.results ?? ''} /></Field>
                <Field label={t('sessions.hep')} className="md:col-span-3"><Textarea name="homeProgram" defaultValue={s.homeProgram ?? ''} rows={2} /></Field>
                <Field label={t('sessions.notes')} className="md:col-span-3"><Textarea name="notes" defaultValue={s.notes ?? ''} /></Field>
              </CardContent>
            </Card>
          </form>

          <Card>
            <CardHeader title={t('exercises.title')} />
            <CardContent><SessionExercises sessionId={id} exercises={s.exercises} previousSessionId={prev?.exercises.length ? prev.id : null} onChanged={refresh} /></CardContent>
          </Card>

          <Card>
            <CardHeader title={t('sessions.tasks')} action={<Button size="sm" onClick={() => { setEditingTask(null); setTaskOpen(true); }}><Plus />{t('tasks.add')}</Button>} />
            <CardContent><TaskList tasks={s.tasks} onChanged={refresh} onEdit={(x) => { setEditingTask(x); setTaskOpen(true); }} showLinks={false} /></CardContent>
          </Card>
        </div>

        <aside className="space-y-6">
          <Card className="border-primary/20 bg-accent/40">
            <CardHeader title={<span className="flex items-center gap-2"><History className="size-4 text-primary" />{t('sessions.context')}</span>} />
            <CardContent className="space-y-5 text-sm">
              {!ctx ? <Spinner /> : (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg bg-card p-3">
                      <p className="text-xs text-muted-foreground">{t('sessions.latestPain')}</p>
                      <p className="mt-1 text-lg"><PainDot level={ctx.latestPain} /></p>
                    </div>
                    <div className="rounded-lg bg-card p-3">
                      <p className="text-xs text-muted-foreground">{t('sessions.progress')}</p>
                      <p className="mt-1 font-semibold">{t('sessions.completedCount', { n: ctx.completedSessions })}</p>
                    </div>
                  </div>
                  {ctx.painHistory.length > 1 && <Sparkline values={ctx.painHistory.map((p) => p.level)} className="w-full" />}
                  {!prev ? <p className="text-muted-foreground">{t('sessions.noPrevious')}</p> : (
                    <>
                      <Section title={`${t('sessions.previousResults')} · ${t('sessions.number', { n: prev.number })} (${fmt(prev.startAt, 'd MMM')})`}>{prev.results}</Section>
                      <Section title={t('sessions.ttt')}>{prev.treatmentInfo}</Section>
                      <div>
                        <p className="mb-1 text-xs font-medium text-muted-foreground">{t('sessions.prevTechniques')}</p>
                        <div className="flex flex-wrap gap-1">
                          {prev.techniques.length ? prev.techniques.map((x) => <span key={x} className="rounded-full bg-card px-2 py-0.5 text-xs">{tv('techniques', x)}</span>) : '—'}
                        </div>
                      </div>
                      <Section title={t('sessions.doctorNotes')}>{prev.notes}</Section>
                      <Section title={t('sessions.todo')}>{prev.todo}</Section>
                      {!!prev.exercises.length && (
                        <div>
                          <p className="mb-1 text-xs font-medium text-muted-foreground">{t('exercises.title')}</p>
                          <div className="space-y-2">{prev.exercises.map((ex) => <ExerciseCard key={ex.id} ex={{ ...ex, videoUrl: null }} />)}</div>
                        </div>
                      )}
                    </>
                  )}
                  <div>
                    <p className="mb-1 flex items-center gap-1 text-xs font-medium text-muted-foreground"><ListTodo className="size-3" />{t('sessions.openTasks')} ({ctx.openTasks.length})</p>
                    {!ctx.openTasks.length ? <Empty /> : (
                      <ul className="space-y-1.5">
                        {ctx.openTasks.map((x) => (
                          <li key={x.id} className="flex items-center justify-between gap-2 rounded-lg bg-card px-3 py-2">
                            <span>{x.title}</span>
                            <StatusBadge value={x.priority} group="priority" />
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
      <TaskDialog open={taskOpen} onOpenChange={setTaskOpen} task={editingTask} defaults={{ sessionId: id, patientId: s.patientId }} onSaved={refresh} />
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-xs font-medium text-muted-foreground">{title}</p>
      <p className="whitespace-pre-wrap">{children || '—'}</p>
    </div>
  );
}
