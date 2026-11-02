import { eq } from "drizzle-orm";
import type pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import { createDb, type Db } from "../src/db/client.js";
import { categories, purchases, users } from "../src/db/schema.js";
import { seed } from "../src/db/seed.js";
import { resetDomain } from "./helpers.js";

type NewPurchase = typeof purchases.$inferInsert;

describe("tabela purchases", () => {
  let pool: pg.Pool;
  let db: Db;
  let base: NewPurchase;

  beforeAll(() => {
    ({ pool, db } = createDb(inject("databaseUrl")));
  });

  beforeEach(async () => {
    await resetDomain(db);
    await seed(db, ["Usuário A", "Usuário B"]);
    const [person] = await db.select().from(users).where(eq(users.name, "Usuário A"));
    const [category] = await db.select().from(categories).where(eq(categories.name, "Mercado"));
    base = {
      householdId: person!.householdId,
      paidByUserId: person!.id,
      paidByJoint: false,
      createdByUserId: person!.id,
      purchaseDate: "2026-11-02",
      merchantName: "Mercado X",
      documentType: "nfce",
      totalCents: 10000,
      taxTotalCents: 3145,
      taxSource: "nota",
      categoryId: category!.id,
    };
  });

  afterAll(async () => {
    await pool.end();
  });

  it("grava uma compra válida, com data como texto aaaa-mm-dd", async () => {
    const [row] = await db.insert(purchases).values(base).returning();
    expect(row!.purchaseDate).toBe("2026-11-02");
    expect(row!.deletedAt).toBeNull();
  });

  it("CA-002-03: o banco recusa tributo maior que o total", async () => {
    await expect(db.insert(purchases).values({ ...base, taxTotalCents: 10001 })).rejects.toThrow();
  });

  it("CA-002-04: tributo nulo exige origem 'desconhecido'", async () => {
    await expect(
      db.insert(purchases).values({ ...base, taxTotalCents: null, taxSource: "nota" }),
    ).rejects.toThrow();
    await db.insert(purchases).values({ ...base, taxTotalCents: null, taxSource: "desconhecido" });
  });

  it("quem pagou: pessoa ou conjunto, nunca os dois nem nenhum", async () => {
    await db.insert(purchases).values({ ...base, paidByUserId: null, paidByJoint: true });
    await expect(
      db.insert(purchases).values({ ...base, paidByJoint: true }),
    ).rejects.toThrow();
    await expect(
      db.insert(purchases).values({ ...base, paidByUserId: null, paidByJoint: false }),
    ).rejects.toThrow();
  });

  it("recusa total zero e CNPJ fora do formato", async () => {
    await expect(db.insert(purchases).values({ ...base, totalCents: 0 })).rejects.toThrow();
    await expect(
      db.insert(purchases).values({ ...base, merchantCnpj: "12.ABC.345/01" }),
    ).rejects.toThrow();
  });

  it("CA-002-05: chave repetida é recusada entre compras não excluídas", async () => {
    const key = "52060433009911002506550120000007800267301615";
    await db.insert(purchases).values({ ...base, accessKey: key });
    await expect(db.insert(purchases).values({ ...base, accessKey: key })).rejects.toThrow();
  });

  it("CA-002-10: excluída (lógica) libera a chave para um novo lançamento", async () => {
    const key = "52060433009911002506550120000007800267301615";
    const [first] = await db.insert(purchases).values({ ...base, accessKey: key }).returning();
    await db.update(purchases).set({ deletedAt: new Date() }).where(eq(purchases.id, first!.id));
    await db.insert(purchases).values({ ...base, accessKey: key });
  });
});
