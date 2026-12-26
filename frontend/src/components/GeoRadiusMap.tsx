import React from 'react';
import type { PropertyDoc } from '../api/types';

interface GeoRadiusMapProps {
  centerLat: number;
  centerLng: number;
  radiusKm: number;
  properties: PropertyDoc[];
  selectedId?: string | null;
  onSelectProperty: (id: string) => void;
  onRecenter: (lat: number, lng: number) => void;
}

// Bounding frame centered around San Francisco metro for crisp coordinate plotting
const BOUNDS = {
  minLat: 37.73,
  maxLat: 37.81,
  minLng: -122.47,
  maxLng: -122.365,
};

const WIDTH = 640;
const HEIGHT = 320;

function project(lat: number, lng: number): { x: number; y: number } {
  const x = ((lng - BOUNDS.minLng) / (BOUNDS.maxLng - BOUNDS.minLng)) * WIDTH;
  const y = HEIGHT - ((lat - BOUNDS.minLat) / (BOUNDS.maxLat - BOUNDS.minLat)) * HEIGHT;
  return { x, y };
}

function unproject(x: number, y: number): { lat: number; lng: number } {
  const lng = BOUNDS.minLng + (x / WIDTH) * (BOUNDS.maxLng - BOUNDS.minLng);
  const lat = BOUNDS.minLat + ((HEIGHT - y) / HEIGHT) * (BOUNDS.maxLat - BOUNDS.minLat);
  return { lat: Number(lat.toFixed(4)), lng: Number(lng.toFixed(4)) };
}

export function GeoRadiusMap({
  centerLat,
  centerLng,
  radiusKm,
  properties,
  selectedId,
  onSelectProperty,
  onRecenter,
}: GeoRadiusMapProps) {
  const center = project(centerLat, centerLng);
  const kmPerDegLng = 111.32 * Math.cos((centerLat * Math.PI) / 180);
  const pxPerKmX = WIDTH / ((BOUNDS.maxLng - BOUNDS.minLng) * kmPerDegLng);
  const radiusPx = Math.max(12, radiusKm * pxPerKmX);

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * WIDTH;
    const y = ((e.clientY - rect.top) / rect.height) * HEIGHT;
    const coords = unproject(x, y);
    onRecenter(coords.lat, coords.lng);
  };

  return (
    <div className="bg-white border border-slate-200 rounded overflow-hidden">
      <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between gap-4 text-xs">
        <span className="font-medium text-slate-700">Geo-Spatial Radius Plot</span>
        <span className="font-mono tabular-nums text-slate-500">
          {centerLat.toFixed(4)}, {centerLng.toFixed(4)} · {radiusKm} km radius (click map to recenter)
        </span>
      </div>
      <div className="relative bg-slate-50">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="w-full h-64 block cursor-crosshair select-none"
          onClick={handleSvgClick}
          role="img"
          aria-label="Interactive geo-spatial search radius coordinate grid"
        >
          {/* Subtle coordinate grid lines */}
          {Array.from({ length: 8 }).map((_, i) => (
            <line
              key={`v-${i}`}
              x1={(i + 1) * (WIDTH / 9)}
              y1={0}
              x2={(i + 1) * (WIDTH / 9)}
              y2={HEIGHT}
              stroke="#E2E8F0"
              strokeWidth="1"
            />
          ))}
          {Array.from({ length: 5 }).map((_, i) => (
            <line
              key={`h-${i}`}
              x1={0}
              y1={(i + 1) * (HEIGHT / 6)}
              x2={WIDTH}
              y2={(i + 1) * (HEIGHT / 6)}
              stroke="#E2E8F0"
              strokeWidth="1"
            />
          ))}

          {/* Search radius circle */}
          <circle
            cx={center.x}
            cy={center.y}
            r={radiusPx}
            fill="rgba(15, 23, 42, 0.06)"
            stroke="#0F172A"
            strokeWidth="1.25"
            strokeDasharray="4 4"
          />

          {/* Center pin */}
          <line x1={center.x - 8} y1={center.y} x2={center.x + 8} y2={center.y} stroke="#0F172A" strokeWidth="1.5" />
          <line x1={center.x} y1={center.y - 8} x2={center.x} y2={center.y + 8} stroke="#0F172A" strokeWidth="1.5" />

          {/* Matching property markers */}
          {properties.map((prop) => {
            const [lng, lat] = prop.location.coordinates;
            const pt = project(lat, lng);
            const active = selectedId === prop._id;
            return (
              <g
                key={prop._id}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectProperty(prop._id);
                }}
                className="cursor-pointer"
              >
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={active ? 8 : 6}
                  fill={active ? '#0F172A' : '#15803D'}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <text
                  x={pt.x + 11}
                  y={pt.y + 4}
                  fill="#0F172A"
                  fontSize="11"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight={active ? 600 : 500}
                >
                  ${prop.rent.toLocaleString()}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
