export type NotificationKind =
  | 'workout_published'
  | 'feedback_replied'
  | 'daily_reminder';

export interface NotificationPreferences {
  readonly quietHoursStart: number; // 0..23 (padrão 21)
  readonly quietHoursEnd: number; // 0..23 (padrão 7)
  readonly workoutPublished: boolean;
  readonly feedbackReplied: boolean;
  readonly dailyReminder: boolean;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  quietHoursStart: 21,
  quietHoursEnd: 7,
  workoutPublished: true,
  feedbackReplied: true,
  dailyReminder: true,
};

export function getLocalHourInTimezone(instant: Date, timezone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hour: '2-digit',
    hour12: false,
  }).formatToParts(instant);
  const hourStr = parts.find((p) => p.type === 'hour')?.value ?? '0';
  const hour = Number(hourStr);
  return hour === 24 ? 0 : hour;
}

export function isWithinQuietHours(input: {
  instant: Date;
  timezone: string;
  quietHoursStart: number;
  quietHoursEnd: number;
}): boolean {
  const { quietHoursStart, quietHoursEnd } = input;
  if (quietHoursStart === quietHoursEnd) return false;
  const hour = getLocalHourInTimezone(input.instant, input.timezone);

  if (quietHoursStart > quietHoursEnd) {
    // Janela noturna que cruza meia-noite (ex.: 21h às 7h)
    return hour >= quietHoursStart || hour < quietHoursEnd;
  }
  return hour >= quietHoursStart && hour < quietHoursEnd;
}

export function shouldSendPushNotification(input: {
  kind: NotificationKind;
  instant: Date;
  timezone: string;
  preferences: NotificationPreferences;
}): boolean {
  const { kind, preferences } = input;
  if (kind === 'workout_published' && !preferences.workoutPublished) return false;
  if (kind === 'feedback_replied' && !preferences.feedbackReplied) return false;
  if (kind === 'daily_reminder' && !preferences.dailyReminder) return false;

  return !isWithinQuietHours({
    instant: input.instant,
    timezone: input.timezone,
    quietHoursStart: preferences.quietHoursStart,
    quietHoursEnd: preferences.quietHoursEnd,
  });
}
