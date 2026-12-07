import {
  getLocalDateInTimezone,
  type WorkoutStatus,
} from '../workouts/state-machine';

export type ActivitySource = 'manual' | 'fit_upload' | 'garmin' | 'strava';

export interface ActivitySummary {
  readonly id: string;
  readonly athleteId: string;
  readonly source: ActivitySource;
  readonly externalId?: string | null;
  readonly fileHash?: string | null;
  readonly startedAt: Date;
  readonly distanceM: number;
  readonly durationS: number;
}

export interface PlannedWorkoutCandidate {
  readonly id: string;
  readonly athleteId: string;
  readonly scheduledOn: string;
  readonly plannedDistanceM: number | null;
  readonly status: WorkoutStatus;
}

export interface WorkoutMatchSuggestion {
  readonly workoutId: string;
  readonly distanceDiffM: number;
}

export function suggestWorkoutMatch(
  activity: Pick<ActivitySummary, 'athleteId' | 'startedAt' | 'distanceM'>,
  workouts: readonly PlannedWorkoutCandidate[],
  options: { athleteTimezone: string; toleranceRatio?: number },
): WorkoutMatchSuggestion | null {
  const toleranceRatio = options.toleranceRatio ?? 0.2;
  if (toleranceRatio < 0) {
    throw new Error('INVALID_TOLERANCE_RATIO: Tolerância deve ser maior ou igual a zero.');
  }

  const activityLocalDate = getLocalDateInTimezone(
    activity.startedAt,
    options.athleteTimezone,
  );

  let best: WorkoutMatchSuggestion | null = null;

  for (const workout of workouts) {
    if (workout.athleteId !== activity.athleteId) continue;
    if (workout.status !== 'planned') continue;
    if (workout.scheduledOn !== activityLocalDate) continue;
    if (workout.plannedDistanceM === null || workout.plannedDistanceM <= 0) continue;

    const maxDiff = Math.round(workout.plannedDistanceM * toleranceRatio);
    const diff = Math.abs(activity.distanceM - workout.plannedDistanceM);
    if (diff > maxDiff) continue;

    if (!best || diff < best.distanceDiffM) {
      best = { workoutId: workout.id, distanceDiffM: diff };
    }
  }

  return best;
}

export type DuplicateCheckResult =
  | { readonly isDuplicate: false }
  | {
      readonly isDuplicate: true;
      readonly reason: 'SOURCE_EXTERNAL_ID' | 'FILE_HASH';
      readonly matchedActivityId: string;
    };

export function detectDuplicateActivity(
  candidate: Pick<ActivitySummary, 'athleteId' | 'source' | 'externalId' | 'fileHash'>,
  existing: readonly Pick<
    ActivitySummary,
    'id' | 'athleteId' | 'source' | 'externalId' | 'fileHash'
  >[],
): DuplicateCheckResult {
  for (const item of existing) {
    if (
      candidate.externalId &&
      item.externalId &&
      candidate.source === item.source &&
      candidate.externalId === item.externalId
    ) {
      return {
        isDuplicate: true,
        reason: 'SOURCE_EXTERNAL_ID',
        matchedActivityId: item.id,
      };
    }

    if (
      candidate.fileHash &&
      item.fileHash &&
      candidate.athleteId === item.athleteId &&
      candidate.fileHash === item.fileHash
    ) {
      return {
        isDuplicate: true,
        reason: 'FILE_HASH',
        matchedActivityId: item.id,
      };
    }
  }

  return { isDuplicate: false };
}
