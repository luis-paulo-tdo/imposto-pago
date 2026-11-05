import {
  JOINT_PAYER,
  summarizeDirectTaxes,
  validateDirectTaxInput,
  type DirectTax,
  type DirectTaxFieldErrors,
  type DirectTaxInput,
  type DirectTaxList,
  type DirectTaxType,
  type TaxSphere,
} from "@imposto-pago/shared";
import { and, desc, eq, gte, ilike, isNull, lte, or, type SQL } from "drizzle-orm";
import type { Db } from "../db/client.js";
import { directTaxes, users } from "../db/schema.js";
import { DomainError, NOT_FOUND } from "./errors.js";
import { requireHousehold } from "./household.js";
import { likePattern } from "./search.js";

type Row = typeof directTaxes.$inferSelect;

function toDto(row: Row): DirectTax {
  return {
    id: row.id,
    taxType: row.taxType,
    sphere: row.sphere,
    paymentDocument: row.paymentDocument,
    revenueCode: row.revenueCode,
    referencePeriod: row.referencePeriod,
    paymentDate: row.paymentDate,
    principalCents: row.principalCents,
    fineCents: row.fineCents,
    interestCents: row.interestCents,
    totalCents: row.totalCents,
    description: row.description,
    payer: row.paidByJoint ? JOINT_PAYER : row.paidByUserId!,
    createdByUserId: row.createdByUserId,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** Tributo direto ativo (não excluído) da casa, ou `null`. */
export async function getDirectTax(db: Db, id: string): Promise<DirectTax | null> {
  const householdId = await requireHousehold(db);
  const [row] = await db
    .select()
    .from(directTaxes)
    .where(
      and(
        eq(directTaxes.id, id),
        eq(directTaxes.householdId, householdId),
        isNull(directTaxes.deletedAt),
      ),
    )
    .limit(1);
  return row ? toDto(row) : null;
}

/**
 * Valida o corpo (shared) e a pessoa de "quem pagou". A esfera não é forçada pelo tipo (R2).
 * Pessoa inativa só continua valendo para o lançamento que já era dela (`currentPayer`).
 */
async function prepareDirectTax(
  db: Db,
  householdId: string,
  body: unknown,
  currentPayer: string | null,
): Promise<DirectTaxInput> {
  const result = validateDirectTaxInput(body);
  if (!result.ok) {
    throw DomainError.validation(result.fields);
  }
  const input = result.value;
  if (input.payer !== JOINT_PAYER) {
    const [person] = await db
      .select({ active: users.active })
      .from(users)
      .where(and(eq(users.id, input.payer), eq(users.householdId, householdId)));
    if (!person || (!person.active && currentPayer !== input.payer)) {
      const fields: DirectTaxFieldErrors = { payer: "Escolha quem pagou." };
      throw DomainError.validation(fields);
    }
  }
  return input;
}

/** Colunas a gravar. O total não entra: é coluna gerada no banco (R3). */
function toColumns(input: DirectTaxInput) {
  const joint = input.payer === JOINT_PAYER;
  return {
    paidByUserId: joint ? null : input.payer,
    paidByJoint: joint,
    taxType: input.taxType,
    sphere: input.sphere,
    paymentDocument: input.paymentDocument,
    revenueCode: input.revenueCode,
    referencePeriod: input.referencePeriod,
    paymentDate: input.paymentDate,
    principalCents: input.principalCents,
    fineCents: input.fineCents,
    interestCents: input.interestCents,
    description: input.description,
    notes: input.notes,
  };
}

/** Cria o lançamento em nome da pessoa atual (`created_by_user_id`). */
export async function createDirectTax(
  db: Db,
  body: unknown,
  createdByUserId: string,
): Promise<DirectTax> {
  const householdId = await requireHousehold(db);
  const input = await prepareDirectTax(db, householdId, body, null);
  const [row] = await db
    .insert(directTaxes)
    .values({ ...toColumns(input), householdId, createdByUserId })
    .returning();
  return toDto(row!);
}

export interface DirectTaxFilters {
  /** Período sobre a data de pagamento (regime de caixa — R4). */
  from?: string;
  to?: string;
  /** uuid da pessoa ou "joint" ("Casa (conjunto)"). */
  person?: string;
  type?: DirectTaxType;
  sphere?: TaxSphere;
  /** Busca em descrição e observações, sem diferenciar maiúsculas (R8). */
  q?: string;
}

/**
 * Tributos diretos ativos da casa com os filtros, do pagamento mais recente para o mais
 * antigo, e os totais do resultado (CA-003-05, CA-003-06).
 */
export async function listDirectTaxes(db: Db, filters: DirectTaxFilters): Promise<DirectTaxList> {
  const householdId = await requireHousehold(db);
  const conditions: SQL[] = [eq(directTaxes.householdId, householdId), isNull(directTaxes.deletedAt)];
  if (filters.from) {
    conditions.push(gte(directTaxes.paymentDate, filters.from));
  }
  if (filters.to) {
    conditions.push(lte(directTaxes.paymentDate, filters.to));
  }
  if (filters.person === JOINT_PAYER) {
    conditions.push(eq(directTaxes.paidByJoint, true));
  } else if (filters.person) {
    conditions.push(eq(directTaxes.paidByUserId, filters.person));
  }
  if (filters.type) {
    conditions.push(eq(directTaxes.taxType, filters.type));
  }
  if (filters.sphere) {
    conditions.push(eq(directTaxes.sphere, filters.sphere));
  }
  if (filters.q) {
    const pattern = likePattern(filters.q);
    conditions.push(or(ilike(directTaxes.description, pattern), ilike(directTaxes.notes, pattern))!);
  }
  const rows = await db
    .select()
    .from(directTaxes)
    .where(and(...conditions))
    .orderBy(desc(directTaxes.paymentDate), desc(directTaxes.createdAt));
  const items = rows.map(toDto);
  return { items, summary: summarizeDirectTaxes(items) };
}

/** Edita um lançamento ativo (CA-003-07). Quem registrou não muda. */
export async function updateDirectTax(db: Db, id: string, body: unknown): Promise<DirectTax> {
  const householdId = await requireHousehold(db);
  const current = await getDirectTax(db, id);
  if (!current) {
    throw NOT_FOUND;
  }
  const input = await prepareDirectTax(db, householdId, body, current.payer);
  const [row] = await db
    .update(directTaxes)
    .set(toColumns(input))
    .where(
      and(
        eq(directTaxes.id, id),
        eq(directTaxes.householdId, householdId),
        isNull(directTaxes.deletedAt),
      ),
    )
    .returning();
  if (!row) {
    throw NOT_FOUND;
  }
  return toDto(row);
}

/** Exclusão lógica (P7, CA-003-07): some das listas e dos totais, mas continua no banco. */
export async function deleteDirectTax(db: Db, id: string): Promise<void> {
  const householdId = await requireHousehold(db);
  const deleted = await db
    .update(directTaxes)
    .set({ deletedAt: new Date() })
    .where(
      and(
        eq(directTaxes.id, id),
        eq(directTaxes.householdId, householdId),
        isNull(directTaxes.deletedAt),
      ),
    )
    .returning({ id: directTaxes.id });
  if (deleted.length === 0) {
    throw NOT_FOUND;
  }
}
