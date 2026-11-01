import { z } from "zod";

/** Uma pessoa da casa, como a API devolve em `GET /api/people` (spec 001). */
export const personSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
});

export type Person = z.infer<typeof personSchema>;

export const PERSON_NAME_MAX_LENGTH = 40;

/** Quantidade de pessoas cadastradas pelo seed na v0.1. */
export const HOUSEHOLD_PEOPLE_COUNT = 2;

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; error: string };

/** Normaliza (tira espaços das pontas) e valida o nome de uma pessoa. */
export function validatePersonName(raw: string): ValidationResult<string> {
  const name = raw.trim();
  if (name.length === 0) {
    return { ok: false, error: "O nome não pode ficar em branco." };
  }
  if (name.length > PERSON_NAME_MAX_LENGTH) {
    return {
      ok: false,
      error: `O nome pode ter no máximo ${PERSON_NAME_MAX_LENGTH} caracteres.`,
    };
  }
  return { ok: true, value: name };
}

/** Chave de comparação de nomes, sem diferenciar maiúsculas de minúsculas. */
export function personNameKey(name: string): string {
  return name.trim().toLocaleLowerCase("pt-BR");
}

/**
 * Valida os nomes das pessoas da casa informados no seed: exatamente
 * {@link HOUSEHOLD_PEOPLE_COUNT}, cada um válido e todos diferentes entre si.
 */
export function validatePersonNames(raw: readonly string[]): ValidationResult<string[]> {
  if (raw.length !== HOUSEHOLD_PEOPLE_COUNT) {
    return {
      ok: false,
      error: `Informe exatamente ${HOUSEHOLD_PEOPLE_COUNT} nomes.`,
    };
  }
  const names: string[] = [];
  for (const item of raw) {
    const result = validatePersonName(item);
    if (!result.ok) {
      return result;
    }
    names.push(result.value);
  }
  const keys = new Set(names.map(personNameKey));
  if (keys.size !== names.length) {
    return { ok: false, error: "Os nomes precisam ser diferentes entre si." };
  }
  return { ok: true, value: names };
}
