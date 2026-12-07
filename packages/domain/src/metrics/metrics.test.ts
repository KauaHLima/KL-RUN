import { describe, expect, it } from 'vitest';
import {
  calculateAdherence,
  calculateAveragePace,
  calculateVolumeMetrics,
  extractPersonalRecords,
  type MetricActivity,
} from './metrics';

describe('metrics domain', () => {
  const activities: MetricActivity[] = [
    {
      id: 'a-1',
      // 2026-12-07 21:00 em Brasília (segunda-feira)
      startedAt: new Date('2026-12-08T00:00:00Z'),
      distanceM: 10000,
      durationS: 2700,
      bestEfforts: [
        { distanceKey: '5K', durationS: 1320 },
        { distanceKey: '10K', durationS: 2700 },
      ],
    },
    {
      id: 'a-2',
      // 2026-12-02 10:00 em Brasília (mesmo mês, semana anterior)
      startedAt: new Date('2026-12-02T13:00:00Z'),
      distanceM: 21100,
      durationS: 6000,
      bestEfforts: [
        { distanceKey: '5K', durationS: 1290 },
        { distanceKey: '21.1K', durationS: 6000 },
      ],
    },
  ];

  it('computes weekly and monthly volume respecting athlete timezone', () => {
    const volume = calculateVolumeMetrics(activities, 'America/Sao_Paulo', '2026-12-07');
    expect(volume.weeklyDistanceM).toBe(10000);
    expect(volume.weeklyDurationS).toBe(2700);
    expect(volume.monthlyDistanceM).toBe(31100);
    expect(volume.monthlyDurationS).toBe(8700);
  });

  it('computes adherence including empty week safely', () => {
    expect(calculateAdherence([])).toEqual({
      planned: 0,
      completed: 0,
      ratePercent: 0,
    });
    expect(
      calculateAdherence([
        { status: 'done' },
        { status: 'done' },
        { status: 'partial' },
        { status: 'skipped' },
      ]),
    ).toEqual({ planned: 4, completed: 2, ratePercent: 50 });
  });

  it('computes average pace and handles empty activities', () => {
    expect(calculateAveragePace([])).toBeNull();
    expect(calculateAveragePace(activities)).toBe(280);
  });

  it('extracts fastest personal records for 5K, 10K, 21.1K and 42.2K', () => {
    const prs = extractPersonalRecords(activities);
    expect(prs['5K']?.durationS).toBe(1290);
    expect(prs['5K']?.activityId).toBe('a-2');
    expect(prs['10K']?.durationS).toBe(2700);
    expect(prs['21.1K']?.durationS).toBe(6000);
    expect(prs['42.2K']).toBeNull();
  });
});
