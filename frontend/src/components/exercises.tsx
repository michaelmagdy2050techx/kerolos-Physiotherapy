'use client';
import { useState } from 'react';
import { Copy, Pencil, Plus, Trash2, PlayCircle as Youtube } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { formValues, useFetch, useSubmit } from '@/lib/hooks';
import { youtubeId } from '@/lib/utils';
import type { Exercise, SessionExercise } from '@/lib/types';
import { Button } from './ui/button';
import { Dialog } from './ui/dialog';
import { Field, Input, Select, Textarea } from './ui/input';
import { ConfirmButton } from './ui/confirm';
import { Empty } from './ui/misc';

export function YouTubeEmbed({ url }: { url?: string | null }) {
  const id = youtubeId(url);
  if (!url) return null;
  if (!id) return <a href={url} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-sm text-primary hover:underline"><Youtube className="size-4" />{url}</a>;
  return (
    <div className="aspect-video w-full overflow-hidden rounded-lg bg-black">
      <iframe className="size-full" src={`https://www.youtube-nocookie.com/embed/${id}`} title="YouTube" loading="lazy"
        allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
    </div>
  );
}

/** Shared exercise fields (session exercise or library exercise). */
export function ExerciseFields({ ex, errors }: { ex?: Partial<SessionExercise> | null; errors: Record<string, string> }) {
  const { t } = useI18n();
  return (
    <>
      <Field label={t('exercises.name')} error={errors.name} className="col-span-2"><Input name="name" defaultValue={ex?.name ?? ''} required /></Field>
      <Field label={t('exercises.instructions')} className="col-span-2"><Textarea name="instructions" defaultValue={ex?.instructions ?? ''} /></Field>
      <Field label={t('exercises.sets')}><Input type="number" min={0} name="sets" defaultValue={ex?.sets ?? ''} /></Field>
      <Field label={t('exercises.reps')}><Input type="number" min={0} name="reps" defaultValue={ex?.reps ?? ''} /></Field>
      <Field label={t('exercises.frequency')}><Input name="frequency" defaultValue={ex?.frequency ?? ''} placeholder="2x / day" /></Field>
      <Field label={t('exercises.duration')}><Input name="duration" defaultValue={ex?.duration ?? ''} placeholder="10 min" /></Field>
      <Field label={t('exercises.video')} error={errors.videoUrl} className="col-span-2"><Input name="videoUrl" type="url" dir="ltr" defaultValue={ex?.videoUrl ?? ''} placeholder="https://youtube.com/watch?v=…" /></Field>
    </>
  );
}

export function ExerciseCard({ ex, actions }: { ex: SessionExercise; actions?: React.ReactNode }) {
  const { t } = useI18n();
  const meta = [
    ex.sets != null && `${t('exercises.sets')}: ${ex.sets}`,
    ex.reps != null && `${t('exercises.reps')}: ${ex.reps}`,
    ex.frequency && `${t('exercises.frequency')}: ${ex.frequency}`,
    ex.duration && `${t('exercises.duration')}: ${ex.duration}`,
  ].filter(Boolean);
  return (
    <div className="space-y-2 rounded-lg border p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-medium">{ex.name}</p>
          {!!meta.length && <p className="text-xs text-muted-foreground">{meta.join(' · ')}</p>}
        </div>
        {actions && <div className="flex">{actions}</div>}
      </div>
      {ex.instructions && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{ex.instructions}</p>}
      <YouTubeEmbed url={ex.videoUrl} />
    </div>
  );
}

/** Home exercise program for one session. */
export function SessionExercises({ sessionId, exercises, previousSessionId, onChanged }: { sessionId: string; exercises: SessionExercise[]; previousSessionId?: string | null; onChanged: () => void }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<SessionExercise | null>(null);
  const [fromLib, setFromLib] = useState<Exercise | null>(null);
  const { data: library } = useFetch<Exercise[]>(open && !editing ? '/exercises' : null);
  const { run, pending, errors } = useSubmit((v: Record<string, unknown>) =>
    editing ? api(`/sessions/${sessionId}/exercises/${editing.id}`, { method: 'PUT', body: v }) : api(`/sessions/${sessionId}/exercises`, { body: { ...v, exerciseId: fromLib?.id } }));

  const copyPrev = async () => {
    await api(`/sessions/${sessionId}/exercises/copy`, { body: { fromSessionId: previousSessionId } });
    toast.success(t('exercises.copied'));
    onChanged();
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => { setEditing(null); setFromLib(null); setOpen(true); }}><Plus />{t('exercises.add')}</Button>
        {previousSessionId && <Button size="sm" variant="outline" onClick={copyPrev}><Copy />{t('exercises.copyPrevious')}</Button>}
      </div>
      {!exercises.length ? <Empty text={t('exercises.none')} /> : (
        <div className="grid gap-3 md:grid-cols-2">
          {exercises.map((ex) => (
            <ExerciseCard key={ex.id} ex={ex} actions={
              <>
                <Button size="sm" variant="ghost" onClick={() => { setEditing(ex); setOpen(true); }}><Pencil /></Button>
                <ConfirmButton onConfirm={async () => { await api(`/sessions/${sessionId}/exercises/${ex.id}`, { method: 'DELETE' }); onChanged(); }}><Trash2 className="text-destructive" /></ConfirmButton>
              </>
            } />
          ))}
        </div>
      )}
      <Dialog open={open} onOpenChange={setOpen} title={editing ? t('common.edit') : t('exercises.add')} className="max-w-xl"
        footer={<><Button variant="outline" onClick={() => setOpen(false)}>{t('common.cancel')}</Button><Button form="ex-form" loading={pending}>{t('common.save')}</Button></>}>
        <form id="ex-form" key={`${editing?.id}-${fromLib?.id}-${open}`} className="grid grid-cols-2 gap-4"
          onSubmit={async (e) => { e.preventDefault(); if (await run(formValues(e.currentTarget)) !== undefined) { setOpen(false); onChanged(); } }}>
          {!editing && !!library?.length && (
            <Field label={t('exercises.fromLibrary')} className="col-span-2">
              <Select value={fromLib?.id ?? ''} onChange={(e) => setFromLib(library.find((x) => x.id === e.target.value) ?? null)}>
                <option value="">—</option>
                {library.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </Select>
            </Field>
          )}
          <ExerciseFields ex={editing ?? fromLib} errors={errors} />
          {!editing && !fromLib && (
            <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" name="saveToLibrary" className="accent-[var(--primary)]" />{t('exercises.saveToLibrary')}</label>
          )}
        </form>
      </Dialog>
    </div>
  );
}
