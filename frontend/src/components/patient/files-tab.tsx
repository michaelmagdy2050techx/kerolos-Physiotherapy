'use client';
import { useRef, useState } from 'react';
import { FileText, ImageIcon, Trash2, Upload, Download } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useFetch } from '@/lib/hooks';
import type { Attachment } from '@/lib/types';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Empty, Spinner } from '@/components/ui/misc';
import { Badge } from '@/components/ui/badge';
import { ConfirmButton } from '@/components/ui/confirm';

const CATS = ['XRAY', 'MRI', 'CT', 'REPORT', 'IMAGE', 'OTHER'];
const size = (b: number) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.ceil(b / 1e3)} KB`);

export function FilesTab({ patientId }: { patientId: string }) {
  const { t, fmt } = useI18n();
  const { data, reload } = useFetch<Attachment[]>(`/patients/${patientId}/attachments`);
  const [category, setCategory] = useState('XRAY');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('');
  const ref = useRef<HTMLInputElement>(null);

  const upload = async (file: File) => {
    if (file.size > 20 * 1024 * 1024) return toast.error('> 20 MB');
    const form = new FormData();
    form.append('file', file);
    form.append('category', category);
    form.append('notes', notes);
    setBusy(true);
    try {
      await api(`/patients/${patientId}/attachments`, { form });
      toast.success(t('common.saved'));
      setNotes('');
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = '';
    }
  };

  const items = data?.filter((a) => !filter || a.category === filter);
  return (
    <Card>
      <CardHeader title={t('files.title')} description={t('files.drop')} />
      <CardContent className="space-y-5">
        <div className="flex flex-wrap items-end gap-2 rounded-lg border border-dashed bg-muted/40 p-4">
          <Select value={category} onChange={(e) => setCategory(e.target.value)} className="w-40">
            {CATS.map((c) => <option key={c} value={c}>{t(`files.cat.${c}`)}</option>)}
          </Select>
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t('common.notes')} className="max-w-xs flex-1" />
          <Button loading={busy} onClick={() => ref.current?.click()}><Upload />{t('files.upload')}</Button>
          <input ref={ref} type="file" hidden accept="application/pdf,image/png,image/jpeg,image/webp,image/gif" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        </div>
        <div className="flex flex-wrap gap-1">
          {['', ...CATS].map((c) => (
            <button key={c} onClick={() => setFilter(c)} className={`rounded-full px-3 py-1 text-xs ${filter === c ? 'bg-primary text-white' : 'bg-muted hover:bg-muted/70'}`}>
              {c ? t(`files.cat.${c}`) : t('common.all')}
            </button>
          ))}
        </div>
        {!data ? <Spinner /> : !items?.length ? <Empty /> : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((a) => {
              const isImg = a.mimeType.startsWith('image/');
              return (
                <div key={a.id} className="overflow-hidden rounded-lg border">
                  <a href={a.url} target="_blank" rel="noreferrer" className="flex h-36 items-center justify-center bg-muted">
                    {isImg ? <img src={a.url} alt={a.fileName} className="size-full object-cover" /> : <FileText className="size-10 text-muted-foreground" />}
                  </a>
                  <div className="space-y-1 p-3">
                    <div className="flex items-center gap-2">
                      {isImg ? <ImageIcon className="size-4 shrink-0 text-muted-foreground" /> : <FileText className="size-4 shrink-0 text-muted-foreground" />}
                      <p className="truncate text-sm font-medium" title={a.fileName}>{a.fileName}</p>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Badge tone="blue">{t(`files.cat.${a.category}`)}</Badge>
                        {size(a.size)} · {fmt(a.createdAt, 'd MMM yyyy')}
                      </div>
                      <div className="flex">
                        <Button variant="ghost" size="sm" asChild><a href={a.url} download={a.fileName}><Download /></a></Button>
                        <ConfirmButton onConfirm={async () => { await api(`/patients/${patientId}/attachments/${a.id}`, { method: 'DELETE' }); reload(); }}>
                          <Trash2 className="text-destructive" />
                        </ConfirmButton>
                      </div>
                    </div>
                    {a.notes && <p className="text-xs text-muted-foreground">{a.notes}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
