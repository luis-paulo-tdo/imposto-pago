import { z } from "zod";
import type { Payer } from "./payer.js";
import type { DirectTaxType, TaxSphere } from "./directTaxes.js";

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

export const dashboardSchema = z.object({
  from: z.string(),
  to: z.string(),
  totals: dashboardTotalsSchema,
  /** Embutidos ÷ total das compras com tributo informado (R2), com 1 casa; `null` sem base. */
  consumptionLoad: z.number().nullable(),
  /** Total de impostos ÷ tudo o que saiu do bolso (R8), com 1 casa; `null` sem base. */
  outOfPocketShare: z.number().nullable(),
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

/** Todos os números do painel para um período (e pessoa, já filtrados na entrada). */
export function computeDashboard(input: DashboardInput): Dashboard {
  const { totals, taxedPurchasesCents } = computeTotals(input);
  return {
    from: input.from,
    to: input.to,
    totals,
    consumptionLoad: percentOf(totals.embeddedTaxCents, taxedPurchasesCents),
    outOfPocketShare: percentOf(totals.totalTaxCents, totals.outOfPocketCents),
  };
}
