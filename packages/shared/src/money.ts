import type { ValidationResult } from "./people.js";

/** Maior valor que cabe numa coluna `integer` do Postgres (centavos). */
export const MAX_CENTS = 2_147_483_647;

export const INVALID_AMOUNT = "Valor inválido";

const brl = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});


/** Formata um valor em centavos inteiros como moeda brasileira: 3145 → "R$ 31,45". */
export function formatBRL(cents: number): string {
  if (!Number.isInteger(cents)) {
    throw new Error("formatBRL espera um valor em centavos inteiros");
  }
  return `R$ ${brl.format(cents / 100)}`;
}

/** Valor para preencher um campo de edição: 123456 → "1.234,56" (sem "R$"). */
export function formatBRLInput(cents: number): string {
  if (!Number.isInteger(cents)) {
    throw new Error("formatBRLInput espera um valor em centavos inteiros");
  }
  return brl.format(cents / 100);
}

/** Porcentagem já calculada, com `digits` casas (padrão 2): 31.45 → "31,45%"; (30, 1) → "30,0%". */
export function formatPercent(value: number, digits = 2): string {
  const format = new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `${format.format(value)}%`;
}

// Formato brasileiro: milhares com ponto (opcional, em grupos de 3) e até 2 casas decimais com vírgula.
const BRL_PATTERN = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/;

/**
 * Lê um valor digitado no formato brasileiro e devolve centavos inteiros.
 * Aceita "1234", "1234,5", "1.234,56" e um "R$" no início. É estrito: "1,234.56",
 * "12.5", negativos e mais de duas casas decimais são recusados (sem adivinhar).
 */
export function parseBRL(raw: string): ValidationResult<number> {
  const text = raw.trim().replace(/^R\$\s*/i, "");
  const match = BRL_PATTERN.exec(text);
  if (!match) {
    return { ok: false, error: INVALID_AMOUNT };
  }
  const reais = Number(match[1]!.replaceAll(".", ""));
  const centavos = Number((match[2] ?? "0").padEnd(2, "0"));
  const cents = reais * 100 + centavos;
  if (!Number.isSafeInteger(cents) || cents > MAX_CENTS) {
    return { ok: false, error: "Valor muito alto" };
  }
  return { ok: true, value: cents };
}

/** Como {@link parseBRL}, mas campo vazio vira `null` ("não informado" — P5). */
export function parseOptionalBRL(raw: string): ValidationResult<number | null> {
  if (raw.trim() === "") {
    return { ok: true, value: null };
  }
  return parseBRL(raw);
}
