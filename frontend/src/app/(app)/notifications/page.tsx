'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, BellRing, CalendarClock, CalendarX, CheckCheck, ClipboardCheck, Info, Settings2, Trash2, UserPlus, Wallet, AlarmClock } from 'lucide-react';
import { api, qs } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useFetch } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import type { Notification, Paged } from '@/lib/types';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Empty, PageHeader, Pagination, Segmented, Spinner } from '@/components/ui/misc';
import Link from 'next/link';

const ICONS: Record<string, React.ElementType> = {
  UPCOMING_APPOINTMENT: CalendarClock, APPOINTMENT_REMINDER: BellRing, NEW_PATIENT: UserPlus, APPOINTMENT_CANCELLED: CalendarX,
  APPOINTMENT_RESCHEDULED: CalendarClock, NEW_TASK: ClipboardCheck, OVERDUE_TASK: AlarmClock, PACKAGE_BALANCE: Wallet, SYSTEM: Info,
};

function useNotificationText() {
  const { t, fmt } = useI18n();
  return (n: Notification) => {
    const d = { ...n.data };
    if (d.startAt) d.startAt = fmt(String(d.startAt), 'EEE d MMM, HH:mm');
    if (d.dueDate) d.dueDate = fmt(String(d.dueDate));
    return t(`notifications.msg.${n.type}`, d);
  };
}

export default function NotificationsPage() {
  const { t, fmt } = useI18n();
  const router = useRouter();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [page, setPage] = useState(1);
  const { data, reload } = useFetch<Paged<Notification> & { unread: number }>(`/notifications${qs({ unread: filter === 'unread' ? 1 : undefined, page, pageSize: 20 })}`);
  const text = useNotificationText();
  const changed = () => { reload(); window.dispatchEvent(new Event('notifications:changed')); };
  const mark = async (n: Notification, read: boolean) => { await api(`/notifications/${n.id}`, { method: 'PATCH', body: { read } }); changed(); };

  return (
    <>
      <PageHeader
        title={t('notifications.title')}
        actions={
          <>
            <Button variant="outline" asChild><Link href="/settings#notifications"><Settings2 />{t('notifications.settings')}</Link></Button>
            <Button variant="secondary" disabled={!data?.unread} onClick={async () => { await api('/notifications/read-all', { method: 'POST' }); changed(); }}><CheckCheck />{t('notifications.markAll')}</Button>
          </>
        }
      />
      <div className="mb-4">
        <Segmented value={filter} onChange={(v) => { setFilter(v); setPage(1); }} options={[
          { value: 'all', label: t('notifications.all') },
          { value: 'unread', label: `${t('notifications.unread')}${data?.unread ? ` (${data.unread})` : ''}` },
        ]} />
      </div>
      <Card>
        {!data ? <Spinner /> : !data.items.length ? <Empty icon={Bell} text={t('notifications.empty')} /> : (
          <>
            <ul className="divide-y">
              {data.items.map((n) => {
                const Icon = ICONS[n.type] ?? Bell;
                return (
                  <li key={n.id} className={cn('flex items-start gap-4 px-5 py-4', !n.read && 'bg-accent/40')}>
                    <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-full', n.read ? 'bg-muted text-muted-foreground' : 'bg-primary/10 text-primary')}><Icon className="size-4" /></span>
                    <button className="min-w-0 flex-1 text-start" onClick={async () => { if (!n.read) await mark(n, true); if (n.link) router.push(n.link); }}>
                      <p className={cn('text-sm', !n.read && 'font-medium')}>{text(n)}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{t(`notifications.types.${n.type}`)} · {fmt(n.createdAt, 'PPp')}</p>
                    </button>
                    {!n.read && <span className="mt-2 size-2 rounded-full bg-primary" />}
                    <Button size="sm" variant="ghost" onClick={() => mark(n, !n.read)} title={n.read ? t('notifications.markUnread') : t('notifications.markRead')}><CheckCheck /></Button>
                    <Button size="sm" variant="ghost" onClick={async () => { await api(`/notifications/${n.id}`, { method: 'DELETE' }); changed(); }}><Trash2 /></Button>
                  </li>
                );
              })}
            </ul>
            <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
          </>
        )}
      </Card>
    </>
  );
}
