# Dropflow — Launch Readiness & Reality Audit

> **Audit type:** read-only inspection + safe non-destructive verification. No application source was modified, no dependencies installed, no manifests/lockfiles touched, no migrations run, no database records created/modified, no production credentials used, no external provider contacted, nothing deployed.
> **Source of truth:** current code in this repo. Historical reports (`PROJECT_STATUS.md`, `README.md`, `dropflow-api/FINAL_REPORT.md`, `dropflow-api/VERIFICATION_REPORT.md`, `project-docs/*`, `strategy/*`, `FIGMADESIGN_PENDING.md`) are treated as *claims to verify*, not proof.
> **Date:** 2026-12-05. **Branch:** `main`. **Environment:** Windows, **Node v26.13.1** (repo targets Node 24+; `@types/node ^24`), **`pnpm`/Corepack shim is broken in this shell** (`Cannot find module 'C:\Program Files\nodejs\node_modules\corepack\dist\pnpm.js'`; `C:\Program Files\nodejs\pnpm.ps1` points at a missing `corepack/dist/pnpm.js`). All checks below were run with `npx`. **This shim failure is an environment issue, not an application defect.**
> **Living document.** Update this file as tasks complete; it is the single source of truth for remaining launch work. No other competing roadmap should be created.

---

## Status legend

- **IMPLEMENTED + VERIFIED** — source exists and relevant tests/execution confirm behaviour *in this repo, locally*.
- **IMPLEMENTED, NOT VERIFIED** — source exists, but behaviour has not been adequately tested (and/or needs live infrastructure).
- **PARTIALLY IMPLEMENTED** — some required behaviour exists; the complete feature does not.
- **NOT IMPLEMENTED** — required functionality is missing.
- **BROKEN** — existing functionality has a confirmed defect.
- **BLOCKED** — cannot proceed without credentials, infrastructure, data, or a decision.
- **NOT REQUIRED FOR MVP** — useful but safely deferrable.

Priority: **P0** = must resolve before real customer data; **P1** = required for a usable launch; **P2** = can iterate after launch. These are judgements against real customer impact, not automatic labels.

---

## 1. Executive summary

**What Dropflow is.** A developer-first **file-upload + asset-management layer**. Customers register, get an organization + project + API keys, optionally connect their **own AWS S3 or Cloudflare R2 bucket** (or use deployment-managed R2 / a dev-local adapter), and upload files. Bytes go **direct to the storage provider via short-lived signed PUT URLs; the API never proxies file bytes and never takes custody**. The API verifies object existence/size/content-type on completion, records a soft-deletable asset, and accounts usage. It ships a framework-free TS SDK (`@dropflow/sdk`) + a thin React layer (`@dropflow/react`), a Next.js marketing + dashboard app (`dropflow-web`), a NestJS 12 API (`dropflow-api`) on TypeORM/PostgreSQL, and **4 explicit migrations**. **It is NOT a payment/billing product** (Phase 8 "preparation only"), **NOT a project-management tool**, and **nothing here claims external provider (R2/AWS/S3) compatibility has been verified against live infrastructure.**

**Brutal current-state verdict.** The **code is feature-complete for an MVP** and the **critical + high security findings from the in-repo 2026-11-18 production audit are genuinely fixed in current source** (C-01 key scoping, H-01 upload bounds + cleanup + reaper, H-02 atomic org-wide quotas, H-03 no local surface in prod, H-04 MIME/active-content policy, H-05 no token logging, H-06 safe project deletion, H-07 truthful dashboard, H-08 proxy-aware rate limiting, H-09 customer-origin CORS, H-10 private bucket + signed GET, plus M-02/M-05/M-06, and storage **D-1** addressed; D-2/D-4/D-5 accepted; D-3 not confirmed). **Unit/typecheck/build verification in this environment passes** (see §10). **BUT it is not launch-ready**, because:

1. **No production infrastructure exists or is verified:** no production PostgreSQL, no full R2/AWS-S3 credentials (production *refuses to boot* without full `R2_*` and `STORAGE_ENCRYPTION_KEY` + `SESSION_SECRET` + `ADMIN_SECRET` + `DATABASE_URL` + `FRONTEND_URL`), **no email provider**, no HTTPS/hosting/deployment manifests, no backups, no monitoring, no CI, **no shared rate-limit store**, no `TRUST_PROXY` value for a real proxy, no database TLS, no bucket CORS for browser uploads. Nothing is deployed. **No live R2/AWS/S3 operation or real provider switch has ever been verified.**
2. **K-01 (`PATCH /auth/profile` name update) is now fixed:** request `name` maps to `fullName`; name persisted; regression test added; see §12 K-01. 
3. **Email verification + password reset are backend-only and cannot complete end-to-end:** no email provider **and** no `/verify-email`, `/reset-password`, `/forgot-password` frontend routes; backend links would 404; in production emails are simply not sent.
4. **Customer storage + quotas:** production organizations must have an **active connected storage connection** for uploads; production `STORAGE_SERVICE` factory **still requires full `R2_*` even when orgs only use customer-owned buckets**; `STORAGE_ENCRYPTION_KEY` is mandatory in production. A legacy `deployment_managed` row per org is created by migration 4.
5. **Plan limits are not a billing system:** `organizations.plan` defaults `free`, is **not settable via API**, no payment provider, no subscription records, `requestCount` metric is **always 0** (nothing writes `request` events), `PLAN_LIMITS.requestCount`/`.maxFileSize` unused; `PLAN_LIMITS` numbers are illustrative; `terms`/`privacy` are **drafts**; `pricing` page says "no payment provider."
6. **Docs are unreliable:** `/docs` page (`L-04` + more) documents **non-existent SDK methods** (`dropflow.assets.*`, `dropflow.usage.summary`), wrong `onProgress` shape, `df_pub_`, `NEXT_PUBLIC_DROPFLOW_KEY`, `/auth/me` `{user}` (actually bare user), `/how-it-works`, contradictory "this frontend does not call the upload backend" while the dashboard *does*; `dropflow-api` README says only `/` + `/health` and "Phases 2-3 pending"; `PROJECT_STATUS.md` numbers conflict with actual tests; `verify-all.ps1` says 15 steps, file has **13**; `pnpm migration:run` examples vs broken `pnpm`. 
7. **Web hygiene:** K-11 removes experimental `*new` + `/nonlinearnew` production routes + inaccurate homepage asset example + unsupported content; `/figmadesign` retained source + **blocked in production**; `src/mock` retained unchanged; **`terms`/`privacy` are explicit drafts**; **no `.env.example` in `dropflow-web`**; `NEXT_PUBLIC_API_URL` default `http://127.0.0.1:3001`. **Production build route verification currently blocked by missing `@opennextjs/cloudflare`.**
8. **Repo hygiene:** **nothing is committed for this work**; many pre-existing **uncommitted** modifications/untracked files on `main` (storage-connections feature, migration 4, home-page components, Login Phase 2 edits, docs, `strategy/`, `FIGMADESIGN_PENDING.md`, etc.); `git status` dirty. `dropflow-react` has **no `node_modules`** in this checkout and **no tests**, `file:` dep blocks publishing. **`db:seed` points to a non-existent `src/database/seed.ts`** (real seed is `test/seed-dev.mjs`, which **writes to the DB**).
9. **Known open security/robustness findings remain** (mostly M-* / L-* from the in-repo audit, re-verified in current source; see §12 and §15–17): **M-01 owner self-demotion fixed; M-03 any member can manage API keys fixed;** M-04 checksum stored not verified; M-07 no dashboard auth gate (client-side redirect only); M-08 no audit log + shared admin secret; M-09 no per-account brute force + bcrypt-before-uniqueness; M-11 SDK no upload timeout; M-12 lint/audit gate (web lint; `shadcn` runtime dep; **API full `tsc` fails on test-only errors; SDK `typecheck` fails on a test; React has no tests**); M-13 re-completing a deleted upload returns a deleted asset; M-14 plan limits; L-02 no security headers/CSP/`LOG_LEVEL`/no-store; L-03 signed PUT valid 15 min after completion; L-05 secret key in browser; L-07 pgcrypto; L-08 email verification not required; R-01 CSRF; R-02/R-03 R2 CORS/content-type; R-04 proxy trust; R-05 DB TLS; R-07 email; R-08 no malware scanning; R-09 multi-instance throttle; R-10 `AbortSignal.any`. **K-01 profile-name no-op now fixed; M-01 owner self-demotion fixed; M-03 member key-mgmt fixed; M-10 request-boundary validation fixed; L-01 ownership-transfer DTO fixed** (see §12); doc discrepancies (K-02…) recorded in §12.

**Shortest honest path to a usable MVP (controlled launch):** K-01 profile-name bug **fixed** + remove/fence off fabricated & duplicate `*new`/`figmadesign` routes + correct `/docs` + commit work on a branch → provision production infra (managed PostgreSQL + backups + TLS; full `R2_*` **or** customer-storage-only decision; `STORAGE_ENCRYPTION_KEY`; `SESSION_SECRET`; `ADMIN_SECRET`; `FRONTEND_URL`; `TRUST_PROXY`; HTTPS hosting for API + web) → **wire a real email provider** and add `forgot-password`/`reset-password`/`verify-email` frontend routes → run migrations on a **backed-up** DB → shared throttle store + security headers → **staging end-to-end test against real R2/S3 incl. bucket CORS + provider switch + backup restore** → **Playwright browser E2E** (not yet done) → draft legal pages → then controlled hands. **Do not rebuild; do not gold-plate.** Full ordered roadmap in §18. 

**Realistic earliest controlled-launch milestone:** "MVP-0" (§19) — core journeys working on a *staging* environment with real (non-customer) data, real email, real storage, backups verified, docs corrected, no fabricated routes; **no billing required for a free controlled launch.**

---

## 2. Product scope and intended architecture

### 2.1 What the product is (per code + docs + `strategy/`)

- **Developer-first upload + asset-management SaaS.** Register → organization (tenant) + members → projects → publishable `df_public_…` key + secret `df_secret_…` key → **direct-to-storage** uploads (signed PUT) → verified completion → asset rows → signed short-lived downloads → usage accounting → **customer-owned storage** (AWS S3 / Cloudflare R2) or deployment-managed R2 / dev-local.
- **SDK-first.** `@dropflow/sdk` `new Dropflow({ publicKey })`, `upload(file,{onProgress,signal,retries,metadata})`→`Asset`, `getAsset`, `listAssets`, `deleteAsset`, typed errors, bounded retries, cancellation, browser XHR + Node fetch; `@dropflow/react` provider/hooks/components. `DEFAULT_BASE_URL=https://api.dropflow.dev`.
- **NOT in scope / not implemented:** billing/payments/subscriptions/invoicing (`Phase 8 preparation only`, `PLAN_LIMITS` illustrative, plan not settable, no payment provider); no PM/issue-tracker product (the `/figmadesign` route is a *separate unrelated demo*); no malware scanning; no multipart/resumable uploads; no image/video transforms; no org-level deletion; no self-serve hard account deletion; no `@nestjs/swagger`; no provider-neutral multi-cloud beyond S3-compatible + R2; no production telemetry (`NestJS Observe` not registered).
- **Product docs** in `project-docs/` (architecture, API contract, DB, env, deployment, local dev, production audit + remediation, phase 0) and `strategy/` (market, competitors, GTM, business model, roadmap, customer validation, final recommendation). `strategy/` documents are **not** verified product behaviour.

### 2.2 Intended architecture (verified in code)

- **`dropflow-web`** (Next.js 16.4.6, React 19.3.1 installed, Tailwind 4, shadcn/Base UI, Motion `motion` v14.14.0, TanStack Query 5, react-hook-form + zod 4, sonner, Lucide; `cacheComponents`, `partialPrefetching`, Turbopack, `allowedDevOrigins:["127.0.0.1"]`, `instant=false` on dashboard). Route groups `(marketing)`, `(auth)`, `(dashboard)`, plus standalone `figmadesign`. `@dropflow/sdk` `file:../dropflow-js-sdk`. No `middleware.ts`. No server-side auth.
- **`dropflow-api`** (NestJS 12.5.1, **Express 5.3.0 direct**, TypeORM 0.3.31 + PostgreSQL, bcryptjs cost 12, class-validator + `ValidationPipe(whitelist,forbidNonWhitelisted,transform)`, global `ThrottlerGuard` 120/60s + per-route, `AllExceptionsFilter`, custom CORS, `@nestjs/terminus` `/health`, `@nestjs/config` + Zod env validation, ESM `nodenext`, TS 6.0.3). Modules: `auth`, `users`, `organizations`, `projects`, `api-keys`, `uploads`, `assets`, `storage`, `storage-connections`, `usage`, `admin`, `health`, `common`, `database`, `config`. **`synchronize:false`, `migrationsRun:false`, explicit migrations.**
- **Storage** behind `StorageService` interface (`driver 'r2'|'s3'|'local'`, `createSignedUploadUrl`, `createSignedDownloadUrl`, `headObject`, `deleteObject`, `verifyConnection`). Adapters: `S3StorageService` (AWS S3 + customer R2), `R2StorageService` extends S3 (deployment R2, `forcePathStyle`), `LocalStorageService` (dev-only, HMAC-signed URLs, `.local-storage/`, `LocalStorageController` only when local & !production, raw PUT 110MB). `StorageResolverService` picks per-connection, caches 200, AES-256-GCM `CredentialCipherService`. **Per-org `OrganizationStorageConnection`; per-upload/asset `storage_connection_id` pinned; switching never migrates/copies/deletes objects.** `endpoint-policy` SSRF guard. `StorageModule` throws in production without R2; `isLocalStorageEnabled` false in production.
- **Database** PostgreSQL. 10 tables + migration bookkeeping: `users`, `user_sessions`, `organizations`, `organization_members`, `projects`, `api_keys`, `upload_sessions`, `assets`, `usage_events`, `organization_storage_connections`. `pgcrypto` extension; `gen_random_uuid()`; UUID PKs; `timestamptz`; RESTRICT/CASCADE/SET NULL FKs; partial unique `UQ_storage_active_org`; checks `CHK_storage_provider`/`CHK_storage_status`. **4 migrations** (§8). No DB-level RLS (only app-level membership checks; FINAL_REPORT line 15 mentions "Row-level security" but **no RLS SQL exists** — see §11 discrepancy).
- **Auth** opaque 32-byte `df_session` httpOnly cookie, SameSite=lax, secure in prod, path=/, 7d; server stores sha256; revocable; `SessionAuthGuard`; `ProjectKeyGuard`/`SecretKeyGuard`/`FlexibleAuthGuard`; `AdminGuard`; no CSRF token; CORS not authentication.
- **Monorepo-less.** Four independent packages, own lockfiles, no workspace root, no shared `AGENTS.md`, no root `package.json`. `project-docs/`, `strategy/`, `scripts/` (5 PowerShell), `FIGMADESIGN_PENDING.md`, `PROJECT_STATUS.md`, `README.md`, `.gitignore`. `.local-db/` + `.local-storage/` local dev artifacts (gitignored). No `.env` committed; only `.env.example` (API + SDK; **none for web**).

---

## 3. Current repository / project architecture

```
dropflow/ (repo root, branch main, dirty working tree, nothing committed for this task)
├─ dropflow-api/      NestJS 12 REST API (modular monolith), TypeORM/Postgres
│  ├─ src/{auth,users,organizations,projects,api-keys,uploads,assets,storage,storage-connections,usage,admin,health,common,config,database,app.*,main.ts}
│  ├─ src/database/migrations/  4 migrations + README
│  ├─ test/  app.e2e-spec.ts + integration-smoke.mjs + authz-check.mjs + security-regressions.mjs + rate-limit-check.mjs + seed-dev.mjs
│  ├─ 15 *.spec.ts unit test files (92 tests; was 11/62 at audit, +K-01/M-01/M-03/M-10/L-01)
│  ├─ .env.example, nest-cli.json, tsconfig(.build), vitest.config(.e2e), .local-storage/, dist/, AGENTS.md, FINAL_REPORT.md, VERIFICATION_REPORT.md, README.md
├─ dropflow-web/      Next.js 16 marketing + dashboard
│  ├─ src/app/(marketing); (auth); (dashboard); figmadesign (K-11 production-fenced retained); root layout; **18 `*new` + `(nonlinearnew)` removed K-11**
│  ├─ src/components/{marketing,auth,dashboard,ui(23)}, src/services/{auth,index,types}, src/types, src/lib, src/mock(unused)
│  ├─ 1 test file (format.test.ts, 6 tests); no .env.example; AGENTS.md; next.config.ts; pnpm-workspace.yaml
├─ dropflow-js-sdk/   @dropflow/sdk 0.1.0, ESM+CJS+d.ts, tsup; src/{client,uploads,transport,types,errors,index}; 1 test file (6 tests); consumer-check.mjs (writes data); built dist/; .env.example
├─ dropflow-react/    @dropflow/react 0.1.0, tsup; src/{hooks,components,index}; NO node_modules; NO tests; `test` script fails; `file:` dep
├─ project-docs/      10 markdown docs
├─ strategy/          8 markdown docs
├─ scripts/           start-local-db.ps1, restart-api.ps1, restart-web.ps1, start-web-prod.ps1, verify-all.ps1
└─ .local-db/ (postgres cluster, gitignored), .gitignore, README.md, PROJECT_STATUS.md, FIGMADESIGN_PENDING.md
```

**Dev topology:** API `127.0.0.1:3001`, web `127.0.0.1:3000`, local Postgres `127.0.0.1:5434` (`.local-db`, db `dropflow_dev`, role `dropflow`, hardcoded `C:\Program Files\PostgreSQL\18\bin`, Windows-specific scripts; `LOCAL_DEVELOPMENT.md` has a stale `C:\Users\ASUS\…` path). **`scripts/restart-api.ps1` kills processes on ports 3001/5434** and runs `pnpm migration:run` + `pnpm start` (broken `pnpm`). No Dockerfile, no container manifests, no k8s, no CI, no `vercel.json`/`netlify.toml`, no `nest deploy` config usage. `nest-cli.json` minimal. **No production secrets committed; `.env*` gitignored (except `.env.example`).** 

---

## 4. Feature-by-feature implementation audit

Convention: **State · Files/routes · Works · Missing · Tests · Remains-to-verify · Blockers · Priority.** Line refs are to current source.

### A. Authentication

**State:** **IMPLEMENTED, NOT VERIFIED** end-to-end in a browser; **name-update (K-01) fixed**; email-verification/reset delivery **BROKEN** (see §12 K-02, K-03; K-01 §12). Core session model is solid and unit-tested.

- **Registration** `POST /auth/register` (throttle 5/60s). `RegisterDto`: `@IsEmail`, password 8–128, `name` 2–80, `organizationName` 2–80; rejects unknown. `AuthService.register`: `bcryptjs` **cost 12 hash before uniqueness check (M-09)**; `UsersService.create` lowercases/trims email; **rejects duplicate** `409 conflict` (also DB unique + filter); creates org + `owner` member; issues HMAC verify token (24h, sha256 hash stored, `emailVerificationTokenHash`, `emailVerificationExpiresAt`); **`MailService.sendVerificationEmail`**; **creates session immediately + `df_session` cookie; 201 `{user}`**. `toUserDto` excludes password. **Email verification is NOT required to log in or use the product (L-08).**
- **Login** `POST /auth/login` (throttle 10/60s). `LoginDto` `@IsEmail`, password min 1. `findByEmail` lowercase; `bcrypt compare`; `401 invalid_credentials` "Invalid email or password" (no enumeration); **`emailVerifiedAt` ignored**; `sessions.create`; cookie; **200 `{user}`**. **No per-account lockout (M-09); no duplicate-hash shortcut.** 
- **Logout** `POST /auth/logout`. revokes `sha256(token)`, `revokedAt=now`; clears cookie `path:/`; **not guarded**; `{success:true}`. Frontend `signOut` → `authService.logout()` + `router.push('/login')`. **No TanStack Query cache clear; module-level `cachedProjectId` in `services/index.ts` is not reset; no `GET /auth/me` re-check; K-07.**
- **Sessions** `GET /auth/sessions`, `DELETE /auth/sessions/:id`. `listActive` returns non-revoked **(does not filter `expiresAt` — K-05)** `{id,createdAt,expiresAt}`; `revokeById` scoped `userId`. 
- **Session expiry/revocation** `SESSION_TTL_MS=7d`; `expiresAt=+7d`; guard rejects `expiresAt<=now` or `revokedAt`; `401 unauthorized` "Authentication required" / "Session expired or revoked". Logout revokes; `resetPassword` `revokeAllForUser`; `revokeAllForUser` also used; **no `revokeAll` on email change; no `revokeAll` on password change (no password-change endpoint); no `revokeAll` on account deletion (K-08).**
- **Cookie** `SESSION_COOKIE='df_session'`; `httpOnly:true`; `secure: NODE_ENV==='production'`; `sameSite:'lax'`; `path:'/'`; `maxAge=7d`; opaque 32-byte `randomToken(32)`, **sha256 at rest**, raw returned once. 
- **CSRF:** **no CSRF token, no `GET /auth/csrf`;** mitigation SameSite=lax + CORS origin + credentials-only-frontend. **R-01 unresolved.** No security headers (L-02). No `Cache-Control:no-store` on auth. 
- **`GET /auth/me`** guarded; **returns bare `toUserDto`** `{id,email,name,emailVerifiedAt,createdAt}` (docs say `{user}` — K-04). 
- **`PATCH /auth/profile`** guarded. `UpdateProfileDto` `{name?@Length(2,80), email?@IsEmail}`. **K-01 fixed:** `name` mapped to `UsersService.updateProfile` `input.fullName` → **name persisted** (omitted when absent); **email** change works: lowercase, dup check `409`, **clears `emailVerifiedAt`, clears old token, re-issues verification token, `MailService.sendVerificationEmail`** (M-02 fixed); **email change does NOT require current password; production can't send the re-verification email; no frontend reset flow.** Regression test uses real `UsersService` + stubbed repo (not a mock on `updateProfile`); no live PostgreSQL verification. 
- **Email verification** `POST /auth/verify-email {token}` + `GET /auth/verify-email?token=` → redirect `${FRONTEND_URL}/verify-email?token=`. HMAC `verifyToken` + purpose + sha256 match; **single use (hash cleared)**; `emailVerificationExpiresAt` stored but **not checked in code (HMAC `exp` is)**; `markEmailVerified`. **`MailService` has no provider; in production nothing is sent; no `/verify-email` web route (K-02/K-03).** 
- **Password reset** `POST /auth/forgot-password` (5/min, always `{success:true}` no enumeration, no-op if no user) + `POST /auth/reset-password` (5/min, HMAC 1h + sha256 + purpose + match; new bcrypt; **`revokeAllForUser`**; clears reset token; `passwordResetExpiresAt` stored not checked; **`@MinLength(8)@MaxLength(128)`; no complexity**). **`MailService` no provider; prod nothing sent; link `${FRONTEND_URL}/reset-password?token=`; no `/reset-password` or `/forgot-password` web route; no frontend calls (K-02/K-03).** PRODUCTION_READINESS_AUDIT H-05 "fixed token logging" but **email still undelivered.** 
- **Profile** `UpdateProfileDto`. **No password-change endpoint. name→fullName (K-01) fixed.** 
- **Account deletion** `POST /auth/account-deletion-request` guarded; sets `deletion_requested_at`; **`{success:true}`; sessions stay active; no actual hard delete; no operator flow; no org transfer; no web UI.** Migration 2 adds column. 
- **Protected routes:** **backend solid** (`SessionAuthGuard`; org membership `assertMember/assertAdmin/assertOwner`; project `getForUser`+admin; `FlexibleAuthGuard` falls back key→secret; `ParseUUIDPipe` UUID + `ParseIntPipe` pagination on `/v1/assets`; `ParseUUIDPipe` on projects/orgs/keys/uploads/usage/session revocation + storage-connections; **M-10 fixed**). **Frontend NOT protected (M-07):** no `middleware.ts`; `(dashboard)` layout renders shell; client `getCurrentUser()`; `services/index.ts` 401 → `window.location.assign('/login?expired=1')`; no `queryClient.clear()`. 
- **Error handling** `{statusCode,code,message:string|string[],path,details?}`; `AppError`; `AllExceptionsFilter`; unique `23505→409`; `unknown→500` no stack; **validation `400 validation_error` `message[]`; M-10 malformed UUID/pagination/ownership `memberId` → `400` (was `500`); M-10 fixed.** Frontend `ApiError(message,status,code)`; **`auth.ts` (Login Phase 2) `parseErrorMessage` string|string[]→joined ', '→'Request failed'; `ApiError` preserved.** BUT **`dashboardService.request` still only handles `message` string (K-06).** `describeError`. 
- **Login `/login?expired=1`** **(Login Phase 2, currently uncommitted):** `LoginForm` mount `useEffect` reads `window.location.search` + `URLSearchParams`, `params.get('expired')==='1'` → `toast.error('Your session expired. Please sign in again.')`; `services/index.ts` already sets `expired=1`. Exact message. No layout/styling change. `npx vitest run` 1 file/6 + `npx tsc --noEmit` exit 0. **No test added for it.** 
- **Playwright / browser-level:** **NOT completed.** No Playwright installed (no `@playwright/*`, no `playwright.config.*`, no e2e browser tests). Web = Vitest+jsdom only. Backend e2e = supertest in-process + `integration-smoke.mjs` (real cookies/DB, not a browser). **PROJECT_STATUS claims browser verification (login + dashboard + upload 100%) historically; cannot re-verify.** 

**Priority:** Core session = P0 (works). **K-01 profile-name fixed (P1; see §12).** **No email provider + no reset/verify frontend = P0/P1 (blocks password reset; verification informational).** **M-01/M-03 fixed; M-10 fixed; M-07/M-09 open = P1 (M-07/M-09 P0-adjacent for tenant trust).** Playwright = P1. Browser E2E not run = P1.

---

### B. Organizations and users

**State:** **IMPLEMENTED, NOT VERIFIED** end-to-end; **M-01 fixed** (owner self-demotion blocked); **M-03 fixed** (API-key mgmt admin); owner model risks (see L-01; not re-run live).

- **Organization creation** `POST /organizations` `{name 2-80, slug?}`; `slugify`; unique slug `409`; **transaction**; creates `owner`. Registration also auto-creates a default org. `plan='free'`. **No organization deletion endpoint.** 
- **Membership** `organization_members` `role ∈ owner|admin|member`, unique `(org,user)`. `listMembers` (member). `addMember` (admin/owner): `@IsEmail`, role `admin|member`, **user must already be registered** `404`, not already member `409`, **can't add owner**. **No invitations / no email.** 
- **Roles/permissions** backend-enforced. `assertMember`, `assertAdmin(owner|admin)`, `assertOwner`. Project create/update `assertAdmin`, delete `assertOwner`, read `assertMember`. API keys **`assertAdmin` (M-03 fixed; `list` read-only `assertMember`)**. Storage connections `list`=`assertMember`, mutations `assertAdmin`. Org `update` `assertAdmin`; `addMember`/`removeMember` `assertAdmin`; `updateMemberRole`/`transferOwnership` `assertOwner`. 
- **M-01 fixed:** `updateMemberRole` `assertOwner`, role∈{admin,member}, rejects `role==='owner'`, and **`member.role==='owner'` targets rejected (`Errors.forbidden('The owner cannot be demoted; use ownership transfer instead')`)** → **current owner cannot self-demote; no `updateMemberRole` strips owner; ownership changes only via `transferOwnership`.** **Evidence: 2 files changed (`organizations.service.ts`,`organizations.service.spec.ts`); focused `npx vitest run src/organizations/organizations.service.spec.ts` → 5 passed; full `npx vitest run` → 68 passed; `npx tsc -p tsconfig.build.json --noEmit` exit 0; `npx nest build` success.** Regression test: real `OrganizationsService`, stubbed `members`+`dataSource`; owner self-demotion to admin/member rejected + `members.save` not called; non-owner updates work; `transferOwnership` unaffected. **Limitation: mocked persistence; no live PostgreSQL or browser E2E; no DB invariant.** (Was confirmed.) 
- **removeMember** admin; **owner can't be removed; can't remove self; admin can remove admin.** 
- **Ownership transfer** `POST /organizations/:id/ownership {memberId}` `assertOwner`; current owner→admin, target→owner; **transaction; L-01 fixed:** `TransferOwnershipDto` `@IsString` + `@IsNotEmpty` + `@IsUUID` `memberId`, `@IsUUID` route org `:id`, `@Body dto`, `forbidNonWhitelisted` rejects extra; valid-UUID non-member→`not_found`, authorization unchanged; no live PG/E2E. 
- **Organization isolation** project queries filtered by `organizationId`; membership checks; **storage `resolveStorageForConnection` queries by `id` only (D-3, internal-trusted; not a confirmed defect).** `usage-event`/`asset` project-scoped. 
- **Ownership rules** creator=owner; only owner transfer/remove-owner-protected; project delete=owner. 
- **Organization DTO** `{id,name,slug,plan,role,createdAt,updatedAt}`. **No way to change `plan`.** 
- **Users** `User` `{id,email unique,passwordHash,fullName,emailVerifiedAt,emailVerificationTokenHash,emailVerificationExpiresAt,passwordResetTokenHash,passwordResetExpiresAt,deletionRequestedAt,createdAt,updatedAt}`. `UserSession`. `UsersService`. 
- **Frontend** header org/project selectors; settings `updateOrganization`, `updateProfile` (name/email), session list UI?; no member-management UI verified as complete; `organization.role` read; no plan/billing UI. 

**Priority:** Org/membership core = P1. **M-01 + M-03 fixed; L-01 fixed; M-07 = P1.** Ownerless-org invariant + DB constraint = P1 (M-01 app-level fixed; no DB invariant added; not re-run live). No invitations = P2. No org deletion = P2. Email-change password confirmation = P1/P2. Member UI completeness = P1 (verify).

---

### C. Projects

**State:** **IMPLEMENTED, NOT VERIFIED** end-to-end; well-secured; minor issues.

- `POST /projects {name 2-80, organizationId}` `assertAdmin`; **org row `FOR UPDATE`; `PLAN_LIMITS[plan].projects` enforced**; `publicKey='df_public_'+randomToken(16)`; `status='active'`; `maxFileSize=50MB`; `allowedMimeTypes=[]`; `allowedOrigins=[]`. 
- `GET /projects` (member; `listForUser` across orgs); `GET /projects/:id` `assertMember`; `PATCH /projects/:id` `assertAdmin` `UpdateProjectDto` `{name,status(active|disabled|suspended),maxFileSize(1024..5GiB int),allowedMimeTypes(≤100, concrete, no wildcard, no active unless explicit),allowedOrigins(≤20, http(s) origin, no path, no wildcard)}`; **`allowedOrigins` accepts `http://`**; `normalizeOrigin`. `allowedMimeTypes` normalized + dedup. 
- `DELETE /projects/:id` **`assertOwner`**; **refuses if live assets (`409`);** removes `usage_events` + **all** `assets` (incl soft-deleted) + project in **transaction**; **storage objects deleted after commit, failures logged; FK→`409`; never `500` (H-06).** 
- **Disabled projects:** `status!='active'` → `projectInactive` (`403 project_inactive`) on **uploads + key auth**; can list/get; **`PATCH status` can set disabled/suspended; can re-enable.** 
- **Project-level config** as above. 
- **M-10 fixed:** `@Param('id', new ParseUUIDPipe())` on `GET/PATCH/DELETE /projects/:id`; `CreateProjectDto.organizationId` `@IsString` + `@IsNotEmpty` + `@IsUUID`; invalid→`400`, valid UUID non-member→existing `not_found/forbidden`, valid requests unchanged. **Covered in `src/request-validation.spec.ts`.** 
- **Frontend** projects list/detail/create/update/delete/toggle (real; `deleteProject`); `ProjectSettings`; `project-settings.tsx`. **Can't set plan.** 

**Priority:** P1. **M-10 fixed** (unit/controller + build; no live PG/E2E). `http://` allowed origin P2 (security). `allowedOrigins` management needs verify P1. Disabled-project enforcement verified in code; **not browser-verified.**

---

### D. API keys

**State:** **IMPLEMENTED, NOT VERIFIED** end-to-end; **M-03 fixed** (API-key mgmt admin); secret model solid.

- **Public key** `projects.public_key` `df_public_<randomToken(16)>`, unique, not hashed (it's a publishable identifier). **Can only initialize/start/complete/fail uploads for own project (+CORS on `/v1/uploads`); CANNOT read/list/delete assets, manage projects/keys (C-01 fixed).** Project must be `active`. 
- **Secret key** `api_keys`: `df_secret_<randomToken(32)>`; **sha256 `keyHash` unique**; `keyPrefix=secret.slice(0,19)`; **plaintext returned once at create/rotate; never persisted; not in list.** `revokedAt`. **lastUsedAt targeted update (M-06 fixed).** 
- `POST /projects/:id/keys {name 2-80}` (**`assertAdmin` M-03**); `GET` (`assertMember`, read-only, **unchanged**); `DELETE :keyId` (**`assertAdmin`**, `404`, idempotent-ish); `POST :keyId/rotate {name}` (**`assertAdmin`**, then revoke + create; each re-asserts). 
- **Auth** `Authorization: Bearer …` or `x-dropflow-key`; `df_public_`/`df_secret_`; unrecognized `401`. `ProjectKeyGuard` (public+secret), `SecretKeyGuard` (secret; public→`403`), `FlexibleAuthGuard` session-or-secret (public→rejected; session fallback). `keyScope`. 
- **Scoping** `request.projectId` from key; secret key scoped to its `projectId`; can't cross projects; **project management + keys require session; storage connections session+admin; admin separate `ADMIN_SECRET`.** API_CONTRACT says secret can "manage projects" — **inaccurate (K-09).** 
- **`rotate`** new name; old revoked; new secret once. No automatic expiry. No IP allowlist. No per-key rate limits. 
- **M-03 fixed:** previously any `member` could mint/rotate/revoke. **`create`/`revoke`/`rotate` now require org owner/admin via `organizations.assertAdmin` (`assertAdminForProject`; `getForUser` membership + `organizationId`); owner+admin permissions retained; response contracts unchanged; read-only `list` (`GET /projects/:id/keys`) remains member-accessible, no admin check.** **Evidence: 3 files changed (`api-keys.service.ts`,`api-keys.module.ts`+`OrganizationsModule`,`api-keys.service.spec.ts`); focused `npx vitest run src/api-keys/api-keys.service.spec.ts` → 10 passed; full `npx vitest run` → 78 passed; `npx tsc -p tsconfig.build.json --noEmit` exit 0; `npx nest build` success.** Regression test: real `ApiKeysService`+`OrganizationsService`, stubbed repos; member cannot create/revoke/rotate; admin can; owner retains; list unchanged + `assertAdmin` not called. **Limitation: stubbed repositories; no live PostgreSQL or browser E2E; no controller change.** (Was confirmed.) 
- **Frontend** `/dashboard/api-keys`, create/revoke, one-time secret display; rotate API exists but **web `DashboardService` has no `rotateApiKey` (PRODUCTION_REMEDIATION_PLAN suggested it; K-09/note).** 
- **SDK** accepts `df_public_`/`df_secret_`; validates prefix; **no browser secret warning (L-05); `@dropflow/react` client passes key in browser.** 

**Priority:** Core = P1. **M-03 fixed.** L-05 = P1/P2. Key-secret-once + hashing good. No expiry/IP = P2. 

---

### E. Upload system

**State:** **IMPLEMENTED + VERIFIED locally** (unit + historical live integration on local adapter; **not verified on real R2/S3**). Strong. M-04/M-13/L-03 open; **M-10 request-boundary validation fixed (not live PG/E2E);** L-01 separate (§B).

`POST /v1/uploads` (ProjectKeyGuard public+secret; throttle 30/60s) → `POST /v1/uploads/:id/start` → direct `PUT` signed → `POST /v1/uploads/:id/complete {checksum?}` → `POST /v1/uploads/:id/fail`. SDK orchestrates. 

- **Upload initialization** `InitUploadDto` `{originalFilename 1-255, size int 1..5GiB, mimeType 1-127, checksum?@IsString(unbounded)}`. Project `active`; `allowedMimeTypes`; **reject wildcard**; `size>project.maxFileSize→quota(413)`. 
- **`objectKey='projects/<projectId>/<randomToken(18)>'`** server; filename metadata only. **`UploadSession`** `pending`, `expires_at=+15min`, `storage_connection_id` pinned, `expected_size`, `declared_mime_type`, `original_filename`, `asset_id`, `completed_at`. 
- **Connection pinning** chosen once at init (`resolveUploadConnection`; prod no legacy auto-create; **`storageConnectionRequired` 409**; status must be `connected`); `resolveStorageForConnection`; completion/discard/reaper use stored connection; **switching never migrates.** 
- **Quota (H-02)** org row `FOR UPDATE`; `committedBytes`(non-deleted assets)+`reservedBytes`(pending/uploading non-expired `expected_size`)+`size ≤ PLAN_LIMITS[plan].storageBytes`; `monthlyUploads('upload.completed' this UTC month) < monthlyUploads`; **org-wide; atomic; plan read from `organizations.plan`.** `PLAN_LIMITS` free 5GB/5k/3; pro 50GB/100k/25; business 250GB/1M/200. `projects` enforced. `maxFileSize` project cap. `requestCount`/`.maxFileSize`(plan) **unused (M-14).** 
- **Upload execution** signed PUT to provider; **`ContentLength` bound into signature; `Content-Type` bound; 15min TTL; no revocation after completion (L-03).** 
- **`start`** pending→uploading; `completed` no-op; expired→`410 upload_expired`. 
- **Completion** verify object `headObject`; **size exact match**; **content-type match (`baseMimeType`, no wildcard); `isMimeAllowed` re-check;** `discard`+`failed`+delete object on failure; **row `FOR UPDATE`; idempotent (repeat→same asset; no double usage); asset `completed`; `UsageEvent 'upload.completed'`; transaction.** **M-13 confirmed:** idempotency lookup doesn't filter `deletedAt` → re-completing after asset delete returns deleted asset + dead URL. 
- **`checksum` M-04 confirmed:** accepted `@IsOptional @IsString`, stored on asset, **never verified against bytes/ETag.** SDK sends `metadata.checksum`. `@Length` unbounded. 
- **`fail`** discard + `failed` + delete object; no-op if completed/failed/expired. 
- **Idempotency** completion idempotent; signed-URL retry safe-ish; **L-03: signed PUT can overwrite within 15min; asset metadata not re-verified on read; no S3 versioning.** SDK retries `init→start→PUT→complete` whole flow (max 5; not idempotency-key based). 
- **File validation** size; `originalFilename` length only (metadata; not sanitized; no content sniffing beyond provider `Content-Type` match); **MIME allowlist; active content denied unless exact; wildcard rejected; baseMimeType; `isMimeAllowed`.** 
- **Size/MIME restrictions** project `maxFileSize`, `allowedMimeTypes`, DTO caps, plan cap. **No malware scanning (R-08).** 
- **Failure handling** typed errors; `discard` deletes object; on storage error leaves for reaper; `failed`; `storage_error 502`. 
- **Orphan cleanup** `UploadReaperService` 60s; `FOR UPDATE SKIP LOCKED`; `SKIP LOCKED`; expired→`expired`+delete; `discard`; **reaper rolls back on storage error & retries; M-05 fixed.** **Residual: no R2 lifecycle rules; no sweep for objects not referenced by any session (only expired sessions); K?** Actually reaper only reaps sessions, not stray objects with no session. 
- **Usage accounting** `usage_events` append-only; `upload.completed` +`size`; `asset.deleted` `-size`; `request` **never written (M-14)**; `storage.adjustment` **never written**; quota uses live `committedBytes`. 
- **M-10 fixed:** `@Param('id', new ParseUUIDPipe())` on upload session `:id`; invalid→`400`. (Upload `size` itself `@IsInt@Min(1)@Max`; unrelated `size` untouched.) `POST /v1/uploads` `@CurrentProjectId`. No pagination on uploads. No live PG/E2E. 
- **Local adapter** dev signed PUT/GET `/v1/local-storage`, raw 110MB, HMAC bound size/type, nosniff, attachment, no-store; **not production.** 
- **Not implemented:** multipart/resumable, checksum verify, content scan, async virus, idempotency keys, upload-progress server, `start` required? (SDK calls it; API doesn't require start before complete), `POST /v1/uploads/:id/complete` doesn't require `start`. 

**Priority:** Core = **P0** (must work against real storage). M-04, M-13, L-03, R-02/R-03 = P1. **M-10 fixed** (unit/controller + build). M-14 = P1 for paid, P2 for free MVP. R-08 = P2. No-live-R2 verification = **P0 gate**. 

---

### F. Asset management

**State:** **IMPLEMENTED + VERIFIED locally**; not browser/provider verified. 

- `GET /v1/assets` (FlexibleAuthGuard session+`projectId` or secret; `projectId`,`search` ILIKE escaped,`mimeType` exact+`/*`,`sort newest|oldest|largest|name`,`limit 1..100 def24`,`offset`,`{data,nextCursor,hasMore}`; `resolveStorageForConnections`; signed URLs per asset; **M-10 fixed**). 
- **M-10 pagination + UUID:** `@Query('projectId', new ParseUUIDPipe({ optional: true }))`; `@Param('id', new ParseUUIDPipe())`; `@Query('limit', new ParseIntPipe({ optional: true }))`; `@Query('offset', new ParseIntPipe({ optional: true }))`. Strictly reject `abc`,`1.5`,`Infinity`,`NaN`,`-1.5`,`1e3`,` ` etc→`400`; reject invalid UUID `projectId`/`id`→`400`. `ParseIntPipe` only integer + `isFinite`; service `Number.isFinite` + `Math.trunc`. Preserve defaults/clamping (`limit 1..100 def24`,`offset≥0 def0`), `take(limit+1)`, `hasMore`,`nextCursor`. Valid ints incl `0`/`-1`→service clamping. **Covered `src/request-validation.spec.ts` + `src/assets/assets.service.spec.ts`. No live PG/E2E.** 
- `GET /v1/assets/:id` project-isolated; `DELETE /v1/assets/:id`. 
- **Asset** `{id,projectId,storageConnectionId,objectKey unique,originalFilename,mimeType,sizeBytes(bigint→num),status(pending|uploading|completed|failed|expired|deleted),checksum,createdAt,deletedAt}`. DTO `{id,projectId,objectKey,originalFilename,mimeType,sizeBytes,status,checksum,url,createdAt}`. **`objectKey` exposed but not a fetchable URL.** 
- **Signed URLs** 15min; `ResponseContentType`,`ResponseContentDisposition attachment`; `createSignedDownloadUrl`; private bucket; **L-03.** 
- **Downloading** via signed URL; local signed GET. 
- **Deletion** `DELETE`: transaction soft-delete `deletedAt`,`status='deleted'`,`UsageEvent asset.deleted -size`; **storage delete after commit; failure logged, row stays soft-deleted, `{success:true}`; M-13; can't restore.** 
- **Metadata** stored; **no user metadata field; no `updatedAt`; checksum unverified (M-04).** 
- **Usage tracking** `asset.deleted`, quota recompute, usage page. 
- **Project deletion** hard-deletes asset rows + storage + removes `RESTRICT`. 
- **Frontend** `/dashboard/assets`, `/dashboard/uploads`, grid/list, search/filter/sort, preview, delete, copy URL; `listAssetsPage`. 
- **SDK** `getAsset`,`listAssets`,`deleteAsset`. 

**Priority:** Core = P0/P1. M-13 + L-03 = P1. **M-10 fixed** (unit/controller + build). Signed-URL expiry UX = P1. Asset restore = P2. 

---

### G. Storage connections (organization-owned S3/R2 + local + legacy)

**State:** **IMPLEMENTED + VERIFIED locally** (source + 11-file/62-test suite + historical independent `VERIFICATION_REPORT.md` "ACCEPT WITH CONDITIONS" + `FINAL_REPORT.md` AC-01–AC-22; **D-1 addressed; D-2/D-4/D-5 accepted; D-3 not confirmed**; see §11). **NOT verified against live R2/AWS/S3 or real provider switching; no live provider switch test; no production backup migration test.** 

- **Customer-owned AWS S3** `provider='aws_s3'`, `bucket`, `region` required, optional HTTPS `endpoint`, `accessKeyId`,`secretAccessKey`; `forcePathStyle` if endpoint; SigV4. 
- **Cloudflare R2** `provider='cloudflare_r2'`, `bucket`, `accountId` OR `endpoint` (not both; `https://<acct>.r2.cloudflarestorage.com`; `assertSafeStorageEndpoint`), `region='auto'`, `forcePathStyle`, same S3 impl; **`accountId` `^[A-Za-z0-9_-]{1,64}$`.** 
- **Local dev adapter** `LocalStorageService`, `.local-storage`, HMAC signed, **dev-only**, legacy `deployment_managed`. 
- **Credential encryption** AES-256-GCM `CredentialCipherService`+`encryption.ts`; `STORAGE_ENCRYPTION_KEY` base64-32 required prod, separate from `SESSION_SECRET`, `STORAGE_ENCRYPTION_KEY_VERSION='v1'`; random 12-byte IV; tag; version stored; **`encrypt` `accessKeyId`+`secretAccessKey` JSON**; **never returned (DTO omits); never logged; `storage_encryption_unavailable`; provider errors hidden.** No automated rotation (version column prepares; **no re-encrypt tool; only current key used to decrypt!** `decryptSecret(secret,key)` ignores `keyVersion` → **stored keyVersion is not used to select key material; rotation requires re-encrypting; can't decrypt old-version rows after changing key — NOTE/R-residual**). 
- **Connection testing** `POST .../test` `assertAdmin`; `verifyConnection` **writes empty probe `_dropflow/health/<token>`, HEAD, deletes; needs Put+Head+Delete, no ListBucket**; success→`connected`+`lastVerifiedAt`, `lastErrorCode=null`; fail→`reauth_required`+`connection_test_failed` + `storage_connection_unavailable`, **provider errors not surfaced.** 
- **Activation** `POST .../activate` `assertAdmin`, `status='connected'`, **transaction org `FOR UPDATE`, deactivate others, `UQ_storage_active_org`, one active/org.** 
- **Disconnect/removal** `POST .../disconnect {force?}` `assertAdmin`, **assertMutable (D-1)**, deactivate; active needs another connected unless `force`; `DELETE :connectionId` `assertAdmin`, **assertMutable**, not active, **no dependents (assets+sessions) `RESTRICT`, `409`.** 
- **Upload-session pinning** `storage_connection_id NOT NULL` on `upload_sessions`, pinned at init, `RESTRICT`. 
- **Per-asset resolution** `asset.storage_connection_id NOT NULL`, `RESTRICT`, `resolveStorageForConnection`. 
- **Legacy deployment-managed** `provider='deployment_managed'`, no creds, resolver returns deployment adapter (R2 env or local); **cannot modify (assertMutable); cannot disconnect/remove (D-1); `ensureLegacyConnection` only non-prod + migration-4 backfill + `deployment_managed` legacy per org; production org must have active connected connection for uploads.** 
- **Switching providers** activate different connection; **no migration/copy/delete; existing reads use pinned connection; `activate` only toggles flag; can't change bucket/region/endpoint if dependents; new uploads use new; `resolveStorageForConnection` re-queries.** **"No fallback"** if pinned connection disconnected → `storage_connection_unavailable` (historical asset retained; **no `deployment_managed` fallback for existing objects**). 
- **Tenant isolation** `organizationId` scoped; `assertAdmin`; `getConnection`; **D-3 `resolveStorageForConnection(id)` no org check (internal, trusted; not confirmed defect).** 
- **Failure handling / fallback** `storage_connection_required` 409 (no active/not connected), `storage_connection_unavailable` 502, `storage_encryption_unavailable` 503, `storage_error` 502; **no silent fallback; disconnected pinned still readable (D-2 accepted); reaper retry; discard leave.** 
- **SSRF** `assertSafeStorageEndpoint` HTTPS, no creds, block localhost/private/loopback/link-local/CGNAT/metadata/IPv6-mapped; **DNS rebinding NOT resolved (R-residual; admins-only; recommend egress filtering).** 
- **Frontend storage settings** `/dashboard/settings` storage connections? (`@dropflow/web` uses dashboardService; **verify** a storage-connections UI exists; API + types exist; not fully verified). 

**Migration 4** `1763493000000-OrganizationStorageConnections`: creates table; checks; `UQ_storage_active_org`; adds `storage_connection_id`; **creates legacy `deployment_managed` per org from `R2_*` env; backfills assets+sessions via project→org; `RAISE EXCEPTION` if any unmapped; `NOT NULL`; `RESTRICT`; indexes; `down` drops.** Additive. **Caveat D-4:** stored legacy `region='auto'`,`bucket`/`endpoint` from migration-time `R2_*`; **resolver ignores stored values, reads current `R2_*` env; post-migration env changes make stored metadata stale; local→nulls.** **No production backup available for verifying on real data; only verified against seeded synthetic data + unit tests + source trace.** 

**Priority:** Core = **P0** (customer storage isolation + credential secrecy + no data loss; **but no live verification**). **Production-R2-vs-customer-storage tension (K-10) + `STORAGE_ENCRYPTION_KEY` + full `R2_*` requirement = P0.** Key rotation wiring + re-encrypt tool = P1. DNS-rebinding egress + `reauth_required` UX = P1/P2. R-02/R-03 live R2 = P0 gate. 

---

### H. Frontend (dropflow-web)

**State:** **IMPLEMENTED, NOT VERIFIED** in a real browser this session; production build passes; typecheck passes. 

**Routes actually built in source** (**20 `page.tsx`**, was 38 at baseline; `next build` output pending blocked `@opennextjs/cloudflare`; no removed `*new`,`/nonlinearnew`; `/figmadesign` retained production-fenced; production route table must re-run):

- **Marketing `(marketing)`:** `/` (custom 8-section Dropflow home; `(marketing)/page.tsx`; **verified-routes-only** nav; emerald accent; no fake logos/testimonials/metrics; `SDK_PREVIEW_CODE` real SDK; inaccurate `ASSET_RESPONSE_CODE` removed K-11); `/about`, `/docs`, `/features`, `/how-it-works`, `/pricing`, `/contact`, `/terms`, `/privacy`. **Removed `*new` + `/nonlinearnew`.** 
- **`(auth)`:** `/login`, `/signup`. Login Phase 2 on `/login`. **No `/forgot-password`, `/reset-password`, `/verify-email`.** Dev hint shows `demo@dropflow.dev`/`demo12345` (dev seed; **K-12 `process.env.NODE_ENV === 'development'`; production-omitted; `/loginnew`,`/signupnew` removed**). 
- **`(dashboard)`:** `/dashboard`, `/dashboard/projects`, `/dashboard/projects/[id]`, `/dashboard/assets`, `/dashboard/uploads`, `/dashboard/api-keys`, `/dashboard/usage`, `/dashboard/settings`. `QueryProvider`; `Sidebar`; `DashboardHeader` (org/project select, notifications, signOut, `me`); `instant=false`; **no auth middleware; no SSR guard.** 
- **Real API client** `dashboardService`; `authService`; `ApiError`; `sonner`; real mutations (H-07); `src/mock` **unused**; `src/types`. 
- **Responsive** Tailwind; `lg` sidebar→sheet; `max-phone` etc; home breakpoints; **not verified across breakpoints this session.** 
- **Loading/error/empty** `loading-state`,`error-state`,`empty-state`, query states, `describeError`, toasts; **not exhaustively verified; M-10 malformed-input now `400`; other `500`s may surface; no global error boundary verified; `/404new` removed; no root `not-found.tsx` seen.** 
- **Legal** `terms`/`privacy` **DRAFT placeholders**; no cookie banner; no `/cookies` real page; `/cookiesnew` removed. 
- **`/figmadesign`** separate **project-issue-tracker demo**, Inter+DM Sans, hardcoded tasks, **production `notFound()`; available development; retained source**; not Dropflow product; `FIGMADESIGN_PENDING`. **K-11 fence.** 
- **No `.env.example` in web; `NEXT_PUBLIC_API_URL` default 127.0.0.1:3001; `NEXT_PUBLIC_APP_URL` referenced in docs; `NEXT_PUBLIC_DROPFLOW_KEY` referenced in `/docs` (L-04/K-04) but not a real env.** 

**Known honest findings:** K-04 `/docs` **implemented + source verified; full build/render checks blocked**; K-07 no query cache clear + `cachedProjectId` not reset; **K-11 implemented + source verified; production build blocked `@opennextjs/cloudflare`; K-12 implemented + source verified; production render blocked.** **M-07 no auth gate; M-12 lint; `src/mock` retained unchanged; `shadcn` in `dependencies`.** 

**Priority:** Dashboard core = P1. **K-11/K-12 implemented; `*new` removed + `figmadesign` production-fenced + fabricated removed + dev hint gated; production verification pending missing `@opennextjs/cloudflare`.** **`/docs` correctness = P1.** Draft legal = P0 for paid public launch; **not strictly P0 for a controlled free launch but required before charging.** Auth-gate = P1. Playwright = P1. 

---

### I. SDKs

#### `@dropflow/sdk` (`dropflow-js-sdk`, v0.1.0)

**State:** **IMPLEMENTED + VERIFIED locally** (6 unit tests; built `dist`; historical consumer-check against live local API; **not published to npm; no live production API; `DEFAULT_BASE_URL=https://api.dropflow.dev` unverified**). 

- **Install** `npm install @dropflow/sdk`; **`@dropflow/sdk` `file:..\dropflow-js-sdk` in web.** 
- **Exports** `Dropflow`, `DropflowError`,`AuthenticationError`,`ValidationError`,`QuotaExceededError`,`UploadCancelledError`,`NetworkError`,`StorageError`,`NotFoundError`,`fromApiError`,`DEFAULT_BASE_URL`; types `DropflowConfig`,`UploadProgress`,`UploadOptions`,`Asset`,`ListAssetsOptions`,`PaginatedAssets`. 
- **`DropflowConfig {publicKey; baseUrl?; timeout?}`** default `https://api.dropflow.dev`, 30s JSON timeout. **`publicKey` regex `df_(public|secret)_`.** 
- **`upload(file:Blob,opts):Promise<Asset>`** init→start→direct PUT→complete; `originalFilename`,`size`,`mimeType`,`checksum` from `metadata.checksum`; progress `{loaded,total,percentage}`; XHR browser + fetch Node; cancellation `AbortController`; **bounded retries max5 exp backoff 300ms…; retry only network/5xx/429/storage/expired; not validation/auth/quota/cancel; `UploadCancelledError`.** **M-11 no upload timeout; `xhr.timeout` unset.** `file.type`→`application/octet-stream`. 
- **`getAsset(id)`, `listAssets({limit,cursor→offset,mimeType,search})→{data,nextCursor,hasMore}`, `deleteAsset(id)`.** **Secret key needed for read/delete; public 403.** **No `projectId` arg (key scopes project).** 
- **`metadata`** `Record<string,string>`; **only `checksum` forwarded.** 
- **`Asset`** `{id,projectId,url,originalFilename,mimeType,sizeBytes,status,createdAt}` (no `objectKey`,`checksum`,`storageConnectionId` in type). 
- **Errors** `fromApiError` handles `message string|string[]`, `code`, `status`; typed; retryable. 
- **Packaging** ESM+CJS+d.ts, `sideEffects:false`, `files dist`, exports map; `tsup`. **`tests/consumer-check.mjs` writes a disposable account/project/keys + upload (not run; would create DB data).** 
- **Docs** README accurate re key scopes; **marketing `/docs` NOT accurate (K-04); `docs` `onProgress` shape wrong.** 

**Discrepancy vs spec:** The home-page task assumed `@dropflow/sdk` + `motion`, `@dropflow/sdk file:`. **Repo uses `motion` v14.14.0 (renamed `framer-motion`, `motion/react` re-exports `framer-motion` 14.14.0), NOT package `framer-motion`.** `@dropflow/sdk` not `@dropflow/js-sdk`. SDK `Asset` has no `objectKey` etc. 

#### `@dropflow/react` (`dropflow-react`, v0.1.0)

**State:** **PARTIALLY IMPLEMENTED / NOT VERIFIED.** 

- `DropflowProvider`,`useDropflow`,`useUpload`,`useDropzone`,`DropflowUploader`,`DropflowDropzone`,`DropflowUploadList`; re-exports `Dropflow`,`UploadCancelledError`,`Asset`,`UploadProgress`. `"use client"`. 
- **`@dropflow/sdk file:../dropflow-js-sdk`; `react`/`react-dom` peer >=18; React19 dev.** **tsup ESM+CJS+d.ts.** 
- **NO tests** (`test` script `vitest run` → **fails "no test files"; L-06**). **No `node_modules` in this checkout; can't build/test without install (not allowed).** `file:` blocks clean publish. 
- **`DropflowProvider`** `config` passed to `new Dropflow` in `useMemo`; **accepts secret key in browser; no warning; L-05.** 
- **`useUpload`** returns `upload/cancel/reset/status/progress/asset/error`; **`upload` returns `undefined` on error**; `cancel`; no upload timeout (M-11); no `queryClient`. 
- README inaccuracies minor. 

**Priority:** SDK core = P1. M-11 + consumer-check-not-in-CI + npm publish prep = P1/P2. **`@dropflow/react` not launch-blocking for API-only MVP; = P1 if selling React package; = P2 otherwise.** `@dropflow/react` currently unbuildable here = P1 (env) / P2 (product). 

---

### J. Infrastructure and deployment

**State:** **IMPLEMENTED source; BLOCKED for production; no infra provisioned; no deployment.** 

- **Env contract** `dropflow-api` Zod `envSchema`: `NODE_ENV`; `PORT=3001`; `DATABASE_URL` **required**; `FRONTEND_URL` default `http://127.0.0.1:3000`; `TRUST_PROXY`; `SESSION_SECRET` min32 **required prod**; `STORAGE_ENCRYPTION_KEY` base64-32 **required prod**; `STORAGE_ENCRYPTION_KEY_VERSION=v1`; `R2_*`; `LOG_LEVEL=log` **unused (L-02)**; `ADMIN_SECRET` min16 **required-ish prod** (optional schema; admin fails-closed if unset); **+ factory `R2 credentials required in production`.** Invalid → abort. **`dotenv`.** 
- **`.env.example` API** lists core but **omits `STORAGE_ENCRYPTION_KEY`,`STORAGE_ENCRYPTION_KEY_VERSION`,`TRUST_PROXY`; `SESSION_SECRET`/`ADMIN_SECRET` blank; `R2_*` blank; "filled in Phase 3".** **No web `.env.example`; no SDK prod needs.** **README dropflow-api says committed `.env` exists — it does not.** **No `.env` anywhere.** 
- **DB** PostgreSQL 14+ (tested 18); `pg`; `DATABASE_URL`; **no SSL enforcement (R-05); `retryAttempts 10`/`retryDelay 3000`; `synchronize:false`; `migrationsRun:false`; migrations glob `dist/...*.js`.** **`pgcrypto` (L-07).** 
- **Migrations** 4; explicit `npx tsx src/database/run-migrations.ts [revert]` (`pnpm migration:run`/`migration:revert`, broken pnpm); `migration:revert` **`undoLastMigration`; migration 4 `down` drops table+columns (data-destructive revert!); L-07; `migration README` wrong `src/data-source.ts` + `pnpm typeorm`.** **`db:seed` BROKEN (nonexistent `src/database/seed.ts`); real seed `test/seed-dev.mjs` writes data; PROJECT_STATUS `db:seed`.** 
- **Encryption keys** `SESSION_SECRET`; `STORAGE_ENCRYPTION_KEY`; `ADMIN_SECRET`; provider creds; **no rotation automation; no KMS; no `keyVersion` selection for `SESSION_SECRET`.** 
- **CORS** custom; `FRONTEND_URL` exact (normalized, lowercased, no trailing slash); credentials only frontend; customer origins `/v1/uploads*` no creds; 30s cache fail-closed; `OPTIONS` 204; `Access-Control-Allow-*`; `Vary:Origin`; **project `allowedOrigins`.** **No `helmet`.** 
- **HTTPS/cookies** `secure` prod; `sameSite=lax`; httpOnly; **HTTPS must be enforced at platform; R2 HTTPS; DB TLS not; no HSTS.** 
- **Email provider** **NONE.** `MailService` no-op; prod logs error, withholds token; no SMTP/SES/Resend/Postmark; no DNS/SPF/DKIM; no bounce; no templates; no queue. **R-07; P0/P1.** 
- **Logging/health** Nest Logger stdout; `LOG_LEVEL` unused; `AllExceptionsFilter` logs unhandled (url+stack; **query strings not redacted L-02; verify-email redirect token in URL**); `GET /health` Terminus DB ping `@SkipThrottle`; **no metrics; no external provider; `NestJS Observe` not registered; `AGENTS.md` suggests it; no audit log (M-08).** 
- **Build/start** API `nest build`→`node dist/main`; `nest start`; web `next build`→`next start`; SDK `tsup`; React `tsup`. **`pnpm` required by scripts but shim broken here; `npx` works.** `verify-all.ps1` (13 steps; uses pnpm; **`migration:run`; DB-writing integration; `consumer-check`; React test; no pnpm**). `restart-api.ps1` kills ports + migrations + `pnpm start`. `start-local-db.ps1` hardcoded PostgreSQL 18 path + `.local-db`. **`start-web-prod.ps1`, `restart-web.ps1`.** **No `npm run` fallbacks; no Docker.** 
- **Production requirements** list in §14/§15. **No hosting chosen; no `TRUST_PROXY`; no TLS; no CDN; no backups; no rollback runbook; no monitoring; no security headers; no rate-limit shared store; no bucket CORS; no email; no DB; no R2.** 

**Priority:** **P0** for all production gating (secrets, DB, storage, email, HTTPS, migrations-on-backup, health, secure cookie, `TRUST_PROXY`, `STORAGE_ENCRYPTION_KEY`, `FRONTEND_URL`, CORS, `ADMIN_SECRET`, `NODE_ENV=production`, remove local storage, `LOG_LEVEL` fix optional). P1 shared throttle + audit + security headers + backups + observability. 

---

## 5. Backend implementation status

| Area | State | Evidence | Notes / gaps | Prio |
|---|---|---|---|---|
| Bootstrap/config | IMPLEMENTED+VERIFIED | `main.ts`, `app.module.ts`, `env.validation.ts`, `nest build`, `npx tsc -p tsconfig.build.json`, `next build` | prod R2 + secrets required; `LOG_LEVEL` unused; no helmet; pnpm broken | P1 |
| App info `GET /` | IMPLEMENTED+VERIFIED | `app.controller`, e2e | `{name,version,status}` | P2 |
| Health `GET /health` | IMPLEMENTED+VERIFIED locally | `health.controller`, Terminus, `@SkipThrottle` | DB ping; no readiness/storage; historical `{status:ok,database:up}` differs from Terminus shape | P1 |
| Auth | IMPLEMENTED, NOT VERIFIED browser | §A | **K-01 name-update fixed; no email; no reset/verify FE; M-01/M-03 + M-10 + L-01 fixed; M-07/M-09 open; no CSRF; no no-store** | P0/P1 |
| Sessions | IMPLEMENTED+VERIFIED (unit) | `sessions.service`, `session-auth.guard` | K-05 listActive no expiry filter; revocation solid; 7d | P1 |
| Users | IMPLEMENTED, NOT VERIFIED | `users.service` | **K-01 fixed**; no password change; account-deletion flag only; `name`/`fullName` mapping corrected | P1 |
| Organizations | IMPLEMENTED, NOT VERIFIED | `organizations.*` | **M-01 fixed; M-03 fixed; L-01 fixed; no org delete; no invites; plan not settable** | P1 |
| Projects | IMPLEMENTED+VERIFIED (unit+history) | `projects.*` | **M-10 fixed**; http origin; plan `projects` enforced; **not browser verified** | P1 |
| API keys | IMPLEMENTED+VERIFIED (unit+history) | `api-keys.*`, `api-key-auth` | **M-03 fixed (create/revoke/rotate admin; list member); L-05; no expiry/IP; K-09; rotate not in web service** | P1 |
| Uploads | IMPLEMENTED+VERIFIED locally | `uploads.*` | **no live R2/S3; M-04/M-13/L-03; reaper; no multipart; M-10 fixed** | **P0/P1** |
| Assets | IMPLEMENTED+VERIFIED locally | `assets.*` | **no live provider; M-13/L-03; no restore; no user metadata; M-10 fixed** | P0/P1 |
| Storage | IMPLEMENTED+VERIFIED locally | `storage/*`,`storage-connections/*` | **no live R2/AWS; K-10; key rotation not wired; D-2/3/4/5; SSRF DNS; §G** | **P0** |
| Usage | IMPLEMENTED, NOT VERIFIED | `usage.*`,`plan-limits` | **M-14; requestCount=0; plan not settable; no billing** | P1/P2 |
| Admin | IMPLEMENTED, NOT VERIFIED | `admin.*`,`admin.guard` | **M-08; shared secret; no audit; no network restriction; `ADMIN_SECRET`** | P1 |
| Common/security | IMPLEMENTED+VERIFIED | `common/*`,`mime-policy`,`encryption`,`crypto`,`AllExceptionsFilter`,CORS,throttle | **M-10 fixed; L-02; no CSRF; no helmet; in-memory throttle; `LOG_LEVEL`** | P1 |
| Database/migrations | IMPLEMENTED, NOT VERIFIED on real prod | `database/*`,4 migrations | **no prod backup test; revert destructive; pgcrypto; no TLS; `db:seed` broken; `migration README` wrong; K-13** | **P0** |

**Full route inventory** (all `@UseGuards`; global throttle; `ValidationPipe`): see §22 appendix. 

---

## 6. Frontend implementation status

| Route / area | State | Notes | Prio |
|---|---|---|---|
| `/` marketing home | IMPLEMENTED+VERIFIED source + unit; **K-11 `ASSET_RESPONSE_CODE` removed** | 8 sections; verified routes; no fake metrics; `SDK_PREVIEW_CODE`; `HeroIsometric` generic `asset`. Build re-check pending `@opennextjs/cloudflare`. | P2 |
| `/about`,`/features`,`/how-it-works`,`/pricing`,`/contact`,`/docs`,`/terms`,`/privacy` | IMPLEMENTED | **`/docs` wrong (K-04); `/terms`,`/privacy` DRAFT; `/pricing` illustrative no billing** | P1/P0 |
| `*new` duplicates + `/nonlinearnew` | **REMOVED K-11** | all experimental route entrypoints removed; orphan experimental-only content removed; shared components retained | done (production build pending) |
| `/figmadesign` | **PRODUCTION-FENCED K-11** | retained source; `notFound()` production; development available; unrelated demo no longer production-rendered | done (production render pending) |
| `/login`,`/signup` | IMPLEMENTED + **Login Phase 2 (uncommitted)** | real API; toast; zod; `expired=1`; **no forgot/reset; K-12 dev hint `NODE_ENV==='development'`; `string\|string[]` fixed in auth.ts only K-06; no browser test** | P1 |
| `/loginnew`,`/signupnew` | **REMOVED K-11** | duplicates | done |
| `/verify-email`,`/reset-password`,`/forgot-password` | **NOT IMPLEMENTED** | backend links 404; no calls | **P0/P1** |
| `/dashboard*` | IMPLEMENTED, NOT VERIFIED browser | real API; **no auth gate M-07; no cache clear K-07; M-10 invalid-input `400`s; `requestCount=0`; no storage-connections UI verified** | P1 |
| `src/mock` | NOT REQUIRED FOR MVP | isolated unused | P2 |
| Responsive | PARTIALLY IMPLEMENTED | Tailwind; not verified all breakpoints | P1/P2 |
| Loading/error/empty | PARTIALLY IMPLEMENTED | components; not exhaustive; no verified global boundary | P1 |
| `not-found`/404 | PARTIALLY IMPLEMENTED | `/404new` removed; no root `not-found.tsx` verified | P2 |

**Web tests:** 1 file `format.test.ts` 6 tests **passed**; typecheck/build **K11 currently blocked `@opennextjs/cloudflare`**. **No Playwright.** 

---

## 7. SDK implementation status

See §4-I. **`@dropflow/sdk`** IMPLEMENTED+VERIFIED locally (6 tests + built package + historical consumer); **not published; prod base URL unverified; M-11; no upload timeout; metadata only checksum; `@dropflow/sdk` name; `motion` not `framer-motion`.** **`@dropflow/react`** PARTIALLY IMPLEMENTED; no tests; no node_modules here; `file:` dep; not publishable; L-05/L-06. **No other integrations**; Contentful/Sanity + `*new` removed; `/figmadesign` production-fenced unrelated retained. 

---

## 8. Storage architecture and data-integrity guarantees

(Condensed from §4-G + `FINAL_REPORT.md` + `VERIFICATION_REPORT.md`.)

**Architecture.** `StorageService` abstraction; `S3StorageService` (S3+R2); `R2StorageService`; `LocalStorageService`; `StorageResolverService`; `StorageConnectionsService`; `CredentialCipherService`; `endpoint-policy`; `OrganizationStorageConnection`; `deployment_managed` legacy; `STORAGE_SERVICE` deployment provider. 

**Pinning.** `organization_storage_connections` per org; `assets.storage_connection_id` + `upload_sessions.storage_connection_id` NOT NULL `RESTRICT`; pinned at init; `complete`/`discard`/`reapExpiredSessions`/`delete`/`toDto` use stored connection; never re-resolve active. 

**Data-integrity guarantees (code-level; NOT all runtime-verified on live provider):**
- ✅ Signed short-lived PUT + `ContentLength` + `ContentType`; size + type re-verified at completion; object existence HEAD; idempotent completion; row locks; org-atomic quota; **no byte proxying; no public object URL; 15-min signed GET; private bucket; no rewriting object keys; no silent migration.**
- ✅ **Switching active connection never migrates/copies/deletes; existing reads use original connection; can't delete referenced connection; can't change bucket/region/endpoint with dependents; one active per org (DB); `deployment_managed` immutable.**
- ✅ **Credentials AES-256-GCM; never plaintext in DB/API/logs; `STORAGE_ENCRYPTION_KEY` separate; `STORAGE_ENCRYPTION_KEY_VERSION`.**
- ✅ **Reaper + discard remove orphan objects from correct bucket; project deletion storage cleanup; asset soft-delete then storage delete (logged); `RESTRICT`.**
- ⚠️ **NOT verified on live R2/AWS; no real provider switch; no production backup restore; R2 bucket CORS not configured; R2 content-type/ContentLength signing untested live; DNS-rebinding residual; `keyVersion` not used to select decryption key; no re-encryption; M-04 checksum unverified; L-03 signed-PUT overwrite window; no S3 versioning; M-13; no R2 lifecycle.**
- **Historical storage verification (VERIFY, not current re-run):** `FINAL_REPORT.md` "AC-01–AC-22 PASS"; `VERIFICATION_REPORT.md` "ACCEPT WITH CONDITIONS", **D-1 `assertMutable` in disconnect/remove — re-checked current source: it IS called**; **D-1 addressed; D-2 `list` member-read accepted; D-3 no org scope on `resolveStorageForConnection` not confirmed; D-4 legacy `region='auto'`/stale env accepted; D-5 `forcePathStyle` accepted**; "10 files/45 tests" then current **11/62**; migration verified on seeded synthetic data not production backup; **Node 20 vs 24 note** in old report superseded (current Node 26 env). **No live R2/AWS.** 

**Discrepancy:** `FINAL_REPORT.md` §2 says "Row-level security: only org owners/admins manage connections" and §6 says `CredentialCipherService` in `src/common/utilities/encryption.ts`. **No PostgreSQL RLS SQL exists** (app-level `assertAdmin` only); class is `src/storage/credential-cipher.service.ts` (+`encryption.ts` util). 

---

## 9. Authentication and authorization status

**AuthN.** bcrypt12; opaque hashed session; 7d; revocation; `df_session`; `/auth/me`; profile; sessions; **email verify + reset backend (no provider; no FE); no CSRF; no no-store; SameSite=lax+CORS; secure prod; no per-account brute force; M-09; no password change; K-01.** 
**AuthZ.** org membership + roles; `assertMember/Admin/Owner`; project isolation; secret-vs-public scope; **M-01; M-03; M-07; M-10; L-01; D-3; no RLS; C-01/H-08/H-09 fixed; FlexibleAuthGuard.** 
**Protected routes backend.** Dashboard session endpoints; storage connections; admin; uploads keys; assets secret/session; **no frontend gate.** 
**Tenant isolation** verified in code + historical `authz-check`/`security-regressions`; **not re-run live (would create data; see §10/§20 constraints); not RLS.** 

---

## 10. Testing and verification history

### 10.1 What I ran in THIS audit (safe, non-destructive; `npx`, not `pnpm`)

| Command | Result |
|---|---|
| `npx vitest run` (`dropflow-api`, unit `**/*.spec.ts`, no DB) | **11 test files, 62 tests, all passed at audit (Vitest 4.1.12)**; **re-run after K-01/M-01/M-03 → 13 files, 78 passed; after M-10 + L-01 → 15 files, 92 passed; `npx tsc -p tsconfig.build.json` + `npx nest build` ok.** |
| `npx vitest run` (`dropflow-web`) | **1 file `format.test.ts`, 6 tests, passed** (Vitest 5.1.0, jsdom); Login Phase 2 re-verified 1/6 |
| `npx vitest run` (`dropflow-js-sdk`) | **1 file, 6 tests, passed** (Vitest 5.1.0) |
| `npx tsc --noEmit` (`dropflow-web`, `tsc` = `pnpm typecheck`) | **historical exit 0**; **K-11 current attempt FAILED only `@opennextjs/cloudflare` + `open-next.config` missing; removed-route references gone** |
| `npx tsc -p tsconfig.build.json --noEmit` (`dropflow-api`, build config) | **exit 0** |
| `npx nest build` (`dropflow-api`) | **success** |
| `npx next build` (`dropflow-web`, production) | **Historical baseline success** ~52 incl. removed `*new`; **K-11 re-check currently `MODULE_NOT_FOUND @opennextjs/cloudflare`; no current route table.** Source pages `37→20` (removed 18 `*new`); `/figmadesign` production `notFound`, retained source. dashboard PPR + `instant=false`. |
| `npx tsc --noEmit` (`dropflow-api`, **full tsconfig incl. specs**) | **FAILS** `auth.service.spec.ts(29,35)` `Expected 0 args got 1`; `(112,41)` `mockResolvedValue` type. **Test-only; `nest build` + vitest OK; API has no `typecheck` script; `tsconfig.build` excludes `*spec.ts`.** |
| `npx tsc --noEmit` (`dropflow-js-sdk`, its `typecheck` script!) | **FAILS** `tests/client.test.ts(84,45)` `TS2493 tuple [] no element 0`. **Test-only; vitest passes; `tsup` build emits.** verify-all doesn't run SDK typecheck. |
| `pnpm`/`pnpm test`/`pnpm typecheck`/`pnpm build` | **CANNOT RUN** broken Corepack shim. Not an app defect. |
| `dropflow-react` | **not run** — no `node_modules`, can't install; `test` script would fail (no tests). |

**Not run (would create/modify data, need live services, or broken tooling):** `pnpm migration:run`/`migration:revert`/`restart-api.ps1`; `db:seed` (broken); `test/seed-dev.mjs`; `test/integration-smoke.mjs`; `test/authz-check.mjs`; `test/security-regressions.mjs`; `test/rate-limit-check.mjs`; `test:e2e` (`app.e2e-spec.ts` boots full `AppModule` needing `DATABASE_URL`+Postgres+`SESSION_SECRET`); `dropflow-js-sdk` `tests/consumer-check.mjs`; `scripts/verify-all.ps1`; any production. **Audit did not create/modify/delete any DB records or objects.** Historical passes of these are NOT current re-verification. 

### 10.2 Historical results (documented; NOT re-run; reconciliation in §11)

- **API unit:** `PROJECT_STATUS` 7; audit-time 28/7; FINAL_REPORT 45/10; **current actual 92/15** (62/11 at audit + K-01 +1, M-01 +5, M-03 +10, M-10 + L-01 +14 applied this session); audit says "62 API tests" historical claim — **was true at audit (62/11); now 92/15.** 
- **Integration (local real DB + local storage, NOT run now):** `PROJECT_STATUS` **19/19 smoke + 7/7 authz**; audit §3.3 **smoke 25/25 + authz 8/8 + security-regressions 31/31 + rate-limit ALL**; user history **"integration smoke 25 / authz 8 / security 29 / rate-limit 1"**. `security-regressions` doc "31/31" vs history "29" vs verify-all no count. **None re-run; treat as historical.** 
- **E2E:** `app.e2e-spec.ts`; historical Node24 E2E passed; **not re-run** (needs DB). **Playwright NOT completed / not installed.** 
- **Node 24:** historical passed on v24.13.0; **current env Node v26.13.1; packageManager pnpm@10.20.0; @types/node24; pnpm broken.** 
- **Express 5.3.0** added as direct dependency after Node 24 undeclared-dependency startup failure — **current `express:5.3.0`, `@nestjs/platform-express 12`, `@nestjs/core 12.5.1`; `nest build`+start evidence; `app.e2e` historical; NOT re-run live.** (Old `VERIFICATION_REPORT` line says Node20 + `nest build` ESM cycle bug + "integration not run" — **superseded; historical; current build passes; Node24/26 + Express5.3.0.**) 
- **PRODUCTION_READINESS_AUDIT** self-reports all C/H fixed + 28/7 + 4 suites + verify-all 15 + **pnpm lint web FAIL + React test FAIL + audit advisories**; current pnpm can't run; web lint history **M-12**; verify-all currently **13**. 
- **PROJECT_STATUS** claims vs current (see §11). 

### 10.3 Coverage gaps (explicit)

No browser E2E/Playwright; no real R2/S3; no real provider switch; no production DB/backup; no email; no multi-instance; no proxy; no CSRF test; **M-10 malformed-input hardening implemented + unit/controller verified (no live PG/E2E);** no `@dropflow/react` tests; web has only formatter tests; no contract test against real backend for `/docs`; no a11y/visual; no load; no `LOG_LEVEL`. 

---

## 11. Historical findings and their outcomes (every claim verified)

| # | Historical claim | Where | Current-code verification | Outcome |
|---|---|---|---|---|
| H1 | Storage connections org-owned S3/R2 | FINAL_REPORT/VERIFICATION_REPORT | `organization-storage-connection.entity`, `storage-connections.service`, migration 4, S3 impl | **CONFIRMED** |
| H2 | Upload sessions pinned to original connection | FINAL_REPORT AC-03 | `upload_session.storage_connection_id`, `complete`,`reap`,`discard` | **CONFIRMED** |
| H3 | Assets retain original connection | FINAL_REPORT AC-03/AC-17 | `asset.storage_connection_id NOT NULL RESTRICT` | **CONFIRMED** |
| H4 | Switching never migrates/copies/deletes | AC-04 + user | `activate` flag only; no key rewrite; RESTRICT | **CONFIRMED (not runtime-tested on live provider)** |
| H5 | Independent storage verification 22 acceptance | VERIFICATION_REPORT | `FINAL_REPORT.md` AC-01..AC-22 PASS + VERIFICATION_REPORT | **CONFIRMED (historical; not re-run)** |
| H6 | D-1 `assertMutable` not in disconnect/remove | VERIFICATION_REPORT D-1 | **current code calls `assertMutable` in `disconnect()` + `remove()`; tests `remove rejects deployment_managed`** | **D-1 addressed (confirmed)** |
| H7 | D-2 list member-read accepted | VERIFICATION_REPORT | `list()` `assertMember` | **CONFIRMED accepted** |
| H8 | D-3 no org scope on `resolveStorageForConnection`, not defect | VERIFICATION_REPORT | query `id` only; internal callers | **CONFIRMED not-a-defect** |
| H9 | D-4 legacy `region='auto'`, accepted | VERIFICATION_REPORT | migration line; resolver ignores stored | **CONFIRMED accepted + stale-env caveat** |
| H10 | D-5 `forcePathStyle`, accepted | VERIFICATION_REPORT | `forcePathStyle: r2||endpoint` | **CONFIRMED accepted** |
| H11 | 62 API tests | user history | **`npx vitest run` = 62/11 at audit; 92/15 now** (K-01 +1, M-01 +5, M-03 +10, M-10 + L-01 +14; applied this session) | **CONFIRMED at audit; updated** (vs 7/28/45 in docs; reconcile §10) |
| H12 | Express 5.3.0 direct after Node24 startup failure | user history | `package.json express:5.3.0`, `nest build` ok | **CONFIRMED** (old VERIFICATION_REPORT "not started on Node20" superseded) |
| H13 | Node 24 unit+E2E+startup+health passed | user history + audit | historical; **current env Node 26**; `nest build`; unit ok; **E2E not re-run; pnpm broken** | **PARTIAL — historical; not re-verified; Node version differs** |
| H14 | Integration smoke 25 / authz 8 / security 29|31 / rate-limit 1 | user history + PROJECT_STATUS 19/7 + audit 25/8/31/all | **Multiple conflicting historical numbers; NOT re-run; not verified** |
| H15 | No live R2/AWS or real provider switching verified | user history + reports | no creds; no live test; `H-10`/`R-02`/`R-03`/`R-06` | **CONFIRMED** |
| H16 | No production DB backup | user history + audit | none; migration verified on seeded synthetic | **CONFIRMED** |
| H17 | Login cookie auth (Phase 1) | conversation | `df_session`,`SessionAuthGuard`,`FlexibleAuthGuard`,CORS,`SameSite=lax`,no CSRF | **CONFIRMED** |
| H18 | Login Phase 2: expired=1 + `string\|string[]`; 6 Vitest + typecheck; only 2 files | conversation + git diff | `auth-form.tsx`,`services/auth.ts`; `npx vitest`1/6;`npx tsc`0;**currently uncommitted**; no test added | **CONFIRMED** |
| H19 | Playwright not completed | conversation + PROJECT_STATUS | not installed | **CONFIRMED** |
| H20 | pnpm/Corepack shim env issue ≠ app defect | conversation | reproduced `corepack/dist/pnpm.js` missing; `npx` works; Node26 | **CONFIRMED** |
| PS1 | PROJECT_STATUS: 20 routes / 2 migrations / 7+19+7 / "email verification…production logs undelivered" / Phase8 billing-prep / no deploy | PROJECT_STATUS | **~37 pages + ~52 emitted; 4 migrations; current 62/11 + web1/6 + sdk1/6; no email; no billing; no deploy** | **STALE/PARTLY INACCURATE** |
| PS2 | README "register/login…secret shown once…signed→PUT→verified→usage; admin" | README | confirmed | **CONFIRMED** |
| PS3 | README "only R2 creds + email provider still required for production customer trial" | README | **+DB,`SESSION_SECRET`,`STORAGE_ENCRYPTION_KEY`,`ADMIN_SECRET`,`FRONTEND_URL`,hosting,`TRUST_PROXY`,backups,bucket CORS; prod boot requires R2** | **INCOMPLETE/INACCURATE** |
| APIC | API_CONTRACT accuracy | project-docs | **`df_secret` can manage projects? actually session-only (K-09); forgot-password 202 vs 200; `/auth/me` `{user}` vs bare; secret can manage projects overstates; else largely accurate** | **MOSTLY; see K-09/K-04** |
| DBD | DATABASE_DESIGN "PostgreSQL 18, 8 tables Phase2, no plan/origins, no org-storage" | project-docs | **10 tables; 4 migrations; plan; allowed_origins; organization_storage_connections; storage_connection_id; PG version flexible; `synchronize:false`** | **STALE** |
| DEP | DEPLOYMENT Node20+/24, PG14+, full R2, no email configured, no proxy, 15 steps not mentioned | project-docs | Node24+tested; current env Node26; PG18 tested; `STORAGE_ENCRYPTION_KEY`; `STORAGE_*`; `TRUST_PROXY`; **no email provider; 13-step verify-all; pnpm broken; no backup automation** | **PARTLY; updates needed** |
| MIG | migration README `src/data-source.ts`,`pnpm typeorm`,"Phase2 first"; "no pending migrations" | | **`src/database/data-source.ts`; no `typeorm` script; 4 migrations; `npx tsx…`; `migration:revert`** | **STALE** |
| SEED | `db:seed` / `seed-dev` / `demo@dropflow.dev/demo12345` | PROJECT_STATUS/README/LOCAL_DEV | **`db:seed`→nonexistent `src/database/seed.ts`; real `test/seed-dev.mjs`; `src/mock` unused; login hint shown; PRODUCTION… `.env` claim wrong** | **`db:seed` BROKEN; seed historical; K-13** |
| VER | verify-all 15 steps / React test / lint | audit | **current `verify-all.ps1` 13; pnpm; `migration:run`; DB-writing; consumer; React test would fail; no pnpm shim** | **STALE + can't run here** |
| RDME | dropflow-api README only `/`,`/health`,Phases2-3 pending,committed `.env` | dropflow-api/README | full API; `.env` absent | **STALE** |
| SDKD | `/docs` SDK `assets.*`,`usage.*`,`onProgress`%,`df_pub`,`NEXT_PUBLIC_DROPFLOW_KEY`,`{user}`,"no upload backend" | docs/page + L-04 | **`@dropflow/sdk`: `listAssets`/`deleteAsset`; `percentage`; `df_public_`; `NEXT_PUBLIC_API_URL`; `/auth/me` bare; dashboard DOES upload; `@dropflow/sdk`** | **BROKEN DOCS (K-04/L-04)** |
| FIG | `/figmadesign` implemented; token revoke pending; no node_modules note | FIGMADESIGN_PENDING | route exists; hardcoded demo; separate; **not Dropflow; publicly routed; `node_modules` absent here** | **CONFIRMED; revoke Figma token (out-of-repo action); recommend removing from prod route** |
| PRD | PRODUCTION_READINESS_AUDIT/REMEDIATION_PLAN: C-01/H-* fixed; M-* open; R-*; verify-all; no infra | project-docs | **re-verified current source; see §12/§15/§17; nothing re-run live** | **CONFIRMED + current additions (K-01…K-13)** |
| NODE | Node 24 required; env Node26/pnpm | | `@types/node24`; Nest12; Next16 needs ≥20.9; **current v26.13.1; pnpm broken; packageManager pnpm@10.20.0 (api)/10.14.0(web)** | **CONFIRMED mismatch** |
| VERLIT | `motion` vs `framer-motion`; `@dropflow/sdk`; `React 19.3.1` etc | conversation | `motion 14.14.0`; `@dropflow/sdk`; installed react19.3.1/lucide1.78.0/tailwind4.3.5 vs package.json `^19.3.0/^1.74.0/4.3.3`; Next16.4.6 | **CONFIRMED (`motion`, not `framer-motion`; declared vs installed)** |

---

## 12. Known bugs and incomplete work

**Confirmed defects (this audit, current source; not invented):**

- **K-01 — `PATCH /auth/profile` name update.** **IMPLEMENTED + VERIFIED** (was BROKEN). Root cause (confirmed in source): `UpdateProfileDto.name` → `AuthService.updateProfile({name,email})` forwarded `name`, but `UsersService.updateProfile` reads `input.fullName`; `if (input.fullName) user.fullName=…` never ran → name silently not persisted. **Fix:** `AuthService.updateProfile` maps `name`→`fullName` (`...(input.name!==undefined ? {fullName: input.name}:{}`, `...(input.email!==undefined ? {email: input.email}:{})`); email logic unchanged; public contract unchanged. **Evidence: 2 files changed (`auth.service.ts`,`auth.service.spec.ts`); focused `npx vitest run src/auth/auth.service.spec.ts` → 9 passed; full `npx vitest run` → 63 passed; `npx tsc -p tsconfig.build.json --noEmit` exit 0; `npx nest build` success.** Regression test uses real `UsersService` + stubbed TypeORM repo, not a mock on `updateProfile`; asserts entity passed to `repo.save` has updated `fullName`, email unchanged, response `name`. **Limitation: mocked repository; no live PostgreSQL verification; no browser E2E; no frontend change.** **Was P1; now complete.** 
- **K-02 BROKEN — No email provider.** **IMPLEMENTED (Brevo delivery boundary) + VERIFIED unit-level; production delivery NOT verified.** **Was:** `MailService` no-op; prod nothing sent; reset/verification can't complete. **Implemented:** `MailService` sends verification/reset email via Brevo transactional HTTP API (`POST https://api.brevo.com/v3/smtp/email`, built-in `fetch`, 10s `AbortSignal.timeout`, no new dependency, no retries); HTML + text bodies with existing `${FRONTEND_URL}` links; provider failures logged sanitized (status/error-kind only, never token/link/credential) and never thrown into auth flows; `BREVO_API_KEY`/`EMAIL_FROM_ADDRESS` required in production via env validation (bootstrap fails without them), `EMAIL_FROM_NAME` defaults `Dropflow`; without a key, development still logs links and production withholds tokens. `auth.service.ts` unchanged. **Verification:** focused `mail.service.spec.ts` **13 passed** (success, HTTP 400/500, network, timeout, unexpected response, no-key fallback, HTML-escaping and leakage checks; existing logging tests preserved); full API suite **15 files / 102 passed**; `npx tsc -p tsconfig.build.json` + `npx nest build` **passed**. **No Brevo account, domain verification, credentials, real API call, or delivery verification performed; production email delivery is NOT verified.** Remaining prerequisites: Brevo account + verified sending domain (SPF/DKIM/DMARC) + production env values. Was P0/P1.
- **K-03 NOT IMPLEMENTED FRONTEND FLOWS.** **IMPLEMENTED + VERIFIED source-level.** **Was:** no `/forgot-password`, `/reset-password`, `/verify-email` web routes; no frontend calls; backend links `${FRONTEND_URL}/reset-password|/verify-email` would 404. **Implemented:** six production files — `(auth)/{forgot-password,reset-password,verify-email}/page.tsx` and `components/auth/{forgot-password-form,reset-password-form,verify-email-status}.tsx`; three focused test files — `components/auth/{forgot-password-form,reset-password-form,verify-email-status}.test.tsx`; two modified existing files — `services/auth.ts` (adds only `forgotPassword`, `resetPassword`, `verifyEmail`) and `(auth)/login/page.tsx` (Forgot password link only). **Verification:** focused tests **3 files / 12 passed**; full web suite **4 files / 18 passed**; ESLint **passed**. **TypeScript check remains blocked by the pre-existing missing `@opennextjs/cloudflare` dependency; no successful production build or browser E2E verification is claimed.** K-02 (production email delivery) remains a separate outstanding blocker. Was P0/P1.
- **K-04 BROKEN DOCS — `/docs` page factually wrong.** **IMPLEMENTED + VERIFIED source-level.** Fix only `dropflow-web/src/app/(marketing)/docs/page.tsx`. **Was:** non-existent `dropflow.assets.*` / `dropflow.usage.summary`, scalar `onProgress`, `df_pub_`, `NEXT_PUBLIC_DROPFLOW_KEY`, `/auth/me {user}`, `/how-it-works`, `/features`, contradictory "no upload backend". **Corrected against `@dropflow/sdk`:** `upload`, `getAsset`, `listAssets`, `deleteAsset`; `onProgress({ loaded, total, percentage })`; `df_public_`; server-only `df_secret_`; `NEXT_PUBLIC_DROPFLOW_KEY` application-defined `publicKey`, `NEXT_PUBLIC_*` public-only; `listAssets` returns `{ data, nextCursor, hasMore }`; listing/read/delete privileged; `/auth/me` bare user `{ id, email, name, emailVerifiedAt, createdAt }`. **Correct `DropflowError` + `AuthenticationError`,`ValidationError`,`QuotaExceededError`,`UploadCancelledError`,`NetworkError`,`StorageError`,`NotFoundError`.** **Contradictions removed**; frontend/backend separation + usage docs corrected. **Verification:** `npx eslint` page **passed**; `npx vitest run` **1/6 passed**; source-only `npx tsc` **passed**; full `npx tsc` **blocked only `@opennextjs/cloudflare`,`open-next.config`**; **no rendered/production/live DB/E2E verification; no migration; no provider.** **Was P1.** 
- **K-05 PARTIALLY IMPLEMENTED — `GET /auth/sessions` `listActive` doesn't filter `expiresAt`.** **P2.** 
- **K-06 PARTIALLY IMPLEMENTED — `dashboardService.request` still `message` string-only** (Login Phase 2 fixed only `auth.ts`). **P1/P2.** 
- **K-07 PARTIALLY IMPLEMENTED — no TanStack Query cache clear on logout; module `cachedProjectId` not reset.** **P1.** 
- **K-08 PARTIALLY IMPLEMENTED — account deletion is a flag; sessions not revoked; no hard delete; no email-change session revoke.** **P2** (P1 for GDPR). 
- **K-09 BROKEN DOCS — API_CONTRACT accuracy.** **IMPLEMENTED + VERIFIED source-level.** **Was:** `df_secret` can manage projects; project mgmt is session-only; `forgot-password` 202 vs 200; `/auth/me` `{user}` vs bare; `web` `rotateApiKey` claimed-added not in `DashboardService`. **Completed correction commit `5f270de` `docs(api): correct API contract`; only `project-docs/API_CONTRACT.md`; +5/-4; documentation-only.** **Accurate:** `df_public_` + `df_secret_` project keys; `df_secret_` list/read/delete + uploads own project, no projects/API-keys; `df_public_` uploads only; **project + API-key mgmt dashboard session + applicable org roles.** `POST /auth/forgot-password` **`201 Created`, `{success:true}`, no account enumeration.** `GET /v1/assets` `{data,nextCursor,hasMore}` **not** all lists. `/auth/me` bare user `{id,email,name,emailVerifiedAt,createdAt}` retained/accurate; login/register `{user}` accurate. **No `rotateApiKey`.** **Verification:** documentation-only commit scope confirmed; source inspection against implemented `ProjectsController`,`ProjectsService`,`ApiKeysController`,`ApiKeysService`,`SessionAuthGuard`,`ProjectKeyGuard`,`SecretKeyGuard`,`FlexibleAuthGuard`,`authenticateProjectKey`,`AuthController`,`AuthService`,`AssetsController`,`AssetsService`,DTOs + tests + `M-01` + `M-03`; `git diff`, `git diff --check`. **No runtime/integration/production verification; no product-source change; no LAUNCH recursion.** Was P2.
- **K-10 PARTIALLY IMPLEMENTED / NOT VERIFIED — production requires full `R2_*` factory + `STORAGE_ENCRYPTION_KEY` + prod `deployment_managed` needs `R2_*`; `isLocalStorageEnabled` false in prod; org needs active connected storage; K; no live verify.** **P0.** 
- **K-11 HONESTY — fabricated `ASSET_RESPONSE_CODE` (`ast_…`,`prj_…`,`cdn.example.com`); `*new` fabricated Series-A $12M Northstar, Contentful/Sanity, changelog/careers; `/figmadesign` unrelated public demo; `src/mock`.** **IMPLEMENTED, NOT VERIFIED production build.** **Fix:** removed **18 `*new` route entrypoints + experimental-only content** (`homenew`,`aboutnew`,`termsnew`,`pricingnew`,`privacypolicynew`,`contact-salesnew`,`cookiesnew`,`changelognew`,`careersnew`+slug,`integrationsnew`+slug,`resourcesnew`+slug,`404new`,`loginnew`,`signupnew`,`nonlinearnew`, incl. orphan route CSS/components/data), retained shared components + real routes; `/figmadesign` retained but **`notFound()` in production** (`NODE_ENV==='production'`; available development); removed `site-header` `/resourcesnew`; removed inaccurate `ASSET_RESPONSE_CODE`; corrected `HeroIsometric` fake `ast_89f2k19a→asset`; fabricated Series-A/Contentful/Sanity/changelog/careers + other unverified `*new` content removed; `src/mock` unchanged. **Verification:** `npx vitest run` **1/6 passed**; `npx tsc --noEmit` **FAILED only `@opennextjs/cloudflare` missing + `open-next.config`** (stale removed-route refs gone); `npx next build` **BLOCKED `MODULE_NOT_FOUND @opennextjs/cloudflare`; no production route table / render checks**; safe repo scans no removed route/fabricated strings. **No** live DB/provider/browser; no migration; no `src/mock`. Was P1. 
- **K-12 HONESTY — login dev hint `demo@dropflow.dev`/`demo12345` not env-gated.** **IMPLEMENTED, NOT VERIFIED production render.** **Fix:** `/login` local development account hint wrapped `process.env.NODE_ENV === 'development'`; contents + `demo@dropflow.dev`, `demo12345`, `node test/seed-dev.mjs`, `dropflow-api` unchanged; production `/login` omits hint; no auth/signup/session/credential change. **Verification:** shared `npx vitest run` **1/6**; no Playwright/production render; production `npx next build` **BLOCKED `@opennextjs/cloudflare` not installed**; no production HTML check; no seed. Was P1/P2. 
- **K-13 BROKEN DOCS/SCRIPTS — database scripts and documentation.** **CORRECTED + VERIFIED source-level (documentation/configuration).** **Was:** `db:seed` → nonexistent `src/database/seed.ts`; `migration README` wrong paths; `dropflow-api` README claims committed `.env` + nothing built; `PROJECT_STATUS` stale; `migration:revert` data-destructive. **Completed correction commit `93153f9` `docs(api): correct database guidance`; four-file documentation/configuration scope (`PROJECT_STATUS.md`, `dropflow-api/README.md`, `dropflow-api/package.json`, `dropflow-api/src/database/migrations/README.md`); 32 insertions/14 deletions; working tree clean after commit.** **Corrected:** removed broken `db:seed` script (not redirected to `test/seed-dev.mjs`); fixed migration README data-source path + four-migration description; documented that `migration:revert` executes the latest `down()` and can drop schema/data, requiring a verified backup (no rollback implementation change); fixed API README `.env` + implemented-feature documentation; corrected `PROJECT_STATUS` migration count/names and API test count, and removed the unsupported applied-state claim. **Verification:** static source/doc inspection; `git diff --check`; scoped diff; no database operation. **No database, migration, rollback, production or runtime verification was performed.** Revert behavior remains destructive by design; overlaps P1-3, P0-8 and P1-21 remain open. Was P1.
- **M-10 — Request-boundary validation (malformed UUIDs, invalid optional `projectId`, `CreateProjectDto.organizationId`, `limit`/`offset` non-integer → `500`).** **IMPLEMENTED + VERIFIED** (unit/controller-level + `npx tsc -p tsconfig.build.json --noEmit` + `npx nest build`; **not live PostgreSQL / production / browser E2E**; no migrations/DB ops; no API contract change for valid requests). **Fix:** `ParseUUIDPipe` on all identified unvalidated UUID `@Param` + optional `@Query('projectId')`; `@IsString` + `@IsNotEmpty` + `@IsUUID` on `CreateProjectDto.organizationId`; `ParseIntPipe({optional:true})` `limit`/`offset`; `ParseIntPipe` regex `^-?\d+$` + `isFinite`, optional; `limit` `1.5`/`Infinity`/`NaN`/`abc`→`400`. Reject invalid→`400 validation_error`; valid UUID non-member→existing `not_found`; `sort`/`mimeType`/`search` unchanged. **Pagination:** `limit` default 24 min1 max100; `offset` default0 min0; `Math.trunc` + `Number.isFinite` defensive; `take(limit+1)`; `hasMore`;`nextCursor`. **`ParseUUIDPipe` already on `storage-connections.controller.ts` preserved.** **Was P1; now complete.** 
- **L-01 — Ownership-transfer body (`memberId`) validation.** **IMPLEMENTED + VERIFIED** (DTO/controller-level + build verification; **not live PostgreSQL / production / browser E2E**; no migration; `transferOwnership` service + authorization unchanged incl. M-01). **Fix:** `TransferOwnershipDto` `@IsString` + `@IsNotEmpty` + `@IsUUID` `memberId!: string`; controller `@Body() dto: TransferOwnershipDto`; `@Param('id', new ParseUUIDPipe())` org; `forbidNonWhitelisted` rejects extra; missing/malformed `memberId`→`400`; valid UUID + non-member→`not_found`. No service/auth change. **Was P1; now complete.** 

**Open findings carried from in-repo `PRODUCTION_READINESS_AUDIT.md` (re-verified in current source; not re-run live):** **M-01** owner self-demotion **fixed (not re-run live);** **M-03** member key mgmt **fixed (not re-run live);** **M-04** checksum stored not verified; **M-07** no dashboard auth gate; **M-08** no audit log + shared admin; **M-09** no per-account brute force + bcrypt-before-uniqueness + no complexity; **M-10** malformed UUID/pagination **fixed (`400`, was `500`);** **M-11** SDK no upload timeout; **M-12** lint/audit (web; `shadcn`; API full-tsc test-only; SDK `typecheck` test-only; React no tests; no CI); **M-13** re-completing deleted upload returns deleted asset; **M-14** plan limits + `requestCount=0` + plan not settable; **L-01** ownership-transfer `memberId` **fixed (`@IsUUID` + `@IsNotEmpty` DTO);** **L-02** no security headers/CSP + `LOG_LEVEL` unused + no `no-store` + query-string logs; **L-03** signed-PUT 15-min overwrite; **L-05** secret in browser; **L-06** React package; **L-07** pgcrypto; **L-08** email verification not required. **(M-01,M-02,M-03,M-05,M-06,M-10 + C-01 + H-01..H-10 + L-01 fixed; storage D-1 fixed; note in-repo 2026-11-18 audit originally listed M-01/M-03/M-10/L-01 open; this doc records them fixed in current source; unit/controller + build verified; not re-run live.)** 

**Unresolved risks (R-01..R-10)** not confirmed exploitable; need live infra: **R-01 CSRF**; **R-02 R2 content-type**; **R-03 R2 bucket CORS**; **R-04 proxy/XFF**; **R-05 DB TLS**; **R-06 closed-by-decision private+signed**; **R-07 email deliverability/abuse**; **R-08 malware**; **R-09 multi-instance throttle**; **R-10 `AbortSignal.any`.** Plus key-rotation-not-wired, DNS-rebinding, `keyVersion` unused for decrypt, no RLS, no `not-found`, no global error boundary (verify), `*new`/figmadesign, `AGENTS.md` Observe not registered. 

**Incomplete work by design:** billing/Phase-8, email delivery, hard account/org deletion, invitations, malware, multipart, transforms, RLS, `@nestjs/swagger`, Observe, audit log, shared throttle, CSRF, HSTS/CSP. 

---

## 13. Infrastructure and deployment readiness

**Not ready.** Source builds + unit tests pass. Required before any production customer data (see §14 + §15 P0): 
- **Provision managed PostgreSQL 14+**, TLS (`sslmode=verify-full` + CA), `DATABASE_URL`, **verified backups + restore drill**, **apply 4 migrations explicitly on a backed-up DB (`migrationsRun:false`)**, no `synchronize`, monitor `migrations` table, `pgcrypto` rights check. 
- **Production secrets:** `NODE_ENV=production`, `SESSION_SECRET≥32`, `STORAGE_ENCRYPTION_KEY` base64-32 (separate; `STORAGE_ENCRYPTION_KEY_VERSION`), `ADMIN_SECRET≥16`, `DATABASE_URL`, `FRONTEND_URL`, `TRUST_PROXY`, **`R2_*` full set OR customer-storage-only decision**, `LOG_LEVEL`; secret manager; no `.env` in repo; `NEXT_PUBLIC_API_URL` (build-time, no secrets). 
- **HTTPS** API + web; `secure` cookie; `SameSite=lax`; CORS `FRONTEND_URL` + per-project `allowedOrigins`; **no `origin:*`+credentials**; `TRUST_PROXY` correct; **R2/S3 bucket CORS for browser PUT**; private bucket; `Content-Type`; `ContentLength`; no public base; no dev `/v1/local-storage` in prod. 
- **Email** real provider + verified domain + DNS; deliver verify/reset; **else password reset broken.** 
- **Health** `/health` wired; no throttle; readiness vs liveness; **`/health` `@SkipThrottle`.** 
- **Logging/monitoring** stdout; `LOG_LEVEL` fix; redact; no provider; **NestJS Observe not configured; no audit log.** 
- **Rate limiting** in-memory → **shared store (Redis)**; `TRUST_PROXY`; per-route; verify not 429 health. 
- **Build/start** `nest build`+`node dist/main`; `next build`+`next start`; `tsup`; `pnpm` (fix shim or use `npx`); Node **24** (currently 26 env; tested 24; repo `@types/node24`); **no Docker/CI; create + pin; `pnpm --frozen-lockfile`.** 
- **Deployment requirements** `FRONTEND_URL`, CORS, secure cookie, `NODE_ENV`, no local storage, `R2_*`, `STORAGE_ENCRYPTION_KEY`, migrations before traffic, health, rollback, **no fake `api.dropflow.dev` assumption unless actually deployed.** 
- **Backup & recovery** **none; no production backup; migration verified only on synthetic; `migration:revert` destructive; need backup→restore→migrate drill; no rollback runbook; storage objects separate (not in DB backup).** 

---

## 14. Outstanding credentials and external dependencies

**Required before production (not present; not verified):**

- **PostgreSQL production** `DATABASE_URL`, TLS/CA, `pgcrypto` rights, backups; no `.env`. 
- **Session secret** `SESSION_SECRET≥32`. 
- **Storage encryption** `STORAGE_ENCRYPTION_KEY` base64-32; `STORAGE_ENCRYPTION_KEY_VERSION`. 
- **Deployment-managed R2 (currently required in prod):** `R2_ACCOUNT_ID`,`R2_ACCESS_KEY_ID`,`R2_SECRET_ACCESS_KEY`,`R2_BUCKET_NAME`,`R2_ENDPOINT`,(optional `R2_PUBLIC_BASE_URL` — signed GET means not needed). **OR** chosen customer-storage-only model + code review. No `R2_*` here. **No live R2 verification.** 
- **Customer S3/R2 provider creds** at runtime per org (encrypted); provider accounts; bucket; CORS; no verification here. 
- **Admin** `ADMIN_SECRET≥16`. 
- **Frontend** `FRONTEND_URL`,`NEXT_PUBLIC_API_URL`,`NEXT_PUBLIC_APP_URL`. 
- **CORS/proxy** `TRUST_PROXY`. 
- **Email provider** + domain + credentials + templates. 
- **Hosting** API + web; TLS; domain; CDN; reverse proxy; region. 
- **Rate-limit shared store** (Redis) if multi-instance. 
- **Monitoring/logging** sink; backups; secret manager. 
- **Decisions/inputs needed (§20).** 
- **`api.dropflow.dev`** default base URL — **not verified; nothing deployed.** 
- **Tooling:** fix `pnpm`/Corepack shim (or `npx`); Node24; `dropflow-react` `node_modules` + `file:`→semver for publish; SDK `npm` publish rights; `dropflow-api` `db:seed` fix. 
- **Figma token** (`/figmadesign` history says revoke in Figma; out-of-repo). 
- **Not required for a controlled free launch:** payment provider, `NestJS Observe`, malware scanner, `@dropflow/react` publish, RLS, CSRF upgrade (if risk accepted), `R2_PUBLIC_BASE_URL`. 

---

## 15. P0 launch blockers (must resolve before real customer data)

> A controlled **internal/staging** test can proceed without §P1; **P0 is required before real customer data.**

- [ ] **P0-1 No production infrastructure + nothing deployed.** No prod DB, no TLS, no hosting, no CORS final, no secrets. **Dep:** provision. **Verify:** `/health` 200 on real URL; app reachable; HTTPS; secure cookie. **P0.**
- [ ] **P0-2 Production secrets + valid env.** `NODE_ENV=production`,`SESSION_SECRET`,`STORAGE_ENCRYPTION_KEY`,`ADMIN_SECRET`,`DATABASE_URL`,`FRONTEND_URL`,`TRUST_PROXY`,`R2_*`; env validation passes; no `.env` committed. **Verify:** boot succeeds; `GET /health`. **P0.**
- [ ] **P0-3 Production refuses to boot without storage.** Full `R2_*` required OR customer-storage-only decision; `STORAGE_ENCRYPTION_KEY`; no local in prod. **Decision K-10.** **Verify:** boot + a real upload on real storage. **P0.**
- [ ] **P0-4 Real storage verified (R2 or AWS S3).** live signed PUT + HEAD + signed GET + DELETE; **ContentLength/ContentType; bucket CORS; private; `verifyConnection`; R-02/R-03; no live test done.** **Verify:** end-to-end real object. **P0.**
- [ ] **P0-5 Customer storage isolation + credential secrecy verified.** AES-256-GCM; `STORAGE_ENCRYPTION_KEY`; no leak; pinning; no cross-tenant; `RESTRICT`; **not live-tested.** **P0.**
- [ ] **P0-6 Provider switching without migration verified.** activate other connection; existing reads pinned; nothing copied/deleted. **Not runtime-tested; needs two real connections.** **P0.**
- [ ] **P0-7 Core upload + asset pipeline verified end-to-end on real stack + production-like DB.** init→PUT→complete→signed download→delete; idempotent; quota; reaper; orphan; `storage_connection_*`. **Not re-run; needs live.** **P0.**
- [ ] **P0-8 Database migration safety.** 4 migrations; `synchronize:false`; **backup→restore→migrate drill on a copy; migration-4 backfill `RAISE EXCEPTION`; `RESTRICT`; `migration:revert` data-destructive; `db:seed` broken; no production backup.** **P0.**
- [ ] **P0-9 Tenant isolation + authorization not broken.** org/project scope; secret-vs-public; `SessionAuthGuard`; `assert*`; **C-01 fixed; M-01 owner-demotion fixed; M-03 key-mgmt fixed; M-10 request-boundary validation fixed; L-01 ownership-transfer DTO fixed; not re-run live; no RLS.** **P0.**
- [ ] **P0-10 Session cookie/CORS correct in production.** `secure`,`httpOnly`,`SameSite=lax`,`path=/`,`df_session`,`FRONTEND_URL`, credentials only frontend; HTTPS; `TRUST_PROXY`; `sha256`. **P0.**
- [ ] **P0-11 No credential exposure.** provider creds encrypted + never returned/logged; `df_secret` hashed + once; session hashed; no `NEXT_PUBLIC_*` secret; no `.env`. **P0.**
- [x] **P0-12 K-01 `PATCH /auth/profile` name no-op.** **Fixed:** `name`→`fullName`; real (unmocked-`updateProfile`) regression test; no live PG/browser verification. **P0/P1 → complete (K-01).**
- [ ] **P0-13 Production storage fallback/local adapter not active.** `isLocalStorageEnabled` false prod; no `/v1/local-storage`. **P0.**
- [ ] **P0-14 Rate limiting not broken behind proxy.** `TRUST_PROXY`; shared store; no `/health` throttle; not P0-security but P0-launch for abuse; **flag.** **P0/P1.**
- [ ] **P0-15 Terms/Privacy + data handling before real customer data.** drafts currently; no processor agreement; account deletion flag-only; **P0 for charging/PII; controlled free can defer.** **Decision.** **P0/P1.**
- [ ] **P0-16 Confirm nothing claims external provider works.** no fabricated; **K-11 `*new` removed + `/figmadesign` production-fenced + `ASSET_RESPONSE_CODE` removed + fabricated Series-A/Contentful/Sanity/changelog removed; K-12 production hint gated; `/docs` + `api.dropflow.dev` separate; source scans clean; production verification pending.** **P0 for honesty.** **P0/P1.**

**Re-affirmed already-fixed P0 code items (don't regress):** C-01,H-01,H-02,H-03,H-04,H-05,H-06,H-07,H-08,H-09,H-10,M-02,M-05,M-06,D-1. 

---

## 16. P1 launch requirements (required for a usable launch; not strictly P0)

- [ ] **P1-1 K-01** name→fullName + real (unmocked) test **done**; **web settings verify pending** (no frontend change / no browser E2E; K-01 finding itself complete).
- [ ] **P1-2 K-02/K-03** wire email provider **and** add `/forgot-password`,`/reset-password`,`/verify-email` web routes + calls; verify; at least gate **or** clearly document email verification as informational (L-08 decision).
- [ ] **P1-3 K-04/K-09** correct `/docs`, API_CONTRACT, READMEs, `db:seed`, `migration README`, `PROJECT_STATUS`, `verify-all` count, `NEXT_PUBLIC_*`, `/auth/me`, `df_public`, SDK methods, `onProgress`. **K-04 `/docs` implemented + source-verified; K-09 implemented + source-verified `5f270de`.**
- [x] **P1-4 K-11** removed `*new` + `/nonlinearnew`; `/figmadesign` production `notFound()` retained source; removed unsupported Series-A/Contentful/Sanity/changelog/careers + other fabricated experimental content; `ASSET_RESPONSE_CODE` removed; `HeroIsometric` fake id corrected. `src/mock` retained unchanged. **Implemented; production build verification blocked `@opennextjs/cloudflare`.** 
- [ ] **P1-5 Commit work on a branch** (nothing committed; dirty tree); separate unrelated; `git status` clean; no secrets. 
- [ ] **P1-6 Core dashboard journeys verified** (login→project→key→upload→asset→delete→usage→settings→logout) real API + **Playwright**; **M-07 auth gate; K-07 cache clear; M-10 fixed (400 vs 500; controller+unit); useful error/loading/empty; no `[object Object]`; K-06.** 
- [ ] **P1-7 Projects + org membership + API keys verified** incl. roles; **M-01 + M-03 + L-01 fixed (not re-run live); M-10 fixed (unit/controller + build); disabled project; safe delete; browser/E2E verify pending.** 
- [ ] **P1-8 Customer storage configuration verified** + **frontend storage UI verified**; `STORAGE_ENCRYPTION_KEY`; `test`; `activate`; `disconnect`; `force`; `deployment_managed`; D-*; **no migration on switch.** 
- [ ] **P1-9 Deployment + health + secrets + `TRUST_PROXY` + `FRONTEND_URL` + CORS + secure cookie + `NODE_ENV=production` + `LOG_LEVEL`.** 
- [ ] **P1-10 M-08 audit log** sensitive actions; admin hardening; `ADMIN_SECRET`. 
- [ ] **P1-11 M-09** per-account+IP; check duplicate before bcrypt; shared store. 
- [x] **P1-12 M-10 + L-01** `ParseUUIDPipe`, `@IsUUID` + `@IsNotEmpty`, `ParseIntPipe`, validated query/pagination → `400`; **IMPLEMENTED + VERIFIED unit/controller + `npx tsc -p tsconfig.build.json --noEmit` + `npx nest build`. No live PG/production/browser E2E; no migrations/DB; no valid-request contract change.** 
- [ ] **P1-13 M-11** SDK upload timeout; abort; retry. 
- [ ] **P1-14 M-12** fix web lint; `shadcn`→dev; fix API full-tsc test-only + SDK `typecheck` test-only; React tests; **CI lint+test+build+audit+typecheck; no high/critical prod advisories; fix pnpm shim or document `npx`; `pnpm --frozen-lockfile`.** 
- [ ] **P1-15 M-13** filter `deletedAt`. 
- [ ] **P1-16 M-14 (usable launch honesty)** don't expose `requestCount`/plan as enforced until real; **remove `request` metric or write events; `PLAN_LIMITS` honest; `organizations.plan`; `maxFileSize`; note no billing.** 
- [ ] **P1-17 L-02** security headers/CSP/`no-store`; `LOG_LEVEL`; redact; helmet. 
- [ ] **P1-18 L-08 / CSRF decision**; R-01; **document no CSRF token.** 
- [ ] **P1-19 R-04/R-05/R-09** proxy hop verify; DB TLS; shared throttle. 
- [ ] **P1-20 R-03/R-02** R2 bucket CORS + content-type live. 
- [ ] **P1-21 Backups + rollback**; migration on backup; no `migration:revert` blindly. 
- [ ] **P1-22 Playwright E2E** (not completed; not installed) + `app.e2e` with DB; `verify-all`. 
- [ ] **P1-23 `@dropflow/react`** (if selling): tests; `node_modules`; `file:`→semver; `L-05`; publish. 
- [ ] **P1-24 K-07/K-05/K-08.** **K-12 done** (development-only hint; production render verification pending); K-07/K-05/K-08 unchanged. 
- [ ] **P1-25 `api.dropflow.dev` / `DEFAULT_BASE_URL`** real or `baseUrl`. 

---

## 17. P2 post-launch improvements (can safely wait; NOT MVP)

- [ ] Billing/Phase 8; real `plan` setting; subscription/invoice; payment provider; `requestCount` real; `storage.adjustment`; `PLAN_LIMITS` final pricing. 
- [ ] Real email verification gating; invitations; org deletion; hard account deletion; data export; GDPR runbook; account-deletion operator. 
- [ ] Password-change endpoint; current-password for email change; CSRF tokens; HSTS; RLS; per-key IP/expiry; **L-03** versioning/shorter TTL; **L-07** indexes/`pgcrypto`; key **rotation + re-encrypt + `keyVersion` selection**; DNS-rebinding egress; no malware (R-08); multipart; transforms; asset restore; user metadata; `not-found`; a11y; visual; R-10; `requestCount`. 
- [ ] **L-05** reject secret-in-browser; `@dropflow/react` publish; consumer-check CI; npm publish. 
- [ ] Remove `src/mock`; `shadcn`; observability `NestJS Observe`; **M-08** (if not P1); `/docs` full rewrite; `strategy/` cleanup. 
- [ ] `figmadesign` revival (if intentional separate product); revoke Figma token. 
- [ ] Docker/CI templates; `migration generate`; `db:seed` rewrite; `verify-all` robust. 
- [ ] `GET /auth/sessions` expiry filter (K-05); account-deletion revoke (K-08); `dashboardService` `message[]` (K-06, if not P1); `rotateApiKey` web. 

---

## 18. Recommended execution order (ordered; minimize work; frontend can run in parallel)

**Track A — code correctness (fast, no infra; can start now; don't block on infra)**
1. **K-01** name→fullName + test **done.** 
2. **K-11 done** `*new` removed; `/figmadesign` production-fenced; fabricated removed; **K-12 done** dev hint development-only; production build pending `@opennextjs/cloudflare`. **K-4/K-9/K-13 separate** correct `/docs` + `/docs`, API_CONTRACT, READMEs, `db:seed`, `migration README`, `PROJECT_STATUS`, `verify-all` count. 
3. **M-10 + L-01** validated params/query + pagination **done.** 
4. **K-07/K-05/K-06** logout cache clear + `cachedProjectId` + sessions + `message[]`. 
5. **M-13** `deletedAt`. 
6. **M-03 + M-01** roles **done**; **ownerless invariant + DB constraint** (app-level M-01 fixed; no DB invariant; not re-run live). L-01 ownership-transfer DTO **done**; see M-10 + L-01. 
7. **K-10 decision** + prod storage/`R2_*`/`STORAGE_ENCRYPTION_KEY` + prod `deployment_managed` clarify. 
8. **M-12** lint + fix test-only type errors + CI; fix pnpm. 

**Track B — infra (depends on decisions; can overlap Track A)**
9. **P0-1/2/9/10/11/13** provision prod infra + secrets + CORS + `TRUST_PROXY` + `FRONTEND_URL` + `NODE_ENV=production` + secure cookie; no local. 
10. **P0-8** DB + backup + **restore + migrate on copy (4 migrations)**; `migrationsRun:false`. 
11. **K-02/K-03** email provider + reset/verify FE. 
12. **P0-4/5/6/7** **staging real R2/S3** end-to-end + provider switch + bucket CORS + signed URLs + no data loss. 
13. **P0-14** shared throttle + proxy verify. 
14. **P1-17** security headers; **P1-10** audit; **P1-11** brute force. 
15. **P1-21** backups/rollback. 

**Track C — verification (each feature as completed; not deferred to end)**
16. **P1-22** Playwright E2E core journeys + `app.e2e`. 
17. Re-run safe suites + `verify-all` on a disposable DB (approved); **no fake claims.** 
18. Legal **P0-15** drafts→real; pricing honesty; `terms`/`privacy`. 

**Milestones.** **Controlled-launch "MVP-0"** = Track A 1–8 + Track B 9–15 + C 16–18 on staging, real (non-customer) data. **External beta** = +P1. **Public/paid** = +P2 (billing + legal). 

---

## 19. Definition of MVP launch

**Controlled-launch MVP-0 is reached when ALL are true (no untested-completed):**

- [ ] **K-01 fixed;** core dashboard journeys work on staging with real API (no fake success; no `[object Object]`; no fabricated content/routes). 
- [ ] **`npx vitest` API 92 + web + SDK + `nest build` + `next build` + `tsc` green on clean checkout; `npx tsc -p tsconfig.build.json`; `npx tsc` SDK excl tests; no regressions; pnpm shim resolved or `npx` documented.** 
- [ ] **Production boots** with validated env; `NODE_ENV=production`; secrets; no local storage; `/health` 200; `FRONTEND_URL`; `TRUST_PROXY`; secure `df_session`; CORS. 
- [ ] **Real storage** (R2 or S3) end-to-end incl. bucket CORS, private + signed, `ContentLength`, `verifyConnection`, **provider switch without migration**, pinning, `RESTRICT`, credential secrecy, `STORAGE_ENCRYPTION_KEY`, org isolation. 
- [ ] **Real email** verify + reset working; FE routes. 
- [ ] **Migrations** 4 applied on backed-up prod; **backup→restore verified**; rollback. 
- [ ] **Playwright** core journeys. 
- [ ] **Docs honest**; **no fabricated routes/claims; `terms`/`privacy` real (not draft) before charging.** 
- [ ] **Work committed** on a branch. 
- [ ] **No P0 open.** 

**NOT required for MVP-0 (defer P2/§17):** billing, Observe, malware, multipart, RLS, CSRF token (if risk accepted), `@dropflow/react` publish, `*new` removal if already fenced, `requestCount`, key-rotation tooling (if no rotation needed), R-10 polyfill. 

**Free controlled launch need NOT** require billing; **paid public launch DOES** require §P0-15 + §P2 billing + real legal. 

---

## 20. Risks, assumptions and unresolved questions

**Assumptions made (flag for confirmation):** MVP = **free controlled launch** unless told otherwise; **not** claiming any external provider works; in-repo 2026-11-18 audit findings are accurate *history*, current source re-checked; historical test numbers not re-run; `@dropflow/sdk` `api.dropflow.dev` is a placeholder; `motion` not `framer-motion`; no billing expected; production = Nest + Postgres + R2/S3 + Next + HTTPS; `pnpm` intended but shim broken; Node24 intended (env Node26). 

**Risks:** single shared `ADMIN_SECRET`; no audit log; in-memory throttle; no CSRF; `SameSite=lax` cross-subdomain; no security headers; no RLS (app-level); `M-10` malformed-input no longer `500` (fixed); `M-13`; `M-04` unverified checksum; `L-03`; `K-10` prod-R2 requirement vs customer-storage; key rotation not wired; `keyVersion` unused; DNS rebinding; no email; no backups; no observability; huge open M-*; dirty uncommitted tree; docs stale; `*new`/fabricated; `requestCount=0`; plan not settable; Node/pnpm env. 

**Unresolved questions / DECISIONS NEEDED (blocker for some P0/P1):**
1. **Storage model in production?** Require full `R2_*` deployment-managed (current) **vs** allow customer-storage-only (requires code review/relax factory) **vs** which is primary? (K-10). 
2. **Delivery model** already chosen private+signed (R-06 closed) — confirm + provision; **bucket CORS**; `R2_PUBLIC_BASE_URL`. 
3. **Email provider** which (SES/Resend/Postmark/SMTP) + domain + who configures; **verify-first required or informational (L-08)?** 
4. **Hosting + Postgres provider + region + TLS + proxy `TRUST_PROXY` + CDN.** 
5. **`STORAGE_ENCRYPTION_KEY` rotation policy** (implement re-encrypt + `keyVersion` selection?). 
6. **CSRF** accept SameSite=lax risk (R-01) or add token. 
7. **Rate-limit shared store** Redis. 
8. **`@dropflow/react`** ship/publish or `private`. 
9. **`/figmadesign` + `*new` + `/resourcesnew/series-a…` + `/integrationsnew` + draft `terms`/`privacy` + `/docs`:** remove vs keep (recommend **remove/fence `*new`+`figmadesign`+fabricated; correct `/docs`; real legal before paid**). 
10. **Account/org deletion + data retention**; K-08. 
11. **Plan/billing** scope for MVP (free-only?); **`organizations.plan`** no API; **M-14.** 
12. **Node version** target (repo Node24; env Node26; `@types/node24`) + **`pnpm` shim fix vs `npx`.** 
13. **`db:seed`** rewrite vs use `test/seed-dev.mjs`. 
14. **Git** push/commit conventions; nothing committed for this task; unrelated changes on `main`. 
15. **Production database backup** availability (none now; blocks P0-8). 
16. **`SESSION_SECRET`/`STORAGE_ENCRYPTION_KEY`/`ADMIN_SECRET`** generation + storage. 
17. **`@dropflow/sdk` `DEFAULT_BASE_URL`** `api.dropflow.dev`. 

---

## 21. Decision log

| Date | Decision | Source | 
|---|---|---|
| 2026-11-18 | C-01 key scoping; public upload-only; secret privileged | in-repo audit/remediation |
| 2026-11-18 | **H-10 Option A private bucket + 15-min signed GET** | remediation plan |
| 2026-11-18 | **H-09 customer-site browser SDK supported; per-project `allowedOrigins`; no `origin:*`+credentials** | remediation |
| 2026-11-18 | `synchronize:false`; `migrationsRun:false`; explicit migrations | code+docs |
| 2026-11-18 | **Org-owned storage; `deployment_managed` legacy; AES-256-GCM `STORAGE_ENCRYPTION_KEY`; pinning; no migration on switch; `RESTRICT`; D-1 addressed; D-2/D-4/D-5 accepted; D-3 not defect** | storage reports |
| 2026-11-18 | **No production infra/R2/email/backup configured** | audit |
| 2026-11-18 | Email verification informational (unverified can log in) currently | code |
| 2026-11-18 | Account deletion = request flag; no hard delete | code |
| 2026-11-18 | Billing Phase-8 preparation only; `PLAN_LIMITS` illustrative | code+docs |
| 2026-11-18 | `forgot-password` no enumeration; reset revokes all sessions; M-02 email re-verify | code |
| 2026-11-18 | No CSRF token; SameSite=lax + CORS | code |
| 2026-11-18 | `TRUST_PROXY` + in-memory throttler + per-route | code |
| 2026-11-18 | Terms/Privacy **draft**; no billing | web |
| 2026-11-19 | `/figmadesign` separate unrelated demo; Figma token revoke pending | FIGMADESIGN_PENDING |
| 2026-11-20 | `@dropflow/react` thin layer; no tests | react pkg |
| 2026-11-23 | Home page spec; `motion` not `framer-motion`; `@dropflow/sdk`; verified-routes; no fake | conversation |
| 2026-11-* | **Login Phase 1 inspection; Phase 2 only 2 changes (`expired=1`, `string\|string[]`); no CSRF; no signup/logout/session change; no Playwright; no deps; uncommitted** | conversation + git |
| 2026-12-05 | **This audit: read-only; no changes; `LAUNCH_READINESS.md`; `pnpm` broken→`npx`; Node26 env; current verified state; K-01…K-13 new; no fake claims; P0/P1/P2** | this document |
| (new) | **`db:seed` broken; verify-all 13 not 15; API full-tsc test-only; SDK `typecheck` test-only; `@dropflow/react` no node_modules + no tests; dropflow-api README stale; `requestCount=0`; prod-R2 + `STORAGE_ENCRYPTION_KEY`; no email; no backups; no `not-found`** | this audit |
| (new) | **`motion` v14.14.0; Next16.4.6; Nest12.5.1; Express5.3.0; TypeORM0.3.31; TS6.0.3(api)/5.9(web); `@dropflow/sdk` `file:`.** | repo |
| (open) | **Decisions §20 needed: storage model; email; hosting; CSRF; rate-limit store; `@dropflow/react`; fabricated/`*new` removal; account/org deletion; plan; Node/pnpm; git; backup; key rotation; `api.dropflow.dev`.** | §20 |

---

## 22. Appendix: relevant file paths, routes, commands, test references

### Routes — `dropflow-api` (all global-throttled; `ValidationPipe`; `AllExceptionsFilter`)

- `GET /` · `GET /health`
- **auth** `POST /auth/register` · `POST /auth/login` · `POST /auth/logout` · `POST /auth/verify-email` · `GET /auth/verify-email` · `POST /auth/forgot-password` · `POST /auth/reset-password` · `GET /auth/me` · `PATCH /auth/profile` · `GET /auth/sessions` · `DELETE /auth/sessions/:id` · `POST /auth/account-deletion-request`
- **organizations** `POST /organizations` · `GET /organizations` · `GET /organizations/:id` · `PATCH /organizations/:id` · `GET/POST /organizations/:id/members` · `PATCH/DELETE /organizations/:id/members/:memberId` · `POST /organizations/:id/ownership`
- **projects** `POST /projects` · `GET /projects` · `GET /projects/:id` · `PATCH /projects/:id` · `DELETE /projects/:id`
- **api keys** `POST /projects/:id/keys` · `GET /projects/:id/keys` · `DELETE /projects/:id/keys/:keyId` · `POST /projects/:id/keys/:keyId/rotate`
- **uploads** `POST /v1/uploads` · `POST /v1/uploads/:id/start` · `POST /v1/uploads/:id/complete` · `POST /v1/uploads/:id/fail`
- **assets** `GET /v1/assets` · `GET /v1/assets/:id` · `DELETE /v1/assets/:id`
- **storage connections** `GET/POST /organizations/:organizationId/storage-connections` · `POST .../:connectionId/test` · `POST .../:connectionId/activate` · `PATCH .../:connectionId` · `POST .../:connectionId/disconnect` · `DELETE .../:connectionId`
- **usage** `GET /projects/:id/usage` · `GET /projects/:id/activity`
- **admin** `GET /admin/overview` · `/admin/customers` · `/admin/organizations` · `/admin/projects` · `/admin/uploads/failures` · `/admin/suspicious` (`x-admin-key`)
- **dev-only** `PUT/GET /v1/local-storage` (`isLocalStorageEnabled`, !production, signed)

### Key files

`dropflow-api/src/main.ts`, `app.module.ts`, `app.controller.ts`, `app.service.ts`, `config/env.validation.ts`, `database/{database.module,data-source,run-migrations}.ts`, `database/migrations/1763472000000-InitialSchema.ts`, `1763481000000-AccountDeletion.ts`, `1763489000000-ProductionHardening.ts`, `1763493000000-OrganizationStorageConnections.ts`, `auth/{auth.controller,auth.service,sessions.service,mail.service,dto/auth.dto}.ts`, `users/{user.entity,user-session.entity,users.service}.ts`, `organizations/{organization.entity,organization-member.entity,organizations.service,organizations.controller,dto/organization.dto}.ts`, `projects/{project.entity,projects.service,projects.controller,dto/project.dto}.ts`, `api-keys/{api-key.entity,api-keys.service,api-keys.controller,dto/api-key.dto}.ts`, `common/guards/{session-auth,project-key,secret-key,flexible-auth,admin?no→admin/admin.guard,api-key-auth}.ts`, `common/{errors,mime-policy}.ts`, `common/utilities/{crypto,encryption}.ts`, `common/filters/all-exceptions.filter.ts`, `common/decorators/*`, `uploads/{uploads.controller,uploads.service,upload-session.entity,upload-reaper.service,dto/upload.dto}.ts`, `assets/{assets.controller,assets.service,asset.entity,asset.dto}.ts`, `storage/{storage.interface,storage.module,storage-resolver.service,s3-storage.service,r2-storage.service,local-storage.service,local-storage.controller,credential-cipher.service,endpoint-policy}.ts`, `storage-connections/{storage-connections.controller,storage-connections.service,organization-storage-connection.entity,dto/storage-connection.dto}.ts`, `usage/{usage.controller,usage.service,usage-event.entity,plan-limits}.ts`, `admin/{admin.controller,admin.guard,admin.service}.ts`, `health/health.controller.ts`, `common/common.module.ts`, `nest-cli.json`, `tsconfig(.build).json`, `vitest.config(.e2e).ts`, `.env.example`, `AGENTS.md`, `test/*`.

`dropflow-web/src/app/...`, `dropflow-web/src/components/{marketing,auth,dashboard,ui}`, `dropflow-web/src/services/{auth,index,types}.ts`, `dropflow-web/src/types`, `src/lib`, `src/mock`, `next.config.ts`, `vitest.config.ts`, `vitest.setup.ts`, `components.json`, `eslint.config.mjs`, `tsconfig.json`, `package.json`, `pnpm-workspace.yaml`, `AGENTS.md`, `(marketing)/(auth)/(dashboard)`; **recently edited** `(marketing)/page.tsx`,`(marketing)/layout.tsx`,`globals.css`,`auth-form.tsx`,`services/auth.ts`,`marketing/*`,`about`. 

`dropflow-js-sdk/src/{index,client/dropflow,transport,uploads/uploader,types,errors}.ts`, `tests/{client.test,consumer-check.mjs}`, `tsup.config.ts`, `.env.example`, `README.md`, `CHANGELOG.md`(in `files`; **not present in tree**). 
`dropflow-react/src/{index,hooks/*,components/*}.ts*`, `package.json`, `README.md`. 

### Commands (this env: `npx`, `pnpm` shim broken; Node26)

- API `npx vitest run` · `npx vitest run --config vitest.config.e2e.ts`(needs DB; **not run**) · `npx tsc -p tsconfig.build.json --noEmit` · `npx nest build` · `npx nest start[:dev]` · `node dist/main` · `npx tsx src/database/run-migrations.ts [revert]`(**not run**) · `test/seed-dev.mjs`(writes; **not run**) · `test/integration-smoke.mjs`/`authz-check`/`security-regressions`/`rate-limit-check`(write; **not run**) · `npx oxlint --type-aware src/ test/`. 
- Web `npx vitest run` · `npx tsc --noEmit` · `npx next build`/`next start`/`next dev` · `npx eslint`. 
- SDK `npx vitest run` · `npx tsc --noEmit`(**fails test-only**) · `npx tsup`. `tests/consumer-check.mjs`(writes; **not run**). 
- `scripts/verify-all.ps1`(**pnpm + migrations + DB writes; not run**). 
- Historical `pnpm test|typecheck|build|migration:run|db:seed|lint` (`db:seed` **broken**; `pnpm` **broken here**).

### Tests

API **15 `*.spec.ts` / 92** (app.controller, auth.service, mail.service, mime-policy, api-key-auth, encryption, projects.service, endpoint-policy, local-storage.service, storage-resolver.service, storage-connections.service, **organizations.service**, **api-keys.service**, **request-validation**, **assets.service**; incl. D-1, K-01, M-01, M-02, M-03, **M-10**, **L-01**, mime 8, encryption 5, resolver 7, `validation_error`, etc.; was 11/62 at audit + K-01 +1, M-01 +5, M-03 +10, M-10 + L-01 +14). `test/app.e2e-spec.ts`. Integration `.mjs` (25/8/31/all historical; **not re-run**). Web **1 `format.test.ts`/6**. SDK **1 `client.test.ts`/6** + `consumer-check`. React **0**. `format`, `mime`, `encryption`, `crypto`, `endpoint-policy`, `local-storage`, `storage-resolver`, `storage-connections`, `api-key-auth`, `auth`, `mail`, `projects`, `app`.

### Spec-vs-repo reconciliation (from conversation)

`SPRING_TACTILE`, `staggerChildren .07`, `opacity0,y12`, `whileHover y-2`, `whileTap .985`, `AnimatePresence`, `useReducedMotion`, breakpoints 767/768-991/992-1023/1024-1199/1200, `#FAFAFA`,`#09090B`,`#18181B`,`#27272A`,`#059669`,`#34D399`, Geist/Geist Mono, `DROPFLOW`, verified routes `/`,`/#capabilities`,`/docs`,`/docs#quickstart`,`/about`,`/login`,`/signup`,`/terms`,`/privacy`, no fake, `SDK_PREVIEW_CODE` — **home-page `/` implemented per spec; `/terms`+`/privacy` are backend-fed DRAFTS; `/docs#quickstart` exists; `/about` exists.** `@dropflow/sdk`, **`motion` v14.14.0 NOT `framer-motion`.** 

---

### Final standing instruction for this document

This is an **audit + roadmap only**. **No source was modified. No dependencies installed. No manifests/lockfiles changed. No migrations run. No data created/modified. Nothing deployed. No external provider claimed verified. No untested item marked complete.** Unchecked `- [ ]` = pending. Complete `LAUNCH_READINESS.md`, then **stop for approval**; **do not start implementing the roadmap.**

---

## Recommended next three tasks (in order)

1. **K-01 + M-01 + M-03 done** (K-01 name→fullName + test; M-01 owner self-demotion blocked; M-03 key-mgmt admin; not re-run live). **Next: honesty cleanup** (K-11 remove `*new`/`figmadesign` + fabricated Series-A/Contentful/Sanity; K-12 gate dev hint; K-04 fix `/docs`; K-13 `db:seed`/migration-README/`PROJECT_STATUS`/`dropflow-api` README; K-09; verify web settings/no browser E2E). *(Small, safe, high-trust; no infra needed.)* 
2. **Resolve production blockers + provision staging infra & verify (P0):** commit work on a branch; make storage/email/hosting **decisions (§20)**; provide **`STORAGE_ENCRYPTION_KEY` + `SESSION_SECRET` + `ADMIN_SECRET` + `DATABASE_URL`(+TLS) + `FRONTEND_URL` + `TRUST_PROXY` + `R2_*`** (or customer-storage-only); **production Postgres + verified backup→restore + apply 4 migrations on a backed-up copy**; **real email provider + `/forgot-password`,`/reset-password`,`/verify-email` frontend**; fix **`pnpm` shim / `npx` + Node24**. 
3. **Staging verification against real infra (P0 gate; no live testing done):** real **R2 or AWS S3** end-to-end (signed PUT/`ContentLength`/`ContentType`, HEAD, signed GET, DELETE, **`verifyConnection`**, **bucket CORS**, private bucket, **customer-storage isolation + AES-256-GCM**, **provider switch without migration**, `storage_connection_*`, orphan/reaper); **`GET /health`; secure `df_session` + CORS on real HTTPS**; **M-01/M-03 + M-10 + L-01 fixed + not re-run live; M-10 invalid-input `400` verified;** then add **Playwright** E2E for core journeys + `app.e2e`, re-run safe suites on a disposable DB (with approval), and update this document. **Do not start implementing until approved.**
