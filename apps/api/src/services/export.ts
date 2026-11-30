import { directTaxesCsv, purchasesCsv } from "@imposto-pago/shared";
import type { Db } from "../db/client.js";
import { listDirectTaxes, type DirectTaxFilters } from "./directTaxes.js";
import { requireHousehold } from "./household.js";
import { listAllPeople } from "./people.js";
import { listPurchases, type PurchaseFilters } from "./purchases.js";

async function peopleNames(db: Db): Promise<Map<string, string>> {
  const people = await listAllPeople(db, await requireHousehold(db));
  return new Map(people.map((p) => [p.id, p.name]));
}

/** CSV das compras com os mesmos filtros e a mesma ordem da lista (spec 005, R3, R4). */
export async function exportPurchasesCsv(db: Db, filters: PurchaseFilters): Promise<string> {
  const [list, names] = await Promise.all([listPurchases(db, filters), peopleNames(db)]);
  return purchasesCsv(list.items, names);
}

/** CSV dos tributos diretos com os mesmos filtros e a mesma ordem da lista (spec 005, R3, R4). */
export async function exportDirectTaxesCsv(db: Db, filters: DirectTaxFilters): Promise<string> {
  const [list, names] = await Promise.all([listDirectTaxes(db, filters), peopleNames(db)]);
  return directTaxesCsv(list.items, names);
}
