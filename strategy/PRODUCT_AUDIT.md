# Dropflow — Product Audit (Verified Capability Inventory)

_Date: 2026-11-20. Method: repository inspection (source of truth over docs). No code was modified._

## 1. Scope and evidence base

Sources inspected:

- `README.md`, `PROJECT_STATUS.md`
- `project-docs/API_CONTRACT.md`, `project-docs/DEPLOYMENT.md`
- `dropflow-api/src/**` (assets, uploads, auth, projects, organizations, api-keys, usage, storage, common)
- `dropflow-api/src/usage/plan-limits.ts`, `dropflow-api/src/config/env.validation.ts`
- `dropflow-web/src/**` (marketing, dashboard, `/figmadesign` asset library)
- `dropflow-js-sdk/README.md`, `dropflow-react/README.md`
- Migrations: `InitialSchema1763472000000`, `AccountDeletion1763481000000`
- Tests: API unit/integration, authz, SDK, web unit (per `PROJECT_STATUS.md`)

Label key: **IMP** = implemented and verified in code/tests; **PART** = partially implemented; **PLAN** = documented/designed but not implemented; **MISS** = absent.

## 2. Capability inventory

### 2.1 Accounts, organizations, projects

| Capability | Status | Evidence / notes |
|---|---|---|
| Register/login/logout, cookie sessions | IMP | `auth` module; bcrypt cost 12; hashed session tokens |
| Email verification, password reset (HMAC, single use) | IMP | `auth.service.ts`; mail provider not configured in prod |
| Sessions list/revoke, profile update | IMP | `/auth/sessions`, `/auth/profile` |
| Account deletion request flag | IMP | migration `AccountDeletion...`; no self-serve hard delete |
| Organizations, roles (owner/admin/member), membership, ownership transfer | IMP | `organizations` module |
| Projects (name, slug, status, maxFileSize, allowedMimeTypes, allowedOrigins) | IMP | `projects` module |
| API keys: public + secret, one-time secret display, rotate, revoke | IMP | `api-keys` module |
| Admin surface behind `x-admin-key` | IMP | `admin` module |

### 2.2 Upload pipeline

| Capability | Status | Evidence / notes |
|---|---|---|
| Init → validate size/MIME/quota → signed PUT URL | IMP | `POST /v1/uploads`; signed URL length bound to declared size |
| Start / complete / fail lifecycle | IMP | `/v1/uploads/:id/{start,complete,fail}` |
| Object existence + size + type verification on complete | IMP | real HEAD check |
| Idempotent completion (row lock) | IMP | verified in integration tests |
| Usage accounting (`usage_events`) | IMP | upload + asset.deleted events |
| Browser progress, cancel, bounded retries | IMP (SDK) | XHR progress, `AbortController`, max 5 retries |
| Storage abstraction: R2 adapter + local dev adapter | IMP | `storage/*`; production requires `R2_*` env |
| Direct-to-storage upload (no proxying through API) | IMP | signed PUT |
| Malware scanning / content moderation | MISS | no scanner in code |
| Resumable/multipart uploads | MISS | single PUT; no S3 multipart orchestration |
| Image/video transforms | MISS | none |

### 2.3 Assets

| Capability | Status | Evidence / notes |
|---|---|---|
| List with `search`, `mimeType` (exact + `/*`), `sort`, `limit`, `offset` | IMP | `AssetsService.list` |
| Pagination metadata `{data, nextCursor, hasMore}` | IMP (API) / PART (frontend) | API returns it; `dashboardService.listAssets` unwraps `data`; `listAssetsPage` (new) exposes it |
| Get single asset (project-isolated) | IMP | `GET /v1/assets/:id` |
| Soft delete + storage cleanup + usage event | IMP | `DELETE /v1/assets/:id` |
| Signed download URLs, 15-min TTL | IMP | `DOWNLOAD_URL_TTL_SECONDS = 900` |
| Dashboard asset library (grid/list, search, filters, sort, delete) | IMP | `/dashboard/assets` |
| Figma-style asset library (`/figmadesign`) | IMP (Phases A–B.5); production-fenced (K-11) | table, details, delete; retained in source; `notFound()` in production; available in development |
| Bulk delete / bulk operations | MISS | |
| Asset versioning / history | MISS | soft-deleted rows exist but no history API |
| Public asset URLs / CDN delivery | MISS by design | private bucket + signed URLs only |

### 2.4 Usage, plans, billing

| Capability | Status | Evidence / notes |
|---|---|---|
| Usage summary (storage, assets, uploads, bytes, requests, 6-month history) | IMP | `usage` module + `GET /projects/:id/usage` |
| Plan limits defined (`free`/`pro`/`business`) | IMP (config) | `PLAN_LIMITS` |
| Plan limits enforced | PART | quota checks referenced in uploads; no subscription state machine |
| Billing provider, subscriptions, invoices | MISS | "Phase 8 preparation only" (`PROJECT_STATUS.md`) |
| Upgrade/downgrade/proration | MISS | pricing page says mechanics not final |
| Dunning, receipts, tax | MISS | |

**Internal inconsistency found:** the marketing pricing page and `PLAN_LIMITS` disagree.

| Field | Pricing page (illustrative) | `PLAN_LIMITS` |
|---|---|---|
| Free uploads/mo | 10,000 | 5,000 |
| Free projects | 2 | 3 |
| Free max file | 10 MB | 50 MB |
| Pro uploads/mo | 250,000 | 100,000 |
| Pro projects | 10 | 25 |
| Pro max file | 100 MB | 500 MB |
| Business uploads/mo | 2,000,000 | 1,000,000 |
| Business projects | Unlimited | 200 |
| Business max file | 1 GB | 5 GB |

Neither is authoritative because **no payment gateway is wired**; both are illustrative. This must be resolved before launch.

### 2.5 Frontend / DX

| Capability | Status | Evidence / notes |
|---|---|---|
| Marketing site (home, features, pricing, docs, contact, auth) | IMP | `(marketing)`, `(auth)` |
| Dashboard shell + org/project selectors + activity | IMP | `(dashboard)` |
| Uploads queue with progress/cancel/retry | IMP | real SDK uploads |
| SDK (`@dropflow/sdk`) ESM/CJS/types | IMP | built + consumer check |
| React package (`useDropflow`, `useUpload`, `useDropzone`) | IMP | |
| Allowed browser origins per project (upload endpoints only, no cookies) | IMP | `allowedOrigins` |
| Webhooks / event notifications | MISS | none |
| Official plugins (Next.js, Shopify, WP) | MISS | docs only |
| Status page / SLA | MISS | |

### 2.6 Ops / production readiness

| Capability | Status | Evidence / notes |
|---|---|---|
| Health check with real DB ping | IMP | `/health` |
| Structured logs, global exception filter, throttling, CORS | IMP | `common/*` |
| Migrations explicit, no `synchronize` | IMP | deployment notes |
| R2 credentials required in production | IMP (guard) | startup throws if absent |
| Email provider | MISS in prod | dev logs links |
| Error monitoring / APM | MISS | "add one before customer trial" |
| Backups/rollback runbook | PART | deployment notes describe, no automation |
| Deployment manifests (k8s/Docker/CI) | PART | build scripts exist; no manifests in repo |

## 3. Test coverage (per `PROJECT_STATUS.md`)

- API unit: 7 passed; integration smoke: 19/19; authorization: 7/7.
- SDK unit: 6; built-package consumer check passed against live API.
- Web unit: 6; web build 20 routes.
- **Gaps:** no E2E for dashboard interactions; no load tests; no billing tests (nothing exists); no chaos/failure tests for R2 outage.

## 4. Architectural strengths

1. **Direct-to-storage uploads** with server-side validation and verified completion — the API never proxies bytes.
2. **Private-by-default delivery** (signed 15-min URLs), which is genuinely differentiated vs public-CDN media platforms.
3. **Real key separation:** public key = upload-only; secret key = privileged; session + explicit `projectId` for dashboard reads.
4. **Idempotent completion** and usage accounting — good foundation for billing.
5. **Multi-tenant model** (orgs → projects → keys) with role checks and project isolation.
6. **SDK + React** packages already built and published-shaped.
7. **Usage metering** is real, not cosmetic — the hard part of a metered business exists.

## 5. Architectural limitations

1. **No billing/subscription layer** — cannot charge anyone.
2. **No transforms/CDN** — excludes public media delivery use cases.
3. **Signed URL 15-min TTL** — cannot serve permanent links; customers must re-request or proxy.
4. **Single PUT upload path** — large-file reliability depends on client retry; no multipart.
5. **No webhooks** — customers must poll for upload completion server-side.
6. **No malware scanning / EXIF stripping / moderation** — risky for UGC.
7. **R2-only production storage** (plus local dev adapter) — no S3/Azure/GCS multi-cloud.
8. **No SLA, status page, or compliance artifacts** (SOC2/HIPAA/GDPR docs) — enterprise blocker.
9. **Pricing/limits inconsistency** between marketing page and config.
10. **Support surface** undefined (no ticketing, no docs repo beyond marketing docs page).

## 6. Production readiness verdict

**Technically close, commercially not ready.**

- A credible self-serve trial is blocked by: R2 credentials, email delivery, billing provider, published pricing, and support/ops runbook.
- Security posture is reasonable for an early product (hashed secrets, httpOnly cookies, throttling, project isolation), but there is no documented security review, no audit logging for admin, and no DPA/privacy policy finalization (privacy/terms are marked DRAFT in `PROJECT_STATUS.md`).

## 7. Commercial-launch gaps (summary)

P0 (must): billing + plan enforcement consistency; R2 production config; email provider; published pricing; support email/queue; privacy/terms finalize; status page.
P1 (should): webhooks; multipart/large-file path; docs site with API reference; onboarding emails; spend caps; usage alerts.
P2 (later): transforms; CDN delivery; compliance add-ons; admin analytics; reseller/agency features.

## 8. Verdict

Dropflow is a **real, working upload/asset platform** — not a mock. Its genuine assets are the upload pipeline, key model, project isolation, usage metering, SDKs and dashboard. Its genuine gaps are commercial (billing, pricing, support, compliance) and product-surface (transforms, webhooks, multipart), not core plumbing. The business question is therefore not "can it work?" but "will anyone pay for it, and at what price, given free/cheap incumbents?" — addressed in the companion documents.
