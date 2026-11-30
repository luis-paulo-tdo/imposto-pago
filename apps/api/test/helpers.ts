import { eq, sql } from "drizzle-orm";
import type { Db } from "../src/db/client.js";
import { categories, users } from "../src/db/schema.js";
import { seed } from "../src/db/seed.js";

/**
 * Apaga os dados de domínio. Os arquivos de teste da API compartilham um único
 * banco (rodam em série), então cada teste limpa o que vai usar.
 */
export async function resetDomain(db: Db): Promise<void> {
  await db.execute(sql`truncate table direct_taxes, purchases, users, categories, households cascade`);
}

export interface TestHousehold {
  personA: string;
  personB: string;
  categories: Record<string, string>;
}

/** Banco limpo + seed com "Usuário A" e "Usuário B"; devolve os ids usados nos testes. */
export async function resetWithHousehold(db: Db): Promise<TestHousehold> {
  await resetDomain(db);
  await seed(db, ["Usuário A", "Usuário B"]);
  const people = await db.select({ id: users.id, name: users.name }).from(users);
  const cats = await db.select({ id: categories.id, name: categories.name }).from(categories);
  const byName = (name: string) => people.find((p) => p.name === name)!.id;
  return {
    personA: byName("Usuário A"),
    personB: byName("Usuário B"),
    categories: Object.fromEntries(cats.map((c) => [c.name, c.id])),
  };
}

/** Apaga (logicamente) uma categoria direto no banco, sem as regras da API. */
export async function deleteCategory(db: Db, id: string): Promise<void> {
  await db.update(categories).set({ deletedAt: new Date() }).where(eq(categories.id, id));
}

/** Chave de acesso numérica válida (exemplo do manual da NF-e). */
export const VALID_ACCESS_KEY = "52060433009911002506550120000007800267301615";
