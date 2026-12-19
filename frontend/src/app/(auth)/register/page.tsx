'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { formValues, useSubmit } from '@/lib/hooks';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';
import type { User } from '@/lib/types';

export default function RegisterPage() {
  const { t, lang } = useI18n();
  const { signIn } = useAuth();
  const router = useRouter();
  const [mismatch, setMismatch] = useState(false);
  const { run, pending, errors } = useSubmit(async (body: Record<string, unknown>) => {
    const r = await api<{ token: string; user: User }>('/auth/register', { body: { ...body, language: lang } });
    signIn(r.token, r.user);
    router.replace('/dashboard');
  }, { success: false });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const v = formValues(e.currentTarget);
        setMismatch(v.password !== v.confirm);
        if (v.password === v.confirm) run(v);
      }}
      className="space-y-4"
    >
      <div className="mb-6">
        <h1 className="text-xl font-semibold">{t('auth.registerTitle')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('auth.registerSubtitle')}</p>
      </div>
      <Field label={t('auth.name')} error={errors.name}><Input name="name" required minLength={2} /></Field>
      <Field label={t('auth.email')} error={errors.email}><Input name="email" type="email" required dir="ltr" autoComplete="email" /></Field>
      <Field label={`${t('auth.phone')} (${t('common.optional')})`} error={errors.phone}><Input name="phone" type="tel" dir="ltr" placeholder="+20…" /></Field>
      <Field label={t('auth.password')} error={errors.password}><Input name="password" type="password" required minLength={8} dir="ltr" autoComplete="new-password" /></Field>
      <Field label={t('auth.confirmPassword')} error={mismatch ? t('auth.passwordMismatch') : undefined}><Input name="confirm" type="password" required dir="ltr" autoComplete="new-password" /></Field>
      <Button className="w-full" loading={pending}>{t('auth.register')}</Button>
      <p className="text-center text-sm text-muted-foreground">
        {t('auth.haveAccount')} <Link href="/login" className="font-medium text-primary hover:underline">{t('auth.login')}</Link>
      </p>
    </form>
  );
}
