'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, Clock, Info, MapPin, Navigation, Route, RotateCcw, Sparkles } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useFetch } from '@/lib/hooks';
import { cn, combineDateTime, dayRange, toDateInput, toTimeInput } from '@/lib/utils';
import type { DoctorLocation } from '@/lib/types';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/input';
import { Empty, PageHeader } from '@/components/ui/misc';
import { Badge } from '@/components/ui/badge';
import { Map } from '@/components/map';

type Stop = {
  seq: number; appointmentId: string; patient: { id: string; fullName: string; phone: string; address: string }; lat: number; lng: number;
  scheduledAt: string; endAt: string; eta: string; serviceStart: string; lateMinutes: number; waitMinutes: number; legDistanceKm: number; legDurationMin: number;
};
type Plan = {
  provider: string; approximate: boolean; manual: boolean; start: { lat: number; lng: number; label?: string }; stops: Stop[];
  totals: { distanceKm: number; travelMin: number; lateStops: number; finishAt: string; savedKmVsTimeOrder: number };
  geometry: [number, number][]; unlocated: { appointmentId: string; patientId: string; patientName: string; startAt: string }[];
};

export default function RoutePlannerPage() {
  const { t, tv } = useI18n();
  const { data: locations } = useFetch<DoctorLocation[]>('/route-planner/locations');
  const [date, setDate] = useState(toDateInput(new Date()));
  const [startId, setStartId] = useState('');
  const [startTime, setStartTime] = useState('08:30');
  const [flex, setFlex] = useState(30);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [order, setOrder] = useState<Stop[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (locations?.length && !startId) setStartId(locations.find((l) => l.isDefault)?.id ?? locations[0].id);
  }, [locations, startId]);

  const run = async (manualOrder?: string[]) => {
    setBusy(true);
    setError('');
    try {
      const { from, to } = dayRange(new Date(`${date}T00:00`));
      const p = await api<Plan>('/route-planner/plan', {
        body: { from, to, startLocationId: startId || undefined, startTime: combineDateTime(date, startTime), flexMinutes: flex, order: manualOrder },
      });
      setPlan(p);
      setOrder(p.stops);
    } catch (e) {
      setError((e as ApiError).message);
      setPlan(null);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (locations?.length) run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locations]);

  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= order.length) return;
    const next = [...order];
    [next[i], next[j]] = [next[j], next[i]];
    setOrder(next);
  };
  const changed = plan && order.map((s) => s.appointmentId).join() !== plan.stops.map((s) => s.appointmentId).join();

  return (
    <>
      <PageHeader title={t('routes.title')} description={t('routes.subtitle')} />
      {locations && !locations.length ? (
        <Card><CardContent className="pt-5"><Empty icon={MapPin} text={t('routes.noStart')} action={<Button asChild><Link href="/settings">{t('nav.settings')}</Link></Button>} /></CardContent></Card>
      ) : (
        <div className="space-y-6">
          <Card>
            <CardContent className="flex flex-wrap items-end gap-4 pt-5">
              <Field label={t('routes.date')}><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
              <Field label={t('routes.start')}>
                <Select value={startId} onChange={(e) => setStartId(e.target.value)} className="min-w-44">
                  {locations?.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
                </Select>
              </Field>
              <Field label={t('routes.startTime')}><Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} /></Field>
              <Field label={t('routes.flex')}><Input type="number" min={0} max={240} step={5} value={flex} onChange={(e) => setFlex(Number(e.target.value))} className="w-28" /></Field>
              <Button onClick={() => run()} loading={busy}><Sparkles />{t('routes.optimize')}</Button>
            </CardContent>
          </Card>

          {error && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
          {plan?.approximate && (
            <p className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"><AlertTriangle className="size-4 shrink-0" />{t('routes.approximate')}</p>
          )}

          {plan && (
            <div className="grid gap-6 xl:grid-cols-[420px_1fr]">
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <Stat label={t('routes.distance')} value={`${plan.totals.distanceKm} ${t('common.km')}`} />
                  <Stat label={t('routes.travel')} value={`${plan.totals.travelMin} ${t('common.minutes')}`} />
                  <Stat label={t('routes.finish')} value={<span dir="ltr">{toTimeInput(plan.totals.finishAt)}</span>} />
                  <Stat label={t('routes.lateStops')} value={plan.totals.lateStops} warn={plan.totals.lateStops > 0} />
                </div>
                {plan.totals.savedKmVsTimeOrder > 0.1 && !plan.manual && (
                  <p className="flex items-center gap-2 text-sm text-emerald-700"><Info className="size-4" />{t('routes.saved', { n: plan.totals.savedKmVsTimeOrder })}</p>
                )}
                <Card>
                  <CardHeader title={`${t('routes.stops')} (${order.length})`} description={<>{t('routes.provider', { name: tv('routes.providers', plan.provider) })}{plan.manual && <Badge tone="amber" className="ms-2">{t('routes.manual')}</Badge>}</>} />
                  <CardContent className="space-y-2">
                    {!order.length && <Empty text={t('routes.noVisits')} />}
                    <div className="flex items-center gap-3 rounded-lg bg-muted/60 p-2.5 text-sm">
                      <span className="flex size-7 items-center justify-center rounded-full bg-slate-900 text-white"><Navigation className="size-3.5" /></span>
                      <span className="font-medium">{plan.start.label}</span>
                      <span className="ms-auto text-muted-foreground" dir="ltr">{startTime}</span>
                    </div>
                    {order.map((s, i) => {
                      const fresh = !changed;
                      return (
                        <div key={s.appointmentId} className={cn('rounded-lg border p-3', fresh && s.lateMinutes > 0 && 'border-rose-200 bg-rose-50/50')}>
                          {fresh && <p className="mb-2 text-xs text-muted-foreground">↓ {t('routes.leg', { km: s.legDistanceKm, min: s.legDurationMin })}</p>}
                          <div className="flex items-start gap-3">
                            <span className={cn('flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white', fresh && s.lateMinutes > 0 ? 'bg-rose-600' : 'bg-primary')}>{i + 1}</span>
                            <div className="min-w-0 flex-1">
                              <Link href={`/patients/${s.patient.id}`} className="font-medium hover:text-primary">{s.patient.fullName}</Link>
                              <p className="truncate text-xs text-muted-foreground">{s.patient.address}</p>
                              <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                                <span className="flex items-center gap-1"><Clock className="size-3" />{t('routes.scheduled')}: <b dir="ltr">{toTimeInput(s.scheduledAt)}</b></span>
                                {fresh && <span>{t('routes.eta')}: <b dir="ltr">{toTimeInput(s.eta)}</b></span>}
                                {fresh && <ArrivalBadge stop={s} />}
                              </div>
                            </div>
                            <div className="flex flex-col">
                              <Button size="icon" variant="ghost" className="size-7" title={t('routes.moveUp')} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
                              <Button size="icon" variant="ghost" className="size-7" title={t('routes.moveDown')} disabled={i === order.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    {(changed || plan.manual) && (
                      <div className="flex gap-2 pt-2">
                        {changed && <Button className="flex-1" loading={busy} onClick={() => run(order.map((s) => s.appointmentId))}><Route />{t('routes.recalc')}</Button>}
                        <Button variant="outline" onClick={() => run()}><RotateCcw />{t('routes.reset')}</Button>
                      </div>
                    )}
                    {!!plan.unlocated.length && (
                      <div className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                        <p className="mb-1 font-medium">{t('routes.unlocated')}</p>
                        {plan.unlocated.map((u) => <Link key={u.appointmentId} href={`/patients/${u.patientId}/edit`} className="block underline">{u.patientName} · {toTimeInput(u.startAt)}</Link>)}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
              <Card className="h-fit overflow-hidden p-2 xl:sticky xl:top-20">
                <Map
                  className="h-[640px]"
                  line={changed ? undefined : plan.geometry}
                  points={[
                    { ...plan.start, seq: '⌂', tone: 'start', label: plan.start.label },
                    ...order.map((s, i) => ({ lat: s.lat, lng: s.lng, seq: i + 1, tone: (!changed && s.lateMinutes > 0 ? 'late' : 'stop') as 'late' | 'stop', label: `${i + 1}. ${s.patient.fullName} (${toTimeInput(s.scheduledAt)})` })),
                  ]}
                />
              </Card>
            </div>
          )}
        </div>
      )}
    </>
  );
}

function Stat({ label, value, warn }: { label: string; value: React.ReactNode; warn?: boolean }) {
  return (
    <Card className="p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn('mt-1 text-xl font-semibold', warn && 'text-rose-600')}>{value}</p>
    </Card>
  );
}

/** Late beyond the flexibility window = red; later than the booked time but within it = amber. */
function ArrivalBadge({ stop: s }: { stop: Stop }) {
  const { t } = useI18n();
  const delay = Math.round((+new Date(s.serviceStart) - +new Date(s.scheduledAt)) / 60000);
  if (s.lateMinutes > 0) return <Badge tone="red">{t('routes.late', { n: delay })}</Badge>;
  if (delay > 0) return <Badge tone="amber">{t('routes.late', { n: delay })}</Badge>;
  if (s.waitMinutes > 0) return <Badge tone="gray">{t('routes.wait', { n: s.waitMinutes })}</Badge>;
  return <Badge tone="green">{t('routes.onTime')}</Badge>;
}
