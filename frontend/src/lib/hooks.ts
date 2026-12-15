'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { api, ApiError } from './api';
import { useI18n } from './i18n';

/** Minimal data loader: GET `path` (null = skip), with reload and local mutation. */
export function useFetch<T>(path: string | null) {
  const [data, setData] = useState<T | undefined>();
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(!!path);
  const seq = useRef(0);

  const reload = useCallback(async () => {
    if (!path) return;
    const id = ++seq.current;
    setLoading(true);
    try {
      const d = await api<T>(path);
      if (id === seq.current) {
        setData(d);
        setError(null);
      }
    } catch (e) {
      if (id === seq.current) setError(e as ApiError);
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, setData, error, loading, reload };
}

/** Wrap a mutation: tracks pending state, field errors, and shows toasts. */
export function useSubmit<A extends unknown[], R>(fn: (...args: A) => Promise<R>, opts: { success?: string | false } = {}) {
  const { t } = useI18n();
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const run = useCallback(
    async (...args: A): Promise<R | undefined> => {
      setPending(true);
      setErrors({});
      try {
        const r = await fn(...args);
        if (opts.success !== false) toast.success(opts.success ?? t('common.saved'));
        return r;
      } catch (e) {
        const err = e as ApiError;
        if (err.fields) setErrors(err.fields);
        const clash = (err.details as { with?: string } | undefined)?.with;
        toast.error(clash ? t('appointments.overlap', { name: clash }) : err.message || t('common.error'));
        return undefined;
      } finally {
        setPending(false);
      }
    },
    [fn, opts.success, t],
  );
  return { run, pending, errors, setErrors };
}

/** Read a <form> into a plain object (strings only; checkboxes → booleans). */
export function formValues(form: HTMLFormElement) {
  const out: Record<string, unknown> = {};
  const fd = new FormData(form);
  for (const [k, v] of fd.entries()) out[k] = typeof v === 'string' ? v : v;
  form.querySelectorAll<HTMLInputElement>('input[type=checkbox][name]').forEach((c) => {
    if (!c.dataset.multi) out[c.name] = c.checked;
  });
  return out;
}
