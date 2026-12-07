import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ForbiddenError } from '@/lib/errors';
import { parseEnv, resetEnvCacheForTests } from '@/lib/env';

const signUpSpy = vi.fn();

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: { signUp: signUpSpy },
    from: vi.fn(),
    rpc: vi.fn(),
  })),
}));

import { registerByInvitation } from './service';

describe('MINORS_ENABLED=false production guard', () => {
  beforeEach(() => {
    signUpSpy.mockReset();
    resetEnvCacheForTests();
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://cadencia.app');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://prod.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon-key');
    vi.stubEnv('MINORS_ENABLED', 'false');
  });

  it('defaults MINORS_ENABLED to false when omitted in production', () => {
    const parsed = parseEnv({
      NODE_ENV: 'production',
      NEXT_PUBLIC_APP_URL: 'https://cadencia.app',
      NEXT_PUBLIC_SUPABASE_URL: 'https://prod.supabase.co',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon-key',
    });
    expect(parsed.MINORS_ENABLED).toBe(false);
  });

  it('blocks under-18 signup BEFORE calling supabase.auth.signUp', async () => {
    const nowYear = new Date().getUTCFullYear();
    const minorBirthDate = `${nowYear - 17}-12-31`;

    await expect(
      registerByInvitation({
        token: 'token-ficticio-para-teste-123456',
        fullName: 'Atleta Menor Fictício',
        email: 'menor@ficticio.test',
        password: 'Password!123',
        birthDate: minorBirthDate,
        termsAccepted: true,
        healthDataAccepted: false,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    expect(signUpSpy).not.toHaveBeenCalled();
  });
});
