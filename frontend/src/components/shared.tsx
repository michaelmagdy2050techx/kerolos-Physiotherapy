'use client';
import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useFetch } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import type { PatientOption } from '@/lib/types';
import { Badge, statusTone } from './ui/badge';
import { Input, Select } from './ui/input';

export function StatusBadge({ value, group = 'status' }: { value: string; group?: 'status' | 'priority' }) {
  const { t } = useI18n();
  return <Badge tone={statusTone[value] ?? 'gray'}>{t(`${group}.${value}`)}</Badge>;
}

export function PatientSelect({ name = 'patientId', defaultValue, value, onChange, required = true, disabled }: {
  name?: string; defaultValue?: string; value?: string; onChange?: (id: string) => void; required?: boolean; disabled?: boolean;
}) {
  const { t } = useI18n();
  const { data } = useFetch<PatientOption[]>('/patients/options');
  return (
    <Select name={name} defaultValue={defaultValue} value={value} onChange={(e) => onChange?.(e.target.value)} required={required} disabled={disabled}>
      <option value="">{t('common.selectPatient')}</option>
      {data?.map((p) => (
        <option key={p.id} value={p.id}>{p.fullName} — PT-{String(p.number).padStart(5, '0')}</option>
      ))}
    </Select>
  );
}

export const TECHNIQUES = [
  'Manual therapy', 'Therapeutic exercise', 'Joint mobilization', 'Soft tissue release', 'Stretching', 'Dry needling', 'Cupping', 'Kinesio taping',
  'TENS', 'Ultrasound', 'Shockwave', 'Laser therapy', 'Heat therapy', 'Cryotherapy', 'Traction', 'Hydrotherapy',
];

/** Multi-select chips. Custom entries are allowed and kept. */
export function TechniquePicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const { t, tv } = useI18n();
  const [custom, setCustom] = useState('');
  const all = [...TECHNIQUES, ...value.filter((v) => !TECHNIQUES.includes(v))];
  const toggle = (x: string) => onChange(value.includes(x) ? value.filter((v) => v !== x) : [...value, x]);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {all.map((x) => {
          const on = value.includes(x);
          return (
            <button
              key={x}
              type="button"
              onClick={() => toggle(x)}
              aria-pressed={on}
              className={cn('rounded-full border px-3 py-1 text-sm transition-colors', on ? 'border-primary bg-primary text-white' : 'bg-card hover:border-primary/50')}
            >
              {tv('techniques', x)}
            </button>
          );
        })}
      </div>
      <div className="flex max-w-sm gap-2">
        <Input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder={t('medical.customTechnique')}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (custom.trim()) { toggle(custom.trim()); setCustom(''); } } }} />
        <button type="button" className="rounded-lg border px-2 hover:bg-muted" onClick={() => { if (custom.trim()) { toggle(custom.trim()); setCustom(''); } }}>
          <Plus className="size-4" />
        </button>
      </div>
    </div>
  );
}

const painColor = (n: number) =>
  n === 0 ? 'bg-emerald-500' : n <= 3 ? 'bg-lime-500' : n <= 5 ? 'bg-amber-400' : n <= 7 ? 'bg-orange-500' : 'bg-red-600';

/** 0–10 pain selector with labeled buttons. */
export function PainScale({ value, onChange }: { value: number | null; onChange: (n: number) => void }) {
  const { raw } = useI18n();
  const list = raw<string[]>('medical.painLabels');
  return (
    <div>
      <div className="grid grid-cols-11 gap-1">
        {Array.from({ length: 11 }, (_, n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            title={list[n]}
            className={cn(
              'flex h-11 items-center justify-center rounded-lg border text-sm font-semibold transition-all',
              value === n ? `${painColor(n)} border-transparent text-white ring-2 ring-offset-1 ring-slate-300` : 'bg-card hover:bg-muted',
            )}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted-foreground">
        <span>{list[0]}</span>
        <span className="font-medium text-foreground">{value != null ? `${value} — ${list[value]}` : ''}</span>
        <span>{list[10]}</span>
      </div>
    </div>
  );
}

export function PainDot({ level }: { level: number | null | undefined }) {
  if (level == null) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="inline-flex items-center gap-1.5 font-medium">
      <span className={cn('size-2.5 rounded-full', painColor(level))} />
      {level}/10
    </span>
  );
}

/** Tiny dependency-free sparkline for pain trends. */
export function Sparkline({ values, className }: { values: number[]; className?: string }) {
  if (values.length < 2) return null;
  const w = 160;
  const h = 40;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - (v / 10) * (h - 4) - 2}`).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={cn('h-10 w-40', className)} style={{ direction: 'ltr' }}>
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2" className="text-primary" strokeLinejoin="round" />
      {values.map((v, i) => (
        <circle key={i} cx={(i / (values.length - 1)) * w} cy={h - (v / 10) * (h - 4) - 2} r="2.5" className="fill-primary" />
      ))}
    </svg>
  );
}
