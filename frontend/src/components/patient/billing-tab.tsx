'use client';
import { useState } from 'react';
import { Pencil, Plus, Trash2, Wallet } from 'lucide-react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { formValues, useFetch, useSubmit } from '@/lib/hooks';
import { money, toDateInput } from '@/lib/utils';
import type { Package } from '@/lib/types';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/input';
import { Empty, InfoRow, Spinner } from '@/components/ui/misc';
import { ConfirmButton } from '@/components/ui/confirm';
import { StatusBadge } from '@/components/shared';
import { PackageDialog } from '@/components/forms';

export function BillingTab({ patientId }: { patientId: string }) {
  const { t, lang, fmt } = useI18n();
  const { data, reload } = useFetch<Package[]>(`/packages?patientId=${patientId}`);
  const [editing, setEditing] = useState<Package | null>(null);
  const [open, setOpen] = useState(false);
  const [payFor, setPayFor] = useState<Package | null>(null);
  const cur = t('billing.currency');
  const m = (n: number) => `${money(n, lang)} ${cur}`;

  const pay = useSubmit((v: Record<string, unknown>) => api(`/packages/${payFor!.id}/payments`, { body: v }));
  const totals = data?.reduce((a, p) => ({ price: a.price + p.price, paid: a.paid + p.paid, remaining: a.remaining + p.remainingBalance }), { price: 0, paid: 0, remaining: 0 });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {totals && (
          <div className="flex gap-6 text-sm">
            <span>{t('common.total')}: <b>{m(totals.price)}</b></span>
            <span className="text-emerald-700">{t('billing.paid')}: <b>{m(totals.paid)}</b></span>
            <span className="text-rose-700">{t('billing.remaining')}: <b>{m(totals.remaining)}</b></span>
          </div>
        )}
        <Button onClick={() => { setEditing(null); setOpen(true); }}><Plus />{t('billing.add')}</Button>
      </div>
      {!data ? <Spinner /> : !data.length ? <Empty /> : data.map((p) => (
        <Card key={p.id}>
          <CardContent className="space-y-4 pt-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs text-muted-foreground">{t(`billing.${p.kind}`)}</p>
                <p className="font-semibold">{p.kind === 'SINGLE' ? t('billing.SINGLE') : p.name}</p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge value={p.paymentStatus} />
                <StatusBadge value={p.status} />
                <Button size="sm" variant="secondary" onClick={() => setPayFor(p)} disabled={p.remainingBalance <= 0}><Wallet />{t('billing.addPayment')}</Button>
                <Button size="sm" variant="ghost" onClick={() => { setEditing(p); setOpen(true); }}><Pencil /></Button>
                <ConfirmButton onConfirm={async () => { await api(`/packages/${p.id}`, { method: 'DELETE' }); reload(); }}><Trash2 className="text-destructive" /></ConfirmButton>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <InfoRow label={p.kind === 'SINGLE' ? t('billing.sessionPrice') : t('billing.price')} value={m(p.price)} />
              <InfoRow label={p.kind === 'SINGLE' ? t('billing.paymentAmount') : t('billing.deposit')} value={m(p.paid)} />
              <InfoRow label={t('billing.remaining')} value={<span className={p.remainingBalance > 0 ? 'font-semibold text-rose-700' : ''}>{m(p.remainingBalance)}</span>} />
              <InfoRow label={t('billing.start')} value={fmt(p.startDate)} />
              {p.kind === 'PACKAGE' && (
                <>
                  <InfoRow label={t('billing.totalSessions')} value={p.totalSessions} />
                  <InfoRow label={t('billing.completedSessions')} value={p.completedSessions} />
                  <InfoRow label={t('billing.remainingSessions')} value={p.remainingSessions} />
                </>
              )}
            </dl>
            {!!p.payments.length && (
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="mb-2 text-xs font-medium text-muted-foreground">{t('billing.payments')}</p>
                <ul className="space-y-1 text-sm">
                  {p.payments.map((x) => (
                    <li key={x.id} className="flex items-center justify-between">
                      <span>{fmt(x.paidAt)} · {x.method ? t(`billing.methods.${x.method}`) : '—'}{x.notes && ` · ${x.notes}`}</span>
                      <span className="flex items-center gap-1 font-medium">
                        {m(x.amount)}
                        <ConfirmButton onConfirm={async () => { await api(`/packages/${p.id}/payments/${x.id}`, { method: 'DELETE' }); reload(); }}><Trash2 className="size-3 text-destructive" /></ConfirmButton>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      ))}
      <PackageDialog open={open} onOpenChange={setOpen} pkg={editing} patientId={patientId} onSaved={reload} />
      <Dialog open={!!payFor} onOpenChange={(o) => !o && setPayFor(null)} title={t('billing.addPayment')}
        description={payFor ? `${t('billing.remaining')}: ${m(payFor.remainingBalance)}` : undefined}
        footer={<><Button variant="outline" onClick={() => setPayFor(null)}>{t('common.cancel')}</Button><Button form="pay-form" loading={pay.pending}>{t('common.save')}</Button></>}>
        <form id="pay-form" key={payFor?.id} className="grid grid-cols-2 gap-4"
          onSubmit={async (e) => { e.preventDefault(); if (await pay.run(formValues(e.currentTarget)) !== undefined) { setPayFor(null); reload(); } }}>
          <Field label={t('billing.amount')} error={pay.errors.amount}><Input type="number" name="amount" step="0.01" min={0.01} max={payFor?.remainingBalance} defaultValue={payFor?.remainingBalance} required /></Field>
          <Field label={t('billing.method')}>
            <Select name="method">{['Cash', 'Card', 'Transfer', 'Wallet'].map((x) => <option key={x} value={x}>{t(`billing.methods.${x}`)}</option>)}</Select>
          </Field>
          <Field label={t('common.date')}><Input type="date" name="paidAt" defaultValue={toDateInput(new Date())} /></Field>
          <Field label={t('common.notes')}><Input name="notes" /></Field>
        </form>
      </Dialog>
    </div>
  );
}
