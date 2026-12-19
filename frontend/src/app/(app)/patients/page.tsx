'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Plus, Search, MapPin, SlidersHorizontal } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useFetch } from '@/lib/hooks';
import { qs } from '@/lib/api';
import type { Paged, Patient } from '@/lib/types';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Avatar, Empty, PageHeader, Pagination, Spinner, Table } from '@/components/ui/misc';

const FILTERS = ['country', 'city', 'area', 'address'] as const;

export default function PatientsPage() {
  const { t, fmt } = useI18n();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [showFilters, setShowFilters] = useState(false);
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const id = setTimeout(() => { setDebounced(search); setPage(1); }, 300);
    return () => clearTimeout(id);
  }, [search]);

  const { data, loading } = useFetch<Paged<Patient>>(`/patients${qs({ search: debounced, sort, page, pageSize: 15, ...filters })}`);
  const setFilter = (k: string, v: string) => { setFilters((f) => ({ ...f, [k]: v })); setPage(1); };

  return (
    <>
      <PageHeader title={t('patients.title')} actions={<Button asChild><Link href="/patients/new"><Plus />{t('patients.add')}</Link></Button>} />
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b p-4">
          <div className="relative min-w-60 flex-1">
            <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('patients.searchPlaceholder')} className="ps-9" />
          </div>
          <Select value={filters.gender ?? ''} onChange={(e) => setFilter('gender', e.target.value)} className="w-32">
            <option value="">{t('patients.gender')}: {t('common.all')}</option>
            <option value="MALE">{t('gender.MALE')}</option>
            <option value="FEMALE">{t('gender.FEMALE')}</option>
          </Select>
          <Select value={sort} onChange={(e) => setSort(e.target.value)} className="w-auto min-w-44">
            {Object.keys({ newest: 1, oldest: 1, name: 1, number: 1 }).map((s) => <option key={s} value={s}>{t('common.sortBy')}: {t(`patients.sort.${s}`)}</option>)}
          </Select>
          <Button variant={showFilters ? 'secondary' : 'outline'} onClick={() => setShowFilters((v) => !v)}><SlidersHorizontal />{t('common.filters')}</Button>
        </div>
        {showFilters && (
          <div className="grid grid-cols-2 gap-2 border-b bg-muted/40 p-4 md:grid-cols-5">
            {FILTERS.map((f) => (
              <Input key={f} placeholder={t(`patients.${f}`)} value={filters[f] ?? ''} onChange={(e) => setFilter(f, e.target.value)} />
            ))}
            <Button variant="ghost" onClick={() => { setFilters({}); setPage(1); }}>{t('common.clear')}</Button>
          </div>
        )}
        {loading && !data ? <Spinner /> : !data?.items.length ? <Empty /> : (
          <>
            <Table>
              <thead>
                <tr>
                  <th>{t('patients.fullName')}</th>
                  <th>{t('patients.id')}</th>
                  <th>{t('patients.phone')}</th>
                  <th>{t('patients.age')}</th>
                  <th>{t('patients.city')}</th>
                  <th>{t('patients.registered')}</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <Link href={`/patients/${p.id}`} className="flex items-center gap-3 font-medium hover:text-primary">
                        <Avatar name={p.fullName} src={p.photoUrl} />
                        <span>
                          {p.fullName}
                          <span className="block text-xs font-normal text-muted-foreground">{t(`gender.${p.gender}`)}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="font-mono text-xs">{p.code}</td>
                    <td dir="ltr" className="text-start">{p.phone}</td>
                    <td>{p.age ?? '—'}</td>
                    <td>
                      <span className="flex items-center gap-1">
                        {p.location && <MapPin className="size-3 text-primary" />}
                        {[p.area, p.city].filter(Boolean).join('، ') || '—'}
                      </span>
                    </td>
                    <td className="text-muted-foreground">{fmt(p.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
          </>
        )}
      </Card>
    </>
  );
}
