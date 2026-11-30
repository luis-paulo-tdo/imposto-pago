import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import type pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import { buildApp } from "../src/app.js";
import { createDb, type Db } from "../src/db/client.js";
import { categories, purchases, users } from "../src/db/schema.js";
import { seed } from "../src/db/seed.js";
import { resetDomain } from "./helpers.js";

describe("categorias e estabelecimentos", () => {
  let pool: pg.Pool;
  let db: Db;
  let app: FastifyInstance;

  beforeAll(async () => {
    ({ pool, db } = createDb(inject("databaseUrl")));
    app = buildApp({ db });
    await app.ready();
  });

  beforeEach(async () => {
    await resetDomain(db);
  });

  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  it("CA-005-05: GET /api/categories lista as não apagadas, em ordem alfabética", async () => {
    await seed(db, ["Usuário A", "Usuário B"]);
    await db.update(categories).set({ deletedAt: new Date() }).where(eq(categories.name, "Outros"));

    const res = await app.inject({ method: "GET", url: "/api/categories" });

    expect(res.statusCode).toBe(200);
    const names = (res.json() as { id: string; name: string }[]).map((c) => c.name);
    expect(names).toEqual([
      "Combustível",
      "Contas de consumo",
      "Farmácia",
      "Mercado",
      "Restaurante",
      "Serviços",
      "Vestuário",
    ]);
  });

  it("CA-002-01 (R8): GET /api/merchants sugere nomes usados, sem repetir, mais recentes primeiro, sem excluídas", async () => {
    await seed(db, ["Usuário A", "Usuário B"]);
    const [person] = await db.select().from(users).where(eq(users.name, "Usuário A"));
    const [category] = await db.select().from(categories).where(eq(categories.name, "Mercado"));
    const base = {
      householdId: person!.householdId,
      paidByUserId: person!.id,
      createdByUserId: person!.id,
      documentType: "nfce" as const,
      totalCents: 1000,
      taxTotalCents: null,
      taxSource: "desconhecido" as const,
      categoryId: category!.id,
    };
    await db.insert(purchases).values([
      { ...base, merchantName: "Mercado X", purchaseDate: "2026-10-01" },
      { ...base, merchantName: "Farmácia Y", purchaseDate: "2026-10-20" },
      { ...base, merchantName: "Mercado X", purchaseDate: "2026-10-25" },
      { ...base, merchantName: "Posto Z", purchaseDate: "2026-10-30", deletedAt: new Date() },
    ]);

    const res = await app.inject({ method: "GET", url: "/api/merchants" });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual(["Mercado X", "Farmácia Y"]);
  });

  it("sem cadastro inicial, as duas listas vêm vazias", async () => {
    expect((await app.inject({ method: "GET", url: "/api/categories" })).json()).toEqual([]);
    expect((await app.inject({ method: "GET", url: "/api/merchants" })).json()).toEqual([]);
  });
});
