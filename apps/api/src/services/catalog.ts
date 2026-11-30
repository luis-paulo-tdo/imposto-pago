import { and, desc, eq, isNull, max } from "drizzle-orm";
import type { Db } from "../db/client.js";
import { categories, purchases } from "../db/schema.js";
import { findHousehold } from "./household.js";

const byName = new Intl.Collator("pt-BR", { sensitivity: "base" });

export const MERCHANT_SUGGESTIONS_LIMIT = 200;

/** Categorias não apagadas da casa, em ordem alfabética (formulário e filtro de compra). */
export async function listActiveCategories(db: Db): Promise<{ id: string; name: string }[]> {
  const house = await findHousehold(db);
  if (!house) {
    return [];
  }
  const rows = await db
    .select({ id: categories.id, name: categories.name })
    .from(categories)
    .where(and(eq(categories.householdId, house.id), isNull(categories.deletedAt)));
  return rows.sort((a, b) => byName.compare(a.name, b.name));
}

/** Estabelecimentos já usados em compras ativas, mais recentes primeiro (autocompletar — R8). */
export async function listMerchantNames(db: Db): Promise<string[]> {
  const house = await findHousehold(db);
  if (!house) {
    return [];
  }
  const rows = await db
    .select({ name: purchases.merchantName })
    .from(purchases)
    .where(and(eq(purchases.householdId, house.id), isNull(purchases.deletedAt)))
    .groupBy(purchases.merchantName)
    .orderBy(desc(max(purchases.purchaseDate)), desc(max(purchases.createdAt)))
    .limit(MERCHANT_SUGGESTIONS_LIMIT);
  return rows.map((r) => r.name);
}
