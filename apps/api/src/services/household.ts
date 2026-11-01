import type { Db } from "../db/client.js";
import { households } from "../db/schema.js";

/** Busca a única casa da v0.1. Mais de uma casa é erro de configuração (P8). */
export async function findHousehold(db: Pick<Db, "select">): Promise<{ id: string } | null> {
  const rows = await db.select({ id: households.id }).from(households).limit(2);
  if (rows.length > 1) {
    throw new Error("Há mais de uma casa no banco; a v0.1 suporta apenas uma.");
  }
  return rows[0] ?? null;
}
