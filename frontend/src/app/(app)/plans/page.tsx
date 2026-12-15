'use client';
import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useFetch } from '@/lib/hooks';
import { qs } from '@/lib/api';
import type { Plan } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Empty, PageHeader, Segmented, Spinner } from '@/components/ui/misc';
import { PlanDialog } from '@/components/forms';
import { PlanCard } from '@/components/plan-card';

export default function PlansPage() {
  const { t } = useI18n();
  const [status, setStatus] = useState('ACTIVE');
  const { data, reload } = useFetch<Plan[]>(`/plans${qs({ status })}`);
  const [editing, setEditing] = useState<Plan | null>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <PageHeader title={t('plans.title')} actions={<Button onClick={() => { setEditing(null); setOpen(true); }}><Plus />{t('plans.add')}</Button>} />
      <div className="mb-4">
        <Segmented value={status} onChange={setStatus} options={['ACTIVE', 'PAUSED', 'COMPLETED', ''].map((s) => ({ value: s, label: s ? t(`status.${s}`) : t('common.all') }))} />
      </div>
      {!data ? <Spinner /> : !data.length ? <Empty /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.map((p) => <PlanCard key={p.id} plan={p} showPatient onEdit={() => { setEditing(p); setOpen(true); }} onDeleted={reload} />)}
        </div>
      )}
      <PlanDialog open={open} onOpenChange={setOpen} plan={editing} onSaved={reload} />
    </>
  );
}
