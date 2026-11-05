import type { FastifyInstance } from "fastify";
import type pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import { directTaxListSchema, type DirectTaxList } from "@imposto-pago/shared";
import { buildApp } from "../src/app.js";
import { createDb, type Db } from "../src/db/client.js";
import { resetWithHousehold, type TestHousehold } from "./helpers.js";

describe("GET /api/direct-taxes", () => {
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
    const A = house.personA;
    const B = house.personB;
    // [tipo, esfera, forma, competência, pagamento, principal, multa, juros, quem pagou, descrição, observações]
    const taxes = [
      ["ipva", "estadual", "dae", "2026-09-01", "2026-10-15", 100000, 2000, 500, A, "IPVA carro — 2ª parcela", null],
      ["irrf", "federal", "retido_na_fonte", "2026-09-01", "2026-10-05", 50000, null, null, B, "Holerite setembro", null],
      ["iptu", "municipal", "carne", null, "2026-10-20", 80000, null, null, "joint", "IPTU casa", "pago no mesmo dia do ipva"],
      ["das", "federal", "das", "2026-08-01", "2026-09-20", 7000, null, null, A, "DAS agosto", null],
      ["inss", "federal", "gps", null, "2026-11-02", 30000, null, null, A, null, "Desconto de 50% na multa"],
    ] as const;
    for (const [taxType, sphere, doc, ref, paid, principal, fine, interest, payer, description, notes] of taxes) {
      const res = await app.inject({
        method: "POST",
        url: "/api/direct-taxes",
        headers: { "x-person-id": A },
        payload: {
          taxType,
          sphere,
          paymentDocument: doc,
          revenueCode: null,
          referencePeriod: ref,
          paymentDate: paid,
          principalCents: principal,
          fineCents: fine,
          interestCents: interest,
          description,
          payer,
          notes,
        },
      });
      expect(res.statusCode).toBe(201);
    }
  });

  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  async function list(query = ""): Promise<DirectTaxList> {
    const res = await app.inject({ method: "GET", url: `/api/direct-taxes${query}` });
    expect(res.statusCode).toBe(200);
    return directTaxListSchema.parse(res.json());
  }

  const types = (body: DirectTaxList) => body.items.map((i) => i.taxType);

  it("CA-003-06: sem filtros, todos do pagamento mais recente para o mais antigo", async () => {
    expect(types(await list())).toEqual(["inss", "iptu", "ipva", "irrf", "das"]);
  });

  it("CA-003-05: competência 09/2026 paga em 15/10/2026 entra em outubro, não em setembro", async () => {
    const october = await list("?from=2026-10-01&to=2026-10-31");
    expect(types(october)).toEqual(["iptu", "ipva", "irrf"]);
    expect(october.items.find((i) => i.taxType === "ipva")?.referencePeriod).toBe("2026-09-01");

    expect(types(await list("?from=2026-09-01&to=2026-09-30"))).toEqual(["das"]);
  });

  it("CA-003-06: filtra por pessoa, inclusive 'Casa (conjunto)'", async () => {
    expect(types(await list(`?person=${house.personA}`))).toEqual(["inss", "ipva", "das"]);
    expect(types(await list(`?person=${house.personB}`))).toEqual(["irrf"]);
    expect(types(await list("?person=joint"))).toEqual(["iptu"]);
  });

  it("CA-003-06: filtra por tipo e por esfera", async () => {
    expect(types(await list("?type=ipva"))).toEqual(["ipva"]);
    expect(types(await list("?sphere=federal"))).toEqual(["inss", "irrf", "das"]);
    expect(types(await list("?sphere=municipal"))).toEqual(["iptu"]);
  });

  it("CA-003-06: busca 'ipva' na descrição e nas observações, sem diferenciar maiúsculas", async () => {
    expect(types(await list("?q=ipva"))).toEqual(["iptu", "ipva"]);
    expect(types(await list("?q=HOLERITE"))).toEqual(["irrf"]);
    expect(types(await list("?q=50%25"))).toEqual(["inss"]);
    expect(types(await list("?q=50_"))).toEqual([]);
  });

  it("CA-003-06: filtros combinados", async () => {
    expect(
      types(await list(`?from=2026-10-01&to=2026-10-31&sphere=federal&person=${house.personB}`)),
    ).toEqual(["irrf"]);
  });

  it("totais do resultado: principal, multa + juros e total", async () => {
    expect((await list("?from=2026-10-01&to=2026-10-31")).summary).toEqual({
      count: 3,
      principalCents: 230000,
      fineInterestCents: 2500,
      totalCents: 232500,
    });
  });

  it("filtro inválido → 400 invalid_filter", async () => {
    for (const query of [
      "?type=xyz",
      "?sphere=x",
      "?person=abc",
      "?from=2026-02-30",
      "?from=2026-10-31&to=2026-10-01",
    ]) {
      const res = await app.inject({ method: "GET", url: `/api/direct-taxes${query}` });
      expect(res.statusCode, query).toBe(400);
      expect(res.json()).toEqual({ error: "invalid_filter" });
    }
  });
});
