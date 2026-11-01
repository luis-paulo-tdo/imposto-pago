import { sql } from "drizzle-orm";
import type pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import { createDb, type Db } from "../src/db/client.js";
import { households, users } from "../src/db/schema.js";
import { seed, seedNeedsPeople, SeedInputError } from "../src/db/seed.js";
import { resetDomain } from "./helpers.js";

async function counts(db: Db): Promise<{ households: number; users: number; categories: number }> {
  const result = await db.execute(sql`
    select (select count(*)::int from households) as households,
           (select count(*)::int from users) as users,
           (select count(*)::int from categories) as categories`);
  return result.rows[0] as { households: number; users: number; categories: number };
}

describe("seed", () => {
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

  it("CA-001-04: numa base vazia cria a casa, as duas pessoas e as 8 categorias", async () => {
    expect(await seedNeedsPeople(db)).toBe(true);

    const summary = await seed(db, [" Usuário A ", "Usuário B"]);

    expect(summary).toEqual({
      householdCreated: true,
      peopleCreated: ["Usuário A", "Usuário B"],
      peopleExisting: [],
      categoriesCreated: 8,
      categoriesExisting: 0,
    });
    expect(await counts(db)).toEqual({ households: 1, users: 2, categories: 8 });
    expect(await seedNeedsPeople(db)).toBe(false);
  });

  it("CA-001-04: executar de novo não duplica nada nem renomeia as pessoas", async () => {
    await seed(db, ["Usuário A", "Usuário B"]);

    const again = await seed(db, ["Outro nome", "Mais um"]);
    const withoutNames = await seed(db);

    for (const summary of [again, withoutNames]) {
      expect(summary).toEqual({
        householdCreated: false,
        peopleCreated: [],
        peopleExisting: ["Usuário A", "Usuário B"],
        categoriesCreated: 0,
        categoriesExisting: 8,
      });
    }
    expect(await counts(db)).toEqual({ households: 1, users: 2, categories: 8 });
  });

  it("CA-001-04: completa só as categorias que faltam", async () => {
    await seed(db, ["Usuário A", "Usuário B"]);
    await db.execute(sql`delete from categories where name = 'Farmácia'`);

    const summary = await seed(db);

    expect(summary.categoriesCreated).toBe(1);
    expect(await counts(db)).toEqual({ households: 1, users: 2, categories: 8 });
  });

  it("CA-001-04: nomes repetidos são recusados e nada é gravado", async () => {
    await expect(seed(db, ["Usuário A", "usuário a"])).rejects.toThrow(SeedInputError);
    expect(await counts(db)).toEqual({ households: 0, users: 0, categories: 0 });
  });

  it("CA-001-04: sem nomes numa base vazia, pede os nomes e nada é gravado", async () => {
    await expect(seed(db)).rejects.toThrow("Informe os nomes das duas pessoas da casa.");
    expect(await counts(db)).toEqual({ households: 0, users: 0, categories: 0 });
  });

  it("usa a casa já existente sem pessoas", async () => {
    const [house] = await db.insert(households).values({ name: "Casa" }).returning();

    const summary = await seed(db, ["Usuário A", "Usuário B"]);

    expect(summary.householdCreated).toBe(false);
    const people = await db.select().from(users);
    expect(people.every((p) => p.householdId === house!.id)).toBe(true);
  });

  it("recusa mais de uma casa no banco", async () => {
    await db.insert(households).values([{ name: "Casa" }, { name: "Outra" }]);
    await expect(seed(db, ["Usuário A", "Usuário B"])).rejects.toThrow("mais de uma casa");
  });
});
