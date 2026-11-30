import type { FastifyInstance } from "fastify";
import { eq } from "drizzle-orm";
import type pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import { buildApp } from "../src/app.js";
import { createDb, type Db } from "../src/db/client.js";
import { purchases } from "../src/db/schema.js";
import {
  deleteCategory,
  resetWithHousehold,
  VALID_ACCESS_KEY,
  type TestHousehold,
} from "./helpers.js";

describe("POST e GET /api/purchases/:id", () => {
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

  function body(overrides: Record<string, unknown> = {}) {
    return {
      purchaseDate: "2026-11-02",
      merchantName: "Mercado X",
      merchantCnpj: null,
      documentType: "nfce",
      accessKey: null,
      totalCents: 10000,
      taxTotalCents: 3145,
      taxFederalCents: null,
      taxStateCents: null,
      taxMunicipalCents: null,
      taxSource: "nota",
      categoryId: house.categories["Mercado"],
      payer: house.personA,
      notes: null,
      ...overrides,
    };
  }

  function post(payload: unknown, person: string | null = house.personA) {
    return app.inject({
      method: "POST",
      url: "/api/purchases",
      payload: payload as Record<string, unknown>,
      headers: person ? { "x-person-id": person } : {},
    });
  }

  it("CA-002-01: salva a compra do exemplo e devolve como a API lista", async () => {
    const res = await post(body());

    expect(res.statusCode).toBe(201);
    const created = res.json();
    expect(created).toMatchObject({
      purchaseDate: "2026-11-02",
      merchantName: "Mercado X",
      totalCents: 10000,
      taxTotalCents: 3145,
      categoryName: "Mercado",
      payer: house.personA,
      createdByUserId: house.personA,
    });

    const get = await app.inject({ method: "GET", url: `/api/purchases/${created.id}` });
    expect(get.statusCode).toBe(200);
    expect(get.json()).toEqual(created);
  });

  it("CA-002-01: quem registrou é a pessoa do cabeçalho; quem pagou pode ser a outra ou a casa", async () => {
    const res = await post(body({ payer: "joint" }), house.personB);
    expect(res.json()).toMatchObject({ payer: "joint", createdByUserId: house.personB });
    const [row] = await db.select().from(purchases);
    expect(row).toMatchObject({ paidByJoint: true, paidByUserId: null });
  });

  it("CA-002-02: esferas federal 10,00 + estadual 18,00 gravam total 28,00 e municipal nulo", async () => {
    const res = await post(
      body({ taxTotalCents: null, taxFederalCents: 1000, taxStateCents: 1800 }),
    );
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({
      taxTotalCents: 2800,
      taxFederalCents: 1000,
      taxStateCents: 1800,
      taxMunicipalCents: null,
    });
  });

  it("CA-002-03: tributos maiores que o total → 400 com a mensagem", async () => {
    const res = await post(body({ totalCents: 5000, taxTotalCents: 6000 }));
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({
      error: "validation",
      fields: { taxTotalCents: "Tributos não podem ser maiores que o valor da compra" },
    });
  });

  it("CA-002-04: tributo vazio fica nulo com origem 'desconhecido'; R$ 0,00 continua zero", async () => {
    const empty = await post(body({ taxTotalCents: null, taxSource: "nota" }));
    expect(empty.json()).toMatchObject({ taxTotalCents: null, taxSource: "desconhecido" });

    const zero = await post(body({ taxTotalCents: 0 }));
    expect(zero.json()).toMatchObject({ taxTotalCents: 0, taxSource: "nota" });
  });

  it("CA-002-05: chave já usada → 409 com o id da compra existente e nada gravado", async () => {
    const first = (await post(body({ accessKey: VALID_ACCESS_KEY }))).json();

    const res = await post(body({ accessKey: VALID_ACCESS_KEY, merchantName: "Outro" }));

    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({ error: "duplicate_access_key", existingId: first.id });
    expect(await db.select().from(purchases)).toHaveLength(1);
  });

  it("CA-002-06: chave com DV inválido → 400 'Chave de acesso inválida'", async () => {
    const res = await post(body({ accessKey: VALID_ACCESS_KEY.slice(0, 43) + "6" }));
    expect(res.statusCode).toBe(400);
    expect(res.json().fields).toEqual({ accessKey: "Chave de acesso inválida" });
  });

  it("CA-002-07: CNPJ inválido → 400 'CNPJ inválido'", async () => {
    const res = await post(body({ merchantCnpj: "11.222.333/0001-82" }));
    expect(res.statusCode).toBe(400);
    expect(res.json().fields).toEqual({ merchantCnpj: "CNPJ inválido" });
  });

  it("CA-002-14: CNPJ alfanumérico é aceito e gravado como 12ABC34501DE35", async () => {
    const res = await post(body({ merchantCnpj: "12.ABC.345/01DE-35" }));
    expect(res.statusCode).toBe(201);
    expect(res.json().merchantCnpj).toBe("12ABC34501DE35");
  });

  it("CA-002-15: sem CNPJ e sem chave a compra é salva normalmente", async () => {
    const res = await post(body({ merchantCnpj: "", accessKey: "" }));
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ merchantCnpj: null, accessKey: null });
  });

  it("CA-005-05: recusa categoria apagada ou de fora e pessoa desconhecida em 'quem pagou'", async () => {
    await deleteCategory(db, house.categories["Outros"]!);
    const res = await post(
      body({ categoryId: house.categories["Outros"], payer: "6f1c1f0e-8b7a-4c3d-9e2f-1a2b3c4d5e6f" }),
    );
    expect(res.statusCode).toBe(400);
    expect(res.json().fields).toEqual({
      categoryId: "Escolha a categoria.",
      payer: "Escolha quem pagou.",
    });
  });

  it("sem pessoa escolhida → 400 person_required", async () => {
    const res = await post(body(), null);
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: "person_required" });
  });

  it("GET de compra inexistente, excluída ou id inválido → 404", async () => {
    const created = (await post(body())).json();
    await db.update(purchases).set({ deletedAt: new Date() }).where(eq(purchases.id, created.id));

    for (const id of [created.id, "6f1c1f0e-8b7a-4c3d-9e2f-1a2b3c4d5e6f", "abc"]) {
      const res = await app.inject({ method: "GET", url: `/api/purchases/${id}` });
      expect(res.statusCode).toBe(404);
    }
  });
});
