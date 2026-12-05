import { describe, expect, it, vi } from 'vitest';
import type { OrganizationStorageConnection } from '../storage-connections/organization-storage-connection.entity.js';
import type { CredentialCipherService } from './credential-cipher.service.js';
import { StorageResolverService } from './storage-resolver.service.js';
import type { StorageService } from './storage.interface.js';

function connection(
  overrides: Partial<OrganizationStorageConnection> = {},
): OrganizationStorageConnection {
  return {
    id: 'connection-1',
    organizationId: 'organization-1',
    provider: 'aws_s3',
    name: 'Primary',
    bucketName: 'assets-bucket',
    region: 'us-east-1',
    endpoint: null,
    credentialsCiphertext: 'ciphertext',
    credentialsIv: 'iv',
    credentialsTag: 'tag',
    credentialsKeyVersion: 'v1',
    status: 'connected',
    isActive: true,
    lastVerifiedAt: null,
    lastErrorCode: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  } as OrganizationStorageConnection;
}

const deployment = { driver: 'local' } as StorageService;

function cipherReturning(credentials: unknown) {
  return {
    decrypt: vi.fn(() => JSON.stringify(credentials)),
  } as unknown as CredentialCipherService;
}

describe('StorageResolverService', () => {
  it('returns the deployment adapter for deployment-managed connections', () => {
    const cipher = cipherReturning({});
    const resolver = new StorageResolverService(deployment, cipher);

    expect(resolver.resolve(connection({ provider: 'deployment_managed' }))).toBe(deployment);
    expect(cipher.decrypt).not.toHaveBeenCalled();
  });

  it('builds a customer client from decrypted credentials', () => {
    const cipher = cipherReturning({
      accessKeyId: 'access',
      secretAccessKey: 'secret',
    });
    const resolver = new StorageResolverService(deployment, cipher);

    const storage = resolver.resolve(connection());

    expect(storage.driver).toBe('s3');
    expect(cipher.decrypt).toHaveBeenCalledOnce();
  });

  it('uses the R2 driver for Cloudflare connections', () => {
    const cipher = cipherReturning({
      accessKeyId: 'access',
      secretAccessKey: 'secret',
    });
    const resolver = new StorageResolverService(deployment, cipher);

    const storage = resolver.resolve(connection({
      provider: 'cloudflare_r2',
      region: 'auto',
      endpoint: 'https://account.r2.cloudflarestorage.com',
    }));

    expect(storage.driver).toBe('r2');
  });

  it('caches by connection id and row update time', () => {
    const cipher = cipherReturning({
      accessKeyId: 'access',
      secretAccessKey: 'secret',
    });
    const resolver = new StorageResolverService(deployment, cipher);
    const row = connection();

    const first = resolver.resolve(row);
    const second = resolver.resolve(row);
    expect(second).toBe(first);
    expect(cipher.decrypt).toHaveBeenCalledOnce();

    const updated = connection({ updatedAt: new Date(row.updatedAt.getTime() + 1_000) });
    expect(resolver.resolve(updated)).not.toBe(first);
    expect(cipher.decrypt).toHaveBeenCalledTimes(2);
  });

  it('refuses a connection without credentials', () => {
    const resolver = new StorageResolverService(deployment, cipherReturning({}));

    expect(() => resolver.resolve(connection({ credentialsCiphertext: null }))).toThrow(
      /credentials are not available/i,
    );
  });

  it('refuses malformed decrypted credentials', () => {
    const resolver = new StorageResolverService(deployment, cipherReturning({ accessKeyId: 'only' }));

    expect(() => resolver.resolve(connection())).toThrow(/malformed/i);
  });

  it('invalidates every cached client for a connection', () => {
    const cipher = cipherReturning({
      accessKeyId: 'access',
      secretAccessKey: 'secret',
    });
    const resolver = new StorageResolverService(deployment, cipher);
    const row = connection();

    const first = resolver.resolve(row);
    resolver.invalidate(row.id);
    const second = resolver.resolve(row);

    expect(second).not.toBe(first);
    expect(cipher.decrypt).toHaveBeenCalledTimes(2);
  });
});

describe('StorageResolverService legacy region metadata (D-4)', () => {
  it('resolves a legacy connection with auto region and no stored credentials', () => {
    const cipher = cipherReturning({});
    const resolver = new StorageResolverService(deployment, cipher);
    const legacy = connection({
      provider: 'deployment_managed',
      bucketName: null,
      region: 'auto',
      endpoint: null,
      credentialsCiphertext: null,
      credentialsIv: null,
      credentialsTag: null,
      credentialsKeyVersion: null,
    });

    // This is the shape written by the legacy backfill migration. Assets and
    // upload sessions pinned to it must keep resolving to the deployment
    // adapter (local in dev, R2 in production) without decrypting credentials.
    expect(resolver.resolve(legacy)).toBe(deployment);
    expect(cipher.decrypt).not.toHaveBeenCalled();
  });

  it('never uses stored region metadata for deployment-managed resolution', () => {
    const cipher = cipherReturning({});
    const resolver = new StorageResolverService(deployment, cipher);

    // Even a stale or arbitrary region on a legacy row is informational only:
    // the resolver returns the deployment adapter, which owns its own config.
    for (const region of ['us-east-1', 'eu-west-1', null]) {
      expect(resolver.resolve(connection({
        provider: 'deployment_managed',
        bucketName: null,
        region,
        endpoint: null,
      }))).toBe(deployment);
    }
    expect(cipher.decrypt).not.toHaveBeenCalled();
  });

  it('keeps the configured region for customer AWS S3 connections', async () => {
    const cipher = cipherReturning({ accessKeyId: 'access', secretAccessKey: 'secret' });
    const resolver = new StorageResolverService(deployment, cipher);

    const storage = resolver.resolve(connection({
      provider: 'aws_s3',
      region: 'eu-west-1',
      endpoint: null,
    }));
    const client = (storage as unknown as {
      client: { config: { region: () => Promise<string> } };
    }).client;

    await expect(client.config.region()).resolves.toBe('eu-west-1');
  });

  it('keeps the auto region for customer Cloudflare R2 connections', async () => {
    const cipher = cipherReturning({ accessKeyId: 'access', secretAccessKey: 'secret' });
    const resolver = new StorageResolverService(deployment, cipher);

    const storage = resolver.resolve(connection({
      provider: 'cloudflare_r2',
      region: 'auto',
      endpoint: 'https://account.r2.cloudflarestorage.com',
    }));
    const client = (storage as unknown as {
      client: { config: { region: () => Promise<string> } };
    }).client;

    expect(storage.driver).toBe('r2');
    await expect(client.config.region()).resolves.toBe('auto');
  });
});

describe('StorageResolverService S3 addressing (D-5)', () => {
  function resolvedStorage(overrides: Parameters<typeof connection>[0]): StorageService {
    const resolver = new StorageResolverService(
      deployment,
      cipherReturning({ accessKeyId: 'access', secretAccessKey: 'secret' }),
    );
    return resolver.resolve(connection(overrides));
  }

  function clientForcePathStyle(storage: StorageService): boolean {
    return (storage as unknown as {
      client: { config: { forcePathStyle: boolean } };
    }).client.config.forcePathStyle;
  }

  it('uses AWS virtual-hosted style when no custom endpoint is configured', async () => {
    const storage = resolvedStorage({ provider: 'aws_s3', region: 'us-east-1', endpoint: null });

    // Standard AWS S3 must keep the SDK default: no forced path style.
    expect(clientForcePathStyle(storage)).toBe(false);
    const upload = await storage.createSignedUploadUrl('projects/x/file.txt', 'text/plain', 60, 5);
    const download = await storage.createSignedDownloadUrl('projects/x/file.txt', 60);
    expect(new URL(upload.url).hostname).toBe('assets-bucket.s3.us-east-1.amazonaws.com');
    expect(new URL(upload.url).pathname).toBe('/projects/x/file.txt');
    expect(new URL(download.url).hostname).toBe('assets-bucket.s3.us-east-1.amazonaws.com');
  });

  it('uses path style for AWS S3 with a custom endpoint', async () => {
    const storage = resolvedStorage({
      provider: 'aws_s3',
      region: 'us-east-1',
      endpoint: 'https://s3.us-east-1.amazonaws.com',
    });

    expect(clientForcePathStyle(storage)).toBe(true);
    const upload = await storage.createSignedUploadUrl('projects/x/file.txt', 'text/plain', 60, 5);
    const download = await storage.createSignedDownloadUrl('projects/x/file.txt', 60);
    expect(new URL(upload.url).hostname).toBe('s3.us-east-1.amazonaws.com');
    expect(new URL(upload.url).pathname).toBe('/assets-bucket/projects/x/file.txt');
    expect(new URL(download.url).pathname).toBe('/assets-bucket/projects/x/file.txt');
  });

  it('uses path style for Cloudflare R2', async () => {
    const storage = resolvedStorage({
      provider: 'cloudflare_r2',
      region: 'auto',
      endpoint: 'https://account.r2.cloudflarestorage.com',
    });

    expect(storage.driver).toBe('r2');
    expect(clientForcePathStyle(storage)).toBe(true);
    const upload = await storage.createSignedUploadUrl('projects/x/file.txt', 'text/plain', 60, 5);
    expect(new URL(upload.url).hostname).toBe('account.r2.cloudflarestorage.com');
    expect(new URL(upload.url).pathname).toBe('/assets-bucket/projects/x/file.txt');
  });

  it('uses path style for other S3-compatible custom endpoints', async () => {
    const storage = resolvedStorage({
      provider: 'aws_s3',
      region: 'us-east-1',
      endpoint: 'https://minio.example.com',
    });

    expect(clientForcePathStyle(storage)).toBe(true);
    const upload = await storage.createSignedUploadUrl('projects/x/file.txt', 'text/plain', 60, 5);
    const download = await storage.createSignedDownloadUrl('projects/x/file.txt', 60);
    expect(new URL(upload.url).hostname).toBe('minio.example.com');
    expect(new URL(download.url).hostname).toBe('minio.example.com');
    expect(new URL(upload.url).pathname).toBe('/assets-bucket/projects/x/file.txt');
    expect(new URL(download.url).pathname).toBe('/assets-bucket/projects/x/file.txt');
  });
});
