import crypto from 'node:crypto';
import { getEnv } from '@/lib/env';
import type {
  ActivityProvider,
  GarminOAuthTokens,
  WorkoutPublisher,
} from './port';

export function verifyHmacSha256(
  rawBody: string,
  signatureHeader: string | null,
  secret: string | undefined,
): boolean {
  if (!signatureHeader || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const cleanProvided = signatureHeader.replace(/^sha256=/i, '').trim();
  const a = Buffer.from(cleanProvided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createGarminProvider(): ActivityProvider & WorkoutPublisher {
  const env = getEnv();
  const baseUrl = env.GARMIN_API_BASE_URL.replace(/\/$/, '');
  const clientId = env.GARMIN_CLIENT_ID ?? '';
  const clientSecret = env.GARMIN_CLIENT_SECRET ?? '';

  return {
    mode: 'garmin',

    buildAuthorizeUrl({ state, redirectUri }) {
      const params = new URLSearchParams({
        response_type: 'code',
        client_id: clientId,
        redirect_uri: redirectUri,
        state,
        scope: 'activity:read workout:write',
      });
      return `https://connect.garmin.com/oauth2Confirm?${params.toString()}`;
    },

    async exchangeCode({ code, redirectUri }): Promise<GarminOAuthTokens> {
      const res = await fetch(`${baseUrl}/oauth2/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: clientId,
          client_secret: clientSecret,
          code,
          redirect_uri: redirectUri,
        }),
      });
      if (!res.ok) throw new Error(`GARMIN_OAUTH_HTTP_${res.status}`);
      const json = (await res.json()) as {
        access_token: string;
        refresh_token?: string;
        expires_in?: number;
        user_id?: string;
      };
      return {
        accessToken: json.access_token,
        refreshToken: json.refresh_token,
        expiresAt: json.expires_in ? Date.now() + json.expires_in * 1000 : undefined,
        externalUserId: json.user_id ?? `garmin_${crypto.randomUUID().slice(0, 12)}`,
      };
    },

    async revokeTokens(tokens) {
      await fetch(`${baseUrl}/wellness-api/rest/user/registration`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tokens.accessToken}` },
      }).catch(() => undefined);
    },

    async downloadFitFile({ callbackUrl, tokens }) {
      const res = await fetch(callbackUrl, {
        headers: { Authorization: `Bearer ${tokens.accessToken}` },
      });
      if (!res.ok) throw new Error(`GARMIN_FIT_DOWNLOAD_${res.status}`);
      return new Uint8Array(await res.arrayBuffer());
    },

    verifyWebhookSignature(rawBody, signatureHeader) {
      return verifyHmacSha256(rawBody, signatureHeader, env.GARMIN_WEBHOOK_SECRET);
    },

    async publishWorkout({ tokens, payload }) {
      const res = await fetch(`${baseUrl}/training-api/workout/v2`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokens.accessToken}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`GARMIN_WORKOUT_PUSH_${res.status}`);
      const data = (await res.json()) as { workoutId?: string | number };
      return { garminWorkoutId: String(data.workoutId ?? '') };
    },
  };
}
