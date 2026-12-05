import { describe, expect, it, vi } from 'vitest';
import { AssetsService } from './assets.service.js';

const UUID = '11111111-1111-4111-8111-111111111111';

function setup(rows: unknown[] = []) {
  const qb = {
    where: vi.fn().mockReturnThis(),
    andWhere: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    skip: vi.fn().mockReturnThis(),
    take: vi.fn().mockReturnThis(),
    getMany: vi.fn(async () => rows),
  };
  const repo = { createQueryBuilder: vi.fn(() => qb) };
  const storage = { resolveStorageForConnections: vi.fn(async () => new Map()) };
  const service = new AssetsService(repo as never, {} as never, storage as never, {} as never);
  return { service, qb };
}

describe('AssetsService.list pagination (M-10)', () => {
  it('defaults limit=24, offset=0, take(limit+1), hasMore/nextCursor', async () => {
    const { service, qb } = setup();
    const out = await service.list({ projectId: UUID });
    expect(qb.skip).toHaveBeenCalledWith(0);
    expect(qb.take).toHaveBeenCalledWith(25);
    expect(out).toEqual({ data: [], nextCursor: null, hasMore: false });
  });

  it('clamps limit to 1..100 and offset>=0; preserves take(limit+1)', async () => {
    const { service, qb } = setup();
    await service.list({ projectId: UUID, limit: 999, offset: -5 });
    expect(qb.take).toHaveBeenCalledWith(101);
    expect(qb.skip).toHaveBeenCalledWith(0);

    const b = setup();
    await b.service.list({ projectId: UUID, limit: 0, offset: 0 });
    expect(b.qb.take).toHaveBeenCalledWith(2);

    const c = setup();
    await c.service.list({ projectId: UUID, limit: 5, offset: 10 });
    expect(c.qb.take).toHaveBeenCalledWith(6);
    expect(c.qb.skip).toHaveBeenCalledWith(10);
  });

  it('defensive: non-finite limit/offset fall back to defaults (not NaN/Infinity)', async () => {
    const { service, qb } = setup();
    await service.list({ projectId: UUID, limit: Number.NaN, offset: Number.NaN });
    expect(qb.take).toHaveBeenCalledWith(25);
    expect(qb.skip).toHaveBeenCalledWith(0);

    const b = setup();
    await b.service.list({ projectId: UUID, limit: Infinity, offset: Infinity });
    expect(b.qb.take).toHaveBeenCalledWith(25);
    expect(b.qb.skip).toHaveBeenCalledWith(0);
  });
});
