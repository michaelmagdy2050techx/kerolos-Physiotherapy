'use client';
import dynamic from 'next/dynamic';
import { Spinner } from './ui/misc';

/** Client-only map (Leaflet needs `window`). */
export const Map = dynamic(() => import('./map-view'), { ssr: false, loading: () => <Spinner className="h-[480px]" /> });
export type { MapPoint } from './map-view';
