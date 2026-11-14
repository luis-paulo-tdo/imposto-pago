import { computeDashboard, todayInSaoPaulo, type Dashboard } from "@imposto-pago/shared";
import { eq } from "drizzle-orm";
import type { Db } from "../db/client.js";
import { users } from "../db/schema.js";
import { listDirectTaxes } from "./directTaxes.js";
import { requireHousehold } from "./household.js";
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
    // Todas as pessoas, inclusive inativas: a divisão por pessoa não perde o nome (CA-004-10).
    db
      .select({ id: users.id, name: users.name, active: users.active })
      .from(users)
      .where(eq(users.householdId, householdId)),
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
