import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Organization } from '../organizations/organization.entity.js';

export type StorageProvider = 'aws_s3' | 'cloudflare_r2' | 'deployment_managed';
export type StorageConnectionStatus = 'connected' | 'disconnected' | 'reauth_required';

/**
 * An organization-owned bucket connection.
 *
 * `deployment_managed` is the legacy representation of the single
 * environment-configured bucket. It stores no credentials: the resolver reads
 * the deployment adapter (R2 env or the local development adapter).
 *
 * Customer connections store AES-256-GCM ciphertext only. The plaintext access
 * key and secret are never persisted and never returned by the API.
 */
@Entity('organization_storage_connections')
export class OrganizationStorageConnection {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'organization_id', type: 'uuid' })
  organizationId!: string;

  @ManyToOne(() => Organization, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization!: Organization;

  @Column({ type: 'varchar' })
  provider!: StorageProvider;

  @Column({ type: 'varchar' })
  name!: string;

  @Column({ name: 'bucket_name', type: 'varchar', nullable: true })
  bucketName!: string | null;

  @Column({ type: 'varchar', nullable: true })
  region!: string | null;

  @Column({ type: 'varchar', nullable: true })
  endpoint!: string | null;

  @Column({ name: 'credentials_ciphertext', type: 'text', nullable: true })
  credentialsCiphertext!: string | null;

  @Column({ name: 'credentials_iv', type: 'varchar', nullable: true })
  credentialsIv!: string | null;

  @Column({ name: 'credentials_tag', type: 'varchar', nullable: true })
  credentialsTag!: string | null;

  @Column({ name: 'credentials_key_version', type: 'varchar', nullable: true })
  credentialsKeyVersion!: string | null;

  @Column({ type: 'varchar', default: 'connected' })
  status!: StorageConnectionStatus;

  @Column({ name: 'is_active', type: 'boolean', default: false })
  isActive!: boolean;

  @Column({ name: 'last_verified_at', type: 'timestamptz', nullable: true })
  lastVerifiedAt!: Date | null;

  @Column({ name: 'last_error_code', type: 'varchar', nullable: true })
  lastErrorCode!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
