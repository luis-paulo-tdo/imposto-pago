import {
  directTaxTotal,
  formatBRLInput,
  formatMonthYear,
  parseBRL,
  parseMonthYear,
  parseOptionalBRL,
  suggestedPaymentDocument,
  suggestedSphere,
  validateDirectTaxInput,
  type DirectTax,
  type DirectTaxInputRaw,
  type DirectTaxType,
  type Payer,
  type PaymentDocument,
  type TaxSphere,
} from "@imposto-pago/shared";

/** Estado do formulário de tributo direto: tudo como o usuário digitou; vira centavos só ao salvar. */
export interface DirectTaxFormState {
  taxType: DirectTaxType | "";
  sphere: TaxSphere | "";
  paymentDocument: PaymentDocument | "";
  revenueCode: string;
  /** Competência como digitada, "mm/aaaa". */
  referencePeriod: string;
  paymentDate: string;
  principalCents: string;
  fineCents: string;
  interestCents: string;
  description: string;
  payer: Payer;
  notes: string;
}

export type DirectTaxFormErrors = Partial<Record<keyof DirectTaxFormState, string>>;

/** Campos do bloco "Mais detalhes" (abre sozinho se algum tiver erro ou valor). */
export const DIRECT_TAX_DETAIL_FIELDS = [
  "referencePeriod",
  "revenueCode",
  "fineCents",
  "interestCents",
  "notes",
] as const satisfies readonly (keyof DirectTaxFormState)[];

export function emptyDirectTaxForm(today: string, payer: Payer): DirectTaxFormState {
  return {
    taxType: "",
    sphere: "",
    paymentDocument: "",
    revenueCode: "",
    referencePeriod: "",
    paymentDate: today,
    principalCents: "",
    fineCents: "",
    interestCents: "",
    description: "",
    payer,
    notes: "",
  };
}

/** Preenche o formulário de edição com um lançamento salvo (multa/juros zerados ficam vazios). */
export function formFromDirectTax(t: DirectTax): DirectTaxFormState {
  return {
    taxType: t.taxType,
    sphere: t.sphere,
    paymentDocument: t.paymentDocument,
    revenueCode: t.revenueCode ?? "",
    referencePeriod: t.referencePeriod === null ? "" : formatMonthYear(t.referencePeriod),
    paymentDate: t.paymentDate,
    principalCents: formatBRLInput(t.principalCents),
    fineCents: t.fineCents === 0 ? "" : formatBRLInput(t.fineCents),
    interestCents: t.interestCents === 0 ? "" : formatBRLInput(t.interestCents),
    description: t.description ?? "",
    payer: t.payer,
    notes: t.notes ?? "",
  };
}

/**
 * Troca o tipo e aplica as sugestões (R2, R5): a esfera vira a sugerida (vazia quando o tipo
 * não tem sugestão, para o usuário escolher) e IRRF/INSS sugerem "retido na fonte". As duas
 * continuam editáveis depois.
 */
export function withTaxType(form: DirectTaxFormState, taxType: DirectTaxType | ""): DirectTaxFormState {
  if (taxType === "") {
    return { ...form, taxType };
  }
  return {
    ...form,
    taxType,
    sphere: suggestedSphere(taxType) ?? "",
    paymentDocument: suggestedPaymentDocument(taxType) ?? form.paymentDocument,
  };
}

/** Máscara da competência: só dígitos viram "mm/aaaa"; com barra digitada, fica como está. */
export function maskMonthYear(raw: string): string {
  const cleaned = raw.replace(/[^\d/]/g, "");
  if (cleaned.includes("/")) {
    return cleaned.slice(0, 7);
  }
  const digits = cleaned.slice(0, 6);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

/** Total mostrado ao vivo (R3): principal + multa + juros; campos vazios ou inválidos contam 0. */
export function liveTotal(form: DirectTaxFormState): number {
  const cents = (raw: string) => {
    const parsed = parseOptionalBRL(raw);
    return parsed.ok ? parsed.value : null;
  };
  return directTaxTotal({
    principalCents: cents(form.principalCents),
    fineCents: cents(form.fineCents),
    interestCents: cents(form.interestCents),
  });
}

/**
 * Converte o formulário no corpo da API, validando com as mesmas regras do servidor.
 * Multa e juros vazios vão como `null` (o shared grava 0 — CA-003-03).
 */
export function buildDirectTaxBody(
  form: DirectTaxFormState,
): { ok: true; body: DirectTaxInputRaw } | { ok: false; errors: DirectTaxFormErrors } {
  const errors: DirectTaxFormErrors = {};

  let principal = 0;
  if (form.principalCents.trim() === "") {
    errors.principalCents = "Informe o valor principal.";
  } else {
    const parsed = parseBRL(form.principalCents);
    if (parsed.ok) {
      principal = parsed.value;
    } else {
      errors.principalCents = parsed.error;
    }
  }
  const optional = (key: "fineCents" | "interestCents") => {
    const parsed = parseOptionalBRL(form[key]);
    if (parsed.ok) {
      return parsed.value;
    }
    errors[key] = parsed.error;
    return null;
  };
  const fine = optional("fineCents");
  const interest = optional("interestCents");

  let referencePeriod: string | null = null;
  if (form.referencePeriod.trim() !== "") {
    const parsed = parseMonthYear(form.referencePeriod);
    if (parsed.ok) {
      referencePeriod = parsed.value;
    } else {
      errors.referencePeriod = parsed.error;
    }
  }

  // Selects ainda sem escolha vão vazios: o schema do shared devolve as mensagens.
  const body = {
    taxType: form.taxType,
    sphere: form.sphere,
    paymentDocument: form.paymentDocument,
    revenueCode: form.revenueCode,
    referencePeriod,
    paymentDate: form.paymentDate,
    principalCents: principal,
    fineCents: fine,
    interestCents: interest,
    description: form.description,
    payer: form.payer,
    notes: form.notes,
  } as unknown as DirectTaxInputRaw;

  const validated = validateDirectTaxInput(body);
  if (!validated.ok) {
    for (const [field, message] of Object.entries(validated.fields)) {
      errors[field as keyof DirectTaxFormState] ??= message;
    }
  }
  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, body };
}
