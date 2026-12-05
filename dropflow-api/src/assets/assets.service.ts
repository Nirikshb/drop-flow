import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, IsNull, Repository } from 'typeorm';
import { Errors } from '../common/errors.js';
import { StorageConnectionsService } from '../storage-connections/storage-connections.service.js';
import type { StorageService } from '../storage/storage.interface.js';
import { UsageEvent } from '../usage/usage-event.entity.js';
import { toAssetDto } from './asset.dto.js';
import { Asset } from './asset.entity.js';

const DOWNLOAD_URL_TTL_SECONDS = 15 * 60;

export interface ListAssetsQuery {
  projectId: string;
  search?: string;
  mimeType?: string;
  sort?: 'newest' | 'oldest' | 'largest' | 'name';
  limit?: number;
  offset?: number;
}

@Injectable()
export class AssetsService {
  private readonly logger = new Logger('AssetsService');

  constructor(
    @InjectRepository(Asset) private readonly assets: Repository<Asset>,
    @InjectRepository(UsageEvent) private readonly usageEvents: Repository<UsageEvent>,
    private readonly storageConnections: StorageConnectionsService,
    private readonly dataSource: DataSource,
  ) {}

  /** Private buckets: every response carries a short-lived signed GET URL. */
  private async toDto(asset: Asset, storage: StorageService) {
    const signed = await storage.createSignedDownloadUrl(
      asset.objectKey,
      DOWNLOAD_URL_TTL_SECONDS,
      { responseContentType: asset.mimeType, downloadFilename: asset.originalFilename },
    );
    return toAssetDto(asset, signed.url);
  }

  async list(query: ListAssetsQuery) {
    // Defensive: reject non-finite/fractional input even if a caller bypasses
    // controller pipes. Preserve defaults + clamping (limit 1..100 def 24,
    // offset >= 0 def 0) and take(limit + 1) behaviour.
    const rawLimit = query.limit;
    const rawOffset = query.offset;
    const limit = Math.min(
      Math.max(Number.isFinite(rawLimit) ? Math.trunc(rawLimit!) : 24, 1),
      100,
    );
    const offset = Math.max(Number.isFinite(rawOffset) ? Math.trunc(rawOffset!) : 0, 0);

    const qb = this.assets.createQueryBuilder('asset')
      .where('asset.project_id = :projectId', { projectId: query.projectId })
      .andWhere('asset.deleted_at IS NULL');

    if (query.search) {
      qb.andWhere('asset.original_filename ILIKE :search', {
        search: `%${query.search.replace(/[%"_\\]/g, '\\$&')}%`,
      });
    }
    if (query.mimeType) {
      if (query.mimeType.endsWith('/*')) {
        qb.andWhere('asset.mime_type LIKE :mime', { mime: `${query.mimeType.slice(0, -1)}%` });
      } else {
        qb.andWhere('asset.mime_type = :mime', { mime: query.mimeType });
      }
    }

    switch (query.sort) {
      case 'oldest': qb.orderBy('asset.created_at', 'ASC'); break;
      case 'largest': qb.orderBy('asset.size_bytes', 'DESC'); break;
      case 'name': qb.orderBy('asset.original_filename', 'ASC'); break;
      default: qb.orderBy('asset.created_at', 'DESC');
    }

    const rows = await qb.skip(offset).take(limit + 1).getMany();
    const hasMore = rows.length > limit;
    const data = rows.slice(0, limit);

    // One lookup for every connection referenced on this page. Each asset keeps
    // using the bucket it was created in, even if the organization has since
    // switched its active connection.
    const storageByConnection = await this.storageConnections.resolveStorageForConnections(
      data.map((asset) => asset.storageConnectionId),
    );
    const dtos = await Promise.all(data.map((asset) => {
      const storage = storageByConnection.get(asset.storageConnectionId);
      if (!storage) throw Errors.storageConnectionUnavailable();
      return this.toDto(asset, storage);
    }));

    return {
      data: dtos,
      nextCursor: hasMore ? String(offset + limit) : null,
      hasMore,
    };
  }

  async get(projectId: string, assetId: string) {
    const asset = await this.assets.findOne({
      where: { id: assetId, projectId, deletedAt: IsNull() },
    });
    if (!asset || asset.deletedAt) throw Errors.notFound('Asset not found');
    const storage = await this.storageConnections.resolveStorageForConnection(
      asset.storageConnectionId,
    );
    return this.toDto(asset, storage);
  }

  async delete(projectId: string, assetId: string): Promise<{ success: boolean }> {
    const asset = await this.assets.findOne({
      where: { id: assetId, projectId, deletedAt: IsNull() },
    });
    if (!asset || asset.deletedAt) throw Errors.notFound('Asset not found');

    await this.dataSource.transaction(async (manager) => {
      const current = await manager.findOne(Asset, { where: { id: assetId } });
      if (!current || current.deletedAt) throw Errors.notFound('Asset not found');
      current.deletedAt = new Date();
      current.status = 'deleted';
      await manager.save(current);
      await manager.save(manager.create(UsageEvent, {
        projectId,
        assetId,
        eventType: 'asset.deleted',
        sizeBytes: `-${current.sizeBytes}`,
      }));
    });

    // Storage deletion happens after the database commit. If R2 is briefly
    // unavailable the object is logged for the operator but customer data is
    // never lost and the row stays soft-deleted — safe, recoverable behaviour.
    try {
      const storage = await this.storageConnections.resolveStorageForConnection(
        asset.storageConnectionId,
      );
      await storage.deleteObject(asset.objectKey);
    } catch (error) {
      this.logger.error(`Failed to remove object ${asset.objectKey}`, String(error));
    }
    return { success: true };
  }
}
