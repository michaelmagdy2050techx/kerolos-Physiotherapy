'use client';
import { useState } from 'react';
import { MapPin, Plus, Search, Star, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { formValues, useFetch, useSubmit } from '@/lib/hooks';
import type { DoctorLocation, User } from '@/lib/types';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/misc';
import { Badge } from '@/components/ui/badge';
import { ConfirmButton } from '@/components/ui/confirm';
import { Map } from '@/components/map';

const TYPES = ['UPCOMING_APPOINTMENT', 'APPOINTMENT_REMINDER', 'NEW_PATIENT', 'APPOINTMENT_CANCELLED', 'APPOINTMENT_RESCHEDULED', 'NEW_TASK', 'OVERDUE_TASK', 'PACKAGE_BALANCE', 'SYSTEM'];

export default function SettingsPage() {
  const { t, setLang } = useI18n();
  const { user, setUser } = useAuth();
  const profile = useSubmit(async (v: Record<string, unknown>) => {
    const u = await api<User>('/auth/me', { method: 'PATCH', body: v });
    setUser(u);
    setLang(u.language);
  });
  const pw = useSubmit((v: Record<string, unknown>) => api('/auth/change-password', { body: v }));
  const prefs = user?.notificationPrefs ?? {};
  const togglePref = async (type: string, on: boolean) => {
    setUser(await api<User>('/auth/me', { method: 'PATCH', body: { notificationPrefs: { ...prefs, [type]: on } } }));
    toast.success(t('common.saved'));
  };
  if (!user) return null;

  return (
    <>
      <PageHeader title={t('settings.title')} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title={t('settings.profile')} />
          <CardContent>
            <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); profile.run(formValues(e.currentTarget)); }}>
              <Field label={t('auth.name')} error={profile.errors.name}><Input name="name" defaultValue={user.name} required /></Field>
              <Field label={t('auth.email')} error={profile.errors.email}><Input name="email" type="email" dir="ltr" defaultValue={user.email} required /></Field>
              <Field label={t('auth.phone')} error={profile.errors.phone}><Input name="phone" type="tel" dir="ltr" defaultValue={user.phone ?? ''} /></Field>
              <Field label={t('common.language')}>
                <Select name="language" defaultValue={user.language}><option value="ar">العربية</option><option value="en">English</option></Select>
              </Field>
              <div><Button loading={profile.pending}>{t('common.save')}</Button></div>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader title={t('settings.password')} />
          <CardContent>
            <form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); const f = e.currentTarget; if (await pw.run(formValues(f)) !== undefined) f.reset(); }}>
              <Field label={t('settings.currentPassword')} error={pw.errors.currentPassword}><Input name="currentPassword" type="password" dir="ltr" required /></Field>
              <Field label={t('settings.newPassword')} error={pw.errors.newPassword}><Input name="newPassword" type="password" dir="ltr" minLength={8} required /></Field>
              <div><Button loading={pw.pending}>{t('common.save')}</Button></div>
            </form>
          </CardContent>
        </Card>
        <Locations />
        <Card id="notifications">
          <CardHeader title={t('notifications.settings')} />
          <CardContent className="divide-y">
            {TYPES.map((type) => (
              <label key={type} className="flex cursor-pointer items-center justify-between py-2.5 text-sm">
                {t(`notifications.types.${type}`)}
                <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={prefs[type] !== false} onChange={(e) => togglePref(type, e.target.checked)} />
              </label>
            ))}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function Locations() {
  const { t } = useI18n();
  const { data, reload } = useFetch<DoctorLocation[]>('/route-planner/locations');
  const [form, setForm] = useState({ label: '', address: '', lat: '', lng: '' });
  const [adding, setAdding] = useState(false);
  const save = useSubmit(() => api('/route-planner/locations', { body: { ...form, lat: form.lat || null, lng: form.lng || null } }));
  const locate = async () => {
    const r = await api<{ found: boolean; lat?: number; lng?: number }>(`/route-planner/geocode?q=${encodeURIComponent(form.address)}`);
    if (r.found) setForm((f) => ({ ...f, lat: String(r.lat), lng: String(r.lng) }));
    else toast.error(t('settings.notFound'));
  };

  return (
    <Card className="lg:col-span-2">
      <CardHeader title={t('settings.locations')} description={t('settings.locationsHint')}
        action={!adding && <Button size="sm" onClick={() => setAdding(true)}><Plus />{t('settings.addLocation')}</Button>} />
      <CardContent className="space-y-4">
        <ul className="divide-y rounded-lg border">
          {data?.map((l) => (
            <li key={l.id} className="flex items-center gap-3 px-4 py-3 text-sm">
              <MapPin className="size-4 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{l.label} {l.isDefault && <Badge tone="teal" className="ms-1">{t('settings.default')}</Badge>}</p>
                <p className="truncate text-xs text-muted-foreground">{l.address} <span dir="ltr">({l.lat.toFixed(4)}, {l.lng.toFixed(4)})</span></p>
              </div>
              {!l.isDefault && (
                <Button size="sm" variant="ghost" onClick={async () => { await api(`/route-planner/locations/${l.id}`, { method: 'PUT', body: { ...l, isDefault: true } }); reload(); }}><Star />{t('settings.makeDefault')}</Button>
              )}
              <ConfirmButton onConfirm={async () => { await api(`/route-planner/locations/${l.id}`, { method: 'DELETE' }); reload(); }}><Trash2 className="text-destructive" /></ConfirmButton>
            </li>
          ))}
          {!data?.length && <li className="px-4 py-3 text-sm text-muted-foreground">{t('common.noData')}</li>}
        </ul>
        {adding && (
          <div className="grid gap-4 rounded-lg border bg-muted/30 p-4 lg:grid-cols-2">
            <div className="grid content-start gap-3">
              <Field label={t('settings.label')} error={save.errors.label}><Input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="Clinic / Home" /></Field>
              <Field label={t('settings.address')}>
                <div className="flex gap-2">
                  <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                  <Button type="button" variant="outline" onClick={locate} disabled={!form.address}><Search />{t('settings.locate')}</Button>
                </div>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t('patients.lat')}><Input dir="ltr" type="number" step="any" value={form.lat} onChange={(e) => setForm({ ...form, lat: e.target.value })} /></Field>
                <Field label={t('patients.lng')}><Input dir="ltr" type="number" step="any" value={form.lng} onChange={(e) => setForm({ ...form, lng: e.target.value })} /></Field>
              </div>
              <div className="flex gap-2">
                <Button loading={save.pending} disabled={!form.label} onClick={async () => { if (await save.run() !== undefined) { setAdding(false); setForm({ label: '', address: '', lat: '', lng: '' }); reload(); } }}>{t('common.save')}</Button>
                <Button variant="outline" onClick={() => setAdding(false)}>{t('common.cancel')}</Button>
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs text-muted-foreground">{t('settings.pickOnMap')}</p>
              <Map className="h-72" points={form.lat && form.lng ? [{ lat: +form.lat, lng: +form.lng, seq: '⌂', tone: 'start' }] : (data ?? []).map((l) => ({ lat: l.lat, lng: l.lng, seq: '⌂', tone: 'start' as const }))}
                onPick={(lat, lng) => setForm((f) => ({ ...f, lat: String(lat), lng: String(lng) }))} />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
