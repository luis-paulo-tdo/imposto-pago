import { z } from "zod";
import { MAX_CENTS } from "./money.js";

/** Campos comuns aos formulários de lançamento (compras e tributos diretos). */

/** Valor em centavos inteiros, ≥ 0 e que cabe numa coluna `integer`. */
export const centsField = z
  .number({ error: "Valor inválido" })
  .int({ error: "Valor inválido" })
  .min(0, { error: "Valor inválido" })
  .max(MAX_CENTS, { error: "Valor muito alto" });

/** Texto opcional: espaços nas pontas saem e vazio vira `null`. */
export function optionalText(max: number) {
  return z
    .string()
    .nullish()
    .transform((v) => {
      const t = v?.trim() ?? "";
      return t === "" ? null : t;
    })
    .refine((v) => v === null || v.length <= max, {
      error: `Use no máximo ${max} caracteres.`,
    });
}

/** Primeira mensagem de cada campo de um erro do Zod. */
export function fieldErrorsOf<K extends string>(error: z.ZodError): Partial<Record<K, string>> {
  const fields: Partial<Record<K, string>> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "") as K;
    fields[key] ??= issue.message;
  }
  return fields;
}
