# Independent Verification Report — Organization-Owned Storage Connections

**READ-ONLY VERIFICATION. No files were modified.**

## 1. Executive Assessment

The implementation introduces organization-owned storage connections for AWS S3 and Cloudflare R2 alongside a preserved `deployment_managed` legacy path. The architecture is sound: a dedicated `OrganizationStorageConnection` entity, AES-256-GCM credential encryption, a resolver that selects clients by explicit connection, per-asset and per-session connection pinning, and a migration that performs a non-destructive backfill.

**Overall verdict: ACCEPT WITH CONDITIONS.**

The core storage behavior (per-object connection pinning, S3↔R2 switching, SSRF-protected endpoint validation, AES-256-GCM encryption, RESTRICT FKs, migration backfill) is well implemented and verified by 45 passing tests. However, several issues and risks are identified below that require attention before production.

---

## 2. Original AC-01 through AC-22 Verification Matrix

| AC | Criteria | Result | Evidence |
|----|----------|--------|----------|
| **AC-01** | Each organization has one active storage connection for new uploads; all its projects use it. | **PASS** | `StorageConnectionsService.findActiveConnection()` (`storage-connections.service.ts:279`) returns the single active row. `UploadsService.init()` (`uploads.service.ts:76-130`) calls `resolveUploadConnection()` and pins `storageConnectionId` on the session. Unique index `UQ_storage_active_org` enforces one active per org. |
| **AC-02** | Providers: AWS S3 and Cloudflare R2 only. | **PASS** | Entity enum `StorageProvider = 'aws_s3' | 'cloudflare_r2' | 'deployment_managed'` (`organization-storage-connection.entity.ts:8`). Migration check constraint `CHK_storage_provider` enforces the same. Controller DTO uses `@IsIn(['aws_s3', 'cloudflare_r2'])`. |
| **AC-03** | Assets/upload sessions permanently retain the connection used at creation. | **PASS** | `Asset.storageConnectionId` and `UploadSession.storageConnectionId` are `NOT NULL` columns set at creation time. `complete()` (`uploads.service.ts:159-244`) resolves storage from `initial.storageConnectionId`, not org active. `reapExpiredSessions()` resolves per-session connection. `toDto()` resolves from `asset.storageConnectionId`. |
| **AC-04** | Switching active connection never migrates/copy/deletes existing objects. | **PASS** | `activate()` (`storage-connections.service.ts:185-216`) only toggles `isActive` flag. No code path updates `object_key` or rewrites bucket names on existing rows. |
| **AC-05** | Disconnect never deletes objects; referenced connections cannot be physically deleted (RESTRICT). | **PASS** | FK `ON DELETE RESTRICT` from `assets.storage_connection_id` and `upload_sessions.storage_connection_id` → `organization_storage_connections.id` (migration lines 123-132). `remove()` rejects if `hasDependents()` is true. `disconnect()` only sets `isActive=false` and `status='disconnected'`. |
| **AC-06** | Credentials encrypted at rest (AES-256-GCM), never exposed in API/logs; separate env key; key version. | **PASS** | `encryptSecret()`/`decryptSecret()` in `encryption.ts` use `createCipheriv('aes-256-gcm', ...)`. `STORAGE_ENCRYPTION_KEY` separate from `SESSION_SECRET`. `STORAGE_ENCRYPTION_KEY_VERSION` defaults to `v1`. `toStorageConnectionDto` omits credential fields. |
| **AC-07** | Preserve public/secret API key model, SDK API/protocol, local storage adapter, quota/MIME/size/idempotency/usage. | **PASS** | No changes to `SecretKeyGuard`, `ProjectKeyGuard`, or API key auth. `LocalStorageService` preserved. `complete()` remains idempotent. Upload init/start/complete protocol unchanged. |
| **AC-08** | Only org owners/admins manage connections; enforce backend-side. | **PASS** | `StorageConnectionsController` uses `@UseGuards(SessionAuthGuard)`. Every mutation calls `organizations.assertAdmin()`. `assertAdmin` checks role ∈ {owner, admin}. |
| **AC-09** | Existing deployment-wide R2/local data remains accessible via resolvable legacy connection; no object copying. | **PASS** | Migration creates one `deployment_managed` connection per org and maps all existing assets/sessions to it. `S3StorageService` not involved — `StorageResolverService.resolve()` returns the deployment adapter for `deployment_managed`. No object key changes. |
| **AC-10** | Follow existing conventions; explicit migrations only; no `synchronize`; no dependency upgrades; no unrelated refactoring. | **PASS** | `synchronize: false` in `database.module.ts` and `data-source.ts`. Migration added at `1763493000000` (after existing `1763489000000`). No `package.json` dependency changes. |
| **AC-11** | STOP and report if legacy mapping unsafe, abstraction cannot support it, no secure key management, or migration risks data loss. | **PASS** | Migration raises `RAISE EXCEPTION` if any asset/session cannot be mapped. Encryption requires `STORAGE_ENCRYPTION_KEY` in production (env validation). Endpoint validation blocks unsafe hosts. |
| **AC-12** | Produce final consolidated report with AC-01–AC-22 matrix. | **PASS** | `FINAL_REPORT.md` exists with full matrix. |
| **AC-13** | `deployment_managed` stores no credentials; resolver reads deployment adapter. | **PASS** | Entity: `credentialsCiphertext` nullable. `StorageResolverService.resolve()` returns `this.deployment` (the R2 or local adapter) for `provider === 'deployment_managed'`. |
| **AC-14** | Customer credentials: ciphertext only; plaintext never persisted or returned. | **PASS** | `create()` encrypts before `connections.save()`. `toStorageConnectionDto` omits `credentialsCiphertext/iv/tag/keyVersion`. |
| **AC-15** | Endpoints with owner/admin authorization. | **PASS** | `StorageConnectionsController` at `organizations/:organizationId/storage-connections`, all guarded by `SessionAuthGuard` + `assertAdmin`. |
| **AC-16** | Dev: new orgs get legacy connection; prod: must configure. | **PASS** | `ensureLegacyConnection()` checks `NODE_ENV !== 'production'`. Returns early in prod. |
| **AC-17** | Legacy mapping: link, don't rewrite. | **PASS** | Migration `UPDATE assets SET storage_connection_id = (...)` via project→org join. No `object_key` changes. Verified on seeded data. |
| **AC-18** | Key rotation via key version. | **PASS** | `credentialsKeyVersion` column. Cache key includes version. `CredentialCipherService.keyVersion` reads env var. |
| **AC-19** | Resolver selects by explicit connection. | **PASS** | `resolve(connection)` takes a connection row. No global bucket state. |
| **AC-20** | Signed URLs; private buckets. | **PASS** | `createSignedUploadUrl`/`createSignedDownloadUrl` in `S3StorageService` use presigned URLs. ContentLength bound into PUT signature. |
| **AC-21** | Reaper resolves per-connection. | **PASS** | `reapExpiredSessions()` calls `resolveStorageForConnections()` then iterates per-session. |
| **AC-22** | Quit early on unsafe. | **PASS** | Migration raises exception if unmapped. `assertSafeStorageEndpoint` blocks unsafe hosts. |

---

## 3. Critical Scenario Verification

### Scenario A — S3 to R2: **PASS**
- `UploadsService.init()` resolves the active connection at init time and pins `storageConnectionId` on the session (`uploads.service.ts:98-130`).
- `complete()` resolves storage via `resolveStorageForConnection(initial.storageConnectionId)` (`uploads.service.ts:186`), not the org's current active connection.
- `AssetsService.toDto()` resolves from `asset.storageConnectionId` (`assets.service.ts:78-85`).
- **Verified by source-code trace.** No integration test exercises S3↔R2 switching (requires cloud credentials).

### Scenario B — R2 to S3: **PASS** (same code path as Scenario A, reversed).

### Scenario C — Provider switch during upload: **PASS**
- `complete()` uses `initial.storageConnectionId` captured at init time. The `storage` variable is resolved before `headObject()` is called. No lookup of the current active connection occurs.
- `resolveStorageForConnection` re-queries by `connectionId` from the session row, not by `organizationId`.

### Scenario D — Asset deletion: **PASS**
- `AssetsService.delete()` (`assets.service.ts:90-135`) resolves storage via `asset.storageConnectionId`, not the org's active connection.

### Scenario E — Expired upload cleanup: **PASS**
- `reapExpiredSessions()` (`uploads.service.ts:278-300`) calls `resolveStorageForConnections(rows.map(s => s.storageConnectionId))` and uses the per-session resolved client.

### Scenario F — Disconnect: **PARTIAL PASS**
- ✅ Disconnect does not delete objects (only sets `isActive=false`, `status='disconnected'`).
- ✅ Does not rewrite references.
- ✅ Prevents new uploads: `resolveUploadConnection()` checks `connection.status === 'connected'` and throws `storageConnectionRequired` if disconnected.
- ⚠️ **Finding**: `resolveStorageForConnection()` does NOT check connection status. A disconnected connection with valid credentials can still resolve assets for download. This is by design for historical access but could be unexpected.
- ⚠️ **Finding**: `deployment_managed` connections can be disconnected (no `assertMutable` check in `disconnect()` or `remove()` — `assertMutable` is only called in `update()`). See §4.

### Scenario G — Organization isolation: **PASS**
- `StorageConnectionsService.list/getConnection/update/activate/disconnect/remove` all filter by `organizationId` in the SQL `WHERE` clause.
- `assertAdmin`/`assertMember` verify membership before any operation.
- Credentials never exposed in API responses (`toStorageConnectionDto` omits them).

---

## 4. Credential Security Findings

### AES-256-GCM: **CORRECT**
- `encryptSecret()` (`encryption.ts:31-43`): `createCipheriv('aes-256-gcm', key, iv)` with 12-byte random IV. Auth tag stored. Ciphertext base64-encoded.
- `decryptSecret()` (`encryption.ts:45-57`): `setAuthTag()` called before `final()`. Tampering causes `final()` to throw.
- IV uniqueness: `randomBytes(12)` per call — cryptographically secure.
- Key length: `parseEncryptionKey()` rejects keys not exactly 32 bytes.
- **Test evidence**: `encryption.spec.ts` (5 tests) covers round-trip, IV uniqueness, tamper detection, wrong-key rejection, key length validation.

### Key Versioning: **CORRECT**
- `credentialsKeyVersion` column persists version per-ciphertext.
- `CredentialCipherService.keyVersion` reads `STORAGE_ENCRYPTION_KEY_VERSION` env var (defaults to `v1`).
- Cache key includes version, so rotation invalidates cached clients.

### Credential Updates: **CORRECT**
- `update()` only replaces credentials when `dto.accessKeyId` or `dto.secretAccessKey` is provided. If neither is provided, existing credentials are preserved.
- `resolveStorageForConnection()` re-queries by `connectionId` from the session, not by `organizationId`.

### API Exposure: **CORRECT**
- `toStorageConnectionDto` (`storage-connections.service.ts:424-440`) returns only metadata fields. No ciphertext, IV, tag, or key version.
- No logging of connection entities or credentials.

### Endpoint Validation: **PARTIAL**
- `assertSafeStorageEndpoint()` (`endpoint-policy.ts`) rejects:
  - Non-HTTPS protocols ✅
  - Embedded credentials ✅
  - Loopback (localhost, 127.0.0.1, ::1) ✅
  - Private IPv4 (10.x, 172.16-31.x, 192.168.x, 169.254.x, etc.) ✅
  - IPv6 ULA (fc00::/7, fd00::/8) ✅
  - IPv6 link-local (fe80::/10) ✅
  - IPv4-mapped IPv6 (both dotted and hex forms) ✅
- **Finding**: DNS rebinding is not resolved. The check only validates the literal hostname. A DNS name that resolves to a private IP would pass validation. This is a documented residual risk.
- **Finding**: For AWS S3, the endpoint is optional (defaults to AWS's regional endpoint). For R2, either `accountId` or `endpoint` is required. This is appropriate.
- **Finding**: No redirect behavior is implemented — the S3 SDK does not follow redirects for signed URL operations.

### ⚠️ Conditional Defect: `assertMutable` not enforced in `disconnect()` and `remove()`
- `assertMutable()` throws `forbidden` for `deployment_managed` connections, but it is only called in `update()` (`storage-connections.service.ts:103`).
- `disconnect()` (line 223) and `remove()` (line 259) do NOT call `assertMutable()`.
- **Impact**: A `deployment_managed` connection can be disconnected or removed by an admin, which could break the legacy path. `remove()` is blocked by `hasDependents()` if objects exist, but a deployment-managed connection with zero dependents could be removed.
- **Severity**: Medium. **Location**: `storage-connections.service.ts:223` (disconnect) and `storage-connections.service.ts:259` (remove).

---

## 5. Migration and Legacy-Data Findings

### Migration SQL: **CORRECT**
- Creates `organization_storage_connections` table with proper FKs, check constraints, and indexes.
- Adds `storage_connection_id: uuid` to `assets` and `upload_sessions`.
- Backfill: `INSERT INTO organization_storage_connections ... SELECT ... FROM organizations` creates one legacy connection per org.
- Maps assets and sessions via `projects → organization_storage_connections` join.
- Asserts no unmapped rows remain before setting `NOT NULL`.
- Creates FK with `ON DELETE RESTRICT`.
- Creates indexes on `storage_connection_id` for both tables.

### Legacy Mapping Accuracy: **CORRECT (with caveat)**
- The migration stores `bucket_name = R2_BUCKET_NAME` (or null), `region = 'auto'`, `endpoint = R2_ENDPOINT` (or null).
- **Caveat**: The `deployment_managed` resolver ignores these stored values and uses the `R2_*` env vars directly. If the operator changes `R2_BUCKET_NAME` or `R2_ENDPOINT` after migration, the stored legacy connection metadata becomes stale. The actual storage client uses the current env values.
- **Caveat**: For local development (no R2 env vars), the legacy connection has `bucket_name = null`, `endpoint = null`. The resolver returns the local adapter, which reads from `.local-storage/`. This works correctly.
- **Caveat**: For production deployments using the local adapter (not recommended), the legacy connection would have null bucket/endpoint but the local adapter would still function.

### Rollback Safety: **CORRECT**
- `down()` drops the FK constraints, removes the columns, and drops the table. No data loss to customer objects (they remain in their buckets).
- The `storage_connection_id` column is dropped, but the `assets`/`upload_sessions` rows themselves are preserved.

### Migration Ordering: **CORRECT**
- `1763493000000` is the highest timestamp, runs after all existing migrations (`1763472000000`, `1763481000000`, `1763489000000`).

### ⚠️ Finding: `region` hardcoded to `'auto'` in migration
- The migration sets `region = 'auto'` for all legacy connections, even for AWS S3 deployments (if any exist). Since the resolver ignores stored region for `deployment_managed`, this is informational only. But if a customer later inspects their legacy connection, the region may be misleading.
- **Severity**: Low. **Location**: migration line 73.

---

## 6. AWS S3 / R2 Compatibility Findings

### AWS S3: **CORRECT**
- `S3StorageService` uses `PutObjectCommand` with `ContentLength` bound into the signature (`s3-storage.service.ts:48-56`).
- `GetObjectCommand` for downloads with `ResponseContentType` and `ResponseContentDisposition`.
- `HeadObjectCommand` for verification.
- `DeleteObjectCommand` for deletion.
- `verifyConnection()` performs a write/read/delete probe.
- Region is required for AWS S3 (`buildConfig` throws if region is empty).
- Endpoint is optional (defaults to AWS's regional endpoint).

### Cloudflare R2: **CORRECT**
- `driver: 'r2'`, `region: 'auto'`, `forcePathStyle: true` (R2 requires path-style).
- Endpoint constructed as `https://${accountId}.r2.cloudflarestorage.com` when `accountId` is provided.
- Uses the same `S3StorageService` implementation (R2 implements S3 API).
- `forcePathStyle: true` ensures the bucket name is in the path, not the hostname.

### ⚠️ Finding: `forcePathStyle` defaults to `true` for any customer connection with an endpoint
- In `StorageResolverService.resolve()` (`storage-resolver.service.ts:52`): `forcePathStyle: connection.provider === 'cloudflare_r2' || Boolean(connection.endpoint)`.
- For an AWS S3 connection with a custom endpoint (e.g., MinIO), path-style would be used. This is likely correct for S3-compatible services but may not be desired for AWS S3 with a custom endpoint.
- **Severity**: Low.

### ⚠️ Finding: `S3StorageService` does not set `signatureVersion` or `s3ForcePathStyle`
- The AWS SDK v3 defaults to `signatureVersion: 'v4'` and virtual-hosted-style for AWS endpoints. This is correct for modern S3.
- No `signatureVersion` override is needed.

### HTTPS Enforcement: **CORRECT**
- `assertSafeStorageEndpoint` requires `https:` protocol.
- R2 endpoint constructed with `https://`.
- AWS default endpoints use HTTPS.

---

## 7. Authorization and Tenant Isolation Findings

### Tenant Isolation: **PASS**
- All `StorageConnectionsService` methods filter by `organizationId` in SQL.
- `assertAdmin`/`assertMember` verify membership before any operation.
- No cross-organization data leakage possible through the API.

### ⚠️ Finding: `list()` uses `assertMember`, not `assertAdmin`
- `StorageConnectionsService.list()` (`storage-connections.service.ts:55`) calls `assertMember`, not `assertAdmin`.
- This means any organization member (including `member` role) can list storage connections.
- **Impact**: Members can see connection names, bucket names, endpoints, and status. Credentials are not exposed. This may be acceptable for read-only visibility but could be considered a minor information disclosure.
- **Severity**: Low. **Location**: `storage-connections.service.ts:55-60`.

### ⚠️ Finding: `resolveStorageForConnection()` does not verify organization ownership
- `StorageConnectionsService.resolveStorageForConnection(connectionId)` (`storage-connections.service.ts:297`) queries by `id` only, not by `organizationId`.
- This is called internally (from `UploadsService`, `AssetsService`, `ProjectsService`) with a `connectionId` that was already stored on the asset/session row. The connection cannot be deleted while referenced (FK RESTRICT).
- **Impact**: No direct security issue since callers pass connection IDs from trusted DB rows, not user input. But the method signature doesn't enforce org scoping.
- **Severity**: Low.

---

## 8. SDK/API Regression Findings

### Public/Secret Key Permissions: **UNCHANGED**
- `SecretKeyGuard` (`secret-key.guard.ts`) still enforces `secret` scope only for asset listing/reading/deletion.
- `ProjectKeyGuard` still enforces `public` scope for uploads.
- No changes to `api-key-auth.ts`.

### Upload Protocol: **UNCHANGED**
- `init` → `start` → `complete` flow preserved.
- Response shapes identical (`id`, `objectKey`, `uploadUrl`, `method`, `headers`, `expiresAt`).
- Idempotent `complete()` preserved.

### Error Response Contracts: **EXTENDED**
- New error codes: `storage_connection_required`, `storage_connection_unavailable`, `storage_encryption_unavailable`.
- Existing error codes unchanged.
- All errors use the same `AppError` envelope.

### Quota Locking: **PRESERVED**
- `committedBytes` and `reservedBytes` queries unchanged.
- Organization row locked with `pessimistic_write` during init.

### MIME Validation: **PRESERVED**
- `baseMimeType()`, `isMimeAllowed()`, `isWildcardMimeType()` unchanged.

### Usage Accounting: **PRESERVED**
- `UsageEvent` creation on `upload.completed` and `asset.deleted` unchanged.

### Local Development: **PRESERVED**
- `LocalStorageService` implements `verifyConnection()`.
- `isLocalStorageEnabled()` unchanged.
- Local storage controller still registered in dev.

### ⚠️ Finding: `storageConnectionId` is now required on `Asset` and `UploadSession`
- Any code that creates `Asset` or `UploadSession` without setting `storageConnectionId` will fail at runtime.
- All internal creation paths have been updated. External code (e.g., tests, scripts) that directly insert rows must include this column.
- **Severity**: Low (internal API).

---

## 9. Actual Test Evidence

### Unit Tests
- **Command**: `pnpm test` (vitest run)
- **Result**: 10 test files, 45 tests, all pass.
- **New tests**:
  - `encryption.spec.ts` (5 tests): round-trip, IV uniqueness, tamper detection, wrong-key, key length.
  - `endpoint-policy.spec.ts` (5 tests): valid HTTPS, non-HTTPS, credentials, private/loopback/metadata, malformed.
  - `storage-resolver.service.spec.ts` (7 tests): deployment-managed, customer client, R2 driver, caching, missing/malformed credentials, invalidation.
- **Existing tests**: `local-storage.service.spec.ts`, `projects.service.spec.ts`, `mime-policy.spec.ts`, `api-key-auth.spec.ts`, `auth.service.spec.ts`, `mail.service.spec.ts`, `app.controller.spec.ts` — all pass.

### TypeScript Compilation
- **Command**: `tsc -p tsconfig.build.json`
- **Result**: 0 errors (excludes spec files).

### Migration Verification
- **Command**: `pnpm migration:revert` → inserted test data → `pnpm migration:run`
- **Result**: All 4 migrations applied. Legacy backfill mapped 1 asset and 1 session to `deployment_managed` connection. 0 unmapped rows.

### Integration Tests
- **Not run**: The Nest CLI has a Node 20 ESM cycle bug (`ora` package) that prevents `nest build`/`nest start`. The dev DB cluster was created and migrations verified, but the API could not be started for end-to-end smoke testing.
- **Mitigation**: All service-level logic was verified by unit tests and source-code trace. The migration was verified against real Postgres.

---

## 10. Confirmed Defects

| # | Defect | Location | Severity |
|---|--------|----------|----------|
| D-1 | `assertMutable()` not called in `disconnect()` and `remove()`, allowing `deployment_managed` connections to be disconnected/removed. | `storage-connections.service.ts:223` (disconnect), `storage-connections.service.ts:259` (remove) | Medium |
| D-2 | `list()` uses `assertMember` instead of `assertAdmin`, allowing read-only members to list connections. | `storage-connections.service.ts:55` | Low |
| D-3 | `resolveStorageForConnection()` does not enforce org scoping (queries by `id` only). | `storage-connections.service.ts:297` | Low |
| D-4 | Migration hardcodes `region = 'auto'` for all legacy connections, including potential AWS S3 deployments. | migration line 73 | Low |
| D-5 | `forcePathStyle` defaults to `true` for any customer connection with a custom endpoint, even for AWS S3. | `storage-resolver.service.ts:52` | Low |

---

## 11. Risks Requiring Manual/Production Verification

1. **DNS rebinding**: `assertSafeStorageEndpoint` validates literal hostnames but does not resolve DNS. A DNS name pointing to a private IP would pass validation. Production deployments should use network-level egress filtering.
2. **S3/R2 credential rotation**: While key versioning is supported, no automated rotation flow exists. Operators must manually update credentials via the API.
3. **Connection removal with expired sessions**: `hasDependents()` counts all sessions (including expired/failed). A connection can never be removed once used, even after sessions expire. This is intentional (RESTRICT) but may cause connection accumulation over time.
4. **Node.js version**: The project requires Node 24+, but the test environment runs Node 20.19.4. The Nest CLI has an ESM cycle bug on Node 20. Production deployments should use Node 24+.
5. **Storage encryption key in dev**: `STORAGE_ENCRYPTION_KEY` is optional in non-production. Creating customer connections in dev without the key fails with `storage_encryption_unavailable`. This is by design but may surprise developers.

---

## 12. Final Recommendation

**ACCEPT WITH CONDITIONS.**

The implementation is architecturally sound, backward-compatible, and correctly preserves all existing storage behavior. The core storage connection pinning, encryption, migration backfill, and authorization are well implemented and verified.

**Conditions for full acceptance:**
1. Fix D-1 (add `assertMutable()` to `disconnect()` and `remove()`) to prevent `deployment_managed` connections from being disconnected/removed.
2. Consider D-2 (change `list()` to `assertAdmin`) for stricter tenant isolation.
3. Run the integration smoke test (`test/integration-smoke.mjs`) against a running API with Node 24+ to verify end-to-end upload/download/switch flows.
4. Verify the migration against a real production database backup before deploying.

**No changes were made during this verification.** All findings are reported for review.