'use client';
import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useFetch } from '@/lib/hooks';
import type { Plan } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Empty, Spinner } from '@/components/ui/misc';
import { PlanDialog } from '@/components/forms';
import { PlanCard } from '@/components/plan-card';

export function PlansTab({ patientId }: { patientId: string }) {
  const { t } = useI18n();
  const { data, reload } = useFetch<Plan[]>(`/plans?patientId=${patientId}`);
  const [editing, setEditing] = useState<Plan | null>(null);
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-4">
      <div className="flex justify-end"><Button onClick={() => { setEditing(null); setOpen(true); }}><Plus />{t('plans.add')}</Button></div>
      {!data ? <Spinner /> : !data.length ? <Empty /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.map((p) => <PlanCard key={p.id} plan={p} onEdit={() => { setEditing(p); setOpen(true); }} onDeleted={reload} />)}
        </div>
      )}
      <PlanDialog open={open} onOpenChange={setOpen} plan={editing} patientId={patientId} onSaved={reload} />
    </div>
  );
}
