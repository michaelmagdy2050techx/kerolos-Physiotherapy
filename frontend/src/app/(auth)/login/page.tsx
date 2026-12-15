'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { formValues, useSubmit } from '@/lib/hooks';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';
import type { User } from '@/lib/types';

export default function LoginPage() {
  const { t } = useI18n();
  const { signIn } = useAuth();
  const router = useRouter();
  const { run, pending, errors } = useSubmit(async (body: Record<string, unknown>) => {
    const r = await api<{ token: string; user: User }>('/auth/login', { body });
    signIn(r.token, r.user);
    router.replace('/dashboard');
  }, { success: false });

  return (
    <form onSubmit={(e) => { e.preventDefault(); run(formValues(e.currentTarget)); }} className="space-y-4">
      <div className="mb-6">
        <h1 className="text-xl font-semibold">{t('auth.loginTitle')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('auth.loginSubtitle')}</p>
      </div>
      <Field label={t('auth.identifier')} error={errors.identifier}>
        <Input name="identifier" autoComplete="username" required dir="ltr" />
      </Field>
      <Field label={t('auth.password')} error={errors.password}>
        <Input name="password" type="password" autoComplete="current-password" required dir="ltr" />
      </Field>
      <div className="flex justify-end">
        <Link href="/forgot-password" className="text-sm text-primary hover:underline">{t('auth.forgot')}</Link>
      </div>
      <Button className="w-full" loading={pending}>{t('auth.login')}</Button>
      <p className="text-center text-sm text-muted-foreground">
        {t('auth.noAccount')} <Link href="/register" className="font-medium text-primary hover:underline">{t('auth.register')}</Link>
      </p>
      <p className="rounded-lg bg-muted px-3 py-2 text-center text-xs text-muted-foreground" dir="ltr">{t('auth.demo')}</p>
    </form>
  );
}
