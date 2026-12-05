import { Inject, Injectable } from '@nestjs/common';
import { Errors } from '../common/errors.js';
import type { OrganizationStorageConnection } from '../storage-connections/organization-storage-connection.entity.js';
import { CredentialCipherService } from './credential-cipher.service.js';
import { S3StorageService } from './s3-storage.service.js';
import { STORAGE_SERVICE, type StorageService } from './storage.interface.js';

interface Credentials {
  accessKeyId: string;
  secretAccessKey: string;
}

const MAX_CACHED_CLIENTS = 200;

/**
 * Resolves the storage client for a specific connection.
 *
 * `deployment_managed` connections always use the deployment adapter, whose
 * credentials come from the environment. Customer connections decrypt their
 * credentials and build an isolated S3 client. No mutable global bucket state
 * is used: the caller passes the connection it wants.
 *
 * Clients are cached by connection id + credential version + row update time,
 * so a credential or configuration change cannot reuse a stale client.
 */
@Injectable()
export class StorageResolverService {
  private readonly cache = new Map<string, StorageService>();

  constructor(
    @Inject(STORAGE_SERVICE) private readonly deployment: StorageService,
    private readonly cipher: CredentialCipherService,
  ) {}

  resolve(connection: OrganizationStorageConnection): StorageService {
    if (connection.provider === 'deployment_managed') {
      return this.deployment;
    }

    if (!connection.bucketName) {
      throw Errors.storageConnectionUnavailable('Storage connection is missing a bucket');
    }

    const cacheKey = [
      connection.id,
      connection.credentialsKeyVersion ?? 'none',
      connection.updatedAt?.getTime() ?? 0,
    ].join(':');
    const cached = this.cache.get(cacheKey);
    if (cached) return cached;

    const credentials = this.decryptCredentials(connection);
    const storage = new S3StorageService({
      driver: connection.provider === 'cloudflare_r2' ? 'r2' : 's3',
      bucket: connection.bucketName,
      region: connection.region ?? (connection.provider === 'cloudflare_r2' ? 'auto' : 'us-east-1'),
      endpoint: connection.endpoint ?? undefined,
      accessKeyId: credentials.accessKeyId,
      secretAccessKey: credentials.secretAccessKey,
      forcePathStyle: connection.provider === 'cloudflare_r2' || Boolean(connection.endpoint),
    });

    this.remember(cacheKey, storage);
    return storage;
  }

  /** Removes every cached client for a connection after an update/disconnect. */
  invalidate(connectionId: string): void {
    const prefix = `${connectionId}:`;
    for (const key of this.cache.keys()) {
      if (key.startsWith(prefix)) this.cache.delete(key);
    }
  }

  private decryptCredentials(connection: OrganizationStorageConnection): Credentials {
    if (
      !connection.credentialsCiphertext ||
      !connection.credentialsIv ||
      !connection.credentialsTag ||
      !connection.credentialsKeyVersion
    ) {
      throw Errors.storageConnectionUnavailable(
        'Storage credentials are not available for this connection',
      );
    }

    let plaintext: string;
    try {
      plaintext = this.cipher.decrypt({
        ciphertext: connection.credentialsCiphertext,
        iv: connection.credentialsIv,
        tag: connection.credentialsTag,
        keyVersion: connection.credentialsKeyVersion,
      });
    } catch {
      throw Errors.storageConnectionUnavailable(
        'Storage credentials could not be decrypted',
      );
    }

    try {
      const parsed = JSON.parse(plaintext) as Partial<Credentials>;
      if (!parsed.accessKeyId || !parsed.secretAccessKey) throw new Error('missing');
      return {
        accessKeyId: parsed.accessKeyId,
        secretAccessKey: parsed.secretAccessKey,
      };
    } catch {
      throw Errors.storageConnectionUnavailable(
        'Storage credentials are malformed',
      );
    }
  }

  private remember(cacheKey: string, storage: StorageService): void {
    if (this.cache.size >= MAX_CACHED_CLIENTS) this.cache.clear();
    this.cache.set(cacheKey, storage);
  }
}
