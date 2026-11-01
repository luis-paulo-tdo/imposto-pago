import { DEFAULT_CATEGORIES, validatePersonNames } from "@imposto-pago/shared";
import { asc, eq } from "drizzle-orm";
import type { Db } from "./client.js";
import { findHousehold } from "../services/household.js";
import { categories, households, users } from "./schema.js";

export const DEFAULT_HOUSEHOLD_NAME = "Casa";

/** Erro de entrada do usuário no seed (mensagem em pt-BR, pronta para a tela). */
export class SeedInputError extends Error {
  override name = "SeedInputError";
}

export interface SeedSummary {
  householdCreated: boolean;
  /** Pessoas criadas nesta execução. */
  peopleCreated: string[];
  /** Pessoas que já existiam (nada é criado nem renomeado). */
  peopleExisting: string[];
  categoriesCreated: number;
  categoriesExisting: number;
}

/** Diz se o seed ainda precisa dos nomes das pessoas (casa inexistente ou sem pessoas). */
export async function seedNeedsPeople(db: Db): Promise<boolean> {
  const house = await findHousehold(db);
  if (!house) {
    return true;
  }
  const rows = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.householdId, house.id))
    .limit(1);
  return rows.length === 0;
}

/**
 * Configuração inicial (spec 001, CA-001-04): garante a casa, as duas pessoas e as
 * categorias padrão. Pode rodar de novo: não duplica nada e não renomeia pessoas.
 * Tudo numa transação — se algo falhar, nada é gravado.
 */
export async function seed(db: Db, names?: readonly string[]): Promise<SeedSummary> {
  return db.transaction(async (tx) => {
    const found = await findHousehold(tx);
    const householdCreated = !found;
    const house =
      found ??
      (
        await tx
          .insert(households)
          .values({ name: DEFAULT_HOUSEHOLD_NAME })
          .returning({ id: households.id })
      )[0];
    if (!house) {
      throw new Error("Não foi possível criar a casa.");
    }
    const householdId = house.id;

    const existing = await tx
      .select({ name: users.name })
      .from(users)
      .where(eq(users.householdId, householdId))
      .orderBy(asc(users.name));

    let peopleCreated: string[] = [];
    if (existing.length === 0) {
      if (!names) {
        throw new SeedInputError("Informe os nomes das duas pessoas da casa.");
      }
      const result = validatePersonNames(names);
      if (!result.ok) {
        throw new SeedInputError(result.error);
      }
      await tx.insert(users).values(result.value.map((name) => ({ householdId, name })));
      peopleCreated = result.value;
    }

    const inserted = await tx
      .insert(categories)
      .values(DEFAULT_CATEGORIES.map((name) => ({ householdId, name })))
      .onConflictDoNothing()
      .returning({ id: categories.id });

    return {
      householdCreated,
      peopleCreated,
      peopleExisting: existing.map((p) => p.name),
      categoriesCreated: inserted.length,
      categoriesExisting: DEFAULT_CATEGORIES.length - inserted.length,
    };
  });
}
