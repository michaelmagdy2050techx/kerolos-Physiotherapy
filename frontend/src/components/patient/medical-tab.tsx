'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { formValues, useFetch, useSubmit } from '@/lib/hooks';
import type { MedicalRecord, Pain } from '@/lib/types';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Field, Input, Textarea } from '@/components/ui/input';
import { Spinner } from '@/components/ui/misc';
import { PainDot, PainScale, Sparkline, TechniquePicker } from '@/components/shared';

const SECTIONS = {
  complaint: ['mainComplaint', 'symptoms', 'symptomsDuration', 'observations'],
  history: ['previousInjuries', 'previousSurgeries', 'chronicConditions', 'medications', 'allergies', 'previousTreatments', 'otherNotes'],
  muscles: ['overactiveMuscles', 'inhibitedMuscles', 'muscleWeakness', 'muscleTightness', 'mobilityLimitations'],
} as const;
const LABEL: Record<string, string> = { symptomsDuration: 'duration' };

export function MedicalTab({ patientId, onPainChange }: { patientId: string; onPainChange?: () => void }) {
  const { t } = useI18n();
  const { data: rec } = useFetch<MedicalRecord>(`/patients/${patientId}/medical-record`);
  const { data: pains, reload: reloadPain } = useFetch<Pain[]>(`/patients/${patientId}/pain`);
  const [techniques, setTechniques] = useState<string[]>([]);
  const [pain, setPain] = useState<number | null>(null);
  const [painNote, setPainNote] = useState('');
  useEffect(() => { if (rec) setTechniques(rec.techniques ?? []); }, [rec]);

  const save = useSubmit((v: Record<string, unknown>) => api(`/patients/${patientId}/medical-record`, { method: 'PUT', body: { ...v, techniques } }));
  const addPain = useSubmit(async () => {
    await api(`/patients/${patientId}/pain`, { body: { level: pain, note: painNote } });
    setPain(null);
    setPainNote('');
    reloadPain();
    onPainChange?.();
  });

  if (!rec) return <Spinner />;
  const field = (k: string, long = true) => (
    <Field key={k} label={t(`medical.${LABEL[k] ?? k}`)}>
      {long ? <Textarea name={k} defaultValue={rec[k] ?? ''} rows={2} /> : <Input name={k} defaultValue={rec[k] ?? ''} />}
    </Field>
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title={t('medical.pain')} action={pains && pains.length > 1 && <Sparkline values={[...pains].reverse().map((p) => p.level)} />} />
        <CardContent className="space-y-4">
          <PainScale value={pain} onChange={setPain} />
          <div className="flex flex-wrap gap-2">
            <Input value={painNote} onChange={(e) => setPainNote(e.target.value)} placeholder={t('medical.painNote')} className="max-w-md flex-1" />
            <Button disabled={pain === null} loading={addPain.pending} onClick={() => addPain.run()}>{t('medical.recordPain')}</Button>
          </div>
          {!!pains?.length && (
            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">{t('medical.painHistory')}</p>
              <div className="flex flex-wrap gap-2">
                {pains.slice(0, 12).map((p) => (
                  <PainHistoryChip key={p.id} p={p} />
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <form onSubmit={(e) => { e.preventDefault(); save.run(formValues(e.currentTarget)); }} className="space-y-6">
        <Card>
          <CardHeader title={t('medical.complaint')} />
          <CardContent className="grid gap-4 md:grid-cols-2">{SECTIONS.complaint.map((k) => field(k, k !== 'symptomsDuration'))}</CardContent>
        </Card>
        <Card>
          <CardHeader title={t('medical.history')} />
          <CardContent className="grid gap-4 md:grid-cols-2">{SECTIONS.history.map((k) => field(k))}</CardContent>
        </Card>
        <Card>
          <CardHeader title={t('medical.techniques')} />
          <CardContent><TechniquePicker value={techniques} onChange={setTechniques} /></CardContent>
        </Card>
        <Card>
          <CardHeader title={t('medical.muscles')} />
          <CardContent className="grid gap-4 md:grid-cols-2">{SECTIONS.muscles.map((k) => field(k))}</CardContent>
        </Card>
        <div className="sticky bottom-4 flex justify-end">
          <Button loading={save.pending} className="shadow-lg">{t('common.save')}</Button>
        </div>
      </form>
    </div>
  );
}

function PainHistoryChip({ p }: { p: Pain }) {
  const { fmt } = useI18n();
  return (
    <span className="inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs" title={p.note ?? ''}>
      <PainDot level={p.level} />
      <span className="text-muted-foreground">{fmt(p.createdAt, 'd MMM')}</span>
    </span>
  );
}
