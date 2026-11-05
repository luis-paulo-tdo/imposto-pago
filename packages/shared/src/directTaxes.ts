import { z } from "zod";
import { INVALID_MONTH_YEAR, isIsoDate, isMonthStart } from "./dates.js";
import { centsField, fieldErrorsOf, optionalText } from "./fields.js";
import { MAX_CENTS } from "./money.js";
import { payerSchema } from "./payer.js";

/**
 * Tributos diretos (spec 003): guias pagas e retenções. Valores em centavos inteiros (P5).
 * Esfera e forma de pagamento são só **sugestões** a partir do tipo (R2, R5) — o app registra,
 * não estima (P4); o usuário pode trocar.
 */

/** Tipos de tributo, na ordem de `docs/escopo.md` §2. */
export const DIRECT_TAX_TYPES = [
  "irpf",
  "irpf_carne_leao",
  "ir_ganho_capital",
  "ir_renda_variavel",
  "irrf",
  "inss",
  "irpj",
  "csll",
  "pis",
  "cofins",
  "das",
  "ipva",
  "iptu",
  "itbi",
  "itcmd",
  "iss",
  "taxas_licenciamento",
  "outro",
] as const;
export type DirectTaxType = (typeof DIRECT_TAX_TYPES)[number];
export const DIRECT_TAX_TYPE_LABELS: Record<DirectTaxType, string> = {
  irpf: "IRPF (quota/saldo)",
  irpf_carne_leao: "IRPF carnê-leão",
  ir_ganho_capital: "IR ganho de capital",
  ir_renda_variavel: "IR bolsa (renda variável)",
  irrf: "IRRF retido",
  inss: "INSS",
  irpj: "IRPJ",
  csll: "CSLL",
  pis: "PIS",
  cofins: "COFINS",
  das: "DAS (Simples/MEI)",
  ipva: "IPVA",
  iptu: "IPTU",
  itbi: "ITBI",
  itcmd: "ITCMD",
  iss: "ISS",
  taxas_licenciamento: "Licenciamento/taxas",
  outro: "Outro",
};

export const TAX_SPHERES = ["federal", "estadual", "municipal"] as const;
export type TaxSphere = (typeof TAX_SPHERES)[number];
export const TAX_SPHERE_LABELS: Record<TaxSphere, string> = {
  federal: "Federal",
  estadual: "Estadual",
  municipal: "Municipal",
};

export const PAYMENT_DOCUMENTS = [
  "darf",
  "das",
  "gps",
  "dae",
  "dam",
  "boleto",
  "carne",
  "debito_automatico",
  "retido_na_fonte",
  "outro",
] as const;
export type PaymentDocument = (typeof PAYMENT_DOCUMENTS)[number];
export const PAYMENT_DOCUMENT_LABELS: Record<PaymentDocument, string> = {
  darf: "DARF",
  das: "DAS",
  gps: "GPS",
  dae: "DAE",
  dam: "DAM",
  boleto: "Boleto",
  carne: "Carnê",
  debito_automatico: "Débito automático",
  retido_na_fonte: "Retido na fonte",
  outro: "Outro",
};

/** Esfera sugerida por tipo (`docs/modelo-de-dados.md`). `null` = o usuário escolhe. */
const SPHERE_BY_TYPE: Record<DirectTaxType, TaxSphere | null> = {
  irpf: "federal",
  irpf_carne_leao: "federal",
  ir_ganho_capital: "federal",
  ir_renda_variavel: "federal",
  irrf: "federal",
  inss: "federal",
  irpj: "federal",
  csll: "federal",
  pis: "federal",
  cofins: "federal",
  das: "federal", // tributo federal único na v0.1 (D-06, R7)
  ipva: "estadual",
  itcmd: "estadual",
  iptu: "municipal",
  itbi: "municipal",
  iss: "municipal",
  taxas_licenciamento: null,
  outro: null,
};

/** Esfera sugerida para o tipo (R2); `null` quando não há sugestão (taxas, outro). */
export function suggestedSphere(type: DirectTaxType): TaxSphere | null {
  return SPHERE_BY_TYPE[type];
}

/** Forma sugerida (R5): IRRF e INSS → "retido na fonte". Os demais tipos não têm sugestão. */
export function suggestedPaymentDocument(type: DirectTaxType): PaymentDocument | null {
  return type === "irrf" || type === "inss" ? "retido_na_fonte" : null;
}

export const DIRECT_TAX_TOTAL_TOO_HIGH = "Valor muito alto";

/** Multa e juros: vazio ou ausente vira 0 (CA-003-03). */
const zeroIfEmpty = centsField.nullish().transform((v) => v ?? 0);

/**
 * Corpo de criação/edição de um tributo direto, como chega na API. O total **não** faz parte
 * da entrada (R3): campos desconhecidos, como `totalCents`, são descartados.
 */
export const directTaxInputSchema = z.object({
  taxType: z.enum(DIRECT_TAX_TYPES, { error: "Escolha o tipo de tributo." }),
  sphere: z.enum(TAX_SPHERES, { error: "Escolha a esfera." }),
  paymentDocument: z.enum(PAYMENT_DOCUMENTS, { error: "Escolha a forma de pagamento." }),
  revenueCode: optionalText(20),
  referencePeriod: z
    .string({ error: INVALID_MONTH_YEAR })
    .nullish()
    .transform((v) => v ?? null)
    .refine((v) => v === null || isMonthStart(v), { error: INVALID_MONTH_YEAR }),
  paymentDate: z.string({ error: "Data inválida." }).refine(isIsoDate, { error: "Data inválida." }),
  principalCents: centsField.min(1, { error: "O valor principal deve ser maior que zero." }),
  fineCents: zeroIfEmpty,
  interestCents: zeroIfEmpty,
  description: optionalText(200),
  payer: payerSchema,
  notes: optionalText(1000),
});

export type DirectTaxInputRaw = z.input<typeof directTaxInputSchema>;
export type DirectTaxInput = z.output<typeof directTaxInputSchema>;
export type DirectTaxFieldErrors = Partial<Record<keyof DirectTaxInput, string>>;

/** Total = principal + multa + juros (R3). Vazio conta como 0. */
export function directTaxTotal(amounts: {
  principalCents: number | null;
  fineCents: number | null;
  interestCents: number | null;
}): number {
  return (amounts.principalCents ?? 0) + (amounts.fineCents ?? 0) + (amounts.interestCents ?? 0);
}

/**
 * Valida e normaliza um tributo direto (API e formulário), com mensagens pt-BR por campo.
 * Recusa um total acima do limite do `integer`, para a coluna gerada não estourar no banco.
 */
export function validateDirectTaxInput(
  data: unknown,
): { ok: true; value: DirectTaxInput } | { ok: false; fields: DirectTaxFieldErrors } {
  const parsed = directTaxInputSchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false, fields: fieldErrorsOf<keyof DirectTaxInput>(parsed.error) };
  }
  if (directTaxTotal(parsed.data) > MAX_CENTS) {
    return { ok: false, fields: { principalCents: DIRECT_TAX_TOTAL_TOO_HIGH } };
  }
  return { ok: true, value: parsed.data };
}

/** Tributo direto como a API devolve. */
export const directTaxSchema = z.object({
  id: z.uuid(),
  taxType: z.enum(DIRECT_TAX_TYPES),
  sphere: z.enum(TAX_SPHERES),
  paymentDocument: z.enum(PAYMENT_DOCUMENTS),
  revenueCode: z.string().nullable(),
  referencePeriod: z.string().nullable(),
  paymentDate: z.string(),
  principalCents: z.number().int(),
  fineCents: z.number().int(),
  interestCents: z.number().int(),
  totalCents: z.number().int(),
  description: z.string().nullable(),
  payer: payerSchema,
  createdByUserId: z.uuid(),
  notes: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type DirectTax = z.infer<typeof directTaxSchema>;

export const directTaxSummarySchema = z.object({
  count: z.number().int(),
  principalCents: z.number().int(),
  /** Multa + juros (à parte, para não inflar o imposto — H3). */
  fineInterestCents: z.number().int(),
  totalCents: z.number().int(),
});

export type DirectTaxSummary = z.infer<typeof directTaxSummarySchema>;

/** Totais do topo da lista de tributos diretos. */
export function summarizeDirectTaxes(
  items: readonly { principalCents: number; fineCents: number; interestCents: number }[],
): DirectTaxSummary {
  let principalCents = 0;
  let fineInterestCents = 0;
  for (const item of items) {
    principalCents += item.principalCents;
    fineInterestCents += item.fineCents + item.interestCents;
  }
  return {
    count: items.length,
    principalCents,
    fineInterestCents,
    totalCents: principalCents + fineInterestCents,
  };
}

export const directTaxListSchema = z.object({
  items: z.array(directTaxSchema),
  summary: directTaxSummarySchema,
});

export type DirectTaxList = z.infer<typeof directTaxListSchema>;
