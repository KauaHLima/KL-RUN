import { describe, expect, it } from 'vitest';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  isWithinQuietHours,
  shouldSendPushNotification,
} from './quiet-hours';

describe('notifications quiet hours & preferences', () => {
  it('blocks notifications during 21h–7h in athlete timezone (Brasília)', () => {
    // 2026-12-08T00:30:00Z = 21:30 em America/Sao_Paulo -> silêncio noturno
    expect(
      isWithinQuietHours({
        instant: new Date('2026-12-08T00:30:00Z'),
        timezone: 'America/Sao_Paulo',
        quietHoursStart: 21,
        quietHoursEnd: 7,
      }),
    ).toBe(true);

    // 2026-12-08T09:30:00Z = 06:30 em America/Sao_Paulo -> ainda silêncio
    expect(
      isWithinQuietHours({
        instant: new Date('2026-12-08T09:30:00Z'),
        timezone: 'America/Sao_Paulo',
        quietHoursStart: 21,
        quietHoursEnd: 7,
      }),
    ).toBe(true);

    // 2026-12-08T11:00:00Z = 08:00 em America/Sao_Paulo -> permitido
    expect(
      isWithinQuietHours({
        instant: new Date('2026-12-08T11:00:00Z'),
        timezone: 'America/Sao_Paulo',
        quietHoursStart: 21,
        quietHoursEnd: 7,
      }),
    ).toBe(false);
  });

  it('respects daytime quiet window and per-type toggles', () => {
    const noonBrasilia = new Date('2026-12-08T15:00:00Z'); // 12:00 BRT
    expect(
      isWithinQuietHours({
        instant: noonBrasilia,
        timezone: 'America/Sao_Paulo',
        quietHoursStart: 12,
        quietHoursEnd: 14,
      }),
    ).toBe(true);

    expect(
      shouldSendPushNotification({
        kind: 'daily_reminder',
        instant: noonBrasilia,
        timezone: 'America/Sao_Paulo',
        preferences: { ...DEFAULT_NOTIFICATION_PREFERENCES, dailyReminder: false },
      }),
    ).toBe(false);

    expect(
      shouldSendPushNotification({
        kind: 'workout_published',
        instant: noonBrasilia,
        timezone: 'America/Sao_Paulo',
        preferences: DEFAULT_NOTIFICATION_PREFERENCES,
      }),
    ).toBe(true);
  });
});
