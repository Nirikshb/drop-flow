import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Organization-owned storage connections.
 *
 * Existing assets and upload sessions stay exactly where they are: every
 * organization receives one `deployment_managed` connection that represents
 * the environment-configured bucket, and every existing row is linked to it.
 * No object keys are rewritten, copied or deleted. Credentials stay in the
 * environment and are never copied into the database.
 */
export class OrganizationStorageConnections1763493000000 implements MigrationInterface {
  name = 'OrganizationStorageConnections1763493000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "organization_storage_connections" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "organization_id" uuid NOT NULL,
        "provider" varchar NOT NULL,
        "name" varchar NOT NULL,
        "bucket_name" varchar,
        "region" varchar,
        "endpoint" varchar,
        "credentials_ciphertext" text,
        "credentials_iv" varchar,
        "credentials_tag" varchar,
        "credentials_key_version" varchar,
        "status" varchar NOT NULL DEFAULT 'connected',
        "is_active" boolean NOT NULL DEFAULT false,
        "last_verified_at" timestamptz,
        "last_error_code" varchar,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "CHK_storage_provider"
          CHECK ("provider" IN ('aws_s3','cloudflare_r2','deployment_managed')),
        CONSTRAINT "CHK_storage_status"
          CHECK ("status" IN ('connected','disconnected','reauth_required')),
        CONSTRAINT "FK_storage_org" FOREIGN KEY ("organization_id")
          REFERENCES "organizations"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_storage_org" ON "organization_storage_connections" ("organization_id")`,
    );
    // At most one active connection per organization. Enforced in the database
    // as well as in the activation transaction.
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_storage_active_org"
         ON "organization_storage_connections" ("organization_id")
         WHERE "is_active" = true`,
    );

    await queryRunner.query(
      `ALTER TABLE "assets" ADD COLUMN "storage_connection_id" uuid`,
    );
    await queryRunner.query(
      `ALTER TABLE "upload_sessions" ADD COLUMN "storage_connection_id" uuid`,
    );

    // The legacy connection preserves the deployment configuration at the time
    // of migration. Credentials remain environment-managed and are not stored.
    await queryRunner.query(
      `INSERT INTO "organization_storage_connections"
         ("organization_id", "provider", "name", "bucket_name", "region", "endpoint", "status", "is_active")
       SELECT o."id", 'deployment_managed', 'Deployment storage', $1, $2, $3, 'connected', true
       FROM "organizations" o`,
      [
        process.env['R2_BUCKET_NAME'] ?? null,
        'auto',
        process.env['R2_ENDPOINT'] ?? null,
      ],
    );

    await queryRunner.query(`
      UPDATE "assets" AS a
      SET "storage_connection_id" = (
        SELECT c."id"
        FROM "projects" p
        JOIN "organization_storage_connections" c
          ON c."organization_id" = p."organization_id"
         AND c."provider" = 'deployment_managed'
        WHERE p."id" = a."project_id"
        LIMIT 1
      )
      WHERE a."storage_connection_id" IS NULL
    `);

    await queryRunner.query(`
      UPDATE "upload_sessions" AS s
      SET "storage_connection_id" = (
        SELECT c."id"
        FROM "projects" p
        JOIN "organization_storage_connections" c
          ON c."organization_id" = p."organization_id"
         AND c."provider" = 'deployment_managed'
        WHERE p."id" = s."project_id"
        LIMIT 1
      )
      WHERE s."storage_connection_id" IS NULL
    `);

    // Fail loudly rather than silently leaving historical rows unmapped.
    await queryRunner.query(`
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM "assets" WHERE "storage_connection_id" IS NULL) THEN
          RAISE EXCEPTION 'Cannot map every existing asset to a deployment-managed storage connection';
        END IF;
        IF EXISTS (SELECT 1 FROM "upload_sessions" WHERE "storage_connection_id" IS NULL) THEN
          RAISE EXCEPTION 'Cannot map every existing upload session to a deployment-managed storage connection';
        END IF;
      END $$;
    `);

    await queryRunner.query(
      `ALTER TABLE "assets" ALTER COLUMN "storage_connection_id" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "upload_sessions" ALTER COLUMN "storage_connection_id" SET NOT NULL`,
    );

    await queryRunner.query(
      `ALTER TABLE "assets" ADD CONSTRAINT "FK_assets_storage"
         FOREIGN KEY ("storage_connection_id")
         REFERENCES "organization_storage_connections"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "upload_sessions" ADD CONSTRAINT "FK_sessions_storage"
         FOREIGN KEY ("storage_connection_id")
         REFERENCES "organization_storage_connections"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_assets_storage" ON "assets" ("storage_connection_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_sessions_storage" ON "upload_sessions" ("storage_connection_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_sessions_storage"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_assets_storage"`);
    await queryRunner.query(
      `ALTER TABLE "upload_sessions" DROP CONSTRAINT IF EXISTS "FK_sessions_storage"`,
    );
    await queryRunner.query(
      `ALTER TABLE "assets" DROP CONSTRAINT IF EXISTS "FK_assets_storage"`,
    );
    await queryRunner.query(
      `ALTER TABLE "upload_sessions" DROP COLUMN IF EXISTS "storage_connection_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "assets" DROP COLUMN IF EXISTS "storage_connection_id"`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS "organization_storage_connections"`);
  }
}
