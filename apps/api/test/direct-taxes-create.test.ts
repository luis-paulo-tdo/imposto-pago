import type { FastifyInstance } from "fastify";
import { eq } from "drizzle-orm";
import type pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import { directTaxSchema } from "@imposto-pago/shared";
import { buildApp } from "../src/app.js";
import { createDb, type Db } from "../src/db/client.js";
import { directTaxes, users } from "../src/db/schema.js";
import { resetWithHousehold, type TestHousehold } from "./helpers.js";

describe("POST e GET /api/direct-taxes/:id", () => {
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
      revenueCode: null,
      referencePeriod: null,
      paymentDate: "2026-10-15",
      principalCents: 100000,
      fineCents: 2000,
      interestCents: 500,
      description: "IPVA carro — 2ª parcela",
      payer: house.personA,
      notes: null,
      ...overrides,
    };
  }

  function post(payload: unknown, person: string | null = house.personA) {
    return app.inject({
      method: "POST",
      url: "/api/direct-taxes",
      payload: payload as Record<string, unknown>,
      headers: person ? { "x-person-id": person } : {},
    });
  }

  it("CA-003-02: principal 1.000,00 + multa 20,00 + juros 5,00 → total 1.025,00 vindo do banco", async () => {
    const res = await post(body({ referencePeriod: "2026-09-01", revenueCode: "1234" }));

    expect(res.statusCode).toBe(201);
    const created = directTaxSchema.parse(res.json());
    expect(created).toMatchObject({
      taxType: "ipva",
      sphere: "estadual",
      paymentDocument: "dae",
      referencePeriod: "2026-09-01",
      paymentDate: "2026-10-15",
      principalCents: 100000,
      fineCents: 2000,
      interestCents: 500,
      totalCents: 102500,
      revenueCode: "1234",
      description: "IPVA carro — 2ª parcela",
      payer: house.personA,
      createdByUserId: house.personA,
    });

    const got = await app.inject({ method: "GET", url: `/api/direct-taxes/${created.id}` });
    expect(got.statusCode).toBe(200);
    expect(got.json()).toEqual(created);
  });

  it("CA-003-02 / R3: o total enviado no corpo é ignorado", async () => {
    const res = await post({ ...body(), totalCents: 1 });
    expect(res.statusCode).toBe(201);
    expect(res.json().totalCents).toBe(102500);
  });

  it("CA-003-03: multa e juros vazios são gravados como R$ 0,00", async () => {
    const res = await post(body({ fineCents: null, interestCents: undefined }));
    expect(res.statusCode).toBe(201);
    const [row] = await db.select().from(directTaxes).where(eq(directTaxes.id, res.json().id));
    expect(row).toMatchObject({ fineCents: 0, interestCents: 0, totalCents: 100000 });
  });

  it("R2: esfera diferente da sugerida é aceita; quem registrou é a pessoa do cabeçalho", async () => {
    const res = await post(body({ sphere: "municipal", payer: "joint" }), house.personB);
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ sphere: "municipal", payer: "joint", createdByUserId: house.personB });
  });

  it("corpo inválido → 400 com as mensagens por campo", async () => {
    const res = await post(body({ principalCents: 0, taxType: "x", referencePeriod: "2026-09-15" }));
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({
      error: "validation",
      fields: {
        taxType: "Escolha o tipo de tributo.",
        principalCents: "O valor principal deve ser maior que zero.",
        referencePeriod: "Competência inválida (use mm/aaaa).",
      },
    });
  });

  it("recusa pessoa desconhecida ou inativa em 'quem pagou'", async () => {
    let res = await post(body({ payer: "6f1c1f0e-8b7a-4c3d-9e2f-1a2b3c4d5e6f" }));
    expect(res.statusCode).toBe(400);
    expect(res.json().fields).toEqual({ payer: "Escolha quem pagou." });

    await db.update(users).set({ active: false }).where(eq(users.id, house.personB));
    res = await post(body({ payer: house.personB }));
    expect(res.statusCode).toBe(400);
    expect(res.json().fields).toEqual({ payer: "Escolha quem pagou." });
  });

  it("sem pessoa escolhida → 400 person_required", async () => {
    const res = await post(body(), null);
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: "person_required" });
  });

  it("GET de lançamento inexistente, excluído ou id inválido → 404", async () => {
    const created = (await post(body())).json();
    await db
      .update(directTaxes)
      .set({ deletedAt: new Date() })
      .where(eq(directTaxes.id, created.id));

    for (const id of [created.id, "6f1c1f0e-8b7a-4c3d-9e2f-1a2b3c4d5e6f", "abc"]) {
      const res = await app.inject({ method: "GET", url: `/api/direct-taxes/${id}` });
      expect(res.statusCode).toBe(404);
    }
  });
});
