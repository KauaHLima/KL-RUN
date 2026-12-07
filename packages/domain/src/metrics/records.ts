import {
  RECORD_DISTANCES,
  type MetricActivity,
  type RecordDistanceKey,
} from './metrics';

export interface PersonalRecordHistoryItem {
  readonly distanceKey: RecordDistanceKey;
  readonly durationS: number;
  readonly activityId: string;
  readonly achievedAt: Date;
  readonly isCurrent: boolean;
}

/**
 * Reconstrói a progressão cronológica de recordes (5K, 10K, 21,1K e 42,2K)
 * a partir de best_efforts. Determinístico ao importar ou excluir atividades.
 */
export function buildPersonalRecordHistory(
  activities: readonly MetricActivity[],
): PersonalRecordHistoryItem[] {
  const chronological = [...activities].sort(
    (a, b) => a.startedAt.getTime() - b.startedAt.getTime(),
  );

  const bestSoFar = new Map<RecordDistanceKey, number>();
  const milestones: Omit<PersonalRecordHistoryItem, 'isCurrent'>[] = [];

  for (const act of chronological) {
    if (!act.bestEfforts) continue;
    for (const effort of act.bestEfforts) {
      if (!Number.isInteger(effort.durationS) || effort.durationS <= 0) continue;
      const prevBest = bestSoFar.get(effort.distanceKey);
      if (prevBest === undefined || effort.durationS < prevBest) {
        bestSoFar.set(effort.distanceKey, effort.durationS);
        milestones.push({
          distanceKey: effort.distanceKey,
          durationS: effort.durationS,
          activityId: act.id,
          achievedAt: act.startedAt,
        });
      }
    }
  }

  const lastIndexByKey = new Map<RecordDistanceKey, number>();
  milestones.forEach((m, idx) => lastIndexByKey.set(m.distanceKey, idx));

  return milestones.map((m, idx) => ({
    ...m,
    isCurrent: lastIndexByKey.get(m.distanceKey) === idx,
  }));
}

export function getCurrentRecordsMap(
  history: readonly PersonalRecordHistoryItem[],
): Record<RecordDistanceKey, PersonalRecordHistoryItem | null> {
  const map: Record<RecordDistanceKey, PersonalRecordHistoryItem | null> = {
    '5K': null,
    '10K': null,
    '21.1K': null,
    '42.2K': null,
  };
  for (const key of RECORD_DISTANCES) {
    map[key] = history.find((item) => item.distanceKey === key && item.isCurrent) ?? null;
  }
  return map;
}
