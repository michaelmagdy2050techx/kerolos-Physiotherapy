'use client';
import Link from 'next/link';
import { Pencil, Trash2, CalendarDays } from 'lucide-react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { Task } from '@/lib/types';
import { Button } from './ui/button';
import { Select } from './ui/input';
import { ConfirmButton } from './ui/confirm';
import { Empty } from './ui/misc';
import { StatusBadge } from './shared';

/** Reusable task rows: status toggle, inline status change, edit and delete. */
export function TaskList({ tasks, onChanged, onEdit, showLinks = true }: { tasks: Task[]; onChanged: () => void; onEdit: (t: Task) => void; showLinks?: boolean }) {
  const { t, fmt } = useI18n();
  if (!tasks.length) return <Empty />;
  const setStatus = async (task: Task, status: string) => {
    await api(`/tasks/${task.id}/status`, { method: 'PATCH', body: { status } });
    onChanged();
  };
  return (
    <ul className="divide-y">
      {tasks.map((task) => {
        const done = task.status === 'COMPLETED';
        const overdue = !done && task.dueDate && new Date(task.dueDate) < new Date();
        return (
          <li key={task.id} className="flex items-start gap-3 py-3">
            <input type="checkbox" checked={done} onChange={() => setStatus(task, done ? 'PENDING' : 'COMPLETED')} className="mt-1 size-4 accent-[var(--primary)]" />
            <div className="min-w-0 flex-1">
              <p className={cn('font-medium', done && 'text-muted-foreground line-through')}>{task.title}</p>
              {task.description && <p className="text-sm text-muted-foreground">{task.description}</p>}
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <StatusBadge value={task.priority} group="priority" />
                {task.dueDate && (
                  <span className={cn('flex items-center gap-1', overdue && 'font-medium text-rose-600')}>
                    <CalendarDays className="size-3" />{fmt(task.dueDate)}{overdue && ` · ${t('tasks.overdue')}`}
                  </span>
                )}
                {showLinks && task.patient && <Link href={`/patients/${task.patient.id}`} className="text-primary hover:underline">{task.patient.fullName}</Link>}
                {showLinks && task.session && <Link href={`/sessions/${task.session.id}`} className="text-primary hover:underline">{t('sessions.number', { n: task.session.number })}</Link>}
              </div>
            </div>
            <Select value={task.status} onChange={(e) => setStatus(task, e.target.value)} className="h-8 w-auto text-xs">
              {['PENDING', 'IN_PROGRESS', 'COMPLETED'].map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
            </Select>
            <Button size="sm" variant="ghost" onClick={() => onEdit(task)}><Pencil /></Button>
            <ConfirmButton onConfirm={async () => { await api(`/tasks/${task.id}`, { method: 'DELETE' }); onChanged(); }}><Trash2 className="text-destructive" /></ConfirmButton>
          </li>
        );
      })}
    </ul>
  );
}
