import { describe, expect, it } from 'vitest';
import { parseGpxString } from './gpx';
import {
  extractBestEffortsFromSeries,
  haversineMeters,
  simplifyDouglasPeucker,
  toRouteGeoJson,
  trimRoutePrivacyRadius,
  type TrackPoint,
} from './route';

function makeSyntheticSeries(totalPoints: number, stepDegLat: number, stepMs: number): TrackPoint[] {
  const baseMs = Date.parse('2026-12-07T09:00:00Z');
  const pts: TrackPoint[] = [];
  for (let i = 0; i < totalPoints; i += 1) {
    pts.push({
      lat: -23.55 + i * stepDegLat,
      lon: -46.63,
      eleM: 750 + (i % 5 === 0 ? 2 : 0),
      timeMs: baseMs + i * stepMs,
      hr: 152,
    });
  }
  return pts;
}

describe('route privacy, simplification, best_efforts and GPX parsing', () => {
  it('removes ALL points within privacyRadiusM from both start and end', () => {
    // 1 grau lat ~ 111.195 m -> 0.0005 deg ~ 55.6 m por passo; 60 pontos ~ 3.3 km
    const points = makeSyntheticSeries(60, 0.0005, 16_000);
    const radiusM = 300;
    const trimmed = trimRoutePrivacyRadius(points, radiusM);

    const start = points[0]!;
    const end = points[points.length - 1]!;
    expect(trimmed.length).toBeGreaterThan(0);
    expect(trimmed.length).toBeLessThan(points.length);

    for (const pt of trimmed) {
      expect(haversineMeters(start, pt)).toBeGreaterThan(radiusM);
      expect(haversineMeters(end, pt)).toBeGreaterThan(radiusM);
    }
  });

  it('extracts 5K and 10K best_efforts from a synthetic series', () => {
    // ~111.2 m por passo * 100 passos = ~11.12 km; 33s por ~111.2m => ~297 s/km (~4:57/km)
    const series = makeSyntheticSeries(101, 0.001, 33_000);
    const efforts = extractBestEffortsFromSeries(series);

    const k5 = efforts.find((e) => e.distanceKey === '5K');
    const k10 = efforts.find((e) => e.distanceKey === '10K');
    expect(k5).toBeDefined();
    expect(k10).toBeDefined();
    expect(k5?.durationS).toBeGreaterThan(1400);
    expect(k5?.durationS).toBeLessThan(1600);
    expect(k10?.durationS).toBeGreaterThan(2800);
    expect(k10?.durationS).toBeLessThan(3100);
    expect(efforts.find((e) => e.distanceKey === '21.1K')).toBeUndefined();
  });

  it('simplifies curved route with Douglas-Peucker and handles edge inputs', () => {
    const curved: TrackPoint[] = [
      { lat: -23.55, lon: -46.63 },
      { lat: -23.555, lon: -46.62 }, // curva acentuada -> força recursão
      { lat: -23.56, lon: -46.63 },
      { lat: -23.565, lon: -46.64 },
      { lat: -23.57, lon: -46.63 },
    ];
    const simplified = simplifyDouglasPeucker(curved, 0.001);
    expect(simplified.length).toBeGreaterThanOrEqual(3);
    expect(toRouteGeoJson(simplified)?.type).toBe('LineString');
    expect(toRouteGeoJson([{ lat: -23.55, lon: -46.63 }])).toBeNull();
    expect(trimRoutePrivacyRadius(curved, 0)).toHaveLength(5);
    expect(trimRoutePrivacyRadius([{ lat: -23.55, lon: -46.63 }], 300)).toEqual([]);
    expect(extractBestEffortsFromSeries([{ lat: -23.55, lon: -46.63 }])).toEqual([]);
  });

  it('parses GPX with HR and without timestamps safely, and rejects corrupted GPX', () => {
    const gpxWithHr = `<?xml version="1.0" encoding="UTF-8"?>
      <gpx version="1.1"><trk><trkseg>
        <trkpt lat="999" lon="-46.6300"></trkpt>
        <trkpt lat="-23.5500" lon="-46.6300"><ele>760</ele><time>2026-12-07T09:00:00Z</time><gpxtpx:hr>150</gpxtpx:hr></trkpt>
        <trkpt lat="-23.5550" lon="-46.6300"><ele>765</ele><time>2026-12-07T09:03:00Z</time><gpxtpx:hr>160</gpxtpx:hr></trkpt>
      </trkseg></trk></gpx>`;
    const parsedHr = parseGpxString(gpxWithHr);
    expect(parsedHr.avgHr).toBe(155);
    expect(parsedHr.elevationGainM).toBe(5);
    expect(parsedHr.durationS).toBe(180);

    const gpxNoTime = `<?xml version="1.0" encoding="UTF-8"?>
      <gpx version="1.1"><trk><trkseg>
        <trkpt lat="-23.5500" lon="-46.6300"><ele>760</ele></trkpt>
        <trkpt lat="-23.5550" lon="-46.6300"><ele>765</ele></trkpt>
      </trkseg></trk></gpx>`;

    const parsed = parseGpxString(gpxNoTime);
    expect(parsed.hasTimestamps).toBe(false);
    expect(parsed.durationS).toBe(0);
    expect(parsed.distanceM).toBeGreaterThan(500);

    expect(() => parseGpxString('not-valid-xml-at-all')).toThrow(/CORRUPTED_FILE/);
    expect(() => parseGpxString('<gpx></gpx>')).toThrow(/CORRUPTED_FILE/);
  });
});
