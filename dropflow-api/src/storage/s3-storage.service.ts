import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Errors } from '../common/errors.js';
import { randomToken } from '../common/utilities/crypto.js';
import type {
  SignedDownload,
  SignedUpload,
  StorageObjectMetadata,
  StorageService,
} from './storage.interface.js';

export interface S3StorageConfig {
  driver: 's3' | 'r2';
  bucket: string;
  region: string;
  endpoint?: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle?: boolean;
}

/**
 * S3-compatible adapter used for both customer-owned AWS S3 and Cloudflare R2
 * connections. The two providers differ only in endpoint/region defaults, so a
 * single implementation keeps signing and verification behaviour identical.
 *
 * Buckets are private: uploads and downloads are short-lived signed URLs.
 */
export class S3StorageService implements StorageService {
  readonly driver: 's3' | 'r2';
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor(config: S3StorageConfig) {
    this.driver = config.driver;
    this.bucket = config.bucket;
    this.client = new S3Client({
      region: config.region,
      endpoint: config.endpoint,
      forcePathStyle: config.forcePathStyle ?? false,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
  }

  async createSignedUploadUrl(
    objectKey: string,
    contentType: string,
    expiresInSeconds: number,
    contentLength: number,
  ): Promise<SignedUpload> {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: objectKey,
      ContentType: contentType,
      ContentLength: contentLength,
    });
    const url = await getSignedUrl(this.client, command, { expiresIn: expiresInSeconds });
    return {
      url,
      method: 'PUT',
      headers: { 'Content-Type': contentType },
      expiresAt: new Date(Date.now() + expiresInSeconds * 1000),
    };
  }

  async createSignedDownloadUrl(
    objectKey: string,
    expiresInSeconds: number,
    options?: { responseContentType?: string; downloadFilename?: string },
  ): Promise<SignedDownload> {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: objectKey,
      ResponseContentType: options?.responseContentType,
      ResponseContentDisposition: options?.downloadFilename
        ? `attachment; filename*=UTF-8''${encodeURIComponent(options.downloadFilename)}`
        : undefined,
    });
    const url = await getSignedUrl(this.client, command, { expiresIn: expiresInSeconds });
    return { url, expiresAt: new Date(Date.now() + expiresInSeconds * 1000) };
  }

  async headObject(objectKey: string): Promise<StorageObjectMetadata | null> {
    try {
      const result = await this.client.send(new HeadObjectCommand({
        Bucket: this.bucket,
        Key: objectKey,
      }));
      return {
        key: objectKey,
        size: result.ContentLength ?? 0,
        contentType: result.ContentType ?? 'application/octet-stream',
        etag: result.ETag ?? null,
      };
    } catch (error) {
      if (this.isNotFound(error)) return null;
      throw Errors.storage('Could not inspect uploaded object');
    }
  }

  async deleteObject(objectKey: string): Promise<void> {
    try {
      await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: objectKey }));
    } catch {
      throw Errors.storage('Could not delete object');
    }
  }

  /**
   * Minimal probe: write a tiny object, read it back, then remove it. This
   * exercises exactly the permissions the application needs (PutObject,
   * HeadObject/GetObject, DeleteObject) without requiring ListBucket.
   */
  async verifyConnection(): Promise<void> {
    const objectKey = `_dropflow/health/${randomToken(12)}`;
    try {
      await this.client.send(new PutObjectCommand({
        Bucket: this.bucket,
        Key: objectKey,
        Body: '',
        ContentType: 'text/plain',
      }));
      await this.client.send(new HeadObjectCommand({
        Bucket: this.bucket,
        Key: objectKey,
      }));
    } catch {
      throw Errors.storage('Could not verify the storage connection');
    } finally {
      await this.client.send(new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: objectKey,
      })).catch(() => undefined);
    }
  }

  private isNotFound(error: unknown): boolean {
    if (typeof error !== 'object' || error === null) return false;
    const record = error as { name?: string; $metadata?: { httpStatusCode?: number } };
    return record.name === 'NotFound' || record.$metadata?.httpStatusCode === 404;
  }
}
