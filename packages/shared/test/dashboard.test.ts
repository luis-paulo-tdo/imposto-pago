import { describe, expect, it } from "vitest";
import {
  computeDashboard,
  dashboardSchema,
  percentOf,
  type DashboardDirectTax,
  type DashboardInput,
  type DashboardPurchase,
} from "../src/index.js";

// Massa de teste da spec 004 (outubro/2026).
const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const MERCADO = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const RESTAURANTE = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function purchase(overrides: Partial<DashboardPurchase> = {}): DashboardPurchase {
  return {
    purchaseDate: "2026-10-05",
    totalCents: 10000,
    taxTotalCents: null,
    taxFederalCents: null,
    taxStateCents: null,
    taxMunicipalCents: null,
    categoryId: MERCADO,
    categoryName: "Mercado",
    payer: A,
    ...overrides,
  };
}

const compraA = purchase({ taxTotalCents: 3000, taxFederalCents: 1200, taxStateCents: 1800 });
const compraB = purchase({
  purchaseDate: "2026-10-12",
  totalCents: 5000,
  categoryId: RESTAURANTE,
  categoryName: "Restaurante",
  payer: B,
});
const tributoC: DashboardDirectTax = {
  paymentDate: "2026-10-10",
  taxType: "ipva",
  sphere: "estadual",
  principalCents: 100000,
  fineCents: 2000,
  interestCents: 500,
  payer: A,
};

function input(overrides: Partial<DashboardInput> = {}): DashboardInput {
  return {
    purchases: [compraA, compraB],
    directTaxes: [tributoC],
    people: [
      { id: A, name: "Usuário A", active: true },
      { id: B, name: "Usuário B", active: true },
    ],
    from: "2026-10-01",
    to: "2026-10-31",
    today: "2026-11-14",
    ...overrides,
  };
}

describe("computeDashboard — totais e indicadores", () => {
  it("CA-004-01: totais da massa de outubro/2026", () => {
    const d = computeDashboard(input());
    expect(d.totals).toMatchObject({
      purchasesCents: 15000,
      embeddedTaxCents: 3000,
      directTaxCents: 100000,
      finesInterestCents: 2500,
      totalTaxCents: 103000,
    });
  });

  it("CA-004-02: carga sobre consumo usa só as compras com tributo informado e conta as sem tributo", () => {
    const d = computeDashboard(input());
    expect(d.consumptionLoad).toBe(30);
    expect(d.totals.untaxedCount).toBe(1);
  });

  it("CA-004-09: impostos ÷ tudo o que saiu do bolso = 1.030 ÷ 1.175 = 87,7%", () => {
    const d = computeDashboard(input());
    expect(d.totals.outOfPocketCents).toBe(117500);
    expect(d.outOfPocketShare).toBe(87.7);
  });

  it("CA-004-06: período sem lançamentos dá zeros e percentuais sem valor", () => {
    const d = computeDashboard(input({ purchases: [], directTaxes: [] }));
    expect(d.totals).toEqual({
      purchasesCents: 0,
      embeddedTaxCents: 0,
      directTaxCents: 0,
      finesInterestCents: 0,
      totalTaxCents: 0,
      outOfPocketCents: 0,
      untaxedCount: 0,
    });
    expect(d.consumptionLoad).toBeNull();
    expect(d.outOfPocketShare).toBeNull();
  });

  it("só compras sem tributo informado: carga sem valor (nulo ≠ zero)", () => {
    const d = computeDashboard(input({ purchases: [compraB], directTaxes: [] }));
    expect(d.consumptionLoad).toBeNull();
    expect(d.outOfPocketShare).toBe(0);
    expect(d.totals.untaxedCount).toBe(1);
  });

  it("a resposta segue o esquema", () => {
    expect(dashboardSchema.parse(computeDashboard(input()))).toBeTruthy();
  });
});

describe("percentOf", () => {
  it("arredonda para 1 casa e devolve nulo sem base", () => {
    expect(percentOf(3000, 10000)).toBe(30);
    expect(percentOf(1, 3)).toBe(33.3);
    expect(percentOf(2, 3)).toBe(66.7);
    expect(percentOf(5, 0)).toBeNull();
  });
});
