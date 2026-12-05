import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Asset } from '../assets/asset.entity.js';
import { CommonModule } from '../common/common.module.js';
import { OrganizationsModule } from '../organizations/organizations.module.js';
import { UploadSession } from '../uploads/upload-session.entity.js';
import { OrganizationStorageConnection } from './organization-storage-connection.entity.js';
import { StorageConnectionsController } from './storage-connections.controller.js';
import { StorageConnectionsService } from './storage-connections.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      OrganizationStorageConnection,
      Asset,
      UploadSession,
    ]),
    CommonModule,
    OrganizationsModule,
  ],
  controllers: [StorageConnectionsController],
  providers: [StorageConnectionsService],
  exports: [StorageConnectionsService],
})
export class StorageConnectionsModule {}
