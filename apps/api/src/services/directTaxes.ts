import {
  JOINT_PAYER,
  validateDirectTaxInput,
  type DirectTax,
  type DirectTaxFieldErrors,
  type DirectTaxInput,
} from "@imposto-pago/shared";
import { and, eq, isNull } from "drizzle-orm";
import type { Db } from "../db/client.js";
import { directTaxes, users } from "../db/schema.js";
import { DomainError } from "./errors.js";
import { requireHousehold } from "./household.js";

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
