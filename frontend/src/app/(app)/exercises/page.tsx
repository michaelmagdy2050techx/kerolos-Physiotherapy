'use client';
import { useEffect, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { api, qs } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { formValues, useFetch, useSubmit } from '@/lib/hooks';
import type { Exercise } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Empty, PageHeader, Spinner } from '@/components/ui/misc';
import { ConfirmButton } from '@/components/ui/confirm';
import { ExerciseCard, ExerciseFields } from '@/components/exercises';

export default function ExercisesPage() {
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => { const id = setTimeout(() => setQ(search), 300); return () => clearTimeout(id); }, [search]);
  const { data, reload } = useFetch<Exercise[]>(`/exercises${qs({ search: q })}`);
  const [editing, setEditing] = useState<Exercise | null>(null);
  const [open, setOpen] = useState(false);
  const { run, pending, errors } = useSubmit((v: Record<string, unknown>) =>
    editing ? api(`/exercises/${editing.id}`, { method: 'PUT', body: v }) : api('/exercises', { body: v }));

  return (
    <>
      <PageHeader title={t('exercises.library')} actions={<Button onClick={() => { setEditing(null); setOpen(true); }}><Plus />{t('exercises.add')}</Button>} />
      <div className="relative mb-4 max-w-sm">
        <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('common.search')} className="ps-9" />
      </div>
      {!data ? <Spinner /> : !data.length ? <Empty text={t('exercises.none')} /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.map((ex) => (
            <div key={ex.id} className="rounded-xl bg-card shadow-sm">
              <ExerciseCard ex={ex} actions={
                <>
                  <Button size="sm" variant="ghost" onClick={() => { setEditing(ex); setOpen(true); }}><Pencil /></Button>
                  <ConfirmButton onConfirm={async () => { await api(`/exercises/${ex.id}`, { method: 'DELETE' }); reload(); }}><Trash2 className="text-destructive" /></ConfirmButton>
                </>
              } />
              {ex._count && <p className="px-3 pb-2 text-xs text-muted-foreground">{t('exercises.usedTimes', { n: ex._count.usages })}</p>}
            </div>
          ))}
        </div>
      )}
      <Dialog open={open} onOpenChange={setOpen} title={editing ? t('common.edit') : t('exercises.add')} className="max-w-xl"
        footer={<><Button variant="outline" onClick={() => setOpen(false)}>{t('common.cancel')}</Button><Button form="lib-form" loading={pending}>{t('common.save')}</Button></>}>
        <form id="lib-form" key={editing?.id ?? String(open)} className="grid grid-cols-2 gap-4"
          onSubmit={async (e) => { e.preventDefault(); if (await run(formValues(e.currentTarget)) !== undefined) { setOpen(false); reload(); } }}>
          <ExerciseFields ex={editing} errors={errors} />
        </form>
      </Dialog>
    </>
  );
}
