import { sql } from "drizzle-orm";
import { describe, expect, inject, it } from "vitest";
import { createDb } from "../src/db/client.js";
import { runMigrations } from "../src/db/migrate.js";

describe("migrações", () => {
  it("CA-000-05: aplicar migrações é repetível e mantém schema_health com 1 linha", async () => {
    const url = inject("databaseUrl");

    // O globalSetup já migrou uma vez; rodar mais duas não pode falhar (idempotência).
    await runMigrations(url);
    await runMigrations(url);

    const { pool, db } = createDb(url);
    try {
      const result = await db.execute(
        sql`select count(*)::int as count from schema_health`,
      );
      const count = (result.rows[0] as { count: number }).count;
      expect(count).toBe(1);
    } finally {
      await pool.end();
    }
  });
});
