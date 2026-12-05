import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { SessionAuthGuard } from '../common/guards/session-auth.guard.js';
import type { User } from '../users/user.entity.js';
import {
  CreateStorageConnectionDto,
  DisconnectStorageConnectionDto,
  UpdateStorageConnectionDto,
} from './dto/storage-connection.dto.js';
import {
  StorageConnectionsService,
  toStorageConnectionDto,
} from './storage-connections.service.js';

@Controller('organizations/:organizationId/storage-connections')
@UseGuards(SessionAuthGuard)
export class StorageConnectionsController {
  constructor(private readonly connections: StorageConnectionsService) {}

  @Get()
  async list(
    @CurrentUser() user: User,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
  ) {
    const rows = await this.connections.list(user.id, organizationId);
    return rows.map(toStorageConnectionDto);
  }

  @Post()
  create(
    @CurrentUser() user: User,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Body() dto: CreateStorageConnectionDto,
  ) {
    return this.connections.create(user.id, organizationId, dto)
      .then(toStorageConnectionDto);
  }

  @Post(':connectionId/test')
  test(
    @CurrentUser() user: User,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('connectionId', new ParseUUIDPipe()) connectionId: string,
  ) {
    return this.connections.test(user.id, organizationId, connectionId);
  }

  @Post(':connectionId/activate')
  activate(
    @CurrentUser() user: User,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('connectionId', new ParseUUIDPipe()) connectionId: string,
  ) {
    return this.connections.activate(user.id, organizationId, connectionId)
      .then(toStorageConnectionDto);
  }

  @Patch(':connectionId')
  update(
    @CurrentUser() user: User,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('connectionId', new ParseUUIDPipe()) connectionId: string,
    @Body() dto: UpdateStorageConnectionDto,
  ) {
    return this.connections.update(user.id, organizationId, connectionId, dto)
      .then(toStorageConnectionDto);
  }

  @Post(':connectionId/disconnect')
  disconnect(
    @CurrentUser() user: User,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('connectionId', new ParseUUIDPipe()) connectionId: string,
    @Body() dto: DisconnectStorageConnectionDto,
  ) {
    return this.connections.disconnect(user.id, organizationId, connectionId, dto?.force ?? false)
      .then(toStorageConnectionDto);
  }

  @Delete(':connectionId')
  remove(
    @CurrentUser() user: User,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('connectionId', new ParseUUIDPipe()) connectionId: string,
  ) {
    return this.connections.remove(user.id, organizationId, connectionId);
  }
}
