import { describe, expect, it } from 'vitest';
import { createLogger } from './logger';

describe('createLogger', () => {
  it('emits JSON with requestId and masks sensitive fields recursively', () => {
    const lines: string[] = [];
    const logger = createLogger('req-123', (line) => lines.push(line));

    logger.info('athlete.sync', {
      orgId: 'org-1',
      email: 'atleta@exemplo.com',
      telefone: '11999990000',
      anamnesis: { injury: 'joelho' },
      gps: { latitude: -23.55, longitude: -46.63 },
      nested: { token: 'secret-value', safeCount: 3 },
    });

    expect(lines).toHaveLength(1);
    const parsed = JSON.parse(lines[0] ?? '{}') as Record<string, unknown>;
    expect(parsed.requestId).toBe('req-123');
    expect(parsed.level).toBe('info');
    expect(parsed.context).toEqual({
      orgId: 'org-1',
      email: '[REDACTED]',
      telefone: '[REDACTED]',
      anamnesis: '[REDACTED]',
      gps: { latitude: '[REDACTED]', longitude: '[REDACTED]' },
      nested: { token: '[REDACTED]', safeCount: 3 },
    });
  });
});
