/**
 * CNPJ e chave de acesso (spec 002, R5/R6).
 *
 * Desde julho/2026 a Receita emite CNPJs alfanuméricos (IN RFB 2.229/2024): 12 posições
 * `[0-9A-Z]` + 2 dígitos verificadores. O DV continua no módulo 11, mas cada caractere vale
 * o seu código ASCII − 48 (dígitos mantêm o valor; "A" = 17, "B" = 18…). A chave de acesso
 * da NF-e/NFC-e passa a aceitar essas letras na posição do CNPJ e o DV dela usa a mesma
 * conversão (Nota Técnica Conjunta 2025.001).
 */

export const INVALID_CNPJ = "CNPJ inválido";
export const INVALID_ACCESS_KEY = "Chave de acesso inválida";

/** Valor de um caractere no cálculo do DV: código ASCII − 48. */
function charValue(c: string): number {
  return c.charCodeAt(0) - 48;
}

/** Tira pontuação e espaços e passa para maiúsculas: "12.abc.345/01de-35" → "12ABC34501DE35". */
export function normalizeCnpj(raw: string): string {
  return raw.replace(/[\s./-]/g, "").toUpperCase();
}

function cnpjCheckDigit(base: string): number {
  // Pesos de 2 a 9, da direita para a esquerda, recomeçando depois do 9.
  let sum = 0;
  let weight = 2;
  for (let i = base.length - 1; i >= 0; i--) {
    sum += charValue(base[i]!) * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

/** CNPJ numérico ou alfanumérico, já normalizado ou não. */
export function isValidCnpj(raw: string): boolean {
  const cnpj = normalizeCnpj(raw);
  if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj)) {
    return false;
  }
  if (/^(.)\1{13}$/.test(cnpj)) {
    return false; // "00000000000000", "11111111111111"… passam no DV mas não existem
  }
  const dv1 = cnpjCheckDigit(cnpj.slice(0, 12));
  const dv2 = cnpjCheckDigit(cnpj.slice(0, 12) + String(dv1));
  return cnpj.slice(12) === `${dv1}${dv2}`;
}

/** Tira espaços (a chave costuma vir impressa em blocos de 4) e passa para maiúsculas. */
export function normalizeAccessKey(raw: string): string {
  return raw.replace(/\s/g, "").toUpperCase();
}

// cUF(2) AAMM(4) CNPJ(14: 12 alfanuméricos + 2 dígitos) modelo(2) série(3) número(9) tpEmis(1) código(8) DV(1)
const ACCESS_KEY_PATTERN = /^\d{6}[0-9A-Z]{12}\d{26}$/;

/** Chave de acesso de 44 caracteres com DV válido (módulo 11, ASCII − 48). */
export function isValidAccessKey(raw: string): boolean {
  const key = normalizeAccessKey(raw);
  if (!ACCESS_KEY_PATTERN.test(key)) {
    return false;
  }
  return cnpjCheckDigit(key.slice(0, 43)) === Number(key[43]);
}
