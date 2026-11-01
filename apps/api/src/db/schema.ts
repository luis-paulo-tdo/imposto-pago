import { sql } from "drizzle-orm";
import {
  boolean,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Tabela técnica da fundação (spec 000, R3): prova de que o pipeline de migração
 * rodou. Não é tabela de domínio. Mantém sempre uma única linha (id = 1).
 */
export const schemaHealth = pgTable("schema_health", {
  id: smallint("id").primaryKey().default(1),
  appliedAt: timestamp("applied_at", { withTimezone: true }).notNull().defaultNow(),
});

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

/** A casa. Na v0.1 existe uma só (spec 001); `household_id` prepara o futuro multi-família (P8). */
export const households = pgTable("households", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  ...timestamps,
});

/** Pessoas da casa (spec 001). Sem e-mail nem senha na v0.1 (D-04). */
export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id),
    name: text("name").notNull(),
    active: boolean("active").notNull().default(true),
    ...timestamps,
  },
  (t) => [uniqueIndex("users_household_name_unique").on(t.householdId, sql`lower(${t.name})`)],
);

/** Categorias de compra (seed na spec 001; gestão na spec 005). */
export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id),
    name: text("name").notNull(),
    archived: boolean("archived").notNull().default(false),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("categories_household_name_unique").on(t.householdId, sql`lower(${t.name})`),
  ],
);
