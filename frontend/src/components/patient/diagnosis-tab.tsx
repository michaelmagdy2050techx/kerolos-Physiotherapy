'use client';
import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { formValues, useFetch, useSubmit } from '@/lib/hooks';
import type { Diagnosis } from '@/lib/types';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Textarea } from '@/components/ui/input';
import { Empty, InfoRow, Spinner } from '@/components/ui/misc';
import { Badge } from '@/components/ui/badge';
import { ConfirmButton } from '@/components/ui/confirm';

const FIELDS = [
  ['primaryDiagnosis', 'primary'], ['secondaryDiagnosis', 'secondary'], ['symptoms', 'symptoms'],
  ['clinicalFindings', 'findings'], ['assessment', 'assessment'], ['notes', 'notes'],
] as const;

export function DiagnosisTab({ patientId }: { patientId: string }) {
  const { t, fmt } = useI18n();
  const { data, reload } = useFetch<Diagnosis[]>(`/patients/${patientId}/diagnoses`);
  const [editing, setEditing] = useState<Diagnosis | null>(null);
  const [open, setOpen] = useState(false);
  const { run, pending, errors } = useSubmit((v: Record<string, unknown>) =>
    editing ? api(`/patients/${patientId}/diagnoses/${editing.id}`, { method: 'PUT', body: v }) : api(`/patients/${patientId}/diagnoses`, { body: v }));

  if (!data) return <Spinner />;
  return (
    <Card>
      <CardHeader title={t('diagnosis.history')} action={<Button size="sm" onClick={() => { setEditing(null); setOpen(true); }}><Plus />{t('diagnosis.add')}</Button>} />
      <CardContent className="space-y-4">
        {!data.length && <Empty />}
        {data.map((d, i) => (
          <div key={d.id} className="rounded-lg border p-4">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{d.primaryDiagnosis} {i === 0 && <Badge tone="teal" className="ms-2">{t('diagnosis.current')}</Badge>}</p>
                <p className="text-xs text-muted-foreground">{fmt(d.createdAt)} · {t('diagnosis.updated', { date: fmt(d.updatedAt, 'PPp') })}</p>
              </div>
              <div className="flex">
                <Button variant="ghost" size="sm" onClick={() => { setEditing(d); setOpen(true); }}><Pencil /></Button>
                <ConfirmButton onConfirm={async () => { await api(`/patients/${patientId}/diagnoses/${d.id}`, { method: 'DELETE' }); toast.success(t('common.deleted')); reload(); }}>
                  <Trash2 className="text-destructive" />
                </ConfirmButton>
              </div>
            </div>
            <dl className="grid gap-3 md:grid-cols-2">
              {FIELDS.slice(1).map(([k, l]) => <InfoRow key={k} label={t(`diagnosis.${l}`)} value={d[k]} />)}
            </dl>
          </div>
        ))}
      </CardContent>
      <Dialog open={open} onOpenChange={setOpen} title={editing ? t('common.edit') : t('diagnosis.add')} className="max-w-2xl"
        footer={<><Button variant="outline" onClick={() => setOpen(false)}>{t('common.cancel')}</Button><Button form="dx-form" loading={pending}>{t('common.save')}</Button></>}>
        <form id="dx-form" key={editing?.id ?? String(open)} className="grid gap-4 md:grid-cols-2"
          onSubmit={async (e) => { e.preventDefault(); if (await run(formValues(e.currentTarget)) !== undefined) { setOpen(false); reload(); } }}>
          {FIELDS.map(([k, l], i) => (
            <Field key={k} label={t(`diagnosis.${l}`)} error={errors[k]} className={i > 1 ? 'md:col-span-2' : ''}>
              {i < 2 ? <Input name={k} defaultValue={editing?.[k] ?? ''} required={i === 0} /> : <Textarea name={k} defaultValue={editing?.[k] ?? ''} rows={2} />}
            </Field>
          ))}
        </form>
      </Dialog>
    </Card>
  );
}
