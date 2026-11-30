import type pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import { createDb, type Db } from "../src/db/client.js";
import { categories, households, users } from "../src/db/schema.js";
import { resetDomain } from "./helpers.js";

describe("tabelas da spec 001", () => {
  let pool: pg.Pool;
  let db: Db;

  beforeAll(() => {
    ({ pool, db } = createDb(inject("databaseUrl")));
  });

  beforeEach(async () => {
    await resetDomain(db);
  });

  afterAll(async () => {
    await pool.end();
  });

  it("cria casa e pessoa com uuid, ativa por padrão e com datas preenchidas", async () => {
    const [house] = await db.insert(households).values({ name: "Casa" }).returning();
    const [person] = await db
      .insert(users)
      .values({ householdId: house!.id, name: "Usuário A" })
      .returning();

    expect(person!.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(person!.active).toBe(true);
    expect(person!.createdAt).toBeInstanceOf(Date);
    expect(person!.updatedAt).toBeInstanceOf(Date);
  });

  it("CA-001-04: recusa pessoa com o mesmo nome na casa, mesmo com outra caixa", async () => {
    const [house] = await db.insert(households).values({ name: "Casa" }).returning();
    await db.insert(users).values({ householdId: house!.id, name: "Usuário A" });

    await expect(
      db.insert(users).values({ householdId: house!.id, name: "USUÁRIO a" }),
    ).rejects.toThrow();
  });

  it("CA-001-04: recusa categoria repetida na casa, mesmo com outra caixa", async () => {
    const [house] = await db.insert(households).values({ name: "Casa" }).returning();
    await db.insert(categories).values({ householdId: house!.id, name: "Mercado" });

    await expect(
      db.insert(categories).values({ householdId: house!.id, name: "mercado" }),
    ).rejects.toThrow();
  });

  it("CA-005-05: nome de categoria apagada pode ser usado de novo", async () => {
    const [house] = await db.insert(households).values({ name: "Casa" }).returning();
    await db
      .insert(categories)
      .values({ householdId: house!.id, name: "Vestuário", deletedAt: new Date() });

    await expect(
      db.insert(categories).values({ householdId: house!.id, name: "vestuário" }),
    ).resolves.toBeDefined();
  });

  it("não aceita pessoa de uma casa inexistente", async () => {
    await expect(
      db.insert(users).values({
        householdId: "6f1c1f0e-8b7a-4c3d-9e2f-1a2b3c4d5e6f",
        name: "Usuário A",
      }),
    ).rejects.toThrow();
  });
});
