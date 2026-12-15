'use client';
import Link from 'next/link';
import { Suspense, use, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Camera, CalendarPlus, Pencil, Phone, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useFetch } from '@/lib/hooks';
import type { Patient } from '@/lib/types';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, Spinner, Tabs } from '@/components/ui/misc';
import { ConfirmButton } from '@/components/ui/confirm';
import { PainDot } from '@/components/shared';
import { AppointmentDialog } from '@/components/forms';
import { OverviewTab } from '@/components/patient/overview-tab';
import { MedicalTab } from '@/components/patient/medical-tab';
import { DiagnosisTab } from '@/components/patient/diagnosis-tab';
import { FilesTab } from '@/components/patient/files-tab';
import { PlansTab } from '@/components/patient/plans-tab';
import { BillingTab } from '@/components/patient/billing-tab';
import { SessionsTab, AppointmentsTab } from '@/components/patient/history-tabs';
import { BodyMap } from '@/components/body-map/body-map';

const TABS = ['overview', 'medical', 'diagnosis', 'body', 'files', 'plans', 'billing', 'sessions', 'appointments'] as const;
type Tab = (typeof TABS)[number];

function PatientProfile({ id }: { id: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const sp = useSearchParams();
  const [tab, setTab] = useState<Tab>((TABS as readonly string[]).includes(sp.get('tab') ?? '') ? (sp.get('tab') as Tab) : 'overview');
  const { data: p, setData, reload } = useFetch<Patient>(`/patients/${id}`);
  const [apptOpen, setApptOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!p) return <Spinner />;

  const uploadPhoto = async (file: File) => {
    const form = new FormData();
    form.append('file', file);
    try {
      const r = await api<{ photoUrl: string }>(`/patients/${id}/photo`, { form });
      setData({ ...p, photoUrl: r.photoUrl });
      toast.success(t('common.saved'));
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const changeTab = (v: Tab) => {
    setTab(v);
    router.replace(`/patients/${id}?tab=${v}`, { scroll: false });
  };

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <div className="flex flex-wrap items-center gap-5">
          <div className="relative">
            <Avatar name={p.fullName} src={p.photoUrl} className="size-20 text-xl" />
            <button onClick={() => fileRef.current?.click()} title={t('patients.changePhoto')}
              className="absolute -bottom-1 end-0 rounded-full border bg-card p-1.5 shadow-sm hover:bg-muted">
              <Camera className="size-3.5" />
            </button>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => e.target.files?.[0] && uploadPhoto(e.target.files[0])} />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-semibold">{p.fullName}</h1>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span className="font-mono">{p.code}</span>
              <span>{t(`gender.${p.gender}`)}{p.age != null && ` · ${t('patients.years', { n: p.age })}`}</span>
              <a href={`tel:${p.phone}`} className="flex items-center gap-1 hover:text-primary" dir="ltr"><Phone className="size-3" />{p.phone}</a>
              <span className="flex items-center gap-1">{t('patients.latestPain')}: <PainDot level={p.latestPain} /></span>
              <span>{t('patients.sessionsDone')}: {p.sessionStats?.COMPLETED ?? 0}</span>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setApptOpen(true)}><CalendarPlus />{t('appointments.add')}</Button>
            <Button variant="outline" asChild><Link href={`/patients/${id}/edit`}><Pencil />{t('common.edit')}</Link></Button>
            <ConfirmButton variant="outline" size="icon" message={t('patients.deleteConfirm')}
              onConfirm={async () => { await api(`/patients/${id}`, { method: 'DELETE' }); toast.success(t('common.deleted')); router.replace('/patients'); }}>
              <Trash2 className="text-destructive" />
            </ConfirmButton>
          </div>
        </div>
      </Card>

      <Tabs tabs={TABS.map((v) => ({ value: v, label: t(`patients.tabs.${v}`) }))} value={tab} onChange={changeTab} />

      {tab === 'overview' && <OverviewTab patient={p} />}
      {tab === 'medical' && <MedicalTab patientId={id} onPainChange={reload} />}
      {tab === 'diagnosis' && <DiagnosisTab patientId={id} />}
      {tab === 'body' && <BodyMap patientId={id} />}
      {tab === 'files' && <FilesTab patientId={id} />}
      {tab === 'plans' && <PlansTab patientId={id} />}
      {tab === 'billing' && <BillingTab patientId={id} />}
      {tab === 'sessions' && <SessionsTab patientId={id} />}
      {tab === 'appointments' && <AppointmentsTab patientId={id} />}

      <AppointmentDialog open={apptOpen} onOpenChange={setApptOpen} defaults={{ patientId: id }} onSaved={() => tab === 'appointments' && changeTab('appointments')} />
    </div>
  );
}

export default function PatientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <Suspense><PatientProfile id={id} /></Suspense>;
}
