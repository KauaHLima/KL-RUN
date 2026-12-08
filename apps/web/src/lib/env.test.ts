import { describe, expect, it } from 'vitest';
import { parseEnv } from './env';

describe('parseEnv', () => {
  const validBase = {
    NODE_ENV: 'test',
    NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
    NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
    NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon-placeholder',
    MINORS_ENABLED: 'false',
  };

  it('parses valid environment and defaults MINORS_ENABLED to false', () => {
    const env = parseEnv(validBase);
    expect(env.MINORS_ENABLED).toBe(false);
    expect(env.NEXT_PUBLIC_APP_URL).toBe('http://localhost:3000');
  });

  it('treats empty optional env vars from .env.local as undefined (regression)', () => {
    const env = parseEnv({
      ...validBase,
      NEXT_PUBLIC_MAP_TILES_URL: '',
      SUPABASE_SERVICE_ROLE_KEY: '',
      NEXT_PUBLIC_SENTRY_DSN: '',
      INTEGRATIONS_ENCRYPTION_KEY: '',
      GARMIN_CLIENT_ID: '',
    });
    expect(env.NEXT_PUBLIC_MAP_TILES_URL).toBeUndefined();
    expect(env.SUPABASE_SERVICE_ROLE_KEY).toBeUndefined();
    expect(env.INTEGRATIONS_ENCRYPTION_KEY).toBeUndefined();
  });

  it('fails fast when required env vars are missing or invalid', () => {
    expect(() =>
      parseEnv({
        NEXT_PUBLIC_APP_URL: 'not-a-url',
      }),
    ).toThrow(/Variáveis de ambiente inválidas/);
  });
});
