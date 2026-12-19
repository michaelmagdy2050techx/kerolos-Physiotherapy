'use client';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect } from 'react';
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';

export type MapPoint = { lat: number; lng: number; label?: string; seq?: number | string; tone?: 'start' | 'stop' | 'late' };

const icon = (text: string | number, tone: MapPoint['tone']) =>
  L.divIcon({
    className: '',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `<div style="width:28px;height:28px;border-radius:9999px;display:flex;align-items:center;justify-content:center;font:600 12px system-ui;color:#fff;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.3);background:${
      tone === 'start' ? '#0f172a' : tone === 'late' ? '#e11d48' : '#0e7490'
    }">${text}</div>`,
  });

function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap();
  const key = JSON.stringify(points);
  useEffect(() => {
    if (points.length === 1) map.setView(points[0], 14);
    else if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [40, 40] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map]);
  return null;
}

function ClickHandler({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onPick(+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6)) });
  return null;
}

/** Leaflet + OpenStreetMap tiles; no API key required. */
export default function MapView({ points, line, onPick, className = 'h-[480px]' }: { points: MapPoint[]; line?: [number, number][]; onPick?: (lat: number, lng: number) => void; className?: string }) {
  const center: [number, number] = points[0] ? [points[0].lat, points[0].lng] : [30.0444, 31.2357];
  return (
    <MapContainer center={center} zoom={12} className={`${className} w-full rounded-xl`} scrollWheelZoom>
      <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {line && line.length > 1 && <Polyline positions={line} pathOptions={{ color: '#0e7490', weight: 4, opacity: 0.8 }} />}
      {points.map((p, i) => (
        <Marker key={`${p.lat},${p.lng},${i}`} position={[p.lat, p.lng]} icon={icon(p.seq ?? i + 1, p.tone)}>
          {p.label && <Tooltip direction="top" offset={[0, -12]}>{p.label}</Tooltip>}
        </Marker>
      ))}
      <FitBounds points={[...points.map((p) => [p.lat, p.lng] as [number, number])]} />
      {onPick && <ClickHandler onPick={onPick} />}
    </MapContainer>
  );
}
