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

/** Períodos prontos do painel (spec 004, R4). */
export const PERIOD_PRESETS = ["este_mes", "mes_anterior", "este_ano", "ano_anterior"] as const;
export type PeriodPreset = (typeof PERIOD_PRESETS)[number];
export const PERIOD_PRESET_LABELS: Record<PeriodPreset, string> = {
  este_mes: "Este mês",
  mes_anterior: "Mês anterior",
  este_ano: "Este ano",
  ano_anterior: "Ano anterior",
};

/** Intervalo `{ from, to }` de um período pronto, a partir de hoje ("aaaa-mm-dd", em São Paulo). */
export function periodPreset(preset: PeriodPreset, today: string): { from: string; to: string } {
  if (!isIsoDate(today)) {
    throw new Error(`Data inválida: ${today}`);
  }
  const [y, m] = today.split("-").map(Number) as [number, number];
  switch (preset) {
    case "este_mes":
      return monthRange(today);
    case "mes_anterior":
      return m === 1
        ? monthRange(`${y - 1}-12-01`)
        : monthRange(`${y}-${String(m - 1).padStart(2, "0")}-01`);
    case "este_ano":
      return { from: `${y}-01-01`, to: `${y}-12-31` };
    case "ano_anterior":
      return { from: `${y - 1}-01-01`, to: `${y - 1}-12-31` };
  }
}

/**
 * Meses ("aaaa-mm") de `from` até o menor entre `to` e o mês de hoje (o gráfico não mostra
 * meses futuros — CA-004-05). Vazio se o período começa depois do mês atual.
 */
export function monthsInRange(from: string, to: string, today: string): string[] {
  for (const d of [from, to, today]) {
    if (!isIsoDate(d)) {
      throw new Error(`Data inválida: ${d}`);
    }
  }
  const last = to.slice(0, 7) < today.slice(0, 7) ? to.slice(0, 7) : today.slice(0, 7);
  const months: string[] = [];
  let [y, m] = from.split("-").map(Number) as [number, number];
  for (;;) {
    const key = `${y}-${String(m).padStart(2, "0")}`;
    if (key > last) {
      return months;
    }
    months.push(key);
    m++;
    if (m === 13) {
      m = 1;
      y++;
    }
  }
}

const MONTH_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MONTH_LONG = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

function splitMonth(month: string): [number, number] {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  const m = match ? Number(match[2]) : 0;
  if (!match || m < 1 || m > 12) {
    throw new Error(`Mês inválido: ${month}`);
  }
  return [Number(match[1]), m];
}

/** "2026-10" → "out/2026". */
export function formatMonthShort(month: string): string {
  const [y, m] = splitMonth(month);
  return `${MONTH_SHORT[m - 1]}/${y}`;
}

/** "2026-10" → "outubro/2026". */
export function formatMonthLong(month: string): string {
  const [y, m] = splitMonth(month);
  return `${MONTH_LONG[m - 1]}/${y}`;
}
