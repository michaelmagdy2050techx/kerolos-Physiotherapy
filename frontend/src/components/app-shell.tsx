'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Activity, Bell, CalendarDays, ClipboardList, Dumbbell, LayoutDashboard, ListChecks, LogOut, Map, Menu, Settings, Users, X,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { LangSwitch } from './lang-switch';
import { Avatar, Spinner } from './ui/misc';

const NAV = [
  { href: '/dashboard', key: 'dashboard', icon: LayoutDashboard },
  { href: '/patients', key: 'patients', icon: Users },
  { href: '/appointments', key: 'appointments', icon: CalendarDays },
  { href: '/plans', key: 'plans', icon: ClipboardList },
  { href: '/tasks', key: 'tasks', icon: ListChecks },
  { href: '/route-planner', key: 'routes', icon: Map },
  { href: '/notifications', key: 'notifications', icon: Bell },
  { href: '/settings', key: 'settings', icon: Settings },
];
const SECONDARY = [{ href: '/exercises', key: 'exercises', icon: Dumbbell }];

/** Polls the unread count; other components can trigger a refresh via a window event. */
function useUnread() {
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = () => api<{ unread: number }>('/notifications/unread-count').then((r) => alive && setN(r.unread)).catch(() => {});
    load();
    const id = setInterval(load, 60_000);
    window.addEventListener('notifications:changed', load);
    return () => {
      alive = false;
      clearInterval(id);
      window.removeEventListener('notifications:changed', load);
    };
  }, []);
  return n;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, signOut } = useAuth();
  const { t } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const unread = useUnread();

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);
  useEffect(() => setOpen(false), [pathname]);

  if (loading || !user) return <Spinner className="h-screen" />;

  const link = (item: (typeof NAV)[number]) => {
    const active = pathname === item.href || pathname.startsWith(item.href + '/');
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        className={cn(
          'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
          active ? 'bg-secondary text-secondary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
        )}
      >
        <Icon className="size-4" />
        <span className="flex-1">{t(`nav.${item.key}`)}</span>
        {item.key === 'notifications' && unread > 0 && (
          <span className="rounded-full bg-primary px-1.5 text-[11px] font-semibold text-white">{unread}</span>
        )}
      </Link>
    );
  };

  return (
    <div className="min-h-screen lg:flex">
      {open && <div className="fixed inset-0 z-30 bg-slate-900/30 lg:hidden" onClick={() => setOpen(false)} />}
      <aside
        className={cn(
          'fixed inset-y-0 start-0 z-40 flex w-64 shrink-0 flex-col border-e bg-card transition-transform lg:sticky lg:top-0 lg:h-screen',
          !open && 'max-lg:ltr:-translate-x-full max-lg:rtl:translate-x-full',
        )}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <Link href="/dashboard" className="flex items-center gap-2 font-semibold text-primary">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-white"><Activity className="size-4" /></span>
            {t('app.name')}
          </Link>
          <button className="lg:hidden" onClick={() => setOpen(false)}><X className="size-5" /></button>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
          {NAV.map(link)}
          <div className="my-3 border-t" />
          {SECONDARY.map(link)}
        </nav>
        <div className="border-t p-3">
          <div className="flex items-center gap-3 rounded-lg px-2 py-2">
            <Avatar name={user.name} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{user.name}</p>
              <p className="truncate text-xs text-muted-foreground" dir="ltr">{user.email}</p>
            </div>
            <button onClick={signOut} title={t('nav.logout')} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
              <LogOut className="size-4 rtl:rotate-180" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-card/80 px-4 backdrop-blur lg:px-8">
          <button className="rounded-md p-1.5 hover:bg-muted lg:hidden" onClick={() => setOpen(true)}><Menu className="size-5" /></button>
          <div className="flex-1" />
          <LangSwitch />
          <Link href="/notifications" className="relative rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground">
            <Bell className="size-5" />
            {unread > 0 && <span className="absolute end-1 top-1 size-2 rounded-full bg-red-500" />}
          </Link>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
