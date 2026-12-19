'use client';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { formValues, useSubmit } from '@/lib/hooks';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';

function ResetForm() {
  const { t } = useI18n();
  const token = useSearchParams().get('token') ?? '';
  const [done, setDone] = useState(false);
  const [mismatch, setMismatch] = useState(false);
  const { run, pending, errors } = useSubmit(async (password: string) => {
    await api('/auth/reset-password', { body: { token, password } });
    setDone(true);
  }, { success: false });

  if (done)
    return (
      <div className="space-y-4 text-center">
        <p className="rounded-lg bg-accent p-4 text-sm text-accent-foreground">{t('auth.resetDone')}</p>
        <Button asChild className="w-full"><Link href="/login">{t('auth.login')}</Link></Button>
      </div>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const v = formValues(e.currentTarget);
        setMismatch(v.password !== v.confirm);
        if (v.password === v.confirm) run(String(v.password));
      }}
      className="space-y-4"
    >
      <h1 className="mb-6 text-xl font-semibold">{t('auth.resetTitle')}</h1>
      <Field label={t('auth.newPassword')} error={errors.password}><Input name="password" type="password" minLength={8} required dir="ltr" /></Field>
      <Field label={t('auth.confirmPassword')} error={mismatch ? t('auth.passwordMismatch') : undefined}><Input name="confirm" type="password" required dir="ltr" /></Field>
      <Button className="w-full" loading={pending}>{t('common.save')}</Button>
      <p className="text-center text-sm"><Link href="/login" className="text-primary hover:underline">{t('auth.backToLogin')}</Link></p>
    </form>
  );
}

export default function ResetPage() {
  return <Suspense><ResetForm /></Suspense>;
}
