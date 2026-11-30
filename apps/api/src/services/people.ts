import type { Person } from "@imposto-pago/shared";
import { and, eq } from "drizzle-orm";
import type { Db } from "../db/client.js";
import { users } from "../db/schema.js";
import { findHousehold } from "./household.js";

const byName = new Intl.Collator("pt-BR", { sensitivity: "base" });

/** Pessoas ativas da casa, em ordem alfabética (pt-BR). Sem casa cadastrada → lista vazia. */
export async function listActivePeople(db: Db): Promise<Person[]> {
  const house = await findHousehold(db);
  if (!house) {
    return [];
  }
  const rows = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(and(eq(users.householdId, house.id), eq(users.active, true)));
  return rows.sort((a, b) => byName.compare(a.name, b.name));
}

/**
 * Todas as pessoas da casa, inclusive inativas: o painel e o CSV não perdem o nome de quem
 * pagou um lançamento antigo (CA-004-10, spec 005).
 */
export async function listAllPeople(
  db: Db,
  householdId: string,
): Promise<{ id: string; name: string; active: boolean }[]> {
  return db
    .select({ id: users.id, name: users.name, active: users.active })
    .from(users)
    .where(eq(users.householdId, householdId));
}
