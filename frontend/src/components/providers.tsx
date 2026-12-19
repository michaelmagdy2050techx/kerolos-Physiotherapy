'use client';
import { Toaster } from 'sonner';
import { I18nProvider, useI18n } from '@/lib/i18n';
import { AuthProvider } from '@/lib/auth';

function ToasterWithDir() {
  const { dir } = useI18n();
  return <Toaster position={dir === 'rtl' ? 'top-left' : 'top-right'} richColors closeButton dir={dir} />;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <I18nProvider>
      <AuthProvider>
        {children}
        <ToasterWithDir />
      </AuthProvider>
    </I18nProvider>
  );
}
