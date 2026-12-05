import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { Asset } from '../assets/asset.entity.js';
import { Errors } from '../common/errors.js';
import { Organization } from '../organizations/organization.entity.js';
import { OrganizationsService } from '../organizations/organizations.service.js';
import { CredentialCipherService } from '../storage/credential-cipher.service.js';
import { assertSafeStorageEndpoint } from '../storage/endpoint-policy.js';
import { StorageResolverService } from '../storage/storage-resolver.service.js';
import type { StorageService } from '../storage/storage.interface.js';
import { UploadSession } from '../uploads/upload-session.entity.js';
import type {
  CreateStorageConnectionDto,
  CustomerStorageProvider,
  UpdateStorageConnectionDto,
} from './dto/storage-connection.dto.js';
import {
  OrganizationStorageConnection,
  type StorageProvider,
} from './organization-storage-connection.entity.js';

interface ConnectionConfig {
  bucketName: string;
  region: string;
  endpoint: string | null;
}

interface StoredCredentials {
  accessKeyId: string;
  secretAccessKey: string;
}

const BUCKET_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,254}$/;

@Injectable()
export class StorageConnectionsService {
  private readonly logger = new Logger('StorageConnectionsService');

  constructor(
    @InjectRepository(OrganizationStorageConnection)
    private readonly connections: Repository<OrganizationStorageConnection>,
    @InjectRepository(Asset)
    private readonly assets: Repository<Asset>,
    @InjectRepository(UploadSession)
    private readonly sessions: Repository<UploadSession>,
    private readonly organizations: OrganizationsService,
    private readonly resolver: StorageResolverService,
    private readonly cipher: CredentialCipherService,
    private readonly config: ConfigService,
    private readonly dataSource: DataSource,
  ) {}

  async list(userId: string, organizationId: string): Promise<OrganizationStorageConnection[]> {
    await this.organizations.assertMember(userId, organizationId);
    return this.connections.find({
      where: { organizationId },
      order: { createdAt: 'ASC' },
    });
  }

  async create(
    userId: string,
    organizationId: string,
    dto: CreateStorageConnectionDto,
  ): Promise<OrganizationStorageConnection> {
    await this.organizations.assertAdmin(userId, organizationId);

    const config = this.buildConfig(dto.provider, dto);
    const encrypted = this.cipher.encrypt(JSON.stringify({
      accessKeyId: dto.accessKeyId,
      secretAccessKey: dto.secretAccessKey,
    } satisfies StoredCredentials));

    const connection = this.connections.create({
      organizationId,
      provider: dto.provider,
      name: dto.name.trim(),
      bucketName: config.bucketName,
      region: config.region,
      endpoint: config.endpoint,
      credentialsCiphertext: encrypted.ciphertext,
      credentialsIv: encrypted.iv,
      credentialsTag: encrypted.tag,
      credentialsKeyVersion: encrypted.keyVersion,
      status: 'connected',
      isActive: false,
      lastVerifiedAt: null,
      lastErrorCode: null,
    });
    return this.connections.save(connection);
  }

  async update(
    userId: string,
    organizationId: string,
    connectionId: string,
    dto: UpdateStorageConnectionDto,
  ): Promise<OrganizationStorageConnection> {
    await this.organizations.assertAdmin(userId, organizationId);
    const connection = await this.getConnection(organizationId, connectionId);
    this.assertMutable(connection);

    const configChanging =
      dto.bucketName !== undefined ||
      dto.region !== undefined ||
      dto.endpoint !== undefined ||
      dto.accountId !== undefined;

    if (configChanging && (await this.hasDependents(connectionId))) {
      throw Errors.conflict(
        'This connection has dependent assets or upload sessions. Create a new connection instead of changing its bucket, region or endpoint.',
      );
    }

    if (dto.name !== undefined) connection.name = dto.name.trim();

    if (configChanging) {
      const config = this.buildConfig(connection.provider as CustomerStorageProvider, {
        bucketName: dto.bucketName ?? connection.bucketName ?? '',
        region: dto.region ?? connection.region ?? undefined,
        endpoint: dto.endpoint ?? (dto.accountId ? undefined : connection.endpoint ?? undefined),
        accountId: dto.accountId,
      });
      connection.bucketName = config.bucketName;
      connection.region = config.region;
      connection.endpoint = config.endpoint;
    }

    const credentialsChanging =
      dto.accessKeyId !== undefined || dto.secretAccessKey !== undefined;
    if (credentialsChanging) {
      if (!dto.accessKeyId || !dto.secretAccessKey) {
        throw Errors.validation(
          'Both accessKeyId and secretAccessKey are required to replace credentials',
        );
      }
      const encrypted = this.cipher.encrypt(JSON.stringify({
        accessKeyId: dto.accessKeyId,
        secretAccessKey: dto.secretAccessKey,
      } satisfies StoredCredentials));
      connection.credentialsCiphertext = encrypted.ciphertext;
      connection.credentialsIv = encrypted.iv;
      connection.credentialsTag = encrypted.tag;
      connection.credentialsKeyVersion = encrypted.keyVersion;
    }

    if (configChanging || credentialsChanging) {
      connection.lastVerifiedAt = null;
      connection.lastErrorCode = null;
    }

    const saved = await this.connections.save(connection);
    this.resolver.invalidate(connectionId);
    return saved;
  }

  async test(
    userId: string,
    organizationId: string,
    connectionId: string,
  ): Promise<{ success: true; verifiedAt: Date }> {
    await this.organizations.assertAdmin(userId, organizationId);
    const connection = await this.getConnection(organizationId, connectionId);

    try {
      await this.resolver.resolve(connection).verifyConnection();
    } catch {
      // Never surface provider errors: they can contain endpoints or keys.
      connection.status = 'reauth_required';
      connection.lastErrorCode = 'connection_test_failed';
      await this.connections.save(connection);
      this.logger.warn(`Storage connection ${connection.id} verification failed`);
      throw Errors.storageConnectionUnavailable('Storage connection could not be verified');
    }

    connection.status = 'connected';
    connection.lastVerifiedAt = new Date();
    connection.lastErrorCode = null;
    const saved = await this.connections.save(connection);
    return { success: true, verifiedAt: saved.lastVerifiedAt! };
  }

  async activate(
    userId: string,
    organizationId: string,
    connectionId: string,
  ): Promise<OrganizationStorageConnection> {
    await this.organizations.assertAdmin(userId, organizationId);

    await this.dataSource.transaction(async (manager) => {
      await manager.findOne(Organization, {
        where: { id: organizationId },
        lock: { mode: 'pessimistic_write' },
      });
      const connection = await manager.findOne(OrganizationStorageConnection, {
        where: { id: connectionId, organizationId },
      });
      if (!connection) throw Errors.notFound('Storage connection not found');
      if (connection.status !== 'connected') {
        throw Errors.conflict('Only a connected storage connection can be activated');
      }

      await manager.update(
        OrganizationStorageConnection,
        { organizationId, isActive: true },
        { isActive: false },
      );
      connection.isActive = true;
      await manager.save(connection);
    });

    this.resolver.invalidate(connectionId);
    return this.getConnection(organizationId, connectionId);
  }

  async disconnect(
    userId: string,
    organizationId: string,
    connectionId: string,
    force = false,
  ): Promise<OrganizationStorageConnection> {
    await this.organizations.assertAdmin(userId, organizationId);

    await this.dataSource.transaction(async (manager) => {
      await manager.findOne(Organization, {
        where: { id: organizationId },
        lock: { mode: 'pessimistic_write' },
      });
      const connection = await manager.findOne(OrganizationStorageConnection, {
        where: { id: connectionId, organizationId },
      });
      if (!connection) throw Errors.notFound('Storage connection not found');
      this.assertMutable(connection);

      if (connection.isActive && !force) {
        const other = await manager
          .createQueryBuilder(OrganizationStorageConnection, 'connection')
          .where('connection.organization_id = :organizationId', { organizationId })
          .andWhere('connection.id <> :connectionId', { connectionId })
          .andWhere('connection.status = :status', { status: 'connected' })
          .getOne();
        if (!other) {
          throw Errors.conflict(
            'Activate another connected storage connection before disconnecting the active one, or pass force=true to operate without an active connection.',
          );
        }
      }

      connection.isActive = false;
      connection.status = 'disconnected';
      await manager.save(connection);
    });

    this.resolver.invalidate(connectionId);
    return this.getConnection(organizationId, connectionId);
  }

  async remove(
    userId: string,
    organizationId: string,
    connectionId: string,
  ): Promise<{ success: true }> {
    await this.organizations.assertAdmin(userId, organizationId);
    const connection = await this.getConnection(organizationId, connectionId);
    this.assertMutable(connection);
    if (connection.isActive) {
      throw Errors.conflict('Activate another connection before removing this one');
    }
    if (await this.hasDependents(connectionId)) {
      throw Errors.conflict(
        'This storage connection has dependent assets or upload sessions and cannot be removed',
      );
    }
    await this.connections.delete({ id: connectionId, organizationId });
    this.resolver.invalidate(connectionId);
    return { success: true };
  }

  /** Returns the active connection, or null when none is configured. */
  async findActiveConnection(
    organizationId: string,
  ): Promise<OrganizationStorageConnection | null> {
    return this.connections.findOne({ where: { organizationId, isActive: true } });
  }

  /** Resolves the storage client for a connection that was already loaded. */
  resolveStorage(connection: OrganizationStorageConnection): StorageService {
    return this.resolver.resolve(connection);
  }

  /** Resolves the active connection used for new uploads. */
  async resolveActiveConnection(organizationId: string): Promise<OrganizationStorageConnection> {
    const connection = await this.connections.findOne({
      where: { organizationId, isActive: true },
    });
    if (!connection) {
      throw Errors.storageConnectionRequired(
        'This organization has no active storage connection. Configure one in organization settings.',
      );
    }
    if (connection.status !== 'connected') {
      throw Errors.storageConnectionRequired(
        'The active storage connection requires re-authentication. Test or replace its credentials in organization settings.',
      );
    }
    return connection;
  }

  async resolveStorageForConnection(connectionId: string): Promise<StorageService> {
    const connection = await this.connections.findOne({ where: { id: connectionId } });
    if (!connection) {
      throw Errors.storageConnectionUnavailable(
        'The storage connection for this object is unavailable',
      );
    }
    return this.resolver.resolve(connection);
  }

  /** Resolves several connections in one query (used when listing assets). */
  async resolveStorageForConnections(
    connectionIds: string[],
  ): Promise<Map<string, StorageService>> {
    const unique = [...new Set(connectionIds)];
    if (unique.length === 0) return new Map();
    const rows = await this.connections.find({ where: { id: In(unique) } });
    const byId = new Map(rows.map((row) => [row.id, row]));
    const result = new Map<string, StorageService>();
    for (const id of unique) {
      const connection = byId.get(id);
      if (!connection) {
        throw Errors.storageConnectionUnavailable(
          'The storage connection for an asset is unavailable',
        );
      }
      result.set(id, this.resolver.resolve(connection));
    }
    return result;
  }

  /**
   * Development compatibility: a new organization gets a legacy
   * deployment-managed connection so local development and existing test flows
   * keep working. Production organizations must configure their own storage.
   */
  async ensureLegacyConnection(organizationId: string): Promise<void> {
    if (this.config.get<string>('NODE_ENV') === 'production') return;
    try {
      const existing = await this.connections.count({ where: { organizationId } });
      if (existing > 0) return;

      await this.dataSource.transaction(async (manager) => {
        await manager.findOne(Organization, {
          where: { id: organizationId },
          lock: { mode: 'pessimistic_write' },
        });
        const count = await manager.count(OrganizationStorageConnection, {
          where: { organizationId },
        });
        if (count > 0) return;

        const connection = manager.create(OrganizationStorageConnection, {
          organizationId,
          provider: 'deployment_managed',
          name: 'Deployment storage',
          bucketName: this.config.get<string>('R2_BUCKET_NAME') ?? null,
          region: 'auto',
          endpoint: this.config.get<string>('R2_ENDPOINT') ?? null,
          credentialsCiphertext: null,
          credentialsIv: null,
          credentialsTag: null,
          credentialsKeyVersion: null,
          status: 'connected',
          isActive: true,
          lastVerifiedAt: null,
          lastErrorCode: null,
        });
        await manager.save(connection);
      });
    } catch {
      // A concurrent upload may have created the legacy connection first; the
      // unique active-connection index resolves the race. Never fail the upload
      // because of this best-effort compatibility path.
      this.logger.warn(
        `Could not provision a legacy storage connection for organization ${organizationId}`,
      );
    }
  }

  private async getConnection(
    organizationId: string,
    connectionId: string,
  ): Promise<OrganizationStorageConnection> {
    const connection = await this.connections.findOne({
      where: { id: connectionId, organizationId },
    });
    if (!connection) throw Errors.notFound('Storage connection not found');
    return connection;
  }

  private async hasDependents(connectionId: string): Promise<boolean> {
    const [assets, sessions] = await Promise.all([
      this.assets.count({ where: { storageConnectionId: connectionId } }),
      this.sessions.count({ where: { storageConnectionId: connectionId } }),
    ]);
    return assets > 0 || sessions > 0;
  }

  private assertMutable(connection: OrganizationStorageConnection): void {
    if (connection.provider === 'deployment_managed') {
      throw Errors.forbidden('Deployment-managed storage cannot be modified');
    }
  }

  private buildConfig(
    provider: StorageProvider | CustomerStorageProvider,
    input: {
      bucketName: string;
      region?: string;
      endpoint?: string;
      accountId?: string;
    },
  ): ConnectionConfig {
    if (provider !== 'aws_s3' && provider !== 'cloudflare_r2') {
      throw Errors.validation('Only AWS S3 and Cloudflare R2 connections can be configured');
    }

    const bucketName = input.bucketName.trim();
    if (!BUCKET_NAME.test(bucketName)) {
      throw Errors.validation('Bucket name contains unsupported characters');
    }

    if (provider === 'aws_s3') {
      if (input.accountId) {
        throw Errors.validation('accountId is only supported for Cloudflare R2');
      }
      const region = (input.region ?? '').trim();
      if (!region) throw Errors.validation('region is required for AWS S3');
      return {
        bucketName,
        region,
        endpoint: input.endpoint ? assertSafeStorageEndpoint(input.endpoint) : null,
      };
    }

    if (input.endpoint && input.accountId) {
      throw Errors.validation('Provide either accountId or endpoint, not both');
    }
    let endpoint: string | null = null;
    if (input.endpoint) {
      endpoint = assertSafeStorageEndpoint(input.endpoint);
    } else if (input.accountId) {
      const accountId = input.accountId.trim();
      if (!/^[A-Za-z0-9_-]{1,64}$/.test(accountId)) {
        throw Errors.validation('Invalid Cloudflare account id');
      }
      endpoint = assertSafeStorageEndpoint(`https://${accountId}.r2.cloudflarestorage.com`);
    } else {
      throw Errors.validation('Cloudflare R2 requires accountId or endpoint');
    }

    return { bucketName, region: 'auto', endpoint };
  }
}

export function toStorageConnectionDto(connection: OrganizationStorageConnection) {
  return {
    id: connection.id,
    organizationId: connection.organizationId,
    provider: connection.provider,
    name: connection.name,
    bucketName: connection.bucketName,
    region: connection.region,
    endpoint: connection.endpoint,
    status: connection.status,
    isActive: connection.isActive,
    isLegacy: connection.provider === 'deployment_managed',
    lastVerifiedAt: connection.lastVerifiedAt,
    lastErrorCode: connection.lastErrorCode,
    createdAt: connection.createdAt,
    updatedAt: connection.updatedAt,
  };
}
