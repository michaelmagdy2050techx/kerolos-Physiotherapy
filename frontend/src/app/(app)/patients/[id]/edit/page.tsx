'use client';
import { use } from 'react';
import { useI18n } from '@/lib/i18n';
import { useFetch } from '@/lib/hooks';
import type { Patient } from '@/lib/types';
import { PageHeader, Spinner } from '@/components/ui/misc';
import { PatientForm } from '@/components/patient/patient-form';

export default function EditPatientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t } = useI18n();
  const { data } = useFetch<Patient>(`/patients/${id}`);
  return (
    <>
      <PageHeader title={t('patients.edit')} description={data?.fullName} />
      {data ? <PatientForm patient={data} /> : <Spinner />}
    </>
  );
}
