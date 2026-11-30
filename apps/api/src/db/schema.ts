import { sql } from "drizzle-orm";
import {
  DIRECT_TAX_TYPES,
  DOCUMENT_TYPES,
  PAYMENT_DOCUMENTS,
  TAX_SOURCES,
  TAX_SPHERES,
} from "@imposto-pago/shared";
import {
  boolean,
  char,
  check,
  date,
  index,
  integer,
  pgEnum,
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

/**
 * Categorias de compra (seed na spec 001; gestão na spec 005). Apagar é lógico (`deleted_at`, P7)
 * e só vale para categoria sem compras não excluídas; o nome é único só entre as não apagadas.
 */
export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id),
    name: text("name").notNull(),
    ...timestamps,
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("categories_household_name_unique")
      .on(t.householdId, sql`lower(${t.name})`)
      .where(sql`${t.deletedAt} is null`),
  ],
);

/** Enums de compras (spec 002) — mesmos valores do `packages/shared`. */
export const documentType = pgEnum("document_type", DOCUMENT_TYPES);
export const taxSource = pgEnum("tax_source", TAX_SOURCES);

/**
 * Compras (spec 002). Dinheiro em centavos inteiros; tributo nulo = "não informado" (P5).
 * "Quem pagou" = pessoa OU "Casa (conjunto)" (D-21). Exclusão lógica por `deleted_at` (P7).
 */
export const purchases = pgTable(
  "purchases",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id),
    paidByUserId: uuid("paid_by_user_id").references(() => users.id),
    paidByJoint: boolean("paid_by_joint").notNull().default(false),
    createdByUserId: uuid("created_by_user_id")
      .notNull()
      .references(() => users.id),
    purchaseDate: date("purchase_date", { mode: "string" }).notNull(),
    merchantName: text("merchant_name").notNull(),
    merchantCnpj: char("merchant_cnpj", { length: 14 }),
    documentType: documentType("document_type").notNull(),
    accessKey: char("access_key", { length: 44 }),
    totalCents: integer("total_cents").notNull(),
    taxTotalCents: integer("tax_total_cents"),
    taxFederalCents: integer("tax_federal_cents"),
    taxStateCents: integer("tax_state_cents"),
    taxMunicipalCents: integer("tax_municipal_cents"),
    taxSource: taxSource("tax_source").notNull(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id),
    notes: text("notes"),
    ...timestamps,
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    check(
      "purchases_paid_by_check",
      sql`(${t.paidByJoint} and ${t.paidByUserId} is null) or (not ${t.paidByJoint} and ${t.paidByUserId} is not null)`,
    ),
    check("purchases_total_positive", sql`${t.totalCents} > 0`),
    check(
      "purchases_tax_within_total",
      sql`${t.taxTotalCents} is null or (${t.taxTotalCents} >= 0 and ${t.taxTotalCents} <= ${t.totalCents})`,
    ),
    check(
      "purchases_spheres_non_negative",
      sql`coalesce(${t.taxFederalCents}, 0) >= 0 and coalesce(${t.taxStateCents}, 0) >= 0 and coalesce(${t.taxMunicipalCents}, 0) >= 0`,
    ),
    check(
      "purchases_untaxed_source",
      sql`${t.taxTotalCents} is not null or ${t.taxSource} = 'desconhecido'`,
    ),
    check("purchases_merchant_not_blank", sql`btrim(${t.merchantName}) <> ''`),
    check(
      "purchases_cnpj_format",
      sql`${t.merchantCnpj} is null or ${t.merchantCnpj} ~ '^[0-9A-Z]{12}[0-9]{2}$'`,
    ),
    check(
      "purchases_access_key_format",
      sql`${t.accessKey} is null or ${t.accessKey} ~ '^[0-9]{6}[0-9A-Z]{12}[0-9]{26}$'`,
    ),
    index("purchases_household_date_idx")
      .on(t.householdId, t.purchaseDate)
      .where(sql`${t.deletedAt} is null`),
    uniqueIndex("purchases_household_access_key_unique")
      .on(t.householdId, t.accessKey)
      .where(sql`${t.accessKey} is not null and ${t.deletedAt} is null`),
  ],
);

/** Enums de tributos diretos (spec 003) — mesmos valores do `packages/shared`. */
export const directTaxType = pgEnum("direct_tax_type", DIRECT_TAX_TYPES);
export const taxSphere = pgEnum("tax_sphere", TAX_SPHERES);
export const paymentDocument = pgEnum("payment_document", PAYMENT_DOCUMENTS);

/**
 * Tributos diretos (spec 003): guias pagas e retenções. Total = principal + multa + juros,
 * calculado pelo próprio banco (coluna gerada — R3). Relatórios pela data de pagamento (R4);
 * a competência é informativa e fica sempre no dia 1 do mês. Exclusão lógica (P7).
 */
export const directTaxes = pgTable(
  "direct_taxes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id),
    paidByUserId: uuid("paid_by_user_id").references(() => users.id),
    paidByJoint: boolean("paid_by_joint").notNull().default(false),
    createdByUserId: uuid("created_by_user_id")
      .notNull()
      .references(() => users.id),
    taxType: directTaxType("tax_type").notNull(),
    sphere: taxSphere("sphere").notNull(),
    paymentDocument: paymentDocument("payment_document").notNull(),
    revenueCode: text("revenue_code"),
    referencePeriod: date("reference_period", { mode: "string" }),
    paymentDate: date("payment_date", { mode: "string" }).notNull(),
    principalCents: integer("principal_cents").notNull(),
    fineCents: integer("fine_cents").notNull().default(0),
    interestCents: integer("interest_cents").notNull().default(0),
    totalCents: integer("total_cents")
      .notNull()
      .generatedAlwaysAs(sql`principal_cents + fine_cents + interest_cents`),
    description: text("description"),
    notes: text("notes"),
    ...timestamps,
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    check(
      "direct_taxes_paid_by_check",
      sql`(${t.paidByJoint} and ${t.paidByUserId} is null) or (not ${t.paidByJoint} and ${t.paidByUserId} is not null)`,
    ),
    check("direct_taxes_principal_positive", sql`${t.principalCents} > 0`),
    check("direct_taxes_fine_non_negative", sql`${t.fineCents} >= 0`),
    check("direct_taxes_interest_non_negative", sql`${t.interestCents} >= 0`),
    check(
      "direct_taxes_reference_period_first_day",
      sql`${t.referencePeriod} is null or extract(day from ${t.referencePeriod}) = 1`,
    ),
    index("direct_taxes_household_payment_date_idx")
      .on(t.householdId, t.paymentDate)
      .where(sql`${t.deletedAt} is null`),
  ],
);
