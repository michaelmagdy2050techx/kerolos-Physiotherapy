import { cn } from '@/lib/utils';

const tones = {
  gray: 'bg-slate-100 text-slate-700',
  blue: 'bg-sky-50 text-sky-700 ring-sky-200',
  teal: 'bg-teal-50 text-teal-700 ring-teal-200',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  amber: 'bg-amber-50 text-amber-700 ring-amber-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
};
export type Tone = keyof typeof tones;

export function Badge({ tone = 'gray', className, children }: { tone?: Tone; className?: string; children: React.ReactNode }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ring-transparent', tones[tone], className)}>{children}</span>;
}

export const statusTone: Record<string, Tone> = {
  SCHEDULED: 'blue', RESCHEDULED: 'amber', COMPLETED: 'green', CANCELLED: 'red', ACTIVE: 'teal', PAUSED: 'amber',
  PENDING: 'gray', IN_PROGRESS: 'blue', PAID: 'green', PARTIAL: 'amber', UNPAID: 'red', LOW: 'gray', MEDIUM: 'blue', HIGH: 'red',
};
