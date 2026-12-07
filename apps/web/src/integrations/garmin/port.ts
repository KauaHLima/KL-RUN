import type { GarminTrainingPayload } from '@/domain/workouts/garmin-translator';

export interface GarminOAuthTokens {
  readonly accessToken: string;
  readonly refreshToken?: string;
  readonly expiresAt?: number;
  readonly externalUserId: string;
}

export interface ActivityProvider {
  readonly mode: 'garmin' | 'simulated';
  buildAuthorizeUrl(input: { state: string; redirectUri: string }): string;
  exchangeCode(input: { code: string; redirectUri: string }): Promise<GarminOAuthTokens>;
  revokeTokens(tokens: GarminOAuthTokens): Promise<void>;
  downloadFitFile(input: { callbackUrl: string; tokens: GarminOAuthTokens }): Promise<Uint8Array>;
  verifyWebhookSignature(rawBody: string, signatureHeader: string | null): boolean;
}

export interface WorkoutPublisher {
  readonly mode: 'garmin' | 'simulated';
  publishWorkout(input: {
    tokens: GarminOAuthTokens;
    payload: GarminTrainingPayload;
  }): Promise<{ garminWorkoutId: string }>;
}
