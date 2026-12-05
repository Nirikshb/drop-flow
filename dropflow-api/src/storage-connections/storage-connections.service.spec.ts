import { describe, expect, it, vi } from 'vitest';
import { Errors } from '../common/errors.js';
import { OrganizationStorageConnection } from './organization-storage-connection.entity.js';

function makeConnection(provider: 'deployment_managed' | 'aws_s3' | 'cloudflare_r2'): OrganizationStorageConnection {
  return {
    id: 'conn-1',
    organizationId: 'org-1',
    provider,
    name: provider === 'deployment_managed' ? 'Deployment storage' : 'Customer storage',
    bucketName: provider === 'deployment_managed' ? null : 'bucket',
    region: provider === 'deployment_managed' ? 'auto' : 'us-east-1',
    endpoint: null,
    credentialsCiphertext: provider === 'deployment_managed' ? null : 'ct',
    credentialsIv: provider === 'deployment_managed' ? null : 'iv',
    credentialsTag: provider === 'deployment_managed' ? null : 'tag',
    credentialsKeyVersion: provider === 'deployment_managed' ? null : 'v1',
    status: 'connected',
    isActive: false,
    lastVerifiedAt: null,
    lastErrorCode: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  } as OrganizationStorageConnection;
}

describe('StorageConnectionsService D-1: deployment-managed protection', () => {
  it('assertMutable throws forbidden for deployment_managed connections', async () => {
    // Test the private method indirectly via the public API.
    // We verify the error type by constructing a service instance with mocks.
    const { StorageConnectionsService } = await import('./storage-connections.service.js');

    const mockOrgs = { assertAdmin: vi.fn().mockResolvedValue(undefined) };
    const mockConnections = {
      findOne: vi.fn(),
      delete: vi.fn().mockResolvedValue(undefined),
      count: vi.fn(),
      save: vi.fn(),
      create: vi.fn(),
    };
    const mockAssets = { count: vi.fn().mockResolvedValue(0) };
    const mockSessions = { count: vi.fn().mockResolvedValue(0) };
    const mockResolver = { resolve: vi.fn(), invalidate: vi.fn() };
    const mockCipher = { encrypt: vi.fn(), decrypt: vi.fn() };
    const mockConfig = { get: vi.fn().mockReturnValue('development') };
    const mockDataSource = {
      transaction: vi.fn(async (cb: (manager: any) => Promise<any>) => {
        const manager = {
          findOne: vi.fn().mockResolvedValue(makeConnection('deployment_managed')),
          createQueryBuilder: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnThis(),
            andWhere: vi.fn().mockReturnThis(),
            getOne: vi.fn().mockResolvedValue(null),
          }),
          save: vi.fn(),
          update: vi.fn(),
        };
        return cb(manager);
      }),
    };

    const service = new StorageConnectionsService(
      mockConnections as any,
      mockAssets as any,
      mockSessions as any,
      mockOrgs as any,
      mockResolver as any,
      mockCipher as any,
      mockConfig as any,
      mockDataSource as any,
    );

    // disconnect should reject with forbidden
    return expect(service.disconnect('user-1', 'org-1', 'conn-1', true)).rejects.toMatchObject({
      code: 'forbidden',
    });
  });

  it('remove rejects deployment_managed connections', async () => {
    const { StorageConnectionsService } = await import('./storage-connections.service.js');

    const conn = makeConnection('deployment_managed');
    const mockOrgs = { assertAdmin: vi.fn().mockResolvedValue(undefined) };
    const mockConnections = {
      findOne: vi.fn().mockResolvedValue(conn),
      delete: vi.fn().mockResolvedValue(undefined),
      count: vi.fn(),
      save: vi.fn(),
      create: vi.fn(),
    };
    const mockAssets = { count: vi.fn().mockResolvedValue(0) };
    const mockSessions = { count: vi.fn().mockResolvedValue(0) };
    const mockResolver = { resolve: vi.fn(), invalidate: vi.fn() };
    const mockCipher = { encrypt: vi.fn(), decrypt: vi.fn() };
    const mockConfig = { get: vi.fn().mockReturnValue('development') };
    const mockDataSource = {
      transaction: vi.fn(),
    };

    const service = new StorageConnectionsService(
      mockConnections as any,
      mockAssets as any,
      mockSessions as any,
      mockOrgs as any,
      mockResolver as any,
      mockCipher as any,
      mockConfig as any,
      mockDataSource as any,
    );

    await expect(service.remove('user-1', 'org-1', 'conn-1')).rejects.toMatchObject({
      code: 'forbidden',
    });
    // Ensure delete was never called
    expect(mockConnections.delete).not.toHaveBeenCalled();
  });

  it('customer-owned connections can still be disconnected', async () => {
    const { StorageConnectionsService } = await import('./storage-connections.service.js');

    const conn = makeConnection('aws_s3');
    const mockOrgs = { assertAdmin: vi.fn().mockResolvedValue(undefined) };
    const mockConnections = {
      findOne: vi.fn().mockResolvedValue(conn),
      delete: vi.fn().mockResolvedValue(undefined),
      count: vi.fn(),
      save: vi.fn(),
      create: vi.fn(),
    };
    const mockAssets = { count: vi.fn().mockResolvedValue(0) };
    const mockSessions = { count: vi.fn().mockResolvedValue(0) };
    const mockResolver = { resolve: vi.fn(), invalidate: vi.fn() };
    const mockCipher = { encrypt: vi.fn(), decrypt: vi.fn() };
    const mockConfig = { get: vi.fn().mockReturnValue('development') };
    const mockDataSource = {
      transaction: vi.fn(async (cb: (manager: any) => Promise<any>) => {
        const manager = {
          findOne: vi.fn().mockResolvedValue(conn),
          createQueryBuilder: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnThis(),
            andWhere: vi.fn().mockReturnThis(),
            getOne: vi.fn().mockResolvedValue({ id: 'other-conn' }),
          }),
          save: vi.fn().mockResolvedValue(conn),
          update: vi.fn(),
        };
        return cb(manager);
      }),
    };

    const service = new StorageConnectionsService(
      mockConnections as any,
      mockAssets as any,
      mockSessions as any,
      mockOrgs as any,
      mockResolver as any,
      mockCipher as any,
      mockConfig as any,
      mockDataSource as any,
    );

    // Should not throw
    const result = await service.disconnect('user-1', 'org-1', 'conn-1', true);
    expect(result).toBeDefined();
  });

  it('list rejects non-members', async () => {
    const { StorageConnectionsService } = await import('./storage-connections.service.js');

    const mockOrgs = {
      assertMember: vi.fn().mockRejectedValue(Errors.forbidden('You are not a member of this organization')),
      assertAdmin: vi.fn(),
    };
    const mockConnections = {
      findOne: vi.fn(),
      find: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
      save: vi.fn(),
      create: vi.fn(),
    };
    const mockAssets = { count: vi.fn() };
    const mockSessions = { count: vi.fn() };
    const mockResolver = { resolve: vi.fn(), invalidate: vi.fn() };
    const mockCipher = { encrypt: vi.fn(), decrypt: vi.fn() };
    const mockConfig = { get: vi.fn().mockReturnValue('development') };
    const mockDataSource = { transaction: vi.fn() };

    const service = new StorageConnectionsService(
      mockConnections as any,
      mockAssets as any,
      mockSessions as any,
      mockOrgs as any,
      mockResolver as any,
      mockCipher as any,
      mockConfig as any,
      mockDataSource as any,
    );

    await expect(service.list('user-1', 'org-1')).rejects.toMatchObject({ code: 'forbidden' });
    expect(mockOrgs.assertMember).toHaveBeenCalledWith('user-1', 'org-1');
  });

  it('list allows members and returns no credential fields', async () => {
    const { StorageConnectionsService, toStorageConnectionDto } = await import('./storage-connections.service.js');

    const conn = makeConnection('aws_s3');
    const mockOrgs = { assertMember: vi.fn().mockResolvedValue({ id: 'org-1' }), assertAdmin: vi.fn() };
    const mockConnections = {
      findOne: vi.fn(),
      find: vi.fn().mockResolvedValue([conn]),
      delete: vi.fn(),
      count: vi.fn(),
      save: vi.fn(),
      create: vi.fn(),
    };
    const mockAssets = { count: vi.fn() };
    const mockSessions = { count: vi.fn() };
    const mockResolver = { resolve: vi.fn(), invalidate: vi.fn() };
    const mockCipher = { encrypt: vi.fn(), decrypt: vi.fn() };
    const mockConfig = { get: vi.fn().mockReturnValue('development') };
    const mockDataSource = { transaction: vi.fn() };

    const service = new StorageConnectionsService(
      mockConnections as any,
      mockAssets as any,
      mockSessions as any,
      mockOrgs as any,
      mockResolver as any,
      mockCipher as any,
      mockConfig as any,
      mockDataSource as any,
    );

    const result = await service.list('user-1', 'org-1');
    expect(result).toHaveLength(1);
    const dto = toStorageConnectionDto(result[0]!);
    // Verify no credential fields are exposed
    expect(dto).not.toHaveProperty('credentialsCiphertext');
    expect(dto).not.toHaveProperty('credentialsIv');
    expect(dto).not.toHaveProperty('credentialsTag');
    expect(dto).not.toHaveProperty('credentialsKeyVersion');
    expect(dto).not.toHaveProperty('accessKeyId');
    expect(dto).not.toHaveProperty('secretAccessKey');
  });

  it('resolveStorageForConnection resolves a valid connection', async () => {
    const { StorageConnectionsService } = await import('./storage-connections.service.js');

    const conn = makeConnection('aws_s3');
    const mockStorage = { driver: 's3' };
    const mockOrgs = { assertAdmin: vi.fn(), assertMember: vi.fn() };
    const mockConnections = {
      findOne: vi.fn().mockResolvedValue(conn),
      find: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
      save: vi.fn(),
      create: vi.fn(),
    };
    const mockAssets = { count: vi.fn() };
    const mockSessions = { count: vi.fn() };
    const mockResolver = { resolve: vi.fn().mockReturnValue(mockStorage), invalidate: vi.fn() };
    const mockCipher = { encrypt: vi.fn(), decrypt: vi.fn() };
    const mockConfig = { get: vi.fn().mockReturnValue('development') };
    const mockDataSource = { transaction: vi.fn() };

    const service = new StorageConnectionsService(
      mockConnections as any,
      mockAssets as any,
      mockSessions as any,
      mockOrgs as any,
      mockResolver as any,
      mockCipher as any,
      mockConfig as any,
      mockDataSource as any,
    );

    const result = await service.resolveStorageForConnection('conn-1');
    expect(result).toBe(mockStorage);
    expect(mockResolver.resolve).toHaveBeenCalledWith(conn);
  });

  it('resolveStorageForConnection throws for missing connections', async () => {
    const { StorageConnectionsService } = await import('./storage-connections.service.js');

    const mockOrgs = { assertAdmin: vi.fn(), assertMember: vi.fn() };
    const mockConnections = {
      findOne: vi.fn().mockResolvedValue(null),
      find: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
      save: vi.fn(),
      create: vi.fn(),
    };
    const mockAssets = { count: vi.fn() };
    const mockSessions = { count: vi.fn() };
    const mockResolver = { resolve: vi.fn(), invalidate: vi.fn() };
    const mockCipher = { encrypt: vi.fn(), decrypt: vi.fn() };
    const mockConfig = { get: vi.fn().mockReturnValue('development') };
    const mockDataSource = { transaction: vi.fn() };

    const service = new StorageConnectionsService(
      mockConnections as any,
      mockAssets as any,
      mockSessions as any,
      mockOrgs as any,
      mockResolver as any,
      mockCipher as any,
      mockConfig as any,
      mockDataSource as any,
    );

    await expect(service.resolveStorageForConnection('nonexistent')).rejects.toMatchObject({
      code: 'storage_connection_unavailable',
    });
  });

  it('resolveStorageForConnection resolves deployment-managed connections', async () => {
    const { StorageConnectionsService } = await import('./storage-connections.service.js');

    const conn = makeConnection('deployment_managed');
    const mockStorage = { driver: 'local' };
    const mockOrgs = { assertAdmin: vi.fn(), assertMember: vi.fn() };
    const mockConnections = {
      findOne: vi.fn().mockResolvedValue(conn),
      find: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
      save: vi.fn(),
      create: vi.fn(),
    };
    const mockAssets = { count: vi.fn() };
    const mockSessions = { count: vi.fn() };
    const mockResolver = { resolve: vi.fn().mockReturnValue(mockStorage), invalidate: vi.fn() };
    const mockCipher = { encrypt: vi.fn(), decrypt: vi.fn() };
    const mockConfig = { get: vi.fn().mockReturnValue('development') };
    const mockDataSource = { transaction: vi.fn() };

    const service = new StorageConnectionsService(
      mockConnections as any,
      mockAssets as any,
      mockSessions as any,
      mockOrgs as any,
      mockResolver as any,
      mockCipher as any,
      mockConfig as any,
      mockDataSource as any,
    );

    const result = await service.resolveStorageForConnection('conn-1');
    expect(result).toBe(mockStorage);
    expect(mockResolver.resolve).toHaveBeenCalledWith(conn);
  });

  it('customer-owned connections can still be removed when inactive with no dependents', async () => {
    const { StorageConnectionsService } = await import('./storage-connections.service.js');

    const conn = makeConnection('aws_s3');
    conn.isActive = false;
    const mockOrgs = { assertAdmin: vi.fn().mockResolvedValue(undefined) };
    const mockConnections = {
      findOne: vi.fn().mockResolvedValue(conn),
      delete: vi.fn().mockResolvedValue(undefined),
      count: vi.fn(),
      save: vi.fn(),
      create: vi.fn(),
    };
    const mockAssets = { count: vi.fn().mockResolvedValue(0) };
    const mockSessions = { count: vi.fn().mockResolvedValue(0) };
    const mockResolver = { resolve: vi.fn(), invalidate: vi.fn() };
    const mockCipher = { encrypt: vi.fn(), decrypt: vi.fn() };
    const mockConfig = { get: vi.fn().mockReturnValue('development') };
    const mockDataSource = {
      transaction: vi.fn(),
    };

    const service = new StorageConnectionsService(
      mockConnections as any,
      mockAssets as any,
      mockSessions as any,
      mockOrgs as any,
      mockResolver as any,
      mockCipher as any,
      mockConfig as any,
      mockDataSource as any,
    );

    const result = await service.remove('user-1', 'org-1', 'conn-1');
    expect(result).toEqual({ success: true });
    expect(mockConnections.delete).toHaveBeenCalled();
  });
});
