import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Errors } from '../common/errors.js';
import {
  decryptSecret,
  encryptSecret,
  parseEncryptionKey,
  type EncryptedSecret,
} from '../common/utilities/encryption.js';

/**
 * Wraps AES-256-GCM with the configured deployment key.
 *
 * The key is read from `STORAGE_ENCRYPTION_KEY` (base64, 32 bytes) and is
 * deliberately separate from `SESSION_SECRET`. The active key version is
 * written next to every ciphertext so future rotation can select key material
 * by version.
 */
@Injectable()
export class CredentialCipherService {
  constructor(private readonly config: ConfigService) {}

  get isConfigured(): boolean {
    return Boolean(this.config.get<string>('STORAGE_ENCRYPTION_KEY'));
  }

  get keyVersion(): string {
    return this.config.get<string>('STORAGE_ENCRYPTION_KEY_VERSION') ?? 'v1';
  }

  encrypt(plaintext: string): EncryptedSecret {
    return encryptSecret(plaintext, this.key(), this.keyVersion);
  }

  decrypt(secret: EncryptedSecret): string {
    return decryptSecret(secret, this.key());
  }

  private key(): Buffer {
    const raw = this.config.get<string>('STORAGE_ENCRYPTION_KEY');
    if (!raw) {
      throw Errors.storageEncryptionUnavailable(
        'Storage credential encryption is not configured. Set STORAGE_ENCRYPTION_KEY.',
      );
    }
    try {
      return parseEncryptionKey(raw);
    } catch {
      throw Errors.storageEncryptionUnavailable(
        'Storage credential encryption key is invalid.',
      );
    }
  }
}
