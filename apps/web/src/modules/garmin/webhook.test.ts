import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createSimulatedGarminProvider } from '@/integrations/garmin/simulated-provider';
import { processGarminWebhook, type GarminWebhookGateway } from './webhook';

function sign(raw: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(raw).digest('hex');
}

function createMockGarminGateway(secret = 'garmin-secret') {
  const provider = createSimulatedGarminProvider(secret);
  const events = new Set<string>();
  const externalIds = new Set<string>();
  let inserts = 0;

  const gateway: GarminWebhookGateway = {
    verifySignature: (raw, sig) => provider.verifyWebhookSignature(raw, sig),
    async recordEventOnce(eventId) {
      if (events.has(eventId)) return 'duplicate';
      events.add(eventId);
      return 'inserted';
    },
    async findIntegrationByExternalUser(externalUserId) {
      if (externalUserId !== 'g-user-1') return null;
      return {
        orgId: 'org-1',
        athleteId: 'ath-1',
        timezone: 'America/Sao_Paulo',
        privacyRadiusM: 300,
        tokens: { accessToken: 'tok', externalUserId: 'g-user-1' },
      };
    },
    async hasActivityByExternalId(extId) {
      return externalIds.has(extId);
    },
    async downloadFit() {
      return new Uint8Array();
    },
    async listPlannedWorkouts() {
      return [
        {
          id: 'wo-today',
          athleteId: 'ath-1',
          scheduledOn: '2026-12-07',
          plannedDistanceM: 10000,
          status: 'planned',
        },
      ];
    },
    async insertGarminActivity(rec) {
      inserts += 1;
      externalIds.add(rec.externalId);
      return `act-${inserts}`;
    },
  };

  return { gateway, getInserts: () => inserts };
}

describe('Garmin webhook idempotency & signature', () => {
  const secret = 'garmin-secret';

  it('rejects invalid HMAC signature with 401', async () => {
    const { gateway, getInserts } = createMockGarminGateway(secret);
    const raw = JSON.stringify({
      eventId: 'evt-1',
      externalUserId: 'g-user-1',
      externalActivityId: 'ga-1',
      startedAtIso: '2026-12-07T10:00:00Z',
      distanceM: 10000,
      durationS: 2700,
    });

    const res = await processGarminWebhook({
      rawBodyText: raw,
      signatureHeader: 'bad-sig',
      gateway,
    });
    expect(res.status).toBe(401);
    expect(getInserts()).toBe(0);
  });

  it('ignores duplicate webhook eventId and deduplicates by source+external_id', async () => {
    const { gateway, getInserts } = createMockGarminGateway(secret);
    const raw = JSON.stringify({
      eventId: 'evt-garmin-1',
      externalUserId: 'g-user-1',
      externalActivityId: 'ga-100',
      startedAtIso: '2026-12-07T10:00:00Z',
      distanceM: 9800,
      durationS: 2650,
    });
    const sig = sign(raw, secret);

    const first = await processGarminWebhook({ rawBodyText: raw, signatureHeader: sig, gateway });
    expect(first.status).toBe(200);
    if (first.status === 200) {
      expect(first.body.activityId).toBe('act-1');
      expect(first.body.suggestedWorkoutId).toBe('wo-today');
    }

    // Mesmo eventId -> ignorado por webhook_events
    const dupEvent = await processGarminWebhook({ rawBodyText: raw, signatureHeader: sig, gateway });
    expect(dupEvent).toEqual({ status: 200, body: { ok: true, duplicate: true } });
    expect(getInserts()).toBe(1);

    // Novo eventId mas mesmo externalActivityId -> deduplicado por source+external_id
    const raw2 = JSON.stringify({
      eventId: 'evt-garmin-2',
      externalUserId: 'g-user-1',
      externalActivityId: 'ga-100',
      startedAtIso: '2026-12-07T10:00:00Z',
      distanceM: 9800,
      durationS: 2650,
    });
    const dupExt = await processGarminWebhook({
      rawBodyText: raw2,
      signatureHeader: sign(raw2, secret),
      gateway,
    });
    expect(dupExt).toEqual({ status: 200, body: { ok: true, duplicate: true } });
    expect(getInserts()).toBe(1);
  });
});
