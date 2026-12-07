import { describe, expect, it } from 'vitest';
import {
  assertValidGuardianConsent,
  canMinorCollectData,
  DEFAULT_MINOR_SETTINGS,
  evaluateMinorEligibility,
  shouldSendNotificationWithMinorProtection,
} from './protection';

describe('minors protection domain (ECA Digital + LGPD)', () => {
  it('enforces MINORS_ENABLED flag and minimum age (12)', () => {
    expect(
      evaluateMinorEligibility({
        birthDateIso: '2011-05-10',
        todayIso: '2026-12-07',
        minorsEnabled: false,
      }),
    ).toEqual({ allowed: false, reason: 'MINORS_DISABLED' });

    expect(
      evaluateMinorEligibility({
        birthDateIso: '2016-05-10',
        todayIso: '2026-12-07',
        minorsEnabled: true,
        minAge: 12,
      }),
    ).toEqual({ allowed: false, reason: 'UNDER_MIN_AGE' });

    expect(
      evaluateMinorEligibility({
        birthDateIso: '2011-05-10',
        todayIso: '2026-12-07',
        minorsEnabled: true,
      }),
    ).toEqual({
      allowed: true,
      isMinor: true,
      age: 15,
      requiresGuardianVerification: true,
    });
  });

  it('blocks minor data collection without verified guardian consent and blocks self-approval', () => {
    expect(
      canMinorCollectData({
        isMinor: true,
        guardianVerified: false,
        hasGuardianConsent: true,
      }),
    ).toBe(false);
    expect(
      canMinorCollectData({
        isMinor: true,
        guardianVerified: true,
        hasGuardianConsent: true,
      }),
    ).toBe(true);

    expect(() =>
      assertValidGuardianConsent({
        minorId: 'u-minor',
        grantedBy: 'u-minor',
        guardianVerified: true,
      }),
    ).toThrow(/MINOR_SELF_CONSENT_FORBIDDEN/);

    expect(() =>
      assertValidGuardianConsent({
        minorId: 'u-minor',
        grantedBy: 'u-guard',
        guardianVerified: false,
      }),
    ).toThrow(/GUARDIAN_VERIFICATION_REQUIRED/);
  });

  it('enforces protective defaults and mandatory 21h–7h quiet hours for minors', () => {
    expect(DEFAULT_MINOR_SETTINGS).toEqual({
      profileVisibility: 'private',
      storiesEnabled: false,
      couponsEnabled: false,
      shareExternal: false,
    });

    // 22:00 em Brasília (01:00 UTC) -> bloqueado para menor mesmo com quietHours desativado nas prefs
    const nightBrasilia = new Date('2026-12-08T01:00:00Z');
    expect(
      shouldSendNotificationWithMinorProtection({
        isMinor: true,
        kind: 'workout_published',
        instant: nightBrasilia,
        timezone: 'America/Sao_Paulo',
        preferences: {
          quietHoursStart: 0,
          quietHoursEnd: 0,
          workoutPublished: true,
          feedbackReplied: true,
          dailyReminder: true,
        },
      }),
    ).toBe(false);
  });
});
