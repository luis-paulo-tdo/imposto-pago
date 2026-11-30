import { computeDashboard, todayInSaoPaulo, type Dashboard } from "@imposto-pago/shared";
import type { Db } from "../db/client.js";
import { listDirectTaxes } from "./directTaxes.js";
import { requireHousehold } from "./household.js";
import { listAllPeople } from "./people.js";
import { listPurchases } from "./purchases.js";

export interface DashboardFilters {
  /** Período (regime de caixa): compra pela data da compra, tributo pela data de pagamento. */
  from: string;
  to: string;
  /** uuid da pessoa ou "joint" ("Casa (conjunto)"); vale para todos os números (R5). */
  person?: string;
}

/**
 * Painel do período (spec 004). Reaproveita as listas (que já filtram período, pessoa e
 * excluídos — CA-004-07) e entrega os cálculos ao shared (`computeDashboard`).
 */
export async function getDashboard(db: Db, filters: DashboardFilters): Promise<Dashboard> {
  const householdId = await requireHousehold(db);
  const [purchases, directTaxes, people] = await Promise.all([
    listPurchases(db, filters),
    listDirectTaxes(db, filters),
    listAllPeople(db, householdId),
  ]);
  return computeDashboard({
    purchases: purchases.items,
    directTaxes: directTaxes.items,
    people,
    from: filters.from,
    to: filters.to,
    today: todayInSaoPaulo(),
  });
}
