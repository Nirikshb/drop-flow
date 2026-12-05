import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3StorageService } from './s3-storage.service.js';

/**
 * Deployment-managed Cloudflare R2 adapter (legacy).
 *
 * Credentials still come from the deployment environment; they are never
 * written to an organization row. Customer-owned R2 connections use
 * `S3StorageService` through the storage resolver instead.
 */
@Injectable()
export class R2StorageService extends S3StorageService {
  constructor(config: ConfigService) {
    super({
      driver: 'r2',
      bucket: config.getOrThrow<string>('R2_BUCKET_NAME'),
      region: 'auto',
      endpoint: config.getOrThrow<string>('R2_ENDPOINT'),
      accessKeyId: config.getOrThrow<string>('R2_ACCESS_KEY_ID'),
      secretAccessKey: config.getOrThrow<string>('R2_SECRET_ACCESS_KEY'),
      forcePathStyle: true,
    });
  }
}
