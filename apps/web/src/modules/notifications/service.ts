import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  shouldSendPushNotification,
  type NotificationKind,
  type NotificationPreferences,
} from '@/domain/notifications/quiet-hours';
import { createExpoPushProvider, isExpoPushToken } from '@/integrations/push/expo-push-provider';
import { createWebPushProvider } from '@/integrations/push/web-push-provider';
import { getServerSession } from '@/lib/auth/session';
import { ForbiddenError, ValidationError } from '@/lib/errors';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export interface NotificationItem {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  href: string | null;
  readAt: string | null;
  createdAt: string;
}

export async function listMyNotifications(): Promise<NotificationItem[]> {
  const [session, supabase] = await Promise.all([
    getServerSession(),
    createSupabaseServerClient(),
  ]);
  if (!session) return [];

  const { data } = await supabase
    .from('notifications')
    .select('id, kind, title, body, href, read_at, created_at')
    .eq('user_id', session.user.id)
    .order('created_at', { ascending: false })
    .limit(30);

  return (data ?? []).map((row) => ({
    id: String(row.id),
    kind: row.kind as NotificationKind,
    title: String(row.title),
    body: String(row.body),
    href: row.href ? String(row.href) : null,
    readAt: row.read_at ? String(row.read_at) : null,
    createdAt: String(row.created_at),
  }));
}

export async function markNotificationRead(id: string) {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) throw new ForbiddenError();

  await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', authData.user.id);
}

export async function savePushSubscription(input: {
  endpoint: string;
  p256dh: string;
  auth: string;
}) {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) throw new ForbiddenError();

  const { data: m } = await supabase
    .from('memberships')
    .select('org_id')
    .eq('user_id', authData.user.id)
    .eq('status', 'active')
    .limit(1)
    .maybeSingle();
  if (!m) throw new ForbiddenError();

  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      org_id: m.org_id,
      user_id: authData.user.id,
      endpoint: input.endpoint,
      p256dh: input.p256dh,
      auth: input.auth,
    },
    { onConflict: 'endpoint' },
  );
  if (error) throw new ValidationError('Não foi possível salvar a assinatura de push.');
}

export async function updateNotificationPreferences(prefs: NotificationPreferences) {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) throw new ForbiddenError();

  const { error } = await supabase
    .from('profiles')
    .update({
      quiet_hours_start: prefs.quietHoursStart,
      quiet_hours_end: prefs.quietHoursEnd,
      notify_workout_published: prefs.workoutPublished,
      notify_feedback_replied: prefs.feedbackReplied,
      notify_daily_reminder: prefs.dailyReminder,
    })
    .eq('id', authData.user.id);
  if (error) throw new ValidationError('Não foi possível salvar as preferências.');
}

export async function dispatchNotificationEvent(input: {
  orgId: string;
  userId: string;
  kind: NotificationKind;
  title: string;
  body: string;
  href?: string;
}) {
  const supabase = await createSupabaseServerClient();
  await supabase.from('notifications').insert({
    org_id: input.orgId,
    user_id: input.userId,
    kind: input.kind,
    title: input.title,
    body: input.body,
    href: input.href ?? null,
  });

  const { data: profile } = await supabase
    .from('profiles')
    .select(
      'timezone, quiet_hours_start, quiet_hours_end, notify_workout_published, notify_feedback_replied, notify_daily_reminder',
    )
    .eq('id', input.userId)
    .maybeSingle();

  const prefs: NotificationPreferences = {
    quietHoursStart: Number(
      profile?.quiet_hours_start ?? DEFAULT_NOTIFICATION_PREFERENCES.quietHoursStart,
    ),
    quietHoursEnd: Number(
      profile?.quiet_hours_end ?? DEFAULT_NOTIFICATION_PREFERENCES.quietHoursEnd,
    ),
    workoutPublished: Boolean(profile?.notify_workout_published ?? true),
    feedbackReplied: Boolean(profile?.notify_feedback_replied ?? true),
    dailyReminder: Boolean(profile?.notify_daily_reminder ?? true),
  };

  const allowed = shouldSendPushNotification({
    kind: input.kind,
    instant: new Date(),
    timezone: String(profile?.timezone ?? 'America/Sao_Paulo'),
    preferences: prefs,
  });
  if (!allowed) return;

  const { data: subs } = await supabase
    .from('push_subscriptions')
    .select('endpoint, p256dh, auth')
    .eq('user_id', input.userId);

  const webPush = createWebPushProvider();
  const expoPush = createExpoPushProvider();
  for (const sub of subs ?? []) {
    const endpoint = String(sub.endpoint);
    const provider = isExpoPushToken(endpoint) ? expoPush : webPush;
    await provider.send(
      {
        endpoint,
        p256dh: String(sub.p256dh),
        auth: String(sub.auth),
      },
      { title: input.title, body: input.body, href: input.href },
    );
  }
}
