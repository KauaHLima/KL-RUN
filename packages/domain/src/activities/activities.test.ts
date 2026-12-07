import { describe, expect, it } from 'vitest';
import {
  detectDuplicateActivity,
  suggestWorkoutMatch,
  type PlannedWorkoutCandidate,
} from './matching';

describe('activities domain', () => {
  const workouts: PlannedWorkoutCandidate[] = [
    {
      id: 'w-1',
      athleteId: 'ath-1',
      scheduledOn: '2026-12-07',
      plannedDistanceM: 10000,
      status: 'planned',
    },
    {
      id: 'w-2',
      athleteId: 'ath-1',
      scheduledOn: '2026-12-07',
      plannedDistanceM: 5000,
      status: 'planned',
    },
  ];

  it('matches workout on the same local day in Brasília even after 00:00 UTC', () => {
    // 2026-12-08T00:30:00Z = 2026-12-07 21:30 em Brasília
    const suggestion = suggestWorkoutMatch(
      {
        athleteId: 'ath-1',
        startedAt: new Date('2026-12-08T00:30:00Z'),
        distanceM: 9600,
      },
      workouts,
      { athleteTimezone: 'America/Sao_Paulo', toleranceRatio: 0.15 },
    );

    expect(suggestion).toEqual({ workoutId: 'w-1', distanceDiffM: 400 });
  });

  it('returns null when distance is outside tolerance', () => {
    const suggestion = suggestWorkoutMatch(
      {
        athleteId: 'ath-1',
        startedAt: new Date('2026-12-07T10:00:00Z'),
        distanceM: 15000,
      },
      workouts,
      { athleteTimezone: 'America/Sao_Paulo', toleranceRatio: 0.2 },
    );
    expect(suggestion).toBeNull();
  });

  it('detects duplicates by source+externalId and by athleteId+fileHash', () => {
    const existing = [
      {
        id: 'act-1',
        athleteId: 'ath-1',
        source: 'garmin' as const,
        externalId: 'ext-999',
        fileHash: null,
      },
      {
        id: 'act-2',
        athleteId: 'ath-1',
        source: 'fit_upload' as const,
        externalId: null,
        fileHash: 'sha256-abc',
      },
    ];

    expect(
      detectDuplicateActivity(
        {
          athleteId: 'ath-1',
          source: 'garmin',
          externalId: 'ext-999',
          fileHash: null,
        },
        existing,
      ),
    ).toEqual({
      isDuplicate: true,
      reason: 'SOURCE_EXTERNAL_ID',
      matchedActivityId: 'act-1',
    });

    expect(
      detectDuplicateActivity(
        {
          athleteId: 'ath-1',
          source: 'fit_upload',
          externalId: null,
          fileHash: 'sha256-abc',
        },
        existing,
      ),
    ).toEqual({
      isDuplicate: true,
      reason: 'FILE_HASH',
      matchedActivityId: 'act-2',
    });

    expect(
      detectDuplicateActivity(
        {
          athleteId: 'ath-2',
          source: 'fit_upload',
          externalId: null,
          fileHash: 'sha256-abc',
        },
        existing,
      ),
    ).toEqual({ isDuplicate: false });
  });
});
