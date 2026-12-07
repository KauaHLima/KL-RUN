import { createLogger } from '@/lib/logger';
import type { PushPayload, PushProvider, PushSubscriptionTarget } from './port';

const EXPO_PUSH_ENDPOINT = 'https://exp.host/--/api/v2/push/send';

export function isExpoPushToken(endpoint: string): boolean {
  return /^ExponentPushToken\[.+\]$/.test(endpoint);
}

export function createExpoPushProvider(
  fetchImpl: typeof fetch = fetch,
): PushProvider {
  return {
    async send(target: PushSubscriptionTarget, payload: PushPayload) {
      const logger = createLogger();
      if (!isExpoPushToken(target.endpoint)) {
        return { delivered: false };
      }

      try {
        const res = await fetchImpl(EXPO_PUSH_ENDPOINT, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            to: target.endpoint,
            sound: 'default',
            title: payload.title,
            body: payload.body,
            data: { href: payload.href ?? '/hoje' },
          }),
        });
        return { delivered: res.ok };
      } catch {
        logger.warn('push.expo.delivery_failed');
        return { delivered: false };
      }
    },
  };
}
