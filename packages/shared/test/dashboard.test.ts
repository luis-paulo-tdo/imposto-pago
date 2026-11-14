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

describe("computeDashboard — divisões", () => {
  it("CA-004-03: por esfera — federal 12,00, estadual 1.018,00, municipal 0, sem esfera 0", () => {
    expect(computeDashboard(input()).bySphere).toEqual({
      federalCents: 1200,
      estadualCents: 101800,
      municipalCents: 0,
      embeddedNoSphereCents: 0,
    });
  });

  it("CA-004-08: compra só com o total de tributos vai para \"embutido sem esfera\"", () => {
    const soTotal = purchase({ totalCents: 2000, taxTotalCents: 400 });
    const d = computeDashboard(input({ purchases: [compraA, compraB, soTotal] }));
    expect(d.bySphere).toEqual({
      federalCents: 1200,
      estadualCents: 101800,
      municipalCents: 0,
      embeddedNoSphereCents: 400,
    });
  });

  it("CA-004-10: por pessoa — A 100/1.030; B 50/0 com 1 sem tributo; conjunto zerado", () => {
    expect(computeDashboard(input()).byPerson).toEqual([
      { payer: A, name: "Usuário A", purchasesCents: 10000, taxCents: 103000, untaxedCount: 0 },
      { payer: B, name: "Usuário B", purchasesCents: 5000, taxCents: 0, untaxedCount: 1 },
      { payer: "joint", name: "Casa (conjunto)", purchasesCents: 0, taxCents: 0, untaxedCount: 0 },
    ]);
  });

  it("CA-004-13: compra D em \"Casa (conjunto)\" fica só no conjunto; A não muda", () => {
    const compraD = purchase({ totalCents: 4000, taxTotalCents: 400, payer: "joint" });
    const rows = computeDashboard(input({ purchases: [compraA, compraB, compraD] })).byPerson;
    expect(rows.find((r) => r.payer === "joint")).toMatchObject({ purchasesCents: 4000, taxCents: 400 });
    expect(rows.find((r) => r.payer === A)).toMatchObject({ purchasesCents: 10000, taxCents: 103000 });
  });

  it("pessoa inativa aparece só se tiver lançamento no período", () => {
    const people = [
      { id: A, name: "Usuário A", active: true },
      { id: B, name: "Usuário B", active: false },
    ];
    const comB = computeDashboard(input({ people })).byPerson.map((r) => r.name);
    expect(comB).toEqual(["Usuário A", "Usuário B", "Casa (conjunto)"]);
    const semB = computeDashboard(input({ people, purchases: [compraA] })).byPerson.map((r) => r.name);
    expect(semB).toEqual(["Usuário A", "Casa (conjunto)"]);
  });

  it("CA-004-11: por categoria — Mercado 100/30; Restaurante 50 sem tributo informado", () => {
    expect(computeDashboard(input()).byCategory).toEqual([
      { categoryId: MERCADO, name: "Mercado", purchasesCents: 10000, taxCents: 3000, taxedCount: 1, untaxedCount: 0 },
      { categoryId: RESTAURANTE, name: "Restaurante", purchasesCents: 5000, taxCents: 0, taxedCount: 0, untaxedCount: 1 },
    ]);
  });

  it("CA-004-12: por tipo de tributo — IPVA 1.000; multas e juros 25 à parte", () => {
    const d = computeDashboard(input());
    expect(d.byTaxType).toEqual([{ taxType: "ipva", principalCents: 100000 }]);
    expect(d.totals.finesInterestCents).toBe(2500);
  });

  it("CA-004-06: período vazio — esferas zeradas, pessoas e conjunto com zero, sem categorias nem tipos", () => {
    const d = computeDashboard(input({ purchases: [], directTaxes: [] }));
    expect(d.bySphere).toEqual({ federalCents: 0, estadualCents: 0, municipalCents: 0, embeddedNoSphereCents: 0 });
    expect(d.byPerson.map((r) => [r.name, r.purchasesCents, r.taxCents])).toEqual([
      ["Usuário A", 0, 0],
      ["Usuário B", 0, 0],
      ["Casa (conjunto)", 0, 0],
    ]);
    expect(d.byCategory).toEqual([]);
    expect(d.byTaxType).toEqual([]);
  });
});

describe("computeDashboard — série mensal", () => {
  const esteAno = { from: "2026-01-01", to: "2026-12-31", today: "2026-11-14" };

  it("CA-004-05: este ano tem um mês por linha até o mês atual; outubro com 1.175 = 30 + 1.000 + 145", () => {
    const { monthly } = computeDashboard(input(esteAno));
    expect(monthly.map((m) => m.month)).toEqual([
      "2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06",
      "2026-07", "2026-08", "2026-09", "2026-10", "2026-11",
    ]);
    const outubro = monthly.find((m) => m.month === "2026-10")!;
    expect(outubro).toEqual({
      month: "2026-10",
      purchasesCents: 15000,
      embeddedTaxCents: 3000,
      directTaxCents: 100000,
      finesInterestCents: 2500,
      outOfPocketCents: 117500,
    });
    const restante = outubro.outOfPocketCents - outubro.embeddedTaxCents - outubro.directTaxCents;
    expect(restante).toBe(14500);
  });

  it("CA-004-05: meses sem lançamento aparecem zerados", () => {
    const { monthly } = computeDashboard(input(esteAno));
    expect(monthly.find((m) => m.month === "2026-03")).toEqual({
      month: "2026-03",
      purchasesCents: 0,
      embeddedTaxCents: 0,
      directTaxCents: 0,
      finesInterestCents: 0,
      outOfPocketCents: 0,
    });
  });

  it("regime de caixa: compra pela data da compra, tributo pela data de pagamento", () => {
    const compraSet = purchase({ purchaseDate: "2026-09-30", totalCents: 1000, taxTotalCents: 100 });
    const tributoNov = { ...tributoC, paymentDate: "2026-11-01", fineCents: 0, interestCents: 0 };
    const { monthly } = computeDashboard(
      input({ ...esteAno, purchases: [compraSet], directTaxes: [tributoNov] }),
    );
    expect(monthly.find((m) => m.month === "2026-09")).toMatchObject({ purchasesCents: 1000, embeddedTaxCents: 100 });
    expect(monthly.find((m) => m.month === "2026-11")).toMatchObject({ directTaxCents: 100000 });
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
