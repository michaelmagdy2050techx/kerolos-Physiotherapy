'use client';
import { useI18n } from '@/lib/i18n';
import { PageHeader } from '@/components/ui/misc';
import { PatientForm } from '@/components/patient/patient-form';

export default function NewPatientPage() {
  const { t } = useI18n();
  return (
    <>
      <PageHeader title={t('patients.add')} />
      <PatientForm />
    </>
  );
}
