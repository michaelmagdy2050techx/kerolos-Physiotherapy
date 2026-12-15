'use client';
import { Languages } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { Button } from './ui/button';

export function LangSwitch({ className }: { className?: string }) {
  const { lang, setLang } = useI18n();
  const { user, setUser } = useAuth();
  const next = lang === 'ar' ? 'en' : 'ar';
  return (
    <Button
      variant="ghost"
      size="sm"
      className={className}
      onClick={async () => {
        setLang(next);
        if (user) setUser(await api('/auth/me', { method: 'PATCH', body: { language: next } }));
      }}
    >
      <Languages />
      {next === 'en' ? 'English' : 'العربية'}
    </Button>
  );
}
