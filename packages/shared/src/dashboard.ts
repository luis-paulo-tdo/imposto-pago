import { z } from "zod";
import { monthsInRange } from "./dates.js";
import { JOINT_PAYER, JOINT_PAYER_LABEL, payerSchema, type Payer } from "./payer.js";
import { DIRECT_TAX_TYPES, type DirectTaxType, type TaxSphere } from "./directTaxes.js";

/**
 * Cálculos do painel (spec 004; fórmulas em `docs/modelo-de-dados.md`, "Cálculos do painel").
 * Tudo em centavos inteiros (P5); só os percentuais exibidos são números com casa decimal.
 * A API e o simulador do e2e chamam esta mesma função — o número da tela é sempre o daqui.
 */

/** Campos de uma compra que o painel usa (o DTO `Purchase` serve). */
export interface DashboardPurchase {
  purchaseDate: string;
  totalCents: number;
  /** Nulo = não informado (P5): nunca conta como zero. */
  taxTotalCents: number | null;
  taxFederalCents: number | null;
  taxStateCents: number | null;
  taxMunicipalCents: number | null;
  categoryId: string;
  categoryName: string;
  payer: Payer;
}

/** Campos de um tributo direto que o painel usa (o DTO `DirectTax` serve). */
export interface DashboardDirectTax {
  paymentDate: string;
  taxType: DirectTaxType;
  sphere: TaxSphere;
  principalCents: number;
  fineCents: number;
  interestCents: number;
  payer: Payer;
}

export interface DashboardInput {
  /** Compras não excluídas do período (e da pessoa, se houver filtro), pela data da compra. */
  purchases: readonly DashboardPurchase[];
  /** Tributos diretos não excluídos do período, pela data de pagamento. */
  directTaxes: readonly DashboardDirectTax[];
  /** Pessoas da casa (inclusive inativas), para dar nome à divisão por pessoa. */
  people: readonly { id: string; name: string; active: boolean }[];
  from: string;
  to: string;
  /** Hoje em São Paulo ("aaaa-mm-dd"): o gráfico não passa do mês atual. */
  today: string;
}

const cents = z.number().int();

export const dashboardTotalsSchema = z.object({
  /** Gasto em compras (todas, inclusive sem tributo informado). */
  purchasesCents: cents,
  /** Impostos embutidos informados nas compras. */
  embeddedTaxCents: cents,
  /** Impostos diretos: só o principal (R3). */
  directTaxCents: cents,
  /** Multas e juros dos tributos diretos — à parte, fora do total de impostos (R3). */
  finesInterestCents: cents,
  /** Embutidos + diretos (sem multas e juros). */
  totalTaxCents: cents,
  /** Tudo o que saiu do bolso: compras + principal + multas e juros (R8). */
  outOfPocketCents: cents,
  /** Compras com tributo não informado. */
  untaxedCount: cents,
});

export type DashboardTotals = z.infer<typeof dashboardTotalsSchema>;

export const dashboardSphereSchema = z.object({
  /** Esferas informadas nas compras + principal dos tributos diretos da esfera. */
  federalCents: cents,
  estadualCents: cents,
  municipalCents: cents,
  /** Tributo de compras sem nenhuma esfera informada (CA-004-08). */
  embeddedNoSphereCents: cents,
});

export const dashboardPersonSchema = z.object({
  payer: payerSchema,
  name: z.string(),
  purchasesCents: cents,
  /** Embutidos informados + principal dos tributos diretos. */
  taxCents: cents,
  untaxedCount: cents,
});

export const dashboardCategorySchema = z.object({
  categoryId: z.string(),
  name: z.string(),
  purchasesCents: cents,
  /** Soma só dos tributos informados. */
  taxCents: cents,
  taxedCount: cents,
  untaxedCount: cents,
});

export const dashboardTaxTypeSchema = z.object({
  taxType: z.enum(DIRECT_TAX_TYPES),
  /** Só o principal; multas e juros ficam em `totals.finesInterestCents` (R3). */
  principalCents: cents,
});

export const dashboardMonthSchema = z.object({
  /** "aaaa-mm". */
  month: z.string(),
  purchasesCents: cents,
  embeddedTaxCents: cents,
  directTaxCents: cents,
  finesInterestCents: cents,
  /** Altura da coluna do gráfico: compras + principal + multas e juros (P-1 do plano). */
  outOfPocketCents: cents,
});

export type DashboardMonth = z.infer<typeof dashboardMonthSchema>;
export type DashboardSphere = z.infer<typeof dashboardSphereSchema>;
export type DashboardPerson = z.infer<typeof dashboardPersonSchema>;
export type DashboardCategory = z.infer<typeof dashboardCategorySchema>;
export type DashboardTaxType = z.infer<typeof dashboardTaxTypeSchema>;

export const dashboardSchema = z.object({
  from: z.string(),
  to: z.string(),
  totals: dashboardTotalsSchema,
  /** Embutidos ÷ total das compras com tributo informado (R2), com 1 casa; `null` sem base. */
  consumptionLoad: z.number().nullable(),
  /** Total de impostos ÷ tudo o que saiu do bolso (R8), com 1 casa; `null` sem base. */
  outOfPocketShare: z.number().nullable(),
  bySphere: dashboardSphereSchema,
  /** Pessoas ativas sempre, inativas só com lançamento no período, e "Casa (conjunto)" por último. */
  byPerson: z.array(dashboardPersonSchema),
  /** Só compras (tributos diretos não têm categoria — R9), do maior gasto para o menor. */
  byCategory: z.array(dashboardCategorySchema),
  /** Só tributos diretos (R9), do maior principal para o menor. */
  byTaxType: z.array(dashboardTaxTypeSchema),
  /** Uma linha por mês do período, até o mês atual (CA-004-05). */
  monthly: z.array(dashboardMonthSchema),
});

export type Dashboard = z.infer<typeof dashboardSchema>;

/** Percentual com 1 casa sobre centavos inteiros (30 de 100 → 30); `null` se a base é zero. */
export function percentOf(part: number, base: number): number | null {
  return base === 0 ? null : Math.round((part * 1000) / base) / 10;
}

function computeTotals(input: DashboardInput): { totals: DashboardTotals; taxedPurchasesCents: number } {
  let purchasesCents = 0;
  let embeddedTaxCents = 0;
  let taxedPurchasesCents = 0;
  let untaxedCount = 0;
  for (const p of input.purchases) {
    purchasesCents += p.totalCents;
    if (p.taxTotalCents === null) {
      untaxedCount++;
    } else {
      embeddedTaxCents += p.taxTotalCents;
      taxedPurchasesCents += p.totalCents;
    }
  }
  let directTaxCents = 0;
  let finesInterestCents = 0;
  for (const t of input.directTaxes) {
    directTaxCents += t.principalCents;
    finesInterestCents += t.fineCents + t.interestCents;
  }
  return {
    totals: {
      purchasesCents,
      embeddedTaxCents,
      directTaxCents,
      finesInterestCents,
      totalTaxCents: embeddedTaxCents + directTaxCents,
      outOfPocketCents: purchasesCents + directTaxCents + finesInterestCents,
      untaxedCount,
    },
    taxedPurchasesCents,
  };
}

function computeBySphere(input: DashboardInput): DashboardSphere {
  const bySphere: Record<TaxSphere, number> = { federal: 0, estadual: 0, municipal: 0 };
  let embeddedNoSphereCents = 0;
  for (const p of input.purchases) {
    if (p.taxTotalCents === null) {
      continue;
    }
    const spheres = [p.taxFederalCents, p.taxStateCents, p.taxMunicipalCents];
    if (spheres.every((v) => v === null)) {
      embeddedNoSphereCents += p.taxTotalCents;
      continue;
    }
    bySphere.federal += p.taxFederalCents ?? 0;
    bySphere.estadual += p.taxStateCents ?? 0;
    bySphere.municipal += p.taxMunicipalCents ?? 0;
  }
  for (const t of input.directTaxes) {
    bySphere[t.sphere] += t.principalCents;
  }
  return {
    federalCents: bySphere.federal,
    estadualCents: bySphere.estadual,
    municipalCents: bySphere.municipal,
    embeddedNoSphereCents,
  };
}

const byName = new Intl.Collator("pt-BR", { sensitivity: "base" });

function computeByPerson(input: DashboardInput): DashboardPerson[] {
  const rows = new Map<Payer, DashboardPerson>();
  const row = (payer: Payer, name: string) => {
    let r = rows.get(payer);
    if (!r) {
      r = { payer, name, purchasesCents: 0, taxCents: 0, untaxedCount: 0 };
      rows.set(payer, r);
    }
    return r;
  };
  const nameOf = (payer: Payer) =>
    payer === JOINT_PAYER
      ? JOINT_PAYER_LABEL
      : (input.people.find((p) => p.id === payer)?.name ?? "Pessoa removida");
  for (const p of input.purchases) {
    const r = row(p.payer, nameOf(p.payer));
    r.purchasesCents += p.totalCents;
    if (p.taxTotalCents === null) {
      r.untaxedCount++;
    } else {
      r.taxCents += p.taxTotalCents;
    }
  }
  for (const t of input.directTaxes) {
    row(t.payer, nameOf(t.payer)).taxCents += t.principalCents;
  }
  for (const person of input.people) {
    if (person.active) {
      row(person.id, person.name);
    }
  }
  const joint = row(JOINT_PAYER, JOINT_PAYER_LABEL);
  const people = [...rows.values()]
    .filter((r) => r.payer !== JOINT_PAYER)
    .sort((a, b) => byName.compare(a.name, b.name));
  return [...people, joint];
}

function computeByCategory(input: DashboardInput): DashboardCategory[] {
  const rows = new Map<string, DashboardCategory>();
  for (const p of input.purchases) {
    let r = rows.get(p.categoryId);
    if (!r) {
      r = {
        categoryId: p.categoryId,
        name: p.categoryName,
        purchasesCents: 0,
        taxCents: 0,
        taxedCount: 0,
        untaxedCount: 0,
      };
      rows.set(p.categoryId, r);
    }
    r.purchasesCents += p.totalCents;
    if (p.taxTotalCents === null) {
      r.untaxedCount++;
    } else {
      r.taxCents += p.taxTotalCents;
      r.taxedCount++;
    }
  }
  return [...rows.values()].sort(
    (a, b) => b.purchasesCents - a.purchasesCents || byName.compare(a.name, b.name),
  );
}

function computeByTaxType(input: DashboardInput): DashboardTaxType[] {
  const rows = new Map<DirectTaxType, DashboardTaxType>();
  for (const t of input.directTaxes) {
    const r = rows.get(t.taxType) ?? { taxType: t.taxType, principalCents: 0 };
    r.principalCents += t.principalCents;
    rows.set(t.taxType, r);
  }
  return [...rows.values()].sort(
    (a, b) =>
      b.principalCents - a.principalCents ||
      DIRECT_TAX_TYPES.indexOf(a.taxType) - DIRECT_TAX_TYPES.indexOf(b.taxType),
  );
}

/** Série mensal em regime de caixa: compra pela data da compra, tributo pela data de pagamento. */
function computeMonthly(input: DashboardInput): DashboardMonth[] {
  const rows = new Map<string, DashboardMonth>(
    monthsInRange(input.from, input.to, input.today).map((month) => [
      month,
      {
        month,
        purchasesCents: 0,
        embeddedTaxCents: 0,
        directTaxCents: 0,
        finesInterestCents: 0,
        outOfPocketCents: 0,
      },
    ]),
  );
  for (const p of input.purchases) {
    const r = rows.get(p.purchaseDate.slice(0, 7));
    if (r) {
      r.purchasesCents += p.totalCents;
      r.embeddedTaxCents += p.taxTotalCents ?? 0;
      r.outOfPocketCents += p.totalCents;
    }
  }
  for (const t of input.directTaxes) {
    const r = rows.get(t.paymentDate.slice(0, 7));
    if (r) {
      r.directTaxCents += t.principalCents;
      r.finesInterestCents += t.fineCents + t.interestCents;
      r.outOfPocketCents += t.principalCents + t.fineCents + t.interestCents;
    }
  }
  return [...rows.values()];
}

/** Todos os números do painel para um período (e pessoa, já filtrados na entrada). */
export function computeDashboard(input: DashboardInput): Dashboard {
  const { totals, taxedPurchasesCents } = computeTotals(input);
  return {
    from: input.from,
    to: input.to,
    totals,
    consumptionLoad: percentOf(totals.embeddedTaxCents, taxedPurchasesCents),
    outOfPocketShare: percentOf(totals.totalTaxCents, totals.outOfPocketCents),
    bySphere: computeBySphere(input),
    byPerson: computeByPerson(input),
    byCategory: computeByCategory(input),
    byTaxType: computeByTaxType(input),
    monthly: computeMonthly(input),
  };
}
