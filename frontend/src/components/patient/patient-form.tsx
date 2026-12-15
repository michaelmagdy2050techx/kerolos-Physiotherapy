'use client';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { formValues, useSubmit } from '@/lib/hooks';
import { toDateInput } from '@/lib/utils';
import type { Patient } from '@/lib/types';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/input';

const SOURCES = ['Facebook', 'Instagram', 'Google', 'Friend', 'Doctor', 'Other'];

export function PatientForm({ patient }: { patient?: Patient }) {
  const { t } = useI18n();
  const router = useRouter();
  const { run, pending, errors } = useSubmit((body: Record<string, unknown>) =>
    patient ? api<Patient>(`/patients/${patient.id}`, { method: 'PUT', body }) : api<Patient>('/patients', { body }));

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const p = await run(formValues(e.currentTarget));
        if (p) router.push(`/patients/${p.id}`);
      }}
      className="space-y-6"
    >
      <Card>
        <CardHeader title={t('patients.sections.personal')} />
        <CardContent className="grid gap-4 md:grid-cols-3">
          <Field label={t('patients.fullName')} error={errors.fullName} className="md:col-span-2"><Input name="fullName" defaultValue={patient?.fullName} required /></Field>
          <Field label={t('patients.gender')} error={errors.gender}>
            <Select name="gender" defaultValue={patient?.gender ?? ''} required>
              <option value="" disabled>—</option>
              <option value="MALE">{t('gender.MALE')}</option>
              <option value="FEMALE">{t('gender.FEMALE')}</option>
            </Select>
          </Field>
          <Field label={t('patients.dob')} error={errors.dateOfBirth}><Input type="date" name="dateOfBirth" defaultValue={toDateInput(patient?.dateOfBirth)} max={toDateInput(new Date())} /></Field>
          <Field label={t('patients.occupation')}><Input name="occupation" defaultValue={patient?.occupation ?? ''} /></Field>
        </CardContent>
      </Card>
      <Card>
        <CardHeader title={t('patients.sections.contact')} />
        <CardContent className="grid gap-4 md:grid-cols-3">
          <Field label={t('patients.phone')} error={errors.phone}><Input name="phone" type="tel" dir="ltr" defaultValue={patient?.phone} required /></Field>
          <Field label={t('patients.email')} error={errors.email}><Input name="email" type="email" dir="ltr" defaultValue={patient?.email ?? ''} /></Field>
          <Field label={t('patients.country')}><Input name="country" defaultValue={patient?.country ?? 'Egypt'} /></Field>
          <Field label={t('patients.city')}><Input name="city" defaultValue={patient?.city ?? ''} /></Field>
          <Field label={t('patients.area')}><Input name="area" defaultValue={patient?.area ?? ''} /></Field>
          <Field label={t('patients.address')} className="md:col-span-3"><Textarea name="address" rows={2} defaultValue={patient?.address ?? ''} /></Field>
          <Field label={t('patients.lat')} error={errors.lat} hint={t('patients.locationHint')}>
            <Input name="lat" type="number" step="any" dir="ltr" defaultValue={patient?.location?.lat ?? ''} />
          </Field>
          <Field label={t('patients.lng')} error={errors.lng}><Input name="lng" type="number" step="any" dir="ltr" defaultValue={patient?.location?.lng ?? ''} /></Field>
        </CardContent>
      </Card>
      <Card>
        <CardHeader title={t('patients.sections.other')} />
        <CardContent className="grid gap-4 md:grid-cols-2">
          <Field label={t('patients.referral')}><Input name="doctorReferral" defaultValue={patient?.doctorReferral ?? ''} /></Field>
          <Field label={t('patients.source')}>
            <Select name="referralSource" defaultValue={patient?.referralSource ?? ''}>
              <option value="">—</option>
              {SOURCES.map((s) => <option key={s} value={s}>{t(`patients.sources.${s}`)}</option>)}
            </Select>
          </Field>
          <Field label={t('patients.notes')} className="md:col-span-2"><Textarea name="notes" defaultValue={patient?.notes ?? ''} /></Field>
        </CardContent>
      </Card>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>{t('common.cancel')}</Button>
        <Button loading={pending}>{t('common.save')}</Button>
      </div>
    </form>
  );
}
