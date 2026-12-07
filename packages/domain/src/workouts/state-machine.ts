export type WorkoutStatus = 'planned' | 'done' | 'partial' | 'skipped';

export const WORKOUT_TRANSITIONS: Readonly<Record<WorkoutStatus, readonly WorkoutStatus[]>> = {
  planned: ['done', 'partial', 'skipped'],
  skipped: ['planned', 'done', 'partial'],
  partial: ['done', 'planned'],
  done: ['partial', 'planned'],
};

export function canTransitionWorkoutStatus(
  current: WorkoutStatus,
  next: WorkoutStatus,
): boolean {
  return WORKOUT_TRANSITIONS[current].includes(next);
}

export function transitionWorkoutStatus(
  current: WorkoutStatus,
  next: WorkoutStatus,
): WorkoutStatus {
  if (!canTransitionWorkoutStatus(current, next)) {
    throw new Error(`INVALID_WORKOUT_TRANSITION: ${current} -> ${next}`);
  }
  return next;
}

export function getLocalDateInTimezone(instant: Date, timezone: string): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(instant);
}

export interface DeriveWorkoutStatusInput {
  readonly storedStatus: WorkoutStatus;
  readonly scheduledOn: string;
  readonly athleteTimezone: string;
  readonly now: Date;
}

/**
 * Deriva o estado 'skipped' no fuso do atleta usando o instante injetado (sem relógio global).
 */
export function deriveWorkoutStatus(input: DeriveWorkoutStatusInput): WorkoutStatus {
  if (input.storedStatus !== 'planned') {
    return input.storedStatus;
  }
  const athleteTodayIso = getLocalDateInTimezone(input.now, input.athleteTimezone);
  if (input.scheduledOn < athleteTodayIso) {
    return 'skipped';
  }
  return 'planned';
}
