import { describe, expect, it, vi } from 'vitest';
import { OrganizationsService } from './organizations.service.js';
import type { OrganizationMember } from './organization-member.entity.js';

const ORG = 'org-1';

function member(overrides: Partial<OrganizationMember> = {}): OrganizationMember {
  return {
    id: 'member-1',
    organizationId: ORG,
    userId: 'user-1',
    role: 'owner',
    createdAt: new Date(),
    organization: undefined as never,
    user: undefined as never,
    ...overrides,
  } as OrganizationMember;
}

function setup(callerRole: 'owner' | 'admin' | 'member', target?: OrganizationMember) {
  const members = {
    findOne: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
      if (where['id'] !== undefined) return target ?? null;
      return member({ role: callerRole, userId: String(where['userId'] ?? 'user-1') });
    }),
    save: vi.fn(async (m: OrganizationMember) => m),
  };
  const managerSave = vi.fn(async (m: unknown) => m);
  const managerFindOne = vi.fn(async () => member({ id: 'owner-member', userId: 'user-1', role: 'owner' }));
  const dataSource = {
    transaction: vi.fn(async (fn: (m: unknown) => Promise<unknown>) =>
      fn({ findOne: managerFindOne, save: managerSave })),
  };
  const service = new OrganizationsService(
    {} as never,
    members as never,
    dataSource as never,
  );
  return { service, members, dataSource, managerSave, managerFindOne };
}

describe('OrganizationsService.updateMemberRole (M-01)', () => {
  it('rejects the current owner demoting themselves while they remain owner', async () => {
    const self = member({ id: 'owner-member', userId: 'user-1', role: 'owner' });
    const { service, members } = setup('owner', self);

    await expect(
      service.updateMemberRole('user-1', ORG, 'owner-member', 'admin'),
    ).rejects.toThrow('The owner cannot be demoted');
    expect(members.save).not.toHaveBeenCalled();
  });

  it('rejects removing the owner role via role update (also blocks self-demotion to member)', async () => {
    const self = member({ id: 'owner-member', userId: 'user-1', role: 'owner' });
    const { service, members } = setup('owner', self);

    await expect(
      service.updateMemberRole('user-1', ORG, 'owner-member', 'member'),
    ).rejects.toThrow();
    expect(members.save).not.toHaveBeenCalled();
  });

  it('still allows legitimate role updates on non-owner members', async () => {
    const target = member({ id: 'member-2', userId: 'user-2', role: 'member' });
    const { service, members } = setup('owner', target);

    await service.updateMemberRole('user-1', ORG, 'member-2', 'admin');

    expect(members.save).toHaveBeenCalledTimes(1);
    expect(members.save.mock.calls[0]?.[0]).toMatchObject({ id: 'member-2', role: 'admin' });
    expect(target.role).toBe('admin');
  });

  it('still allows owner to adjust an admin member', async () => {
    const target = member({ id: 'member-2', userId: 'user-2', role: 'admin' });
    const { service, members } = setup('owner', target);

    await service.updateMemberRole('user-1', ORG, 'member-2', 'member');

    expect(members.save).toHaveBeenCalledWith(expect.objectContaining({ role: 'member' }));
  });

  it('ownership-transfer flow remains unaffected', async () => {
    const newOwner = member({ id: 'member-2', userId: 'user-2', role: 'admin' });
    const { service, dataSource, managerSave } = setup('owner', newOwner);

    await service.transferOwnership('user-1', ORG, 'member-2');

    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    // current owner -> admin, target -> owner, inside one transaction
    expect(managerSave).toHaveBeenCalledTimes(2);
    expect(newOwner.role).toBe('owner');
  });
});
