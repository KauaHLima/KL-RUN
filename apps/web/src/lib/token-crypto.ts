import crypto from 'node:crypto';

const ALGO = 'aes-256-gcm';
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

function deriveKey(secret: string): Buffer {
  // Aceita chave hex de 64 chars (32 bytes) ou deriva SHA-256 determinístico de 32 bytes
  if (/^[0-9a-fA-F]{64}$/.test(secret)) {
    return Buffer.from(secret, 'hex');
  }
  return crypto.createHash('sha256').update(secret).digest();
}

export function encryptTokens(payload: Record<string, unknown>, secret: string): Buffer {
  if (!secret || secret.length < 32) {
    throw new Error('INVALID_ENCRYPTION_KEY: Chave de criptografia ausente ou curta.');
  }
  const key = deriveKey(secret);
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGO, key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, ciphertext]);
}

export function decryptTokens<T extends Record<string, unknown>>(
  encrypted: Buffer,
  secret: string,
): T {
  if (encrypted.length <= IV_LENGTH + AUTH_TAG_LENGTH) {
    throw new Error('CORRUPTED_CIPHERTEXT');
  }
  const key = deriveKey(secret);
  const iv = encrypted.subarray(0, IV_LENGTH);
  const authTag = encrypted.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const ciphertext = encrypted.subarray(IV_LENGTH + AUTH_TAG_LENGTH);

  const decipher = crypto.createDecipheriv(ALGO, key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return JSON.parse(decrypted.toString('utf8')) as T;
}

export function bufferToPgByteaHex(buf: Buffer): string {
  return `\\x${buf.toString('hex')}`;
}

export function pgByteaHexToBuffer(hex: string): Buffer {
  const clean = hex.startsWith('\\x') ? hex.slice(2) : hex;
  return Buffer.from(clean, 'hex');
}
