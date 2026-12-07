import webpush from 'web-push';
import { getEnv } from '@/lib/env';
import { createLogger } from '@/lib/logger';
import type { PushPayload, PushProvider, PushSubscriptionTarget } from './port';

export function createWebPushProvider(): PushProvider {
  return {
    async send(target: PushSubscriptionTarget, payload: PushPayload) {
      const env = getEnv();
      const logger = createLogger();

      if (
        !env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||
        !env.VAPID_PRIVATE_KEY ||
        !env.VAPID_SUBJECT
      ) {
        logger.warn('push.vapid_not_configured');
        return { delivered: false };
      }

      webpush.setVapidDetails(
        env.VAPID_SUBJECT,
        env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
        env.VAPID_PRIVATE_KEY,
      );

      try {
        await webpush.sendNotification(
          {
            endpoint: target.endpoint,
            keys: { p256dh: target.p256dh, auth: target.auth },
          },
          JSON.stringify(payload),
        );
        return { delivered: true };
      } catch {
        logger.warn('push.delivery_failed');
        return { delivered: false };
      }
    },
  };
}
