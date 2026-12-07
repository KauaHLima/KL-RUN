import crypto from 'node:crypto';
import { getEnv } from '@/lib/env';
import { createGarminProvider, verifyHmacSha256 } from './garmin-provider';
import type { ActivityProvider, GarminOAuthTokens, WorkoutPublisher } from './port';

export function createSimulatedGarminProvider(
  webhookSecret = 'simulated-garmin-secret',
): ActivityProvider & WorkoutPublisher {
  return {
    mode: 'simulated',

    buildAuthorizeUrl({ state, redirectUri }) {
      const url = new URL(redirectUri);
      url.searchParams.set('code', 'sim_garmin_code');
      url.searchParams.set('state', state);
      return url.toString();
    },

    async exchangeCode(): Promise<GarminOAuthTokens> {
      return {
        accessToken: `sim_access_${crypto.randomUUID().slice(0, 12)}`,
        refreshToken: `sim_refresh_${crypto.randomUUID().slice(0, 12)}`,
        expiresAt: Date.now() + 86_400_000,
        externalUserId: `garmin_sim_${crypto.randomUUID().slice(0, 10)}`,
      };
    },

    async revokeTokens() {
      return undefined;
    },

    async downloadFitFile() {
      return new Uint8Array();
    },

    verifyWebhookSignature(rawBody, signatureHeader) {
      return verifyHmacSha256(rawBody, signatureHeader, webhookSecret);
    },

    async publishWorkout() {
      return { garminWorkoutId: `garmin_wo_${crypto.randomUUID().slice(0, 10)}` };
    },
  };
}

export function getGarminProvider(): ActivityProvider & WorkoutPublisher {
  const env = getEnv();
  if (env.GARMIN_CLIENT_ID && env.GARMIN_CLIENT_SECRET) {
    return createGarminProvider();
  }
  return createSimulatedGarminProvider(env.GARMIN_WEBHOOK_SECRET ?? 'simulated-garmin-secret');
}
