import { describe, expect, it, vi } from 'vitest';
import { ApiKeysService } from './api-keys.service.js';
import { OrganizationsService } from '../organizations/organizations.service.js';

const PROJECT = 'proj-1';
const ORG = 'org-1';

type Role = 'owner' | 'admin' | 'member';

function setup(callerRole: Role) {
  const keys = {
    create: vi.fn((k: Record<string, unknown>) => k),
    save: vi.fn(async (k: Record<string, unknown>) => k),
    findOne: vi.fn(async () => ({ id: 'key-1', projectId: PROJECT, revokedAt: null })),
    find: vi.fn(async () => []),
  };
  const projects = {
    getForUser: vi.fn(async () => ({ id: PROJECT, organizationId: ORG })),
  };
  const members = {
    findOne: vi.fn(async () => ({ role: callerRole, userId: 'user-1', organizationId: ORG })),
  };
  const organizations = new OrganizationsService({} as never, members as never, {} as never);
  const assertAdminSpy = vi.spyOn(organizations, 'assertAdmin');
  const service = new ApiKeysService(keys as never, projects as never, organizations);
  return { service, keys, projects, members, assertAdminSpy };
}

describe('ApiKeysService authorization (M-03)', () => {
  describe('regular member cannot manage API keys', () => {
    it('member cannot create', async () => {
      const { service, keys } = setup('member');
      await expect(service.create('user-1', PROJECT, 'key')).rejects.toThrow('Owner or admin role required');
      expect(keys.save).not.toHaveBeenCalled();
    });

    it('member cannot revoke', async () => {
      const { service, keys } = setup('member');
      await expect(service.revoke('user-1', PROJECT, 'key-1')).rejects.toThrow('Owner or admin role required');
      expect(keys.save).not.toHaveBeenCalled();
    });

    it('member cannot rotate', async () => {
      const { service, keys } = setup('member');
      await expect(service.rotate('user-1', PROJECT, 'key-1', 'key')).rejects.toThrow('Owner or admin role required');
      expect(keys.save).not.toHaveBeenCalled();
    });
  });

  describe('admin retains permitted operations', () => {
    it('admin can create', async () => {
      const { service, keys } = setup('admin');
      const result = await service.create('user-1', PROJECT, 'key');
      expect(result.secret.startsWith('df_secret_')).toBe(true);
      expect(keys.save).toHaveBeenCalledTimes(1);
    });

    it('admin can revoke', async () => {
      const { service, keys } = setup('admin');
      await service.revoke('user-1', PROJECT, 'key-1');
      expect(keys.save).toHaveBeenCalledTimes(1);
    });

    it('admin can rotate', async () => {
      const { service, keys } = setup('admin');
      const result = await service.rotate('user-1', PROJECT, 'key-1', 'key');
      expect(result.secret.startsWith('df_secret_')).toBe(true);
    });
  });

  describe('owner retains existing permissions', () => {
    it('owner can create', async () => {
      const { service, keys } = setup('owner');
      await service.create('user-1', PROJECT, 'key');
      expect(keys.save).toHaveBeenCalledTimes(1);
    });

    it('owner can revoke', async () => {
      const { service, keys } = setup('owner');
      await service.revoke('user-1', PROJECT, 'key-1');
      expect(keys.save).toHaveBeenCalledTimes(1);
    });

    it('owner can rotate', async () => {
      const { service } = setup('owner');
      const result = await service.rotate('user-1', PROJECT, 'key-1', 'key');
      expect(result.secret.startsWith('df_secret_')).toBe(true);
    });
  });

  describe('read-only operations remain unchanged', () => {
    it('member can list keys; admin check not invoked', async () => {
      const { service, keys, assertAdminSpy } = setup('member');
      const list = await service.list('user-1', PROJECT);
      expect(Array.isArray(list)).toBe(true);
      expect(keys.find).toHaveBeenCalledTimes(1);
      expect(assertAdminSpy).not.toHaveBeenCalled();
    });
  });
});
