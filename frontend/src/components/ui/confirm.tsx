'use client';
import { useState } from 'react';
import { Dialog } from './dialog';
import { Button } from './button';
import { useI18n } from '@/lib/i18n';

/** Button that asks for confirmation before running an action. */
export function ConfirmButton({ onConfirm, message, children, variant = 'ghost', size = 'sm', confirmLabel, className, title }: {
  onConfirm: () => Promise<unknown> | void; message?: string; children: React.ReactNode; variant?: 'ghost' | 'outline' | 'destructive'; size?: 'sm' | 'icon' | 'default'; confirmLabel?: string; className?: string; title?: string;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Button type="button" variant={variant} size={size} className={className} onClick={() => setOpen(true)} title={title}>{children}</Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={title ?? t('common.confirmDelete').split('?')[0] + '?'}
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
            <Button
              variant="destructive"
              loading={busy}
              onClick={async () => {
                setBusy(true);
                try { await onConfirm(); setOpen(false); } finally { setBusy(false); }
              }}
            >
              {confirmLabel ?? t('common.delete')}
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted-foreground">{message ?? t('common.confirmDelete')}</p>
      </Dialog>
    </>
  );
}
