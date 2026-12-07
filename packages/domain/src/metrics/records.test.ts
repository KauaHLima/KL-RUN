import { describe, expect, it } from 'vitest';
import { buildPersonalRecordHistory, getCurrentRecordsMap } from './records';
import type { MetricActivity } from './metrics';

describe('personal records history & recalculation', () => {
  const act1: MetricActivity = {
    id: 'act-1',
    startedAt: new Date('2026-10-01T10:00:00Z'),
    distanceM: 10000,
    durationS: 3000,
    bestEfforts: [
      { distanceKey: '5K', durationS: 1450 },
      { distanceKey: '10K', durationS: 3000 },
    ],
  };

  const act2: MetricActivity = {
    id: 'act-2',
    startedAt: new Date('2026-11-01T10:00:00Z'),
    distanceM: 5000,
    durationS: 1380,
    bestEfforts: [{ distanceKey: '5K', durationS: 1380 }],
  };

  const act3: MetricActivity = {
    id: 'act-3',
    startedAt: new Date('2026-12-01T10:00:00Z'),
    distanceM: 5000,
    durationS: 1410, // mais lento que act2 -> não entra como novo PR
    bestEfforts: [{ distanceKey: '5K', durationS: 1410 }],
  };

  it('tracks chronological progression and marks only the latest fastest as current', () => {
    const history = buildPersonalRecordHistory([act3, act1, act2]);
    const k5History = history.filter((h) => h.distanceKey === '5K');
    expect(k5History).toHaveLength(2);
    expect(k5History[0]?.activityId).toBe('act-1');
    expect(k5History[0]?.isCurrent).toBe(false);
    expect(k5History[1]?.activityId).toBe('act-2');
    expect(k5History[1]?.isCurrent).toBe(true);

    const current = getCurrentRecordsMap(history);
    expect(current['5K']?.durationS).toBe(1380);
    expect(current['10K']?.durationS).toBe(3000);
    expect(current['21.1K']).toBeNull();
  });

  it('recalculates PR accurately when the fastest activity is deleted', () => {
    // Excluindo act-2, act-3 passa a ser o novo PR de 5K (1410 < 1450)
    const recalculated = buildPersonalRecordHistory([act1, act3]);
    const current = getCurrentRecordsMap(recalculated);
    expect(current['5K']?.activityId).toBe('act-3');
    expect(current['5K']?.durationS).toBe(1410);
  });
});
