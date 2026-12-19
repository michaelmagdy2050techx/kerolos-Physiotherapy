'use client';
import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import {
  addDays, addMonths, addWeeks, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, startOfDay, startOfMonth, startOfWeek,
} from 'date-fns';
import { useI18n } from '@/lib/i18n';
import { useFetch } from '@/lib/hooks';
import { qs } from '@/lib/api';
import { cn, toTimeInput } from '@/lib/utils';
import type { Appointment } from '@/lib/types';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { Dialog } from '@/components/ui/dialog';
import { Empty, InfoRow, PageHeader, Segmented, Spinner, Table } from '@/components/ui/misc';
import { StatusBadge } from '@/components/shared';
import { AppointmentDialog } from '@/components/forms';
import { AppointmentActions } from '@/components/appointment-actions';

type View = 'month' | 'week' | 'day' | 'list';
const HOURS = Array.from({ length: 14 }, (_, i) => i + 7); // 07:00–20:00
const HOUR_PX = 56;
const chip: Record<string, string> = {
  SCHEDULED: 'bg-sky-50 border-sky-300 text-sky-900',
  RESCHEDULED: 'bg-amber-50 border-amber-300 text-amber-900',
  COMPLETED: 'bg-emerald-50 border-emerald-300 text-emerald-900',
  CANCELLED: 'bg-rose-50 border-rose-200 text-rose-800 line-through opacity-70',
};

function AppointmentsInner() {
  const { t, tv, fmt, locale, dir } = useI18n();
  const sp = useSearchParams();
  const [view, setView] = useState<View>((sp.get('view') as View) ?? 'week');
  const [cursor, setCursor] = useState(() => (sp.get('date') ? new Date(sp.get('date')!) : new Date()));
  const [status, setStatus] = useState(sp.get('status') ?? '');
  const [selected, setSelected] = useState<Appointment | null>(null);
  const [create, setCreate] = useState<{ open: boolean; start?: Date }>({ open: false });
  const weekOpts = { locale, weekStartsOn: 6 as const }; // Saturday-first week (Egypt)

  const range = useMemo(() => {
    if (view === 'month') return { from: startOfWeek(startOfMonth(cursor), weekOpts), to: addDays(endOfWeek(endOfMonth(cursor), weekOpts), 1) };
    if (view === 'week') return { from: startOfWeek(cursor, weekOpts), to: addDays(endOfWeek(cursor, weekOpts), 1) };
    if (view === 'day') return { from: startOfDay(cursor), to: addDays(startOfDay(cursor), 1) };
    return { from: startOfDay(new Date()), to: addMonths(new Date(), 3) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, cursor, locale]);

  const statusParam = view === 'list' ? status || 'SCHEDULED,RESCHEDULED' : status;
  const listFrom = view === 'list' && status === 'CANCELLED' ? undefined : range.from.toISOString();
  const { data, reload, loading } = useFetch<Appointment[]>(`/appointments${qs({ from: listFrom, to: view === 'list' && status === 'CANCELLED' ? undefined : range.to.toISOString(), status: statusParam })}`);

  const step = (n: number) => setCursor((c) => (view === 'month' ? addMonths(c, n) : view === 'week' ? addWeeks(c, n) : addDays(c, n)));
  const [PrevI, NextI] = dir === 'rtl' ? [ChevronRight, ChevronLeft] : [ChevronLeft, ChevronRight];
  const byDay = (d: Date) => (data ?? []).filter((a) => isSameDay(new Date(a.startAt), d));
  const title =
    view === 'month' ? format(cursor, 'MMMM yyyy', { locale })
      : view === 'week' ? `${format(range.from, 'd MMM', { locale })} – ${format(addDays(range.to, -1), 'd MMM yyyy', { locale })}`
        : view === 'day' ? format(cursor, 'EEEE d MMMM yyyy', { locale }) : t('dashboard.upcoming');

  const days = view === 'week' ? Array.from({ length: 7 }, (_, i) => addDays(range.from, i)) : [startOfDay(cursor)];

  return (
    <>
      <PageHeader title={t('appointments.title')} actions={<Button onClick={() => setCreate({ open: true })}><Plus />{t('appointments.add')}</Button>} />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
          <div className="flex items-center gap-2">
            {view !== 'list' && (
              <>
                <Button variant="outline" size="icon" onClick={() => step(-1)}><PrevI /></Button>
                <Button variant="outline" size="sm" onClick={() => setCursor(new Date())}>{t('common.today')}</Button>
                <Button variant="outline" size="icon" onClick={() => step(1)}><NextI /></Button>
              </>
            )}
            <h2 className="ms-2 font-semibold">{title}</h2>
          </div>
          <div className="flex items-center gap-2">
            <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-auto">
              <option value="">{t('common.status')}: {t('common.all')}</option>
              {['SCHEDULED', 'RESCHEDULED', 'COMPLETED', 'CANCELLED'].map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
            </Select>
            <Segmented value={view} onChange={setView} options={(['month', 'week', 'day', 'list'] as View[]).map((v) => ({ value: v, label: t(`appointments.${v}`) }))} />
          </div>
        </div>

        {loading && !data ? <Spinner /> : view === 'month' ? (
          <div className="grid grid-cols-7">
            {Array.from({ length: 7 }, (_, i) => (
              <div key={i} className="border-b px-2 py-2 text-center text-xs font-medium text-muted-foreground">{format(addDays(range.from, i), 'EEE', { locale })}</div>
            ))}
            {Array.from({ length: Math.round((+range.to - +range.from) / 864e5) }, (_, i) => addDays(range.from, i)).map((d) => {
              const items = byDay(d);
              return (
                <div key={d.toISOString()} onDoubleClick={() => setCreate({ open: true, start: new Date(new Date(d).setHours(10)) })}
                  className={cn('min-h-28 border-b border-e p-1.5', !isSameMonth(d, cursor) && 'bg-muted/40')}>
                  <button onClick={() => { setCursor(d); setView('day'); }}
                    className={cn('mb-1 flex size-6 items-center justify-center rounded-full text-xs', isSameDay(d, new Date()) ? 'bg-primary text-white' : 'hover:bg-muted')}>
                    {format(d, 'd')}
                  </button>
                  <div className="space-y-1">
                    {items.slice(0, 3).map((a) => (
                      <button key={a.id} onClick={() => setSelected(a)} className={cn('block w-full truncate rounded border px-1.5 py-0.5 text-start text-[11px]', chip[a.status])}>
                        <span dir="ltr">{toTimeInput(a.startAt)}</span> {a.patient.fullName}
                      </button>
                    ))}
                    {items.length > 3 && <button onClick={() => { setCursor(d); setView('day'); }} className="text-[11px] text-primary">{t('appointments.more', { n: items.length - 3 })}</button>}
                  </div>
                </div>
              );
            })}
          </div>
        ) : view === 'list' ? (
          !data?.length ? <Empty /> : (
            <Table>
              <thead><tr><th>{t('common.patient')}</th><th>{t('appointments.date')}</th><th>{t('appointments.type')}</th><th>#</th><th>{t('common.status')}</th><th /></tr></thead>
              <tbody>
                {data.map((a) => (
                  <tr key={a.id}>
                    <td><Link href={`/patients/${a.patient.id}`} className="font-medium hover:text-primary">{a.patient.fullName}</Link></td>
                    <td>{fmt(a.startAt, 'EEE d MMM, HH:mm')}</td>
                    <td>{tv('appointments.types', a.sessionType)}</td>
                    <td>{a.sessionNumber}</td>
                    <td><StatusBadge value={a.status} /></td>
                    <td><AppointmentActions appointment={a} onChanged={reload} compact /></td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )
        ) : (
          <div className="overflow-x-auto">
            <div className="flex min-w-[720px]">
              <div className="w-14 shrink-0 border-e">
                <div className="h-10 border-b" />
                {HOURS.map((h) => <div key={h} style={{ height: HOUR_PX }} className="border-b pe-2 pt-0.5 text-end text-[11px] text-muted-foreground" dir="ltr">{`${h}:00`}</div>)}
              </div>
              {days.map((d) => (
                <div key={d.toISOString()} className="relative flex-1 border-e last:border-e-0">
                  <div className={cn('flex h-10 items-center justify-center gap-1 border-b text-sm', isSameDay(d, new Date()) && 'font-semibold text-primary')}>
                    {format(d, view === 'day' ? 'EEEE d MMMM' : 'EEE d', { locale })}
                  </div>
                  {HOURS.map((h) => (
                    <div key={h} style={{ height: HOUR_PX }} className="cursor-pointer border-b hover:bg-muted/40"
                      onClick={() => setCreate({ open: true, start: new Date(new Date(d).setHours(h, 0, 0, 0)) })} />
                  ))}
                  {byDay(d).map((a) => {
                    const s = new Date(a.startAt);
                    const e = new Date(a.endAt);
                    const top = 40 + ((s.getHours() + s.getMinutes() / 60 - HOURS[0]) * HOUR_PX);
                    const height = Math.max(22, ((+e - +s) / 3.6e6) * HOUR_PX - 2);
                    if (top < 40) return null;
                    return (
                      <button key={a.id} onClick={() => setSelected(a)} style={{ top, height }}
                        className={cn('absolute inset-x-1 overflow-hidden rounded-md border px-2 py-1 text-start text-xs shadow-sm', chip[a.status])}>
                        <p className="truncate font-medium">{a.patient.fullName}</p>
                        <p className="truncate opacity-75" dir="ltr">{toTimeInput(s)} – {toTimeInput(e)}</p>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)} title={selected?.patient.fullName ?? ''} className="max-w-xl">
        {selected && (
          <div className="space-y-4">
            <dl className="grid grid-cols-2 gap-4">
              <InfoRow label={t('appointments.date')} value={fmt(selected.startAt, 'PPPP')} />
              <InfoRow label={t('common.time')} value={<span dir="ltr">{toTimeInput(selected.startAt)} – {toTimeInput(selected.endAt)}</span>} />
              <InfoRow label={t('appointments.type')} value={tv('appointments.types', selected.sessionType)} />
              <InfoRow label={t('appointments.number')} value={selected.sessionNumber} />
              <InfoRow label={t('common.status')} value={<StatusBadge value={selected.status} />} />
              <InfoRow label={t('patients.phone')} value={<a href={`tel:${selected.patient.phone}`} dir="ltr">{selected.patient.phone}</a>} />
              <InfoRow label={t('appointments.location')} value={selected.location} />
              <InfoRow label={t('appointments.notes')} value={selected.notes} />
            </dl>
            <div className="border-t pt-4">
              <AppointmentActions appointment={selected} onChanged={() => { setSelected(null); reload(); }} />
            </div>
          </div>
        )}
      </Dialog>
      <AppointmentDialog open={create.open} onOpenChange={(o) => setCreate((c) => ({ ...c, open: o }))} defaults={{ start: create.start }} onSaved={reload} />
    </>
  );
}

export default function AppointmentsPage() {
  return <Suspense><AppointmentsInner /></Suspense>;
}
