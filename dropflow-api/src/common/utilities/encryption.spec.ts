import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { decryptSecret, encryptSecret, parseEncryptionKey } from './encryption.js';

const key = randomBytes(32);
const plaintext = JSON.stringify({
  accessKeyId: 'AKIAEXAMPLE',
  secretAccessKey: 'super-secret-value',
});

describe('storage credential encryption', () => {
  it('round-trips a secret and records the key version', () => {
    const secret = encryptSecret(plaintext, key, 'v1');
    expect(secret.keyVersion).toBe('v1');
    expect(secret.iv).not.toBe('');
    expect(secret.tag).not.toBe('');
    expect(secret.ciphertext).not.toContain('super-secret-value');
    expect(decryptSecret(secret, key)).toBe(plaintext);
  });

  it('uses a fresh IV and ciphertext for every call', () => {
    const first = encryptSecret(plaintext, key, 'v1');
    const second = encryptSecret(plaintext, key, 'v1');
    expect(first.iv).not.toBe(second.iv);
    expect(first.ciphertext).not.toBe(second.ciphertext);
  });

  it('rejects a tampered ciphertext or authentication tag', () => {
    const tamperedCiphertext = encryptSecret(plaintext, key, 'v1');
    tamperedCiphertext.ciphertext = Buffer.from('tampered').toString('base64');
    expect(() => decryptSecret(tamperedCiphertext, key)).toThrow();

    const tamperedTag = encryptSecret(plaintext, key, 'v1');
    tamperedTag.tag = Buffer.from('tampered').toString('base64');
    expect(() => decryptSecret(tamperedTag, key)).toThrow();
  });

  it('rejects decryption with the wrong key', () => {
    const secret = encryptSecret(plaintext, key, 'v1');
    expect(() => decryptSecret(secret, randomBytes(32))).toThrow();
  });

  it('requires exactly 32 key bytes', () => {
    expect(parseEncryptionKey(key.toString('base64'))).toHaveLength(32);
    expect(() => parseEncryptionKey(randomBytes(16).toString('base64'))).toThrow();
    expect(() => parseEncryptionKey(randomBytes(31).toString('base64'))).toThrow();
  });
});
