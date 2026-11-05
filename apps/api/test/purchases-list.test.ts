import type { FastifyInstance } from "fastify";
import type pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import { buildApp } from "../src/app.js";
import { createDb, type Db } from "../src/db/client.js";
import { resetWithHousehold, type TestHousehold } from "./helpers.js";

interface ListBody {
  items: { merchantName: string; purchaseDate: string }[];
  summary: Record<string, unknown>;
}

describe("GET /api/purchases", () => {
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
    const cat = house.categories;
    const purchases = [
      ["2026-10-05", "Mercado X", 10000, 3145, house.personA, cat["Mercado"], null],
      ["2026-10-20", "Farmácia Y", 8000, null, house.personB, cat["Farmácia"], null],
      ["2026-10-20", "Posto Z", 20000, 6000, "joint", cat["Combustível"], "abastecer o carro"],
      ["2026-11-01", "Supermercado W", 5000, 1000, house.personA, cat["Mercado"], null],
      ["2026-09-30", "Restaurante K", 7000, 2000, house.personA, cat["Restaurante"], "almoço no mercado central"],
    ] as const;
    for (const [date, merchant, total, tax, payer, categoryId, notes] of purchases) {
      const res = await app.inject({
        method: "POST",
        url: "/api/purchases",
        headers: { "x-person-id": house.personA },
        payload: {
          purchaseDate: date,
          merchantName: merchant,
          documentType: "nfce",
          totalCents: total,
          taxTotalCents: tax,
          taxFederalCents: null,
          taxStateCents: null,
          taxMunicipalCents: null,
          taxSource: tax === null ? "desconhecido" : "nota",
          categoryId,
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

  async function list(query = ""): Promise<ListBody> {
    const res = await app.inject({ method: "GET", url: `/api/purchases${query}` });
    expect(res.statusCode).toBe(200);
    return res.json() as ListBody;
  }

  const names = (body: ListBody) => body.items.map((i) => i.merchantName);

  it("CA-002-08: sem filtros, todas da mais recente para a mais antiga (empate: última lançada primeiro)", async () => {
    expect(names(await list())).toEqual([
      "Supermercado W",
      "Posto Z",
      "Farmácia Y",
      "Mercado X",
      "Restaurante K",
    ]);
  });

  it("CA-002-08: filtra por período (inclusive nas pontas)", async () => {
    expect(names(await list("?from=2026-10-01&to=2026-10-31"))).toEqual([
      "Posto Z",
      "Farmácia Y",
      "Mercado X",
    ]);
  });

  it("CA-002-08: filtra por pessoa e por Casa (conjunto)", async () => {
    expect(names(await list(`?person=${house.personB}`))).toEqual(["Farmácia Y"]);
    expect(names(await list("?person=joint"))).toEqual(["Posto Z"]);
    expect(names(await list(`?person=${house.personA}`))).toEqual([
      "Supermercado W",
      "Mercado X",
      "Restaurante K",
    ]);
  });

  it("CA-002-08: filtra por categoria", async () => {
    expect(names(await list(`?category=${house.categories["Mercado"]}`))).toEqual([
      "Supermercado W",
      "Mercado X",
    ]);
  });

  it("CA-002-08: busca 'mercado' no estabelecimento e nas observações, sem diferenciar maiúsculas", async () => {
    expect(names(await list("?q=mercado"))).toEqual([
      "Supermercado W",
      "Mercado X",
      "Restaurante K",
    ]);
    expect(names(await list("?q=%25"))).toEqual([]);
  });

  it("CA-002-08: busca trata % e _ como texto, não como curinga", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/purchases",
      headers: { "x-person-id": house.personA },
      payload: {
        purchaseDate: "2026-10-10",
        merchantName: "Loja 50% off",
        documentType: "recibo",
        totalCents: 1000,
        taxTotalCents: null,
        taxFederalCents: null,
        taxStateCents: null,
        taxMunicipalCents: null,
        taxSource: "desconhecido",
        categoryId: house.categories["Outros"],
        payer: house.personA,
        notes: null,
      },
    });
    expect(res.statusCode).toBe(201);
    expect(names(await list("?q=50%25"))).toEqual(["Loja 50% off"]);
    expect(names(await list("?q=50_"))).toEqual([]);
  });

  it("CA-002-08: filtros combinados", async () => {
    expect(
      names(await list(`?from=2026-10-01&to=2026-11-30&person=${house.personA}&q=mercado`)),
    ).toEqual(["Supermercado W", "Mercado X"]);
  });

  it("CA-002-09: totais do resultado, com % só sobre compras com tributo informado", async () => {
    const { summary } = await list("?from=2026-10-01&to=2026-10-31");
    expect(summary).toEqual({
      count: 3,
      totalCents: 38000,
      taxCents: 9145,
      taxedTotalCents: 30000,
      taxPercent: 30.48,
      untaxedCount: 1,
    });
  });

  it("filtro inválido → 400", async () => {
    for (const q of ["?from=2026-02-30", "?person=fulano", "?from=2026-11-01&to=2026-10-01"]) {
      const res = await app.inject({ method: "GET", url: `/api/purchases${q}` });
      expect(res.statusCode).toBe(400);
    }
  });
});
