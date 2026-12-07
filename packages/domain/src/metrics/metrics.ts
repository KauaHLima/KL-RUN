import { calculatePaceSecPerKm } from '../shared/units';
import {
  getLocalDateInTimezone,
  type WorkoutStatus,
} from '../workouts/state-machine';

export const RECORD_DISTANCES = ['5K', '10K', '21.1K', '42.2K'] as const;
export type RecordDistanceKey = (typeof RECORD_DISTANCES)[number];

export interface BestEffortEntry {
  readonly distanceKey: RecordDistanceKey;
  readonly durationS: number;
}

export interface MetricActivity {
  readonly id: string;
  readonly startedAt: Date;
  readonly distanceM: number;
  readonly durationS: number;
  readonly bestEfforts?: readonly BestEffortEntry[] | null;
}

export interface VolumeMetrics {
  readonly weeklyDistanceM: number;
  readonly weeklyDurationS: number;
  readonly monthlyDistanceM: number;
  readonly monthlyDurationS: number;
}

export interface AdherenceMetrics {
  readonly planned: number;
  readonly completed: number;
  readonly ratePercent: number;
}

export interface PersonalRecord {
  readonly distanceKey: RecordDistanceKey;
  readonly durationS: number;
  readonly activityId: string;
  readonly achievedAt: Date;
}

function getMondayOfIsoDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const utc = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  const dayOfWeek = utc.getUTCDay(); // 0=Sun..6=Sat
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  utc.setUTCDate(utc.getUTCDate() + diffToMonday);
  return utc.toISOString().slice(0, 10);
}

function addDaysToIsoDate(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const utc = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + days));
  return utc.toISOString().slice(0, 10);
}

export function calculateVolumeMetrics(
  activities: readonly MetricActivity[],
  athleteTimezone: string,
  referenceDateIso: string,
): VolumeMetrics {
  const weekStart = getMondayOfIsoDate(referenceDateIso);
  const weekEnd = addDaysToIsoDate(weekStart, 6);
  const monthPrefix = referenceDateIso.slice(0, 7);

  let weeklyDistanceM = 0;
  let weeklyDurationS = 0;
  let monthlyDistanceM = 0;
  let monthlyDurationS = 0;

  for (const activity of activities) {
    const localDate = getLocalDateInTimezone(activity.startedAt, athleteTimezone);
    if (localDate >= weekStart && localDate <= weekEnd) {
      weeklyDistanceM += activity.distanceM;
      weeklyDurationS += activity.durationS;
    }
    if (localDate.startsWith(monthPrefix)) {
      monthlyDistanceM += activity.distanceM;
      monthlyDurationS += activity.durationS;
    }
  }

  return {
    weeklyDistanceM,
    weeklyDurationS,
    monthlyDistanceM,
    monthlyDurationS,
  };
}

export function calculateAdherence(
  workouts: readonly { status: WorkoutStatus }[],
): AdherenceMetrics {
  const planned = workouts.length;
  if (planned === 0) {
    return { planned: 0, completed: 0, ratePercent: 0 };
  }
  const completed = workouts.filter((w) => w.status === 'done').length;
  const ratePercent = Math.round((completed / planned) * 100);
  return { planned, completed, ratePercent };
}

export function calculateAveragePace(
  activities: readonly Pick<MetricActivity, 'distanceM' | 'durationS'>[],
): number | null {
  let totalDistanceM = 0;
  let totalDurationS = 0;
  for (const activity of activities) {
    totalDistanceM += activity.distanceM;
    totalDurationS += activity.durationS;
  }
  return calculatePaceSecPerKm(totalDistanceM, totalDurationS);
}

export function extractPersonalRecords(
  activities: readonly MetricActivity[],
): Record<RecordDistanceKey, PersonalRecord | null> {
  const records: Record<RecordDistanceKey, PersonalRecord | null> = {
    '5K': null,
    '10K': null,
    '21.1K': null,
    '42.2K': null,
  };

  for (const activity of activities) {
    if (!activity.bestEfforts) continue;
    for (const effort of activity.bestEfforts) {
      if (!Number.isInteger(effort.durationS) || effort.durationS <= 0) continue;
      const current = records[effort.distanceKey];
      if (!current || effort.durationS < current.durationS) {
        records[effort.distanceKey] = {
          distanceKey: effort.distanceKey,
          durationS: effort.durationS,
          activityId: activity.id,
          achievedAt: activity.startedAt,
        };
      }
    }
  }

  return records;
}
