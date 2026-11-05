import type { FastifyInstance } from "fastify";
import { eq } from "drizzle-orm";
import type pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import { buildApp } from "../src/app.js";
import { createDb, type Db } from "../src/db/client.js";
import { directTaxes, users } from "../src/db/schema.js";
import { resetWithHousehold, type TestHousehold } from "./helpers.js";

describe("PUT e DELETE /api/direct-taxes/:id", () => {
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
      taxType: "ipva",
      sphere: "estadual",
      paymentDocument: "dae",
      paymentDate: "2026-10-15",
      principalCents: 100000,
      fineCents: 2000,
      interestCents: 500,
      description: "IPVA carro — 2ª parcela",
      payer: house.personA,
      ...overrides,
    };
  }

  const headers = () => ({ "x-person-id": house.personA });

  async function create(overrides: Record<string, unknown> = {}): Promise<{ id: string }> {
    const res = await app.inject({
      method: "POST",
      url: "/api/direct-taxes",
      headers: headers(),
      payload: body(overrides),
    });
    expect(res.statusCode).toBe(201);
    return res.json();
  }

  function put(id: string, payload: unknown, person: string = house.personA) {
    return app.inject({
      method: "PUT",
      url: `/api/direct-taxes/${id}`,
      headers: { "x-person-id": person },
      payload: payload as Record<string, unknown>,
    });
  }

  function del(id: string) {
    return app.inject({ method: "DELETE", url: `/api/direct-taxes/${id}`, headers: headers() });
  }

  async function listAll() {
    return (await app.inject({ method: "GET", url: "/api/direct-taxes" })).json();
  }

  it("CA-003-07: editar o valor reflete no lançamento, na lista e nos totais", async () => {
    const { id } = await create();

    const res = await put(id, body({ principalCents: 120000, fineCents: null }), house.personB);

    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      principalCents: 120000,
      fineCents: 0,
      interestCents: 500,
      totalCents: 120500,
      createdByUserId: house.personA,
    });
    const list = await listAll();
    expect(list.items).toHaveLength(1);
    expect(list.summary).toEqual({
      count: 1,
      principalCents: 120000,
      fineInterestCents: 500,
      totalCents: 120500,
    });
  });

  it("CA-003-07: a edição aplica as mesmas validações", async () => {
    const { id } = await create();
    const res = await put(id, body({ principalCents: 0 }));
    expect(res.statusCode).toBe(400);
    expect(res.json().fields).toEqual({ principalCents: "O valor principal deve ser maior que zero." });
  });

  it("CA-003-07: excluir tira da lista e dos totais, mas a linha continua no banco", async () => {
    const { id } = await create();
    await create({ taxType: "iptu", sphere: "municipal", principalCents: 80000, fineCents: 0, interestCents: 0 });

    const res = await del(id);

    expect(res.statusCode).toBe(204);
    const list = await listAll();
    expect(list.items.map((i: { taxType: string }) => i.taxType)).toEqual(["iptu"]);
    expect(list.summary).toMatchObject({ count: 1, principalCents: 80000, totalCents: 80000 });
    const [row] = await db.select().from(directTaxes).where(eq(directTaxes.id, id));
    expect(row!.deletedAt).toBeInstanceOf(Date);
    expect((await app.inject({ method: "GET", url: `/api/direct-taxes/${id}` })).statusCode).toBe(404);
  });

  it("CA-003-07: excluir de novo, editar excluído ou id inexistente → 404", async () => {
    const { id } = await create();
    await del(id);
    expect((await del(id)).statusCode).toBe(404);
    expect((await put(id, body())).statusCode).toBe(404);
    expect((await del("6f1c1f0e-8b7a-4c3d-9e2f-1a2b3c4d5e6f")).statusCode).toBe(404);
    expect((await del("abc")).statusCode).toBe(404);
    expect((await put("abc", body())).statusCode).toBe(404);
  });

  it("pessoa inativa continua valendo para o lançamento que já era dela", async () => {
    const { id } = await create({ payer: house.personB });
    await db.update(users).set({ active: false }).where(eq(users.id, house.personB));

    expect((await put(id, body({ payer: house.personB, principalCents: 90000 }))).statusCode).toBe(200);

    const other = await create();
    const res = await put(other.id, body({ payer: house.personB }));
    expect(res.statusCode).toBe(400);
    expect(res.json().fields).toEqual({ payer: "Escolha quem pagou." });
  });

  it("editar e excluir exigem a pessoa atual", async () => {
    const { id } = await create();
    for (const method of ["PUT", "DELETE"] as const) {
      const res = await app.inject({ method, url: `/api/direct-taxes/${id}`, payload: body() });
      expect(res.statusCode).toBe(400);
      expect(res.json()).toEqual({ error: "person_required" });
    }
  });
});
