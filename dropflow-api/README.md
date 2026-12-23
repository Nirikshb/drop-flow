# dropflow-api

NestJS 12 REST API for Dropflow. Modular monolith: controllers handle HTTP, services own business logic, storage will sit behind an interface.

## Stack

- NestJS 12.5 · TypeScript 6.0 (Nest 12 toolchain) · ESM (`nodenext`)
- TypeORM 0.3.31 (stable line supported by `@nestjs/typeorm@12`) + PostgreSQL 18
- Zod Standard Schema validation for env and (later) DTOs
- `@nestjs/terminus` health checks · `@nestjs/config` · cookie-parser
- Vitest + Supertest

Relative imports end in `.js`; there is no `__dirname` (use `import.meta.dirname`). See `AGENTS.md` and the [Nest docs](https://docs.nestjs.com/llms.txt).

## Commands

```powershell
pnpm install
pnpm start:dev   # http://127.0.0.1:3001
pnpm build
pnpm start:prod
pnpm test
pnpm test:e2e
pnpm lint
```

## Environment

Copy the tracked `.env.example` to a local `.env`. `.env` is local and gitignored; it is not committed. Required values are validated at startup; invalid config aborts bootstrap. See [`../project-docs/ENVIRONMENT.md`](../project-docs/ENVIRONMENT.md).

## Implemented now

- `GET /` — service info
- `GET /health` — liveness + real PostgreSQL ping
- Auth: register/login/logout with cookie sessions, profile, session listing/revocation, email-verification and password-reset token flows (no email provider configured), account-deletion request
- Organizations: create/list/get/update, members and roles, ownership transfer
- Projects and per-project API keys (public/secret; create/list/revoke/rotate)
- Uploads and assets under `/v1`: signed upload init/start/complete/fail, project-isolated asset list/get/delete
- Usage: project usage and activity
- Storage: Cloudflare R2 (S3) adapter plus a local signed-URL adapter; organization storage-connection management (create/test/activate/update/disconnect/delete)
- Admin: internal admin overview and reporting endpoints
- Global validation, throttling, CORS and structured error handling

See [`../project-docs/API_CONTRACT.md`](../project-docs/API_CONTRACT.md) for endpoint details.
