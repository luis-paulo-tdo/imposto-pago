import { sql } from "drizzle-orm";
import type { Db } from "../src/db/client.js";

/**
 * Apaga os dados de domínio. Os arquivos de teste da API compartilham um único
 * banco (rodam em série), então cada teste limpa o que vai usar.
 */
export async function resetDomain(db: Db): Promise<void> {
  await db.execute(sql`truncate table purchases, users, categories, households cascade`);
}
