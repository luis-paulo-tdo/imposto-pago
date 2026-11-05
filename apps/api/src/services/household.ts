import type { Db } from "../db/client.js";
import { DomainError } from "./errors.js";
import { households } from "../db/schema.js";

/** Busca a única casa da v0.1. Mais de uma casa é erro de configuração (P8). */
export async function findHousehold(db: Pick<Db, "select">): Promise<{ id: string } | null> {
  const rows = await db.select({ id: households.id }).from(households).limit(2);
  if (rows.length > 1) {
    throw new Error("Há mais de uma casa no banco; a v0.1 suporta apenas uma.");
  }
  return rows[0] ?? null;
}

/** Id da casa única; sem casa cadastrada (seed não rodou) → 409 `household_missing`. */
export async function requireHousehold(db: Pick<Db, "select">): Promise<string> {
  const house = await findHousehold(db);
  if (!house) {
    throw new DomainError(409, { error: "household_missing" });
  }
  return house.id;
}
