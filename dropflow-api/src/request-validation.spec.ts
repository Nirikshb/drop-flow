import { type ExecutionContext, type INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { AssetsController } from './assets/assets.controller.js';
import { AssetsService } from './assets/assets.service.js';
import { AuthController } from './auth/auth.controller.js';
import { AuthService } from './auth/auth.service.js';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter.js';
import { SessionAuthGuard } from './common/guards/session-auth.guard.js';
import { FlexibleAuthGuard } from './common/guards/flexible-auth.guard.js';
import { ProjectKeyGuard } from './common/guards/project-key.guard.js';
import { ProjectsController } from './projects/projects.controller.js';
import { ProjectsService } from './projects/projects.service.js';
import { OrganizationsController } from './organizations/organizations.controller.js';
import { OrganizationsService } from './organizations/organizations.service.js';
import { ApiKeysController } from './api-keys/api-keys.controller.js';
import { ApiKeysService } from './api-keys/api-keys.service.js';
import { UploadsController } from './uploads/uploads.controller.js';
import { UploadsService } from './uploads/uploads.service.js';
import { UsageController } from './usage/usage.controller.js';
import { UsageService } from './usage/usage.service.js';
import { Errors } from './common/errors.js';

const UUID = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const MEMBER = '33333333-3333-4333-8333-333333333333';

const mockGuard = {
  canActivate: (ctx: ExecutionContext) => {
    const req = ctx.switchToHttp().getRequest<{ user?: unknown; projectId?: string }>();
    req.user = { id: 'user-1' };
    req.projectId = 'project-1';
    return true;
  },
};

describe('Request boundary validation (M-10 + L-01)', () => {
  let app: INestApplication;
  let projects: Record<string, ReturnType<typeof vi.fn>>;
  let organizations: Record<string, ReturnType<typeof vi.fn>>;
  let assets: Record<string, ReturnType<typeof vi.fn>>;

  beforeEach(async () => {
    projects = {
      create: vi.fn(), getForUser: vi.fn(async () => ({})), update: vi.fn(), remove: vi.fn(),
      listForUser: vi.fn(async () => []),
    };
    organizations = {
      transferOwnership: vi.fn(), getForUser: vi.fn(async () => ({})), getMemberRole: vi.fn(async () => 'owner'),
      update: vi.fn(), listMembers: vi.fn(async () => []), addMember: vi.fn(), updateMemberRole: vi.fn(),
      removeMember: vi.fn(), listForUser: vi.fn(async () => []), create: vi.fn(),
    };
    assets = {
      list: vi.fn(async () => ({ data: [], nextCursor: null, hasMore: false })),
      get: vi.fn(), delete: vi.fn(),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 1000 }])],
      controllers: [
        ProjectsController, OrganizationsController, AssetsController,
        ApiKeysController, UploadsController, UsageController, AuthController,
      ],
      providers: [
        { provide: ProjectsService, useValue: projects },
        { provide: OrganizationsService, useValue: organizations },
        { provide: AssetsService, useValue: assets },
        { provide: ApiKeysService, useValue: { create: vi.fn(), list: vi.fn(async () => []), revoke: vi.fn(), rotate: vi.fn() } },
        { provide: UploadsService, useValue: { init: vi.fn(), start: vi.fn(), complete: vi.fn(), fail: vi.fn() } },
        { provide: UsageService, useValue: { getUsage: vi.fn(), getActivity: vi.fn() } },
        { provide: AuthService, useValue: { revokeSession: vi.fn(), logout: vi.fn(), register: vi.fn(), login: vi.fn(), verifyEmail: vi.fn(), forgotPassword: vi.fn(), resetPassword: vi.fn(), me: vi.fn(), updateProfile: vi.fn(), listSessions: vi.fn(), requestAccountDeletion: vi.fn() } },
        { provide: ConfigService, useValue: { get: () => undefined, getOrThrow: () => 'x' } },
      ],
    })
      .overrideGuard(SessionAuthGuard).useValue(mockGuard)
      .overrideGuard(FlexibleAuthGuard).useValue(mockGuard)
      .overrideGuard(ProjectKeyGuard).useValue(mockGuard)
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
  });

  afterEach(async () => { await app.close(); });

  it('rejects invalid UUID route parameters with 400 (not 500)', async () => {
    const http = request(app.getHttpServer());
    const cases: Array<[string, 'get' | 'post' | 'patch' | 'delete']> = [
      ['/projects/not-a-uuid', 'get'],
      ['/projects/not-a-uuid', 'patch'],
      ['/projects/not-a-uuid', 'delete'],
      ['/organizations/not-a-uuid', 'get'],
      ['/organizations/not-a-uuid/members', 'get'],
      [`/organizations/${ORG}/members/not-a-uuid`, 'patch'],
      [`/organizations/${ORG}/members/not-a-uuid`, 'delete'],
      ['/organizations/not-a-uuid/ownership', 'post'],
      ['/projects/not-a-uuid/keys', 'get'],
      [`/projects/${UUID}/keys/not-a-uuid`, 'delete'],
      [`/projects/${UUID}/keys/not-a-uuid/rotate`, 'post'],
      ['/v1/assets/not-a-uuid', 'get'],
      ['/v1/assets/not-a-uuid', 'delete'],
      ['/v1/uploads/not-a-uuid/start', 'post'],
      ['/v1/uploads/not-a-uuid/complete', 'post'],
      ['/v1/uploads/not-a-uuid/fail', 'post'],
      ['/projects/not-a-uuid/usage', 'get'],
      ['/projects/not-a-uuid/activity', 'get'],
      ['/auth/sessions/not-a-uuid', 'delete'],
    ];
    for (const [url, method] of cases) {
      const agent = http[method](url);
      const res = method === 'post' || method === 'patch' ? await agent.send({}) : await agent;
      expect(res.status).toBe(400);
      expect((res.body as { code?: string }).code).toBe('validation_error');
    }
  });

  it('rejects invalid optional projectId query with 400', async () => {
    const http = request(app.getHttpServer());
    expect((await http.get('/v1/assets').query({ projectId: 'not-a-uuid' })).status).toBe(400);
    expect((await http.get(`/v1/assets/${UUID}`).query({ projectId: 'not-a-uuid' })).status).toBe(400);
    expect((await http.delete(`/v1/assets/${UUID}`).query({ projectId: 'not-a-uuid' })).status).toBe(400);
  });

  it('rejects invalid CreateProjectDto.organizationId with 400', async () => {
    const res = await request(app.getHttpServer()).post('/projects').send({ name: 'My Project', organizationId: 'not-a-uuid' });
    expect(res.status).toBe(400);
    expect((res.body as { code?: string }).code).toBe('validation_error');
  });

  describe('ownership transfer (L-01)', () => {
    const url = `/organizations/${ORG}/ownership`;

    it('rejects malformed memberId with 400', async () => {
      expect((await request(app.getHttpServer()).post(url).send({ memberId: 'not-a-uuid' })).status).toBe(400);
    });

    it('rejects missing memberId with 400', async () => {
      expect((await request(app.getHttpServer()).post(url).send({})).status).toBe(400);
    });

    it('rejects extra body fields with 400', async () => {
      expect((await request(app.getHttpServer()).post(url).send({ memberId: MEMBER, role: 'owner' })).status).toBe(400);
    });

    it('preserves not-found for valid UUID non-member', async () => {
      organizations['transferOwnership'] = vi.fn(async () => { throw Errors.notFound('Member not found'); });
      const res = await request(app.getHttpServer()).post(url).send({ memberId: MEMBER });
      expect(res.status).toBe(404);
      expect((res.body as { code?: string }).code).toBe('not_found');
    });
  });

  describe('pagination (M-10)', () => {
    const base = '/v1/assets';
    const bad = ['abc', '1.5', 'Infinity', 'NaN', '-1.5', '1e3', ' '];

    it('rejects invalid pagination values with 400', async () => {
      const http = request(app.getHttpServer());
      for (const limit of bad) {
        expect((await http.get(base).query({ projectId: UUID, limit })).status).toBe(400);
      }
      for (const offset of bad) {
        expect((await http.get(base).query({ projectId: UUID, offset })).status).toBe(400);
      }
    });

    it('preserves valid integer pagination', async () => {
      const http = request(app.getHttpServer());
      const res = await http.get(base).query({ projectId: UUID, limit: '5', offset: '10', sort: 'name', mimeType: 'image/*', search: 'x' });
      expect(res.status).toBe(200);
      const arg = assets['list']!.mock.calls[0]?.[0] as Record<string, unknown>;
      expect(arg['limit']).toBe(5);
      expect(arg['offset']).toBe(10);
      expect(arg['projectId']).toBe(UUID);
      expect(arg['sort']).toBe('name');
    });

    it('allows absent pagination (defaults applied in service)', async () => {
      const res = await request(app.getHttpServer()).get(base).query({ projectId: UUID });
      expect(res.status).toBe(200);
    });

    it('integer -1 / 0 pass ParseIntPipe for service clamping (not 400)', async () => {
      const res = await request(app.getHttpServer()).get(base).query({ projectId: UUID, offset: '-1', limit: '0' });
      expect(res.status).toBe(200);
    });
  });
});
