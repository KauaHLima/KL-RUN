import { describe, expect, it } from 'vitest';
import { scrubSentryEvent } from './sentry-scrub';

describe('scrubSentryEvent', () => {
  it('removes PII, health data, coordinates, tokens and cookies while preserving user.id', () => {
    const clean = scrubSentryEvent({
      user: { id: 'usr-1', email: 'atleta@teste.com', ip_address: '1.2.3.4' },
      request: {
        cookies: { session: 'secret' },
        headers: { authorization: 'Bearer abc', 'x-request-id': 'req-1' },
        data: { anamnesis: { injury: 'joelho' }, latitude: -23.55, distanceM: 5000 },
      },
      extra: { telefone: '11999990000', orgId: 'org-1' },
    });

    expect(clean.user).toEqual({ id: 'usr-1' });
    expect((clean.request as Record<string, unknown>).cookies).toBeUndefined();
    expect((clean.request as Record<string, unknown>).headers).toEqual({
      authorization: '[REDACTED]',
      'x-request-id': 'req-1',
    });
    expect((clean.request as Record<string, unknown>).data).toEqual({
      anamnesis: '[REDACTED]',
      latitude: '[REDACTED]',
      distanceM: 5000,
    });
    expect(clean.extra).toEqual({ telefone: '[REDACTED]', orgId: 'org-1' });
  });
});
