import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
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

describe("PUT e DELETE /api/purchases/:id", () => {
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
      documentType: "nfce",
      totalCents: 10000,
      taxTotalCents: 3145,
      taxFederalCents: null,
      taxStateCents: null,
      taxMunicipalCents: null,
      taxSource: "nota",
      categoryId: house.categories["Mercado"],
      payer: house.personA,
      ...overrides,
    };
  }

  const headers = () => ({ "x-person-id": house.personA });

  async function create(overrides: Record<string, unknown> = {}): Promise<{ id: string }> {
    const res = await app.inject({ method: "POST", url: "/api/purchases", headers: headers(), payload: body(overrides) });
    expect(res.statusCode).toBe(201);
    return res.json();
  }

  function put(id: string, payload: unknown, person: string = house.personA) {
    return app.inject({
      method: "PUT",
      url: `/api/purchases/${id}`,
      headers: { "x-person-id": person },
      payload: payload as Record<string, unknown>,
    });
  }

  function del(id: string) {
    return app.inject({ method: "DELETE", url: `/api/purchases/${id}`, headers: headers() });
  }

  async function summary() {
    return (await app.inject({ method: "GET", url: "/api/purchases" })).json();
  }

  it("CA-002-09: editar o valor reflete na compra, na lista e nos totais", async () => {
    const { id } = await create();
    await create({ merchantName: "Farmácia Y", totalCents: 5000, taxTotalCents: null });

    const res = await put(id, body({ totalCents: 12000, taxTotalCents: 3000 }), house.personB);

    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ id, totalCents: 12000, taxTotalCents: 3000, createdByUserId: house.personA });
    const list = await summary();
    expect(list.items.find((i: { id: string }) => i.id === id).totalCents).toBe(12000);
    expect(list.summary).toMatchObject({ totalCents: 17000, taxCents: 3000, untaxedCount: 1 });
  });

  it("CA-002-09: a edição aplica as mesmas validações", async () => {
    const { id } = await create();
    const res = await put(id, body({ totalCents: 1000, taxTotalCents: 3145 }));
    expect(res.statusCode).toBe(400);
    expect(res.json().fields).toEqual({
      taxTotalCents: "Tributos não podem ser maiores que o valor da compra",
    });
  });

  it("CA-002-05: na edição, a própria chave não conta; a de outra compra ativa dá 409", async () => {
    const first = await create({ accessKey: VALID_ACCESS_KEY });
    const second = await create({ merchantName: "Outro" });

    expect((await put(first.id, body({ accessKey: VALID_ACCESS_KEY, totalCents: 11000 }))).statusCode).toBe(200);

    const res = await put(second.id, body({ accessKey: VALID_ACCESS_KEY }));
    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({ error: "duplicate_access_key", existingId: first.id });
  });

  it("CA-002-10: excluir tira da lista e dos totais, mas a linha continua no banco", async () => {
    const { id } = await create();
    await create({ merchantName: "Farmácia Y", totalCents: 5000, taxTotalCents: 500 });

    const res = await del(id);

    expect(res.statusCode).toBe(204);
    const list = await summary();
    expect(list.items.map((i: { merchantName: string }) => i.merchantName)).toEqual(["Farmácia Y"]);
    expect(list.summary).toMatchObject({ count: 1, totalCents: 5000, taxCents: 500 });
    const [row] = await db.select().from(purchases).where(eq(purchases.id, id));
    expect(row!.deletedAt).toBeInstanceOf(Date);
    expect((await app.inject({ method: "GET", url: `/api/purchases/${id}` })).statusCode).toBe(404);
  });

  it("CA-002-10: excluir de novo, editar excluída ou id inexistente → 404", async () => {
    const { id } = await create();
    await del(id);
    expect((await del(id)).statusCode).toBe(404);
    expect((await put(id, body())).statusCode).toBe(404);
    expect((await del("6f1c1f0e-8b7a-4c3d-9e2f-1a2b3c4d5e6f")).statusCode).toBe(404);
    expect((await del("abc")).statusCode).toBe(404);
  });

  it("CA-002-05: compra excluída libera a chave para um novo lançamento", async () => {
    const { id } = await create({ accessKey: VALID_ACCESS_KEY });
    await del(id);
    await create({ accessKey: VALID_ACCESS_KEY });
  });

  it("CA-005-05: recusa trocar a compra para uma categoria apagada", async () => {
    const { id } = await create({ categoryId: house.categories["Mercado"] });
    await deleteCategory(db, house.categories["Vestuário"]!);

    const res = await put(id, body({ categoryId: house.categories["Vestuário"] }));

    expect(res.statusCode).toBe(400);
    expect(res.json().fields).toEqual({ categoryId: "Escolha a categoria." });
  });

  it("editar e excluir exigem a pessoa atual", async () => {
    const { id } = await create();
    const res = await app.inject({ method: "DELETE", url: `/api/purchases/${id}` });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: "person_required" });
  });
});
