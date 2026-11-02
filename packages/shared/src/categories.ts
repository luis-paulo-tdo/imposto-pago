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
