import {
  JOINT_PAYER,
  summarizePurchases,
  validatePurchaseInput,
  type FieldErrors,
  type Purchase,
  type PurchaseInput,
  type PurchaseList,
} from "@imposto-pago/shared";
import { and, desc, eq, gte, ilike, isNull, lte, ne, or, type SQL } from "drizzle-orm";
import type { Db } from "../db/client.js";
import { categories, purchases, users } from "../db/schema.js";
import { findHousehold } from "./household.js";

/** Erro de negócio com o status e o corpo que a rota devolve. */
export class PurchaseError extends Error {
  constructor(
    readonly status: number,
    readonly body: Record<string, unknown>,
  ) {
    super(String(body.error));
  }

  static validation(fields: FieldErrors): PurchaseError {
    return new PurchaseError(400, { error: "validation", fields });
  }
}

export const NOT_FOUND = new PurchaseError(404, { error: "not_found" });

type Row = typeof purchases.$inferSelect;

const selection = {
  purchase: purchases,
  categoryName: categories.name,
};

function toDto(row: Row, categoryName: string): Purchase {
  return {
    id: row.id,
    purchaseDate: row.purchaseDate,
    merchantName: row.merchantName,
    merchantCnpj: row.merchantCnpj,
    documentType: row.documentType,
    accessKey: row.accessKey,
    totalCents: row.totalCents,
    taxTotalCents: row.taxTotalCents,
    taxFederalCents: row.taxFederalCents,
    taxStateCents: row.taxStateCents,
    taxMunicipalCents: row.taxMunicipalCents,
    taxSource: row.taxSource,
    categoryId: row.categoryId,
    categoryName,
    payer: row.paidByJoint ? JOINT_PAYER : row.paidByUserId!,
    createdByUserId: row.createdByUserId,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function requireHousehold(db: Db): Promise<string> {
  const house = await findHousehold(db);
  if (!house) {
    throw new PurchaseError(409, { error: "household_missing" });
  }
  return house.id;
}

/** Compra ativa (não excluída) da casa, ou `null`. */
export async function getPurchase(db: Db, id: string): Promise<Purchase | null> {
  const householdId = await requireHousehold(db);
  const [row] = await db
    .select(selection)
    .from(purchases)
    .innerJoin(categories, eq(categories.id, purchases.categoryId))
    .where(
      and(eq(purchases.id, id), eq(purchases.householdId, householdId), isNull(purchases.deletedAt)),
    )
    .limit(1);
  return row ? toDto(row.purchase, row.categoryName) : null;
}

/**
 * Valida o corpo e as referências (categoria e pessoa da casa) e confere a chave duplicada.
 * `currentId` = compra sendo editada (a própria chave não conta como duplicada).
 */
export async function preparePurchase(
  db: Db,
  householdId: string,
  body: unknown,
  currentId: string | null,
  current: { categoryId: string; payer: string } | null = null,
): Promise<PurchaseInput> {
  const result = validatePurchaseInput(body);
  if (!result.ok) {
    throw PurchaseError.validation(result.fields);
  }
  const input = result.value;
  const fields: FieldErrors = {};

  // Categoria arquivada só continua valendo para a compra que já a usava.
  const [category] = await db
    .select({ archived: categories.archived })
    .from(categories)
    .where(and(eq(categories.id, input.categoryId), eq(categories.householdId, householdId)));
  if (!category || (category.archived && current?.categoryId !== input.categoryId)) {
    fields.categoryId = "Escolha a categoria.";
  }

  if (input.payer !== JOINT_PAYER) {
    const [person] = await db
      .select({ active: users.active })
      .from(users)
      .where(and(eq(users.id, input.payer), eq(users.householdId, householdId)));
    if (!person || (!person.active && current?.payer !== input.payer)) {
      fields.payer = "Escolha quem pagou.";
    }
  }

  if (Object.keys(fields).length > 0) {
    throw PurchaseError.validation(fields);
  }

  if (input.accessKey !== null) {
    const existingId = await findActiveByAccessKey(db, householdId, input.accessKey, currentId);
    if (existingId) {
      throw new PurchaseError(409, { error: "duplicate_access_key", existingId });
    }
  }
  return input;
}

async function findActiveByAccessKey(
  db: Db,
  householdId: string,
  accessKey: string,
  exceptId: string | null,
): Promise<string | null> {
  const conditions = [
    eq(purchases.householdId, householdId),
    eq(purchases.accessKey, accessKey),
    isNull(purchases.deletedAt),
  ];
  if (exceptId) {
    conditions.push(ne(purchases.id, exceptId));
  }
  const [row] = await db
    .select({ id: purchases.id })
    .from(purchases)
    .where(and(...conditions))
    .limit(1);
  return row?.id ?? null;
}

/** Colunas a gravar a partir da entrada já validada. */
export function toColumns(input: PurchaseInput) {
  const joint = input.payer === JOINT_PAYER;
  return {
    paidByUserId: joint ? null : input.payer,
    paidByJoint: joint,
    purchaseDate: input.purchaseDate,
    merchantName: input.merchantName,
    merchantCnpj: input.merchantCnpj,
    documentType: input.documentType,
    accessKey: input.accessKey,
    totalCents: input.totalCents,
    taxTotalCents: input.taxTotalCents,
    taxFederalCents: input.taxFederalCents,
    taxStateCents: input.taxStateCents,
    taxMunicipalCents: input.taxMunicipalCents,
    taxSource: input.taxSource,
    categoryId: input.categoryId,
    notes: input.notes,
  };
}

const UNIQUE_VIOLATION = "23505";

/** Duas gravações simultâneas com a mesma chave: o índice único decide; devolve 409 igual. */
export async function rethrowDuplicate(
  err: unknown,
  db: Db,
  householdId: string,
  accessKey: string | null,
  currentId: string | null,
): Promise<never> {
  const code = (err as { code?: string; cause?: { code?: string } }).code ??
    (err as { cause?: { code?: string } }).cause?.code;
  if (code === UNIQUE_VIOLATION && accessKey !== null) {
    const existingId = await findActiveByAccessKey(db, householdId, accessKey, currentId);
    if (existingId) {
      throw new PurchaseError(409, { error: "duplicate_access_key", existingId });
    }
  }
  throw err;
}

/** Cria a compra em nome da pessoa atual (`created_by_user_id`). */
export async function createPurchase(db: Db, body: unknown, createdByUserId: string): Promise<Purchase> {
  const householdId = await requireHousehold(db);
  const input = await preparePurchase(db, householdId, body, null);
  let id: string;
  try {
    const [row] = await db
      .insert(purchases)
      .values({ ...toColumns(input), householdId, createdByUserId })
      .returning({ id: purchases.id });
    id = row!.id;
  } catch (err) {
    return rethrowDuplicate(err, db, householdId, input.accessKey, null);
  }
  return (await getPurchase(db, id))!;
}

export interface PurchaseFilters {
  from?: string;
  to?: string;
  /** uuid da pessoa ou "joint" ("Casa (conjunto)" — spec 001, R6). */
  person?: string;
  category?: string;
  q?: string;
}

/** Escapa `%`, `_` e `\` para a busca por texto com ILIKE. */
function likePattern(text: string): string {
  return `%${text.replace(/[\%_]/g, (c) => `\${c}`)}%`;
}

/**
 * Compras ativas da casa com os filtros, da mais recente para a mais antiga, e os totais
 * do resultado (CA-002-08, CA-002-09).
 */
export async function listPurchases(db: Db, filters: PurchaseFilters): Promise<PurchaseList> {
  const householdId = await requireHousehold(db);
  const conditions: SQL[] = [eq(purchases.householdId, householdId), isNull(purchases.deletedAt)];
  if (filters.from) {
    conditions.push(gte(purchases.purchaseDate, filters.from));
  }
  if (filters.to) {
    conditions.push(lte(purchases.purchaseDate, filters.to));
  }
  if (filters.person === JOINT_PAYER) {
    conditions.push(eq(purchases.paidByJoint, true));
  } else if (filters.person) {
    conditions.push(eq(purchases.paidByUserId, filters.person));
  }
  if (filters.category) {
    conditions.push(eq(purchases.categoryId, filters.category));
  }
  if (filters.q) {
    const pattern = likePattern(filters.q);
    conditions.push(or(ilike(purchases.merchantName, pattern), ilike(purchases.notes, pattern))!);
  }
  const rows = await db
    .select(selection)
    .from(purchases)
    .innerJoin(categories, eq(categories.id, purchases.categoryId))
    .where(and(...conditions))
    .orderBy(desc(purchases.purchaseDate), desc(purchases.createdAt));
  const items = rows.map((r) => toDto(r.purchase, r.categoryName));
  return { items, summary: summarizePurchases(items) };
}

/** Edita uma compra ativa (CA-002-09). Quem registrou não muda. */
export async function updatePurchase(db: Db, id: string, body: unknown): Promise<Purchase> {
  const householdId = await requireHousehold(db);
  const current = await getPurchase(db, id);
  if (!current) {
    throw NOT_FOUND;
  }
  const input = await preparePurchase(db, householdId, body, id, {
    categoryId: current.categoryId,
    payer: current.payer,
  });
  try {
    await db
      .update(purchases)
      .set(toColumns(input))
      .where(and(eq(purchases.id, id), isNull(purchases.deletedAt)));
  } catch (err) {
    return rethrowDuplicate(err, db, householdId, input.accessKey, id);
  }
  const updated = await getPurchase(db, id);
  if (!updated) {
    throw NOT_FOUND;
  }
  return updated;
}

/** Exclusão lógica (P7, CA-002-10): some das listas e dos totais, mas continua no banco. */
export async function deletePurchase(db: Db, id: string): Promise<void> {
  const householdId = await requireHousehold(db);
  const deleted = await db
    .update(purchases)
    .set({ deletedAt: new Date() })
    .where(
      and(eq(purchases.id, id), eq(purchases.householdId, householdId), isNull(purchases.deletedAt)),
    )
    .returning({ id: purchases.id });
  if (deleted.length === 0) {
    throw NOT_FOUND;
  }
}
