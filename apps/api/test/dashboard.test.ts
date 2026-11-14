import type { FastifyInstance } from "fastify";
import type pg from "pg";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import { dashboardSchema, type Dashboard } from "@imposto-pago/shared";
import { buildApp } from "../src/app.js";
import { createDb, type Db } from "../src/db/client.js";
import { users } from "../src/db/schema.js";
import { resetWithHousehold, type TestHousehold } from "./helpers.js";

const OCTOBER = "?from=2026-10-01&to=2026-10-31";

describe("GET /api/dashboard", () => {
  let pool: pg.Pool;
  let db: Db;
  let app: FastifyInstance;
  let house: TestHousehold;

  beforeAll(async () => {
    ({ pool, db } = createDb(inject("databaseUrl")));
    app = buildApp({ db });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  async function addPurchase(fields: {
    date?: string;
    total: number;
    tax: number | null;
    federal?: number | null;
    state?: number | null;
    category: string;
    payer: string;
  }): Promise<string> {
    const res = await app.inject({
      method: "POST",
      url: "/api/purchases",
      headers: { "x-person-id": house.personA },
      payload: {
        purchaseDate: fields.date ?? "2026-10-05",
        merchantName: "Loja",
        documentType: "nfce",
        totalCents: fields.total,
        taxTotalCents: fields.tax,
        taxFederalCents: fields.federal ?? null,
        taxStateCents: fields.state ?? null,
        taxMunicipalCents: null,
        taxSource: fields.tax === null ? "desconhecido" : "nota",
        categoryId: house.categories[fields.category],
        payer: fields.payer,
        notes: null,
      },
    });
    expect(res.statusCode).toBe(201);
    return (res.json() as { id: string }).id;
  }

  async function addDirectTax(): Promise<string> {
    const res = await app.inject({
      method: "POST",
      url: "/api/direct-taxes",
      headers: { "x-person-id": house.personA },
      payload: {
        taxType: "ipva",
        sphere: "estadual",
        paymentDocument: "dae",
        revenueCode: null,
        referencePeriod: null,
        paymentDate: "2026-10-10",
        principalCents: 100000,
        fineCents: 2000,
        interestCents: 500,
        description: null,
        payer: house.personA,
        notes: null,
      },
    });
    expect(res.statusCode).toBe(201);
    return (res.json() as { id: string }).id;
  }

  async function dashboard(query: string): Promise<Dashboard> {
    const res = await app.inject({ method: "GET", url: `/api/dashboard${query}` });
    expect(res.statusCode).toBe(200);
    return dashboardSchema.parse(res.json());
  }

  let compraA: string;
  let tributoC: string;

  beforeEach(async () => {
    house = await resetWithHousehold(db);
    // Massa da spec 004 (outubro/2026).
    compraA = await addPurchase({ total: 10000, tax: 3000, federal: 1200, state: 1800, category: "Mercado", payer: house.personA });
    await addPurchase({ date: "2026-10-12", total: 5000, tax: null, category: "Restaurante", payer: house.personB });
    tributoC = await addDirectTax();
    // Fora do período: não pode entrar em outubro.
    await addPurchase({ date: "2026-09-30", total: 7000, tax: 700, category: "Mercado", payer: house.personA });
  });

  it("CA-004-01: totais de outubro/2026 vindos do banco", async () => {
    const d = await dashboard(OCTOBER);
    expect(d.totals).toEqual({
      purchasesCents: 15000,
      embeddedTaxCents: 3000,
      directTaxCents: 100000,
      finesInterestCents: 2500,
      totalTaxCents: 103000,
      outOfPocketCents: 117500,
      untaxedCount: 1,
    });
    expect(d.consumptionLoad).toBe(30);
    expect(d.outOfPocketShare).toBe(87.7);
    expect(d.bySphere).toEqual({ federalCents: 1200, estadualCents: 101800, municipalCents: 0, embeddedNoSphereCents: 0 });
  });

  it("CA-004-04: filtro pessoa = Usuário A vale para todos os números", async () => {
    const d = await dashboard(`${OCTOBER}&person=${house.personA}`);
    expect(d.totals).toMatchObject({ purchasesCents: 10000, embeddedTaxCents: 3000, directTaxCents: 100000, untaxedCount: 0 });
  });

  it("CA-004-13: \"Casa (conjunto)\" é opção própria e não divide valores", async () => {
    await addPurchase({ total: 4000, tax: 400, category: "Mercado", payer: "joint" });
    const joint = await dashboard(`${OCTOBER}&person=joint`);
    expect(joint.totals).toMatchObject({ purchasesCents: 4000, embeddedTaxCents: 400, directTaxCents: 0 });
    const all = await dashboard(OCTOBER);
    expect(all.byPerson.find((r) => r.payer === "joint")).toMatchObject({ purchasesCents: 4000, taxCents: 400 });
    const a = await dashboard(`${OCTOBER}&person=${house.personA}`);
    expect(a.totals).toMatchObject({ purchasesCents: 10000, embeddedTaxCents: 3000, directTaxCents: 100000 });
  });

  it("CA-004-07: compra e tributo excluídos não entram em nenhum número", async () => {
    for (const url of [`/api/purchases/${compraA}`, `/api/direct-taxes/${tributoC}`]) {
      const res = await app.inject({ method: "DELETE", url, headers: { "x-person-id": house.personA } });
      expect(res.statusCode).toBe(204);
    }
    const d = await dashboard(OCTOBER);
    expect(d.totals).toMatchObject({ purchasesCents: 5000, embeddedTaxCents: 0, directTaxCents: 0, finesInterestCents: 0 });
    expect(d.bySphere).toEqual({ federalCents: 0, estadualCents: 0, municipalCents: 0, embeddedNoSphereCents: 0 });
    expect(d.byCategory.map((c) => c.name)).toEqual(["Restaurante"]);
    expect(d.byTaxType).toEqual([]);
    expect(d.monthly).toEqual([
      { month: "2026-10", purchasesCents: 5000, embeddedTaxCents: 0, directTaxCents: 0, finesInterestCents: 0, outOfPocketCents: 5000 },
    ]);
  });

  it("CA-004-08: compra só com o total de tributos entra em \"embutido sem esfera\"", async () => {
    await addPurchase({ total: 2000, tax: 400, category: "Farmácia", payer: house.personB });
    const d = await dashboard(OCTOBER);
    expect(d.bySphere.embeddedNoSphereCents).toBe(400);
  });

  it("CA-004-10: pessoa inativa com lançamento mantém o nome na divisão por pessoa", async () => {
    await db.update(users).set({ active: false }).where(eq(users.id, house.personB));
    const d = await dashboard(OCTOBER);
    expect(d.byPerson.map((r) => [r.name, r.purchasesCents, r.taxCents, r.untaxedCount])).toEqual([
      ["Usuário A", 10000, 103000, 0],
      ["Usuário B", 5000, 0, 1],
      ["Casa (conjunto)", 0, 0, 0],
    ]);
  });

  it("CA-004-06: período sem lançamentos responde 200 com zeros e percentuais sem valor", async () => {
    const d = await dashboard("?from=2025-03-01&to=2025-03-31");
    expect(d.totals.outOfPocketCents).toBe(0);
    expect(d.totals.totalTaxCents).toBe(0);
    expect(d.consumptionLoad).toBeNull();
    expect(d.outOfPocketShare).toBeNull();
    expect(d.monthly).toHaveLength(1);
  });

  it("filtros inválidos → 400 invalid_filter", async () => {
    for (const query of [
      "",
      "?from=2026-10-01",
      "?from=2026-10-01&to=2026-02-30",
      "?from=2026-10-31&to=2026-10-01",
      "?from=2026-10-01&to=2026-10-31&person=fulano",
    ]) {
      const res = await app.inject({ method: "GET", url: `/api/dashboard${query}` });
      expect(res.statusCode, query).toBe(400);
      expect(res.json()).toEqual({ error: "invalid_filter" });
    }
  });
});
