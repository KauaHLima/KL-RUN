'use client';

import * as React from 'react';
import type { RouteLineStringGeoJson } from '@/domain/activities/route';

function resolveTileUrl(): string | null {
  const configured = process.env.NEXT_PUBLIC_MAP_TILES_URL;
  if (configured) return configured;
  if (process.env.NODE_ENV === 'development') {
    return 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  }
  return null;
}

export function RouteMap({ route }: { route: RouteLineStringGeoJson | null }) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const tileUrl = resolveTileUrl();

  React.useEffect(() => {
    if (!route || route.coordinates.length < 2 || !tileUrl || !containerRef.current) {
      return;
    }

    let cancelled = false;
    let mapInstance: { remove: () => void } | null = null;

    void import('maplibre-gl').then((maplibregl) => {
      if (cancelled || !containerRef.current) return;
      const first = route.coordinates[0] ?? [-46.6333, -23.5505];

      const map = new maplibregl.Map({
        container: containerRef.current,
        style: {
          version: 8,
          sources: {
            tiles: {
              type: 'raster',
              tiles: [tileUrl],
              tileSize: 256,
            },
          },
          layers: [{ id: 'base-tiles', type: 'raster', source: 'tiles' }],
        },
        center: [first[0], first[1]],
        zoom: 13,
      });

      map.on('load', () => {
        map.addSource('route', {
          type: 'geojson',
          data: {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'LineString',
              coordinates: route.coordinates.map(([lon, lat]) => [lon, lat]),
            },
          },
        });
        map.addLayer({
          id: 'route-line',
          type: 'line',
          source: 'route',
          paint: { 'line-color': '#0E5A64', 'line-width': 4 },
        });
      });

      mapInstance = map;
    });

    return () => {
      cancelled = true;
      mapInstance?.remove();
    };
  }, [route, tileUrl]);

  if (!route || route.coordinates.length < 2 || !tileUrl) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      aria-label="Mapa da rota com privacidade de início e fim aplicada"
      className="h-64 w-full overflow-hidden rounded-[var(--radius-lg)] border border-border bg-surface-muted"
    />
  );
}
