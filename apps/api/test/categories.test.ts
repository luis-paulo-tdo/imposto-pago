import type { FastifyInstance } from "fastify";
import type pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import { buildApp } from "../src/app.js";
import { createDb, type Db } from "../src/db/client.js";
import { resetWithHousehold, type TestHousehold } from "./helpers.js";

describe("gestão de categorias (spec 005)", () => {
  let pool: pg.Pool;
  let db: Db;
  let app: FastifyInstance;
  let house: TestHousehold;

  beforeAll(async () => {
    ({ pool, db } = createDb(inject("databaseUrl")));
    app = buildApp({ db });
    await app.ready();
  });

  beforeEach(async () => {
    house = await resetWithHousehold(db);
  });

  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  function send(
    method: "POST" | "PUT" | "DELETE",
    url: string,
    payload?: Record<string, unknown>,
    person: string | null = house.personA,
  ) {
    return app.inject({
      method,
      url,
      ...(payload ? { payload } : {}),
      headers: person ? { "x-person-id": person } : {},
    });
  }

  async function categoryNames(): Promise<string[]> {
    const res = await app.inject({ method: "GET", url: "/api/categories" });
    return (res.json() as { name: string }[]).map((c) => c.name);
  }

  function purchase(categoryId: string, overrides: Record<string, unknown> = {}) {
    return send("POST", "/api/purchases", {
      purchaseDate: "2026-10-10",
      merchantName: "Mercado X",
      merchantCnpj: null,
      documentType: "nfce",
      accessKey: null,
      totalCents: 15000,
      taxTotalCents: 3000,
      taxFederalCents: null,
      taxStateCents: null,
      taxMunicipalCents: null,
      taxSource: "nota",
      categoryId,
      payer: house.personA,
      notes: null,
      ...overrides,
    });
  }

  describe("criar", () => {
    it("CA-005-01: cria categoria nova, com o nome normalizado", async () => {
      const res = await send("POST", "/api/categories", { name: "  Pet   shop " });

      expect(res.statusCode).toBe(201);
      expect(res.json()).toMatchObject({ name: "Pet shop" });
      expect(await categoryNames()).toContain("Pet shop");
    });

    it("CA-005-01: \"mercado\" com \"Mercado\" existente → 409 Categoria já existe", async () => {
      const res = await send("POST", "/api/categories", { name: "mercado" });

      expect(res.statusCode).toBe(409);
      expect(res.json()).toEqual({
        error: "duplicate_category",
        fields: { name: "Categoria já existe" },
      });
    });

    it("nome vazio ou longo → 400 por campo", async () => {
      const empty = await send("POST", "/api/categories", { name: "  " });
      expect(empty.statusCode).toBe(400);
      expect(empty.json().fields).toEqual({ name: "Informe o nome da categoria." });

      const long = await send("POST", "/api/categories", { name: "x".repeat(41) });
      expect(long.json().fields).toEqual({ name: "Use no máximo 40 caracteres." });
    });

    it("sem pessoa escolhida → 400 person_required", async () => {
      const res = await send("POST", "/api/categories", { name: "Pet" }, null);
      expect(res.statusCode).toBe(400);
      expect(res.json()).toEqual({ error: "person_required" });
    });
  });

  describe("renomear", () => {
    it("CA-005-07: renomear Mercado muda o nome na lista de compras e no painel", async () => {
      expect((await purchase(house.categories["Mercado"]!)).statusCode).toBe(201);

      const res = await send("PUT", `/api/categories/${house.categories["Mercado"]}`, {
        name: "Supermercado",
      });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual({ id: house.categories["Mercado"], name: "Supermercado" });

      const list = await app.inject({
        method: "GET",
        url: "/api/purchases?from=2026-10-01&to=2026-10-31",
      });
      expect(list.json().items).toEqual([
        expect.objectContaining({ categoryName: "Supermercado", totalCents: 15000 }),
      ]);

      const dashboard = await app.inject({
        method: "GET",
        url: "/api/dashboard?from=2026-10-01&to=2026-10-31",
      });
      expect(dashboard.json().byCategory).toEqual([
        expect.objectContaining({ name: "Supermercado", purchasesCents: 15000 }),
      ]);
    });

    it("CA-005-01: renomear para um nome existente → 409 Categoria já existe", async () => {
      const res = await send("PUT", `/api/categories/${house.categories["Mercado"]}`, {
        name: "FARMÁCIA",
      });
      expect(res.statusCode).toBe(409);
      expect(res.json().fields).toEqual({ name: "Categoria já existe" });
    });

    it("renomear só a caixa do próprio nome é aceito", async () => {
      const res = await send("PUT", `/api/categories/${house.categories["Mercado"]}`, {
        name: "MERCADO",
      });
      expect(res.statusCode).toBe(200);
      expect(res.json().name).toBe("MERCADO");
    });

    it("CA-005-06: renomear Outros → 409 A categoria Outros não pode ser alterada", async () => {
      const res = await send("PUT", `/api/categories/${house.categories["Outros"]}`, {
        name: "Diversos",
      });
      expect(res.statusCode).toBe(409);
      expect(res.json()).toEqual({
        error: "fixed_category",
        message: "A categoria Outros não pode ser alterada",
      });
      expect(await categoryNames()).toContain("Outros");
    });

    it("categoria inexistente ou id inválido → 404", async () => {
      for (const id of ["6f1c1f0e-8b7a-4c3d-9e2f-1a2b3c4d5e6f", "abc"]) {
        const res = await send("PUT", `/api/categories/${id}`, { name: "Pet" });
        expect(res.statusCode).toBe(404);
      }
    });
  });
});
