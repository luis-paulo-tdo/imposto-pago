import { z } from "zod";
import { isIsoDate } from "./dates.js";
import {
  INVALID_ACCESS_KEY,
  INVALID_CNPJ,
  isValidAccessKey,
  isValidCnpj,
  normalizeAccessKey,
  normalizeCnpj,
} from "./documents.js";
import { MAX_CENTS } from "./money.js";
import { payerSchema } from "./payer.js";

/** Compras (spec 002). Valores sempre em centavos inteiros; tributo nulo = "não informado" (P5). */

export const DOCUMENT_TYPES = ["nfce", "nfe", "nfse", "cupom", "recibo", "sem_documento"] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];
export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  nfce: "NFC-e",
  nfe: "NF-e",
  nfse: "NFS-e",
  cupom: "Cupom fiscal antigo",
  recibo: "Recibo",
  sem_documento: "Sem documento",
};

export const TAX_SOURCES = ["nota", "consulta_usuario", "desconhecido"] as const;
export type TaxSource = (typeof TAX_SOURCES)[number];
export const TAX_SOURCE_LABELS: Record<TaxSource, string> = {
  nota: "Informado na nota",
  consulta_usuario: "Consultado por mim",
  desconhecido: "Não sei",
};

export const TAX_EXCEEDS_TOTAL = "Tributos não podem ser maiores que o valor da compra";

const cents = z
  .number({ error: "Valor inválido" })
  .int({ error: "Valor inválido" })
  .min(0, { error: "Valor inválido" })
  .max(MAX_CENTS, { error: "Valor muito alto" });

/** Texto opcional: espaços nas pontas saem e vazio vira `null`. */
function optionalText(max: number) {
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

/** Corpo de criação/edição de uma compra, como chega na API (antes da regra dos tributos). */
export const purchaseInputSchema = z.object({
  purchaseDate: z.string().refine(isIsoDate, { error: "Data inválida." }),
  merchantName: z
    .string({ error: "Informe o estabelecimento." })
    .trim()
    .min(1, { error: "Informe o estabelecimento." })
    .max(200, { error: "Use no máximo 200 caracteres." }),
  merchantCnpj: optionalText(30)
    .transform((v) => (v === null ? null : normalizeCnpj(v)))
    .refine((v) => v === null || isValidCnpj(v), { error: INVALID_CNPJ }),
  documentType: z.enum(DOCUMENT_TYPES, { error: "Escolha o tipo de documento." }),
  accessKey: optionalText(60)
    .transform((v) => (v === null ? null : normalizeAccessKey(v)))
    .refine((v) => v === null || isValidAccessKey(v), { error: INVALID_ACCESS_KEY }),
  totalCents: cents.min(1, { error: "O valor da compra deve ser maior que zero." }),
  taxTotalCents: cents.nullable(),
  taxFederalCents: cents.nullable(),
  taxStateCents: cents.nullable(),
  taxMunicipalCents: cents.nullable(),
  taxSource: z.enum(TAX_SOURCES, { error: "Escolha a origem do valor de tributos." }),
  categoryId: z.uuid({ error: "Escolha a categoria." }),
  payer: payerSchema,
  notes: optionalText(1000),
});

export type PurchaseInputRaw = z.input<typeof purchaseInputSchema>;
export type PurchaseInputParsed = z.output<typeof purchaseInputSchema>;

interface TaxFields {
  taxTotalCents: number | null;
  taxFederalCents: number | null;
  taxStateCents: number | null;
  taxMunicipalCents: number | null;
  taxSource: TaxSource;
}

/**
 * Regra dos tributos (R2, R4): se alguma esfera foi informada, o total é a soma das
 * esferas informadas (as vazias continuam nulas); sem tributo, a origem vira "não sei".
 * R$ 0,00 digitado continua sendo 0 — só o vazio é "não informado".
 */
export function normalizeTaxes<T extends TaxFields>(input: T): T {
  const spheres = [input.taxFederalCents, input.taxStateCents, input.taxMunicipalCents];
  const informed = spheres.filter((v): v is number => v !== null);
  const taxTotalCents =
    informed.length > 0 ? informed.reduce((a, b) => a + b, 0) : input.taxTotalCents;
  return {
    ...input,
    taxTotalCents,
    taxSource: taxTotalCents === null ? "desconhecido" : input.taxSource,
  };
}

export type PurchaseInput = PurchaseInputParsed;

export type FieldErrors = Partial<Record<keyof PurchaseInputParsed, string>>;

/**
 * Valida e normaliza uma compra (usado na API e no formulário). Devolve a compra pronta
 * para gravar ou os erros por campo, em pt-BR, com as mensagens dos critérios de aceite.
 */
export function validatePurchaseInput(
  data: unknown,
): { ok: true; value: PurchaseInput } | { ok: false; fields: FieldErrors } {
  const parsed = purchaseInputSchema.safeParse(data);
  if (!parsed.success) {
    const fields: FieldErrors = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "") as keyof PurchaseInputParsed;
      fields[key] ??= issue.message;
    }
    return { ok: false, fields };
  }
  const value = normalizeTaxes(parsed.data);
  if (value.taxTotalCents !== null && value.taxTotalCents > value.totalCents) {
    return { ok: false, fields: { taxTotalCents: TAX_EXCEEDS_TOTAL } };
  }
  return { ok: true, value };
}

/** Compra como a API devolve. */
export const purchaseSchema = z.object({
  id: z.uuid(),
  purchaseDate: z.string(),
  merchantName: z.string(),
  merchantCnpj: z.string().nullable(),
  documentType: z.enum(DOCUMENT_TYPES),
  accessKey: z.string().nullable(),
  totalCents: z.number().int(),
  taxTotalCents: z.number().int().nullable(),
  taxFederalCents: z.number().int().nullable(),
  taxStateCents: z.number().int().nullable(),
  taxMunicipalCents: z.number().int().nullable(),
  taxSource: z.enum(TAX_SOURCES),
  categoryId: z.uuid(),
  categoryName: z.string(),
  payer: payerSchema,
  createdByUserId: z.uuid(),
  notes: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type Purchase = z.infer<typeof purchaseSchema>;

export interface PurchaseAmounts {
  /** Total pago (o que está na nota). */
  totalCents: number;
  /** Imposto informado; `null` = não informado. */
  taxCents: number | null;
  /** Valor sem imposto (total − imposto); `null` quando o imposto não foi informado. */
  netCents: number | null;
  /** Imposto ÷ total pago, em %, com duas casas; `null` quando não informado. */
  taxPercent: number | null;
}

/** Os três valores da lista (R10, CA-002-13). Só subtrai e divide o que foi digitado (P4). */
export function purchaseAmounts(totalCents: number, taxCents: number | null): PurchaseAmounts {
  if (taxCents === null) {
    return { totalCents, taxCents: null, netCents: null, taxPercent: null };
  }
  return {
    totalCents,
    taxCents,
    netCents: totalCents - taxCents,
    taxPercent: Math.round((taxCents * 10000) / totalCents) / 100,
  };
}

export interface PurchaseSummary {
  count: number;
  /** Soma do total pago de todas as compras. */
  totalCents: number;
  /** Soma dos impostos informados. */
  taxCents: number;
  /** Soma do total pago só das compras com imposto informado (base do percentual). */
  taxedTotalCents: number;
  /** Impostos ÷ total das compras com imposto informado (não dilui com as não informadas). */
  taxPercent: number | null;
  /** Compras com tributo não informado (contadas à parte, nunca como zero). */
  untaxedCount: number;
}

export const purchaseSummarySchema = z.object({
  count: z.number().int(),
  totalCents: z.number().int(),
  taxCents: z.number().int(),
  taxedTotalCents: z.number().int(),
  taxPercent: z.number().nullable(),
  untaxedCount: z.number().int(),
});

/** Totais de uma lista de compras (topo da lista; CA-002-09, CA-002-13). */
export function summarizePurchases(
  items: readonly { totalCents: number; taxTotalCents: number | null }[],
): PurchaseSummary {
  let totalCents = 0;
  let taxCents = 0;
  let taxedTotalCents = 0;
  let untaxedCount = 0;
  for (const item of items) {
    totalCents += item.totalCents;
    if (item.taxTotalCents === null) {
      untaxedCount++;
    } else {
      taxCents += item.taxTotalCents;
      taxedTotalCents += item.totalCents;
    }
  }
  return {
    count: items.length,
    totalCents,
    taxCents,
    taxedTotalCents,
    taxPercent:
      taxedTotalCents === 0 ? null : Math.round((taxCents * 10000) / taxedTotalCents) / 100,
    untaxedCount,
  };
}

export const purchaseListSchema = z.object({
  items: z.array(purchaseSchema),
  summary: purchaseSummarySchema,
});

export type PurchaseList = z.infer<typeof purchaseListSchema>;
