'use client';
import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useFetch } from '@/lib/hooks';
import { qs } from '@/lib/api';
import type { Task } from '@/lib/types';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { PageHeader, Segmented, Spinner } from '@/components/ui/misc';
import { TaskDialog } from '@/components/forms';
import { TaskList } from '@/components/task-list';

export default function TasksPage() {
  const { t } = useI18n();
  const [status, setStatus] = useState('open');
  const [priority, setPriority] = useState('');
  const { data, reload } = useFetch<Task[]>(`/tasks${qs(status === 'overdue' ? { overdue: 1, priority } : { status, priority })}`);
  const [editing, setEditing] = useState<Task | null>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <PageHeader title={t('tasks.title')} actions={<Button onClick={() => { setEditing(null); setOpen(true); }}><Plus />{t('tasks.add')}</Button>} />
      <div className="mb-4 flex flex-wrap gap-2">
        <Segmented value={status} onChange={setStatus} options={[
          { value: 'open', label: t('tasks.open') }, { value: 'overdue', label: t('tasks.overdue') }, { value: 'PENDING', label: t('status.PENDING') },
          { value: 'IN_PROGRESS', label: t('status.IN_PROGRESS') }, { value: 'COMPLETED', label: t('status.COMPLETED') }, { value: '', label: t('common.all') },
        ]} />
        <Select value={priority} onChange={(e) => setPriority(e.target.value)} className="w-auto">
          <option value="">{t('tasks.priority')}: {t('common.all')}</option>
          {['HIGH', 'MEDIUM', 'LOW'].map((p) => <option key={p} value={p}>{t(`priority.${p}`)}</option>)}
        </Select>
      </div>
      <Card><CardContent className="pt-2">{!data ? <Spinner /> : <TaskList tasks={data} onChanged={reload} onEdit={(x) => { setEditing(x); setOpen(true); }} />}</CardContent></Card>
      <TaskDialog open={open} onOpenChange={setOpen} task={editing} onSaved={reload} />
    </>
  );
}
