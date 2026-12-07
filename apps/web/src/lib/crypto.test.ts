import { describe, expect, it } from 'vitest';
import { generateInviteToken, hashInviteToken } from './crypto';

describe('invite token crypto', () => {
  it('generates high-entropy tokens and hashes deterministically with SHA-256', () => {
    const tokenA = generateInviteToken();
    const tokenB = generateInviteToken();
    expect(tokenA).not.toBe(tokenB);
    expect(tokenA.length).toBeGreaterThanOrEqual(40);

    const hash1 = hashInviteToken(tokenA);
    const hash2 = hashInviteToken(tokenA);
    expect(hash1).toBe(hash2);
    expect(hash1).toMatch(/^[a-f0-9]{64}$/);
    expect(hash1).not.toContain(tokenA);
  });
});
