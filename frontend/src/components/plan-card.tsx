'use client';
import Link from 'next/link';
import { Pencil, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import type { Plan } from '@/lib/types';
import { Button } from './ui/button';
import { ConfirmButton } from './ui/confirm';
import { StatusBadge } from './shared';

export function PlanCard({ plan: p, onEdit, onDeleted, showPatient }: { plan: Plan; onEdit: () => void; onDeleted: () => void; showPatient?: boolean }) {
  const { t, tv, fmt } = useI18n();
  const done = p._count.sessions;
  const pct = Math.min(100, Math.round((done / p.plannedSessions) * 100));
  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{t('plans.id')} #{p.number}</p>
          <p className="font-semibold">{p.diagnosisText || p.diagnosis?.primaryDiagnosis || '—'}</p>
          {showPatient && <Link href={`/patients/${p.patient.id}?tab=plans`} className="text-sm text-primary hover:underline">{p.patient.fullName}</Link>}
        </div>
        <StatusBadge value={p.status} />
      </div>
      {p.goals && <p className="line-clamp-2 text-sm text-muted-foreground">{p.goals}</p>}
      <div>
        <div className="mb-1 flex justify-between text-xs text-muted-foreground">
          <span>{t('plans.progress', { done, total: p.plannedSessions })}</span>
          <span>{pct}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} /></div>
      </div>
      {!!p.techniques.length && (
        <div className="flex flex-wrap gap-1">
          {p.techniques.map((x) => <span key={x} className="rounded-full bg-accent px-2 py-0.5 text-xs text-accent-foreground">{tv('techniques', x)}</span>)}
        </div>
      )}
      <div className="mt-auto flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
        <span>{fmt(p.startDate)} → {p.expectedEndDate ? fmt(p.expectedEndDate) : '—'}</span>
        <div className="flex">
          <Button variant="ghost" size="sm" onClick={onEdit}><Pencil /></Button>
          <ConfirmButton onConfirm={async () => { await api(`/plans/${p.id}`, { method: 'DELETE' }); onDeleted(); }}><Trash2 className="text-destructive" /></ConfirmButton>
        </div>
      </div>
    </div>
  );
}
