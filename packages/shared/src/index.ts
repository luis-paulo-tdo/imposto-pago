/**
 * Código compartilhado entre a API e o web.
 * Dinheiro trafega sempre como centavos inteiros (constituição P5).
 */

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

export * from "./people.js";
export * from "./categories.js";
export * from "./payer.js";
