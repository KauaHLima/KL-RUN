import { calculateAgeYears } from '../auth/age';
import {
  isWithinQuietHours,
  type NotificationKind,
  type NotificationPreferences,
} from '../notifications/quiet-hours';

export const DEFAULT_MIN_MINOR_AGE = 12;

export interface MinorProtectiveSettings {
  readonly profileVisibility: 'private' | 'org_only';
  readonly storiesEnabled: boolean;
  readonly couponsEnabled: boolean;
  readonly shareExternal: boolean;
}

/** Padrão protetivo obrigatório (RF-25, RN-08, RN-09). */
export const DEFAULT_MINOR_SETTINGS: MinorProtectiveSettings = {
  profileVisibility: 'private',
  storiesEnabled: false,
  couponsEnabled: false,
  shareExternal: false,
};

export type MinorEligibilityResult =
  | { readonly allowed: true; readonly isMinor: false; readonly age: number }
  | {
      readonly allowed: true;
      readonly isMinor: true;
      readonly age: number;
      readonly requiresGuardianVerification: true;
    }
  | {
      readonly allowed: false;
      readonly reason: 'INVALID_BIRTH_DATE' | 'UNDER_MIN_AGE' | 'MINORS_DISABLED';
    };

export function evaluateMinorEligibility(input: {
  birthDateIso: string;
  todayIso: string;
  minorsEnabled: boolean;
  minAge?: number;
}): MinorEligibilityResult {
  const minAge = input.minAge ?? DEFAULT_MIN_MINOR_AGE;
  const age = calculateAgeYears(input.birthDateIso, input.todayIso);
  if (age === null) return { allowed: false, reason: 'INVALID_BIRTH_DATE' };

  if (age >= 18) {
    return { allowed: true, isMinor: false, age };
  }

  if (!input.minorsEnabled) {
    return { allowed: false, reason: 'MINORS_DISABLED' };
  }

  if (age < minAge) {
    return { allowed: false, reason: 'UNDER_MIN_AGE' };
  }

  return {
    allowed: true,
    isMinor: true,
    age,
    requiresGuardianVerification: true,
  };
}

export function canMinorCollectData(input: {
  isMinor: boolean;
  guardianVerified: boolean;
  hasGuardianConsent: boolean;
}): boolean {
  if (!input.isMinor) return true;
  return input.guardianVerified && input.hasGuardianConsent;
}

export function assertValidGuardianConsent(input: {
  minorId: string;
  grantedBy: string | null;
  guardianVerified: boolean;
}): void {
  if (!input.grantedBy || input.grantedBy === input.minorId) {
    throw new Error('MINOR_SELF_CONSENT_FORBIDDEN');
  }
  if (!input.guardianVerified) {
    throw new Error('GUARDIAN_VERIFICATION_REQUIRED');
  }
}

/**
 * RN-09: Para menores, silêncio noturno (21h–7h no fuso do atleta) é obrigatório e inegociável.
 */
export function shouldSendNotificationWithMinorProtection(input: {
  isMinor: boolean;
  kind: NotificationKind;
  instant: Date;
  timezone: string;
  preferences: NotificationPreferences;
}): boolean {
  const { isMinor, kind, preferences } = input;
  if (kind === 'workout_published' && !preferences.workoutPublished) return false;
  if (kind === 'feedback_replied' && !preferences.feedbackReplied) return false;
  if (kind === 'daily_reminder' && !preferences.dailyReminder) return false;

  if (isMinor) {
    const inMandatoryQuiet = isWithinQuietHours({
      instant: input.instant,
      timezone: input.timezone,
      quietHoursStart: 21,
      quietHoursEnd: 7,
    });
    if (inMandatoryQuiet) return false;
  }

  return !isWithinQuietHours({
    instant: input.instant,
    timezone: input.timezone,
    quietHoursStart: preferences.quietHoursStart,
    quietHoursEnd: preferences.quietHoursEnd,
  });
}
