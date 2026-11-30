import { z } from "zod";

/** Categorias criadas pelo seed (docs/modelo-de-dados.md). */
export const DEFAULT_CATEGORIES = [
  "Mercado",
  "Farmácia",
  "Combustível",
  "Restaurante",
  "Vestuário",
  "Serviços",
  "Contas de consumo",
  "Outros",
] as const;

/** Categoria como a API devolve em `GET /api/categories`. */
export const categorySchema = z.object({ id: z.uuid(), name: z.string() });
export type Category = z.infer<typeof categorySchema>;

/** Nomes de estabelecimentos já usados (`GET /api/merchants`). */
export const merchantListSchema = z.array(z.string());

export const CATEGORY_NAME_MAX_LENGTH = 40;

/** Categoria que não pode ser apagada nem renomeada (spec 005, R6). */
export const FIXED_CATEGORY = "Outros";

export const DUPLICATE_CATEGORY = "Categoria já existe";
export const FIXED_CATEGORY_MESSAGE = `A categoria ${FIXED_CATEGORY} não pode ser alterada`;

/** "Categoria em uso em 1 compra" / "Categoria em uso em 2 compras" (spec 005, R5). */
export function categoryInUseMessage(purchaseCount: number): string {
  return `Categoria em uso em ${purchaseCount} ${purchaseCount === 1 ? "compra" : "compras"}`;
}

/** Chave de comparação de nomes de categoria, sem diferenciar maiúsculas (R1). */
export function categoryNameKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
}

/** Diz se o nome é o da categoria fixa "Outros" (R6). */
export function isFixedCategory(name: string): boolean {
  return categoryNameKey(name) === categoryNameKey(FIXED_CATEGORY);
}

/** Nome de categoria: espaços nas pontas saem, repetidos viram um; 1 a 40 caracteres. */
export const categoryNameSchema = z
  .string({ error: "Informe o nome da categoria." })
  .transform((v) => v.trim().replace(/\s+/g, " "))
  .refine((v) => v.length > 0, { error: "Informe o nome da categoria." })
  .refine((v) => v.length <= CATEGORY_NAME_MAX_LENGTH, {
    error: `Use no máximo ${CATEGORY_NAME_MAX_LENGTH} caracteres.`,
  });

/** Corpo de `POST /api/categories` e `PUT /api/categories/:id`. */
export const categoryInputSchema = z.object({ name: categoryNameSchema });
export type CategoryInput = z.infer<typeof categoryInputSchema>;

/** Categoria com uso, como `GET /api/categories?usage=true` devolve (tela de categorias). */
export const categoryUsageSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  /** Compras não excluídas com esta categoria (R5). */
  purchaseCount: z.number().int().min(0),
  /** `true` só em "Outros" (R6). */
  fixed: z.boolean(),
});
export type CategoryUsage = z.infer<typeof categoryUsageSchema>;
export const categoryUsageListSchema = z.array(categoryUsageSchema);
