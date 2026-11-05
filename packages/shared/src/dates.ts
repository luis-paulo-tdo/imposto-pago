import type { ValidationResult } from "./people.js";

/**
 * Datas de calendário (P5): trafegam como "aaaa-mm-dd", sem hora nem fuso; na tela, "dd/mm/aaaa".
 * "Hoje" é sempre o dia em America/Sao_Paulo.
 */

export const APP_TIME_ZONE = "America/Sao_Paulo";

// "en-CA" formata como aaaa-mm-dd.
const isoInZone = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Dia de hoje em São Paulo, como "aaaa-mm-dd". */
export function todayInSaoPaulo(now: Date = new Date()): string {
  return isoInZone.format(now);
}

/** "aaaa-mm-dd" de um dia que existe no calendário (recusa 2026-02-30). */
export function isIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** "2026-11-02" → "02/11/2026". */
export function formatDateBR(iso: string): string {
  if (!isIsoDate(iso)) {
    throw new Error(`Data inválida: ${iso}`);
  }
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

/** Primeiro e último dia do mês da data informada: "2026-02-10" → 2026-02-01 a 2026-02-28. */
export function monthRange(iso: string): { from: string; to: string } {
  if (!isIsoDate(iso)) {
    throw new Error(`Data inválida: ${iso}`);
  }
  const [y, m] = iso.split("-").map(Number) as [number, number];
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, "0");
  return { from: `${y}-${mm}-01`, to: `${y}-${mm}-${String(lastDay).padStart(2, "0")}` };
}

export const INVALID_MONTH_YEAR = "Competência inválida (use mm/aaaa).";

/**
 * Competência digitada como "mm/aaaa" (aceita "9/2026") → primeiro dia do mês, "2026-09-01".
 * Ano sempre com 4 dígitos; mês de 1 a 12.
 */
export function parseMonthYear(raw: string): ValidationResult<string> {
  const match = /^(\d{1,2})\/(\d{4})$/.exec(raw.trim());
  const month = match ? Number(match[1]) : 0;
  if (!match || month < 1 || month > 12) {
    return { ok: false, error: INVALID_MONTH_YEAR };
  }
  return { ok: true, value: `${match[2]}-${String(month).padStart(2, "0")}-01` };
}

/** Competência guardada (primeiro dia do mês, "aaaa-mm-01")? */
export function isMonthStart(value: string): boolean {
  return isIsoDate(value) && value.endsWith("-01");
}

/** "2026-09-01" → "09/2026". */
export function formatMonthYear(iso: string): string {
  if (!isMonthStart(iso)) {
    throw new Error(`Competência inválida: ${iso}`);
  }
  const [y, m] = iso.split("-");
  return `${m}/${y}`;
}
