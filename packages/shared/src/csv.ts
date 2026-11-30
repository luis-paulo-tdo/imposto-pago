import { formatDateBR, formatMonthYear } from "./dates.js";
import {
  DIRECT_TAX_TYPE_LABELS,
  PAYMENT_DOCUMENT_LABELS,
  TAX_SPHERE_LABELS,
  type DirectTax,
} from "./directTaxes.js";
import { formatBRLInput } from "./money.js";
import { JOINT_PAYER, JOINT_PAYER_LABEL } from "./payer.js";
import {
  DOCUMENT_TYPE_LABELS,
  purchaseAmounts,
  TAX_SOURCE_LABELS,
  type Purchase,
} from "./purchases.js";

/**
 * Exportação CSV no formato que o Excel em pt-BR abre direto (spec 005, R3): separador `;`,
 * decimal com vírgula, datas `dd/mm/aaaa`, UTF-8 com BOM e quebra de linha `\r\n`.
 */

export const CSV_BOM = "﻿";
export const CSV_CONTENT_TYPE = "text/csv; charset=utf-8";

/** Célula: `null` vira vazia. Texto já formatado; números vêm de {@link csvMoney}. */
export type CsvCell = string | null;

const NEEDS_QUOTES = /[;"\r\n]|^\s/;
/** Começo que o Excel interpretaria como fórmula. */
const FORMULA_START = /^[=+\-@]/;

function escapeCell(cell: CsvCell): string {
  if (cell === null || cell === "") {
    return "";
  }
  const text = FORMULA_START.test(cell) ? `'${cell}` : cell;
  return NEEDS_QUOTES.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Monta o arquivo: BOM, cabeçalho e uma linha por item, todas terminando em `\r\n`. */
export function toCsv(header: readonly string[], rows: readonly (readonly CsvCell[])[]): string {
  const lines = [header, ...rows].map((row) => row.map(escapeCell).join(";"));
  return CSV_BOM + lines.map((line) => `${line}\r\n`).join("");
}

/** Centavos como o Excel em pt-BR soma: 123456 → "1.234,56" (sem "R$"); `null` → vazia (P5). */
export function csvMoney(cents: number | null): CsvCell {
  return cents === null ? null : formatBRLInput(cents);
}

/** Nome de quem pagou: a pessoa (pelo id, inclusive inativa) ou "Casa (conjunto)". */
function payerName(payer: string, peopleNames: ReadonlyMap<string, string>): string {
  return payer === JOINT_PAYER ? JOINT_PAYER_LABEL : (peopleNames.get(payer) ?? "");
}

export const PURCHASES_CSV_HEADER = [
  "Data",
  "Estabelecimento",
  "CNPJ",
  "Documento",
  "Chave de acesso",
  "Categoria",
  "Quem pagou",
  "Valor total",
  "Tributos (total)",
  "Tributo federal",
  "Tributo estadual",
  "Tributo municipal",
  "Sem imposto",
  "Origem do tributo",
  "Observações",
] as const;

/** CSV das compras (R9), na ordem recebida (a mesma da lista). Tributo não informado = vazio. */
export function purchasesCsv(
  items: readonly Purchase[],
  peopleNames: ReadonlyMap<string, string>,
): string {
  const rows = items.map((p) => [
    formatDateBR(p.purchaseDate),
    p.merchantName,
    p.merchantCnpj,
    DOCUMENT_TYPE_LABELS[p.documentType],
    p.accessKey,
    p.categoryName,
    payerName(p.payer, peopleNames),
    csvMoney(p.totalCents),
    csvMoney(p.taxTotalCents),
    csvMoney(p.taxFederalCents),
    csvMoney(p.taxStateCents),
    csvMoney(p.taxMunicipalCents),
    csvMoney(purchaseAmounts(p.totalCents, p.taxTotalCents).netCents),
    TAX_SOURCE_LABELS[p.taxSource],
    p.notes,
  ]);
  return toCsv(PURCHASES_CSV_HEADER, rows);
}

export const DIRECT_TAXES_CSV_HEADER = [
  "Data de pagamento",
  "Tipo",
  "Esfera",
  "Forma de pagamento",
  "Código da receita",
  "Competência",
  "Descrição",
  "Quem pagou",
  "Principal",
  "Multa",
  "Juros",
  "Total",
  "Observações",
] as const;

/** CSV dos tributos diretos (R9), na ordem recebida (a mesma da lista). */
export function directTaxesCsv(
  items: readonly DirectTax[],
  peopleNames: ReadonlyMap<string, string>,
): string {
  const rows = items.map((t) => [
    formatDateBR(t.paymentDate),
    DIRECT_TAX_TYPE_LABELS[t.taxType],
    TAX_SPHERE_LABELS[t.sphere],
    PAYMENT_DOCUMENT_LABELS[t.paymentDocument],
    t.revenueCode,
    t.referencePeriod === null ? null : formatMonthYear(t.referencePeriod),
    t.description,
    payerName(t.payer, peopleNames),
    csvMoney(t.principalCents),
    csvMoney(t.fineCents),
    csvMoney(t.interestCents),
    csvMoney(t.totalCents),
    t.notes,
  ]);
  return toCsv(DIRECT_TAXES_CSV_HEADER, rows);
}

/** Nome do arquivo pelo período: `compras_2026-10-01_a_2026-10-31.csv`; sem período, `compras.csv`. */
export function csvFileName(base: string, from?: string, to?: string): string {
  return from && to ? `${base}_${from}_a_${to}.csv` : `${base}.csv`;
}
