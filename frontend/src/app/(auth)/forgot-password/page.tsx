'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { formValues, useSubmit } from '@/lib/hooks';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';

export default function ForgotPage() {
  const { t } = useI18n();
  const [sent, setSent] = useState<{ devResetUrl?: string } | null>(null);
  const { run, pending, errors } = useSubmit(async (body: Record<string, unknown>) => {
    setSent(await api<{ devResetUrl?: string }>('/auth/forgot-password', { body }));
  }, { success: false });

  return (
    <div className="space-y-4">
      <div className="mb-6">
        <h1 className="text-xl font-semibold">{t('auth.forgotTitle')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('auth.forgotSubtitle')}</p>
      </div>
      {sent ? (
        <div className="space-y-3 rounded-lg bg-accent p-4 text-sm text-accent-foreground">
          <p>{t('auth.linkSent')}</p>
          {sent.devResetUrl && (
            <p>
              {t('auth.devLink')}{' '}
              <a className="break-all font-medium underline" href={sent.devResetUrl.replace(/^https?:\/\/[^/]+/, '')}>{t('auth.resetTitle')}</a>
            </p>
          )}
        </div>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); run(formValues(e.currentTarget)); }} className="space-y-4">
          <Field label={t('auth.identifier')} error={errors.identifier}><Input name="identifier" required dir="ltr" /></Field>
          <Button className="w-full" loading={pending}>{t('auth.sendLink')}</Button>
        </form>
      )}
      <p className="text-center text-sm"><Link href="/login" className="text-primary hover:underline">{t('auth.backToLogin')}</Link></p>
    </div>
  );
}
