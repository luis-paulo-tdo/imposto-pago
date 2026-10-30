import { smallint, pgTable, timestamp } from "drizzle-orm/pg-core";

/**
 * Tabela técnica da fundação (spec 000, R3): prova de que o pipeline de migração
 * rodou. Não é tabela de domínio — as tabelas de negócio chegam a partir da spec 001.
 * Mantém sempre uma única linha (id = 1).
 */
export const schemaHealth = pgTable("schema_health", {
  id: smallint("id").primaryKey().default(1),
  appliedAt: timestamp("applied_at", { withTimezone: true }).notNull().defaultNow(),
});
