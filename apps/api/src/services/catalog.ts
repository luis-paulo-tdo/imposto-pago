import {
  categoryInputSchema,
  categoryInUseMessage,
  DUPLICATE_CATEGORY,
  FIXED_CATEGORY_MESSAGE,
  isFixedCategory,
  type Category,
  type CategoryUsage,
} from "@imposto-pago/shared";
import { and, count, desc, eq, isNull, max } from "drizzle-orm";
import type { Db } from "../db/client.js";
import { categories, purchases } from "../db/schema.js";
import { DomainError, isUniqueViolation, NOT_FOUND } from "./errors.js";
import { findHousehold, requireHousehold } from "./household.js";

const byName = new Intl.Collator("pt-BR", { sensitivity: "base" });

export const MERCHANT_SUGGESTIONS_LIMIT = 200;

const DUPLICATE = new DomainError(409, {
  error: "duplicate_category",
  fields: { name: DUPLICATE_CATEGORY },
});
const FIXED = new DomainError(409, { error: "fixed_category", message: FIXED_CATEGORY_MESSAGE });

/** Categorias não apagadas da casa, em ordem alfabética (formulário e filtro de compra). */
export async function listActiveCategories(db: Db): Promise<{ id: string; name: string }[]> {
  const house = await findHousehold(db);
  if (!house) {
    return [];
  }
  const rows = await db
    .select({ id: categories.id, name: categories.name })
    .from(categories)
    .where(and(eq(categories.householdId, house.id), isNull(categories.deletedAt)));
  return rows.sort((a, b) => byName.compare(a.name, b.name));
}

function parseInput(body: unknown): string {
  const parsed = categoryInputSchema.safeParse(body);
  if (!parsed.success) {
    throw DomainError.validation({ name: parsed.error.issues[0]?.message });
  }
  return parsed.data.name;
}

/** Categoria não apagada da casa, ou `null`. */
async function findCategory(
  db: Pick<Db, "select">,
  householdId: string,
  id: string,
): Promise<Category | null> {
  const [row] = await db
    .select({ id: categories.id, name: categories.name })
    .from(categories)
    .where(
      and(eq(categories.id, id), eq(categories.householdId, householdId), isNull(categories.deletedAt)),
    );
  return row ?? null;
}

/** Cria a categoria (spec 005, H1). Nome repetido → 409 "Categoria já existe" (R1, CA-005-01). */
export async function createCategory(db: Db, body: unknown): Promise<Category> {
  const householdId = await requireHousehold(db);
  const name = parseInput(body);
  try {
    const [row] = await db
      .insert(categories)
      .values({ householdId, name })
      .returning({ id: categories.id, name: categories.name });
    return row!;
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw DUPLICATE;
    }
    throw err;
  }
}

/** Renomeia (R7: as compras passam a mostrar o nome novo). "Outros" é fixa (R6, CA-005-06). */
export async function renameCategory(db: Db, id: string, body: unknown): Promise<Category> {
  const householdId = await requireHousehold(db);
  const current = await findCategory(db, householdId, id);
  if (!current) {
    throw NOT_FOUND;
  }
  if (isFixedCategory(current.name)) {
    throw FIXED;
  }
  const name = parseInput(body);
  try {
    const [row] = await db
      .update(categories)
      .set({ name })
      .where(and(eq(categories.id, id), isNull(categories.deletedAt)))
      .returning({ id: categories.id, name: categories.name });
    if (!row) {
      throw NOT_FOUND;
    }
    return row;
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw DUPLICATE;
    }
    throw err;
  }
}

/** Categorias com quantas compras não excluídas usam cada uma (tela de categorias; R5, R6). */
export async function listCategoryUsage(db: Db): Promise<CategoryUsage[]> {
  const house = await findHousehold(db);
  if (!house) {
    return [];
  }
  const rows = await db
    .select({ id: categories.id, name: categories.name, purchaseCount: count(purchases.id) })
    .from(categories)
    .leftJoin(
      purchases,
      and(eq(purchases.categoryId, categories.id), isNull(purchases.deletedAt)),
    )
    .where(and(eq(categories.householdId, house.id), isNull(categories.deletedAt)))
    .groupBy(categories.id);
  return rows
    .map((r) => ({ ...r, fixed: isFixedCategory(r.name) }))
    .sort((a, b) => byName.compare(a.name, b.name));
}

/**
 * Apaga (logicamente, P7) uma categoria sem compras não excluídas (R5, CA-005-02, CA-005-05).
 * Trava a categoria (`for update`) antes de contar: uma compra sendo gravada nela ao mesmo tempo
 * (que trava com `for share`) termina antes, e a contagem já a enxerga.
 */
export async function deleteCategory(db: Db, id: string): Promise<void> {
  const householdId = await requireHousehold(db);
  await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ id: categories.id, name: categories.name })
      .from(categories)
      .where(
        and(
          eq(categories.id, id),
          eq(categories.householdId, householdId),
          isNull(categories.deletedAt),
        ),
      )
      .for("update");
    if (!row) {
      throw NOT_FOUND;
    }
    if (isFixedCategory(row.name)) {
      throw FIXED;
    }
    const [usage] = await tx
      .select({ n: count() })
      .from(purchases)
      .where(and(eq(purchases.categoryId, id), isNull(purchases.deletedAt)));
    const purchaseCount = usage?.n ?? 0;
    if (purchaseCount > 0) {
      throw new DomainError(409, {
        error: "category_in_use",
        message: categoryInUseMessage(purchaseCount),
        purchaseCount,
      });
    }
    await tx.update(categories).set({ deletedAt: new Date() }).where(eq(categories.id, id));
  });
}

/** Estabelecimentos já usados em compras ativas, mais recentes primeiro (autocompletar — R8). */
export async function listMerchantNames(db: Db): Promise<string[]> {
  const house = await findHousehold(db);
  if (!house) {
    return [];
  }
  const rows = await db
    .select({ name: purchases.merchantName })
    .from(purchases)
    .where(and(eq(purchases.householdId, house.id), isNull(purchases.deletedAt)))
    .groupBy(purchases.merchantName)
    .orderBy(desc(max(purchases.purchaseDate)), desc(max(purchases.createdAt)))
    .limit(MERCHANT_SUGGESTIONS_LIMIT);
  return rows.map((r) => r.name);
}
