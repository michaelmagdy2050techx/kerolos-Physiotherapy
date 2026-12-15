'use client';
import { useI18n } from '@/lib/i18n';
import type { Patient } from '@/lib/types';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { InfoRow } from '@/components/ui/misc';

export function OverviewTab({ patient: p }: { patient: Patient }) {
  const { t, fmt } = useI18n();
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader title={t('patients.sections.personal')} />
        <CardContent>
          <dl className="grid grid-cols-2 gap-4">
            <InfoRow label={t('patients.id')} value={p.code} />
            <InfoRow label={t('patients.registered')} value={fmt(p.createdAt)} />
            <InfoRow label={t('patients.dob')} value={p.dateOfBirth && fmt(p.dateOfBirth)} />
            <InfoRow label={t('patients.age')} value={p.age != null && t('patients.years', { n: p.age })} />
            <InfoRow label={t('patients.gender')} value={t(`gender.${p.gender}`)} />
            <InfoRow label={t('patients.occupation')} value={p.occupation} />
            <InfoRow label={t('patients.referral')} value={p.doctorReferral} />
            <InfoRow label={t('patients.source')} value={p.referralSource && t(`patients.sources.${p.referralSource}`)} />
          </dl>
        </CardContent>
      </Card>
      <Card>
        <CardHeader title={t('patients.sections.contact')} />
        <CardContent>
          <dl className="grid grid-cols-2 gap-4">
            <InfoRow label={t('patients.phone')} value={<span dir="ltr">{p.phone}</span>} />
            <InfoRow label={t('patients.email')} value={p.email} />
            <InfoRow label={t('patients.country')} value={p.country} />
            <InfoRow label={t('patients.city')} value={p.city} />
            <InfoRow label={t('patients.area')} value={p.area} />
            <InfoRow label={t('patients.address')} value={p.address} />
            <InfoRow
              label={`${t('patients.lat')} / ${t('patients.lng')}`}
              value={p.location ? (
                <a className="text-primary hover:underline" dir="ltr" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${p.location.lat}&mlon=${p.location.lng}#map=16/${p.location.lat}/${p.location.lng}`}>
                  {p.location.lat.toFixed(5)}, {p.location.lng.toFixed(5)}
                </a>
              ) : t('patients.notLocated')}
            />
          </dl>
        </CardContent>
      </Card>
      {p.notes && (
        <Card className="lg:col-span-2">
          <CardHeader title={t('patients.notes')} />
          <CardContent><p className="whitespace-pre-wrap text-sm">{p.notes}</p></CardContent>
        </Card>
      )}
    </div>
  );
}
