'use client';
import { useEffect, useRef, useState } from 'react';
import { Brush, Eraser, MapPin, MousePointer2, Save, Undo2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useFetch, useSubmit } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Segmented, Spinner } from '@/components/ui/misc';
import { VIEWS, regionLabel, type Shape } from './regions';

type View = keyof typeof VIEWS;
type Marker = { x: number; y: number; level: number; note?: string };
type Stroke = { color: string; points: [number, number][] };
type Data = { regions: string[]; markers: Marker[]; strokes: Stroke[] };
const EMPTY: Data = { regions: [], markers: [], strokes: [] };
const COLORS = ['#dc2626', '#2563eb', '#0f172a'];
const markerColor = (l: number) => (l <= 3 ? '#84cc16' : l <= 5 ? '#f59e0b' : l <= 7 ? '#f97316' : '#dc2626');

function ShapeEl({ shape, ...props }: { shape: Shape } & React.SVGProps<SVGEllipseElement & SVGRectElement>) {
  if ('e' in shape) return <ellipse cx={shape.e[0]} cy={shape.e[1]} rx={shape.e[2]} ry={shape.e[3]} {...props} />;
  const [x, y, w, h, r] = shape.r;
  return <rect x={x} y={y} width={w} height={h} rx={r} {...props} />;
}

/**
 * Interactive front/back/muscle body map. Stores selected regions, pain markers and
 * freehand strokes per view in normalized coordinates (0..1) so a future 3D
 * renderer can reuse the same records.
 */
export function BodyMap({ patientId }: { patientId: string }) {
  const { t, lang } = useI18n();
  const { data: saved } = useFetch<{ view: View; data: Data }[]>(`/patients/${patientId}/annotations`);
  const [all, setAll] = useState<Record<View, Data>>({ FRONT: EMPTY, BACK: EMPTY, MUSCLE: EMPTY });
  const [dirty, setDirty] = useState<Set<View>>(new Set());
  const [view, setView] = useState<View>('FRONT');
  const [mode, setMode] = useState<'select' | 'mark' | 'draw'>('select');
  const [level, setLevel] = useState(6);
  const [color, setColor] = useState(COLORS[0]);
  const [hover, setHover] = useState<string | null>(null);
  const drawing = useRef<Stroke | null>(null);
  const [, redraw] = useState(0);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!saved) return;
    const next = { FRONT: EMPTY, BACK: EMPTY, MUSCLE: EMPTY };
    for (const a of saved) next[a.view] = { ...EMPTY, ...a.data };
    setAll(next);
  }, [saved]);

  const def = VIEWS[view];
  const d = all[view];
  const update = (fn: (d: Data) => Data) => {
    setAll((a) => ({ ...a, [view]: fn(a[view]) }));
    setDirty((s) => new Set(s).add(view));
  };

  const pointFromEvent = (e: React.PointerEvent): [number, number] => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    return [Math.min(1, Math.max(0, p.x / def.width)), Math.min(1, Math.max(0, p.y / def.height))];
  };

  const onDown = (e: React.PointerEvent) => {
    if (mode === 'draw') {
      (e.target as Element).setPointerCapture?.(e.pointerId);
      drawing.current = { color, points: [pointFromEvent(e)] };
      redraw((x) => x + 1);
    } else if (mode === 'mark') {
      const [x, y] = pointFromEvent(e);
      update((dd) => ({ ...dd, markers: [...dd.markers, { x, y, level }] }));
    }
  };
  const onMove = (e: React.PointerEvent) => {
    if (mode !== 'draw' || !drawing.current) return;
    const p = pointFromEvent(e);
    const last = drawing.current.points.at(-1)!;
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.003) {
      drawing.current.points.push([+p[0].toFixed(4), +p[1].toFixed(4)]);
      redraw((x) => x + 1);
    }
  };
  const onUp = () => {
    const s = drawing.current;
    drawing.current = null;
    if (s && s.points.length > 1) update((dd) => ({ ...dd, strokes: [...dd.strokes, s] }));
    else redraw((x) => x + 1);
  };

  const save = useSubmit(async () => {
    await Promise.all([...dirty].map((v) => api(`/patients/${patientId}/annotations/${v}`, { method: 'PUT', body: all[v] })));
    setDirty(new Set());
  }, { success: t('body.saved') });

  const toPath = (s: Stroke) => s.points.map(([x, y], i) => `${i ? 'L' : 'M'}${(x * def.width).toFixed(1)},${(y * def.height).toFixed(1)}`).join(' ');

  if (!saved) return <Spinner />;
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Card>
        <CardHeader
          title={t('body.title')}
          description={t('body.hint')}
          action={<Button onClick={() => save.run()} loading={save.pending} disabled={!dirty.size}><Save />{t('common.save')}</Button>}
        />
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Segmented value={view} onChange={setView} options={[{ value: 'FRONT', label: t('body.front') }, { value: 'BACK', label: t('body.back') }, { value: 'MUSCLE', label: t('body.muscle') }]} />
            <Segmented value={mode} onChange={setMode} options={[
              { value: 'select', label: <span className="flex items-center gap-1"><MousePointer2 className="size-3.5" />{t('body.modeSelect')}</span> },
              { value: 'mark', label: <span className="flex items-center gap-1"><MapPin className="size-3.5" />{t('body.modeMark')}</span> },
              { value: 'draw', label: <span className="flex items-center gap-1"><Brush className="size-3.5" />{t('body.modeDraw')}</span> },
            ]} />
            {mode === 'mark' && (
              <label className="flex items-center gap-2 text-sm">
                {t('body.markerLevel')}
                <input type="range" min={0} max={10} value={level} onChange={(e) => setLevel(Number(e.target.value))} />
                <b style={{ color: markerColor(level) }}>{level}</b>
              </label>
            )}
            {mode === 'draw' && (
              <div className="flex items-center gap-2">
                {COLORS.map((c) => (
                  <button key={c} onClick={() => setColor(c)} className={cn('size-6 rounded-full border-2', color === c ? 'border-slate-400' : 'border-transparent')} style={{ background: c }} />
                ))}
                <Button size="sm" variant="ghost" onClick={() => update((dd) => ({ ...dd, strokes: dd.strokes.slice(0, -1) }))} disabled={!d.strokes.length}><Undo2 />{t('body.undo')}</Button>
                <Button size="sm" variant="ghost" onClick={() => update((dd) => ({ ...dd, strokes: [] }))} disabled={!d.strokes.length}><Eraser />{t('body.clearDrawing')}</Button>
              </div>
            )}
          </div>
          <div className="flex justify-center rounded-xl bg-gradient-to-b from-sky-50/60 to-white p-4">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${def.width} ${def.height}`}
              className={cn('h-[560px] max-w-full touch-none select-none', mode === 'draw' && 'cursor-crosshair', mode === 'mark' && 'cursor-copy')}
              style={{ direction: 'ltr' }}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerLeave={onUp}
            >
              {view === 'MUSCLE' && (
                <>
                  <text x={100} y={376} textAnchor="middle" className="fill-slate-400 text-[9px]">{t('body.front')}</text>
                  <text x={300} y={376} textAnchor="middle" className="fill-slate-400 text-[9px]">{t('body.back')}</text>
                </>
              )}
              {def.regions.map((r) => {
                const on = d.regions.includes(r.id);
                return (
                  <ShapeEl
                    key={r.id}
                    shape={r.shape}
                    fill={on ? '#0e7490' : hover === r.id ? '#a5f3fc' : view === 'MUSCLE' ? '#fecaca' : '#e2e8f0'}
                    stroke="#fff"
                    strokeWidth={1.5}
                    className="transition-colors"
                    style={{ cursor: mode === 'select' ? 'pointer' : undefined }}
                    onPointerEnter={() => setHover(r.id)}
                    onPointerLeave={() => setHover(null)}
                    onClick={() => mode === 'select' && update((dd) => ({ ...dd, regions: on ? dd.regions.filter((x) => x !== r.id) : [...dd.regions, r.id] }))}
                  >
                    <title>{r[lang]}</title>
                  </ShapeEl>
                );
              })}
              {[...d.strokes, ...(drawing.current ? [drawing.current] : [])].map((s, i) => (
                <path key={i} d={toPath(s)} fill="none" stroke={s.color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" />
              ))}
              {d.markers.map((m, i) => (
                <g key={i} onClick={(e) => { e.stopPropagation(); if (mode !== 'draw') update((dd) => ({ ...dd, markers: dd.markers.filter((_, j) => j !== i) })); }} style={{ cursor: 'pointer' }}
                  onPointerDown={(e) => e.stopPropagation()}>
                  <circle cx={m.x * def.width} cy={m.y * def.height} r={6} fill={markerColor(m.level)} stroke="#fff" strokeWidth={1.5} />
                  <text x={m.x * def.width} y={m.y * def.height + 2.5} textAnchor="middle" className="fill-white text-[7px] font-bold" pointerEvents="none">{m.level}</text>
                </g>
              ))}
            </svg>
          </div>
          {hover && <p className="text-center text-sm text-muted-foreground">{regionLabel(view, hover, lang)}</p>}
        </CardContent>
      </Card>

      <Card className="h-fit">
        <CardHeader title={t('body.selected')} />
        <CardContent className="space-y-5">
          {(['FRONT', 'BACK', 'MUSCLE'] as View[]).map((v) => {
            const x = all[v];
            if (!x.regions.length && !x.markers.length && !x.strokes.length) return null;
            return (
              <div key={v}>
                <p className="mb-2 text-xs font-medium text-muted-foreground">{t(`body.${v === 'MUSCLE' ? 'muscle' : v.toLowerCase()}`)}</p>
                <div className="flex flex-wrap gap-1">
                  {x.regions.map((id) => (
                    <button key={id} onClick={() => { setView(v); }} className="rounded-full bg-primary/10 px-2.5 py-1 text-xs text-primary">{regionLabel(v, id, lang)}</button>
                  ))}
                </div>
                {!!x.markers.length && <p className="mt-2 text-xs text-muted-foreground">{t('body.markers')}: {x.markers.map((m) => m.level).join(', ')}</p>}
              </div>
            );
          })}
          {Object.values(all).every((x) => !x.regions.length && !x.markers.length && !x.strokes.length) && (
            <p className="text-sm text-muted-foreground">{t('body.none')}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
