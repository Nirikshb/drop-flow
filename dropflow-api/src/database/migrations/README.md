# Migrations

TypeORM migrations live here (four at present: initial schema, account deletion flag,
production hardening, organization storage connections). The database connection in
`database.module.ts` points at the compiled `dist/database/migrations/*.js` files and
does **not** run them automatically (`migrationsRun: false`). Migrations are applied by an
explicit operator command after review.

To generate a migration (once entities exist):

```bash
pnpm typeorm migration:generate -d src/database/data-source.ts src/database/migrations/Name
```

To apply reviewed migrations:

```bash
pnpm migration:run
```

To revert the most recent migration:

```bash
pnpm migration:revert
```

`migration:revert` runs TypeORM's `undoLastMigration()`, which executes the latest
migration's `down()` method. Depending on that migration, this can drop tables, columns,
indexes or constraints and permanently delete data. Verify a current database backup
before reverting, and never revert a production database without an approved rollback plan.
