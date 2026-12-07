import { describe, expect, it } from 'vitest';
import {
  bufferToPgByteaHex,
  decryptTokens,
  encryptTokens,
  pgByteaHexToBuffer,
} from './token-crypto';

describe('AES-256-GCM token encryption', () => {
  const keyA = 'a'.repeat(64);
  const keyB = 'b'.repeat(64);

  it('encrypts and decrypts OAuth tokens with unique IVs and bytea roundtrip', () => {
    const tokens = { accessToken: 'tok-123', refreshToken: 'ref-456', expiresAt: 1790000000 };
    const enc1 = encryptTokens(tokens, keyA);
    const enc2 = encryptTokens(tokens, keyA);

    expect(enc1.equals(enc2)).toBe(false);
    expect(enc1.toString('utf8')).not.toContain('tok-123');

    const bytea = bufferToPgByteaHex(enc1);
    const restored = decryptTokens<typeof tokens>(pgByteaHexToBuffer(bytea), keyA);
    expect(restored).toEqual(tokens);
  });

  it('rejects wrong key and tampered ciphertext', () => {
    const enc = encryptTokens({ accessToken: 'secret' }, keyA);
    expect(() => decryptTokens(enc, keyB)).toThrow();

    const tampered = Buffer.from(enc);
    tampered[tampered.length - 1] = (tampered[tampered.length - 1] ?? 0) ^ 0xff;
    expect(() => decryptTokens(tampered, keyA)).toThrow();
  });
});
