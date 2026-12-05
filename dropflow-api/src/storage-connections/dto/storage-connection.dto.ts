import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';

export type CustomerStorageProvider = 'aws_s3' | 'cloudflare_r2';

export class CreateStorageConnectionDto {
  @IsIn(['aws_s3', 'cloudflare_r2'])
  provider!: CustomerStorageProvider;

  @IsString()
  @Length(2, 80)
  name!: string;

  @IsString()
  @Length(1, 255)
  bucketName!: string;

  /** Required for AWS S3. Ignored/defaulted for R2. */
  @IsOptional()
  @IsString()
  @Length(1, 64)
  region?: string;

  /** Explicit endpoint. R2 can also derive it from `accountId`. */
  @IsOptional()
  @IsString()
  @Length(1, 255)
  endpoint?: string;

  /** Cloudflare account id; used to build the standard R2 endpoint. */
  @IsOptional()
  @IsString()
  @Length(1, 64)
  accountId?: string;

  @IsString()
  @Length(1, 128)
  accessKeyId!: string;

  @IsString()
  @Length(1, 256)
  secretAccessKey!: string;
}

export class UpdateStorageConnectionDto {
  @IsOptional()
  @IsString()
  @Length(2, 80)
  name?: string;

  @IsOptional()
  @IsString()
  @Length(1, 255)
  bucketName?: string;

  @IsOptional()
  @IsString()
  @Length(1, 64)
  region?: string;

  @IsOptional()
  @IsString()
  @Length(1, 255)
  endpoint?: string;

  @IsOptional()
  @IsString()
  @Length(1, 64)
  accountId?: string;

  @IsOptional()
  @IsString()
  @Length(1, 128)
  accessKeyId?: string;

  @IsOptional()
  @IsString()
  @Length(1, 256)
  secretAccessKey?: string;
}

export class DisconnectStorageConnectionDto {
  /**
   * Allow the active connection to be disconnected even when no other
   * connected connection exists, leaving the organization without an active
   * connection for new uploads. Existing objects are never touched.
   */
  @IsOptional()
  @IsBoolean()
  force?: boolean;
}
