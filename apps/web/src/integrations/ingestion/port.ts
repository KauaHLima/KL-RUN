import type { BestEffortEntry } from '@/domain/metrics/metrics';
import type { RouteLineStringGeoJson } from '@/domain/activities/route';

export type ActivityFileKind = 'fit' | 'gpx';

export interface ActivityIngestionInput {
  readonly orgId: string;
  readonly athleteId: string;
  readonly storagePath: string;
  readonly fileKind: ActivityFileKind;
  readonly fallbackDurationS?: number;
}

export interface IngestedActivityRecord {
  readonly id: string;
  readonly fileHash: string;
  readonly distanceM: number;
  readonly durationS: number;
  readonly avgPaceSecPerKm: number | null;
  readonly avgHr: number | null;
  readonly elevationGainM: number;
  readonly bestEfforts: readonly BestEffortEntry[];
  readonly routeGeoJson: RouteLineStringGeoJson | null;
}

export type ActivityIngestionResult =
  | { readonly status: 'ready'; readonly activity: IngestedActivityRecord }
  | { readonly status: 'duplicate'; readonly existingActivityId: string };

export interface ActivityIngestion {
  ingest(input: ActivityIngestionInput): Promise<ActivityIngestionResult>;
}
