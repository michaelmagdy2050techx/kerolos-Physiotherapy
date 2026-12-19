'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { format as dfFormat } from 'date-fns';
import { ar as arLocale, enUS } from 'date-fns/locale';
import en from './en';
import ar from './ar';

export type Lang = 'ar' | 'en';
const dicts = { en, ar };

type Ctx = {
  lang: Lang;
  dir: 'rtl' | 'ltr';
  setLang: (l: Lang) => void;
  t: (key: string, params?: Record<string, string | number | null | undefined>) => string;
  /** Translate a stored value through a dictionary group, falling back to the raw value. */
  tv: (group: string, value: string | null | undefined) => string;
  fmt: (d: Date | string | number, pattern?: string) => string;
  /** Raw dictionary value (arrays/objects). */
  raw: <T = unknown>(key: string) => T;
  locale: typeof enUS;
};

const I18nContext = createContext<Ctx | null>(null);

function lookup(dict: unknown, key: string): unknown {
  return key.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), dict);
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('ar');

  useEffect(() => {
    const saved = localStorage.getItem('lang');
    if (saved === 'en' || saved === 'ar') setLangState(saved);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    localStorage.setItem('lang', l);
    setLangState(l);
  }, []);

  const value = useMemo<Ctx>(() => {
    const dict = dicts[lang];
    const t: Ctx['t'] = (key, params) => {
      let s = lookup(dict, key) ?? lookup(en, key);
      if (typeof s !== 'string') return key;
      if (params) for (const [k, v] of Object.entries(params)) s = (s as string).replaceAll(`{${k}}`, String(v ?? ''));
      return s as string;
    };
    const tv: Ctx['tv'] = (group, v) => {
      if (!v) return '';
      const s = lookup(dict, `${group}.${v}`);
      return typeof s === 'string' ? s : v;
    };
    const locale = lang === 'ar' ? arLocale : enUS;
    const fmt: Ctx['fmt'] = (d, pattern = 'PP') => dfFormat(new Date(d), pattern, { locale });
    const raw = <T,>(key: string) => (lookup(dict, key) ?? lookup(en, key)) as T;
    return { lang, dir: lang === 'ar' ? 'rtl' : 'ltr', setLang, t, tv, fmt, locale, raw };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const c = useContext(I18nContext);
  if (!c) throw new Error('useI18n outside provider');
  return c;
}
