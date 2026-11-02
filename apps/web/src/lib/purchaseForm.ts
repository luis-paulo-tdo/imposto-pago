import {
  formatBRLInput,
  parseBRL,
  parseOptionalBRL,
  validatePurchaseInput,
  type DocumentType,
  type FieldErrors,
  type Payer,
  type Purchase,
  type PurchaseInputRaw,
  type TaxSource,
} from "@imposto-pago/shared";

/** Estado do formulário: tudo como o usuário digitou (texto); vira centavos só ao salvar. */
export interface PurchaseFormState {
  purchaseDate: string;
  merchantName: string;
  merchantCnpj: string;
  documentType: DocumentType;
  accessKey: string;
  totalCents: string;
  taxTotalCents: string;
  taxFederalCents: string;
  taxStateCents: string;
  taxMunicipalCents: string;
  taxSource: TaxSource;
  categoryId: string;
  payer: Payer;
  notes: string;
}

export type FormErrors = Partial<Record<keyof PurchaseFormState, string>>;

export const SPHERE_FIELDS = ["taxFederalCents", "taxStateCents", "taxMunicipalCents"] as const;

/** Detalhes que ficam no bloco "Mais detalhes" (abre sozinho se algum deles tiver erro). */
export const DETAIL_FIELDS: (keyof PurchaseFormState)[] = [
  "documentType",
  "accessKey",
  "merchantCnpj",
  ...SPHERE_FIELDS,
  "taxSource",
  "notes",
];

export function emptyForm(today: string, payer: Payer): PurchaseFormState {
  return {
    purchaseDate: today,
    merchantName: "",
    merchantCnpj: "",
    documentType: "nfce",
    accessKey: "",
    totalCents: "",
    taxTotalCents: "",
    taxFederalCents: "",
    taxStateCents: "",
    taxMunicipalCents: "",
    taxSource: "nota",
    categoryId: "",
    payer,
    notes: "",
  };
}

const centsText = (v: number | null) => (v === null ? "" : formatBRLInput(v));

/** Preenche o formulário de edição com uma compra salva. */
export function formFromPurchase(p: Purchase): PurchaseFormState {
  return {
    purchaseDate: p.purchaseDate,
    merchantName: p.merchantName,
    merchantCnpj: p.merchantCnpj ?? "",
    documentType: p.documentType,
    accessKey: p.accessKey ?? "",
    totalCents: formatBRLInput(p.totalCents),
    // Com esferas, o total é a soma delas e é mostrado à parte.
    taxTotalCents:
      p.taxFederalCents === null && p.taxStateCents === null && p.taxMunicipalCents === null
        ? centsText(p.taxTotalCents)
        : "",
    taxFederalCents: centsText(p.taxFederalCents),
    taxStateCents: centsText(p.taxStateCents),
    taxMunicipalCents: centsText(p.taxMunicipalCents),
    taxSource: p.taxSource,
    categoryId: p.categoryId,
    payer: p.payer,
    notes: p.notes ?? "",
  };
}

/**
 * Soma das esferas digitadas (R2). `null` quando nenhuma esfera válida foi preenchida —
 * aí o total de tributos é digitado à mão.
 */
export function sphereSum(form: PurchaseFormState): number | null {
  let sum: number | null = null;
  for (const field of SPHERE_FIELDS) {
    const parsed = parseOptionalBRL(form[field]);
    if (parsed.ok && parsed.value !== null) {
      sum = (sum ?? 0) + parsed.value;
    }
  }
  return sum;
}

/** Texto mostrado no campo de tributos: a soma das esferas (somente leitura) ou o que foi digitado. */
export function taxTotalDisplay(form: PurchaseFormState): { value: string; readOnly: boolean } {
  const sum = sphereSum(form);
  return sum === null
    ? { value: form.taxTotalCents, readOnly: false }
    : { value: formatBRLInput(sum), readOnly: true };
}

/** O tributo está vazio ("não informado" — R4)? */
export function isTaxEmpty(form: PurchaseFormState): boolean {
  return sphereSum(form) === null && form.taxTotalCents.trim() === "";
}

const MONEY_FIELDS = ["totalCents", "taxTotalCents", ...SPHERE_FIELDS] as const;

/**
 * Converte o formulário no corpo da API, validando com as mesmas regras do servidor.
 * Valores no formato brasileiro inválidos viram "Valor inválido" no próprio campo.
 */
export function buildPurchaseBody(
  form: PurchaseFormState,
): { ok: true; body: PurchaseInputRaw } | { ok: false; errors: FormErrors } {
  const errors: FormErrors = {};
  const money: Partial<Record<(typeof MONEY_FIELDS)[number], number | null>> = {};
  for (const field of MONEY_FIELDS) {
    if (field === "totalCents" && form.totalCents.trim() === "") {
      errors.totalCents = "Informe o valor da compra.";
      continue;
    }
    const parsed = field === "totalCents" ? parseBRL(form[field]) : parseOptionalBRL(form[field]);
    if (parsed.ok) {
      money[field] = parsed.value;
    } else {
      errors[field] = parsed.error;
    }
  }
  if (form.categoryId === "") {
    errors.categoryId = "Escolha a categoria.";
  }

  const body: PurchaseInputRaw = {
    purchaseDate: form.purchaseDate,
    merchantName: form.merchantName,
    merchantCnpj: form.merchantCnpj,
    documentType: form.documentType,
    accessKey: form.accessKey,
    totalCents: money.totalCents ?? 0,
    taxTotalCents: money.taxTotalCents ?? null,
    taxFederalCents: money.taxFederalCents ?? null,
    taxStateCents: money.taxStateCents ?? null,
    taxMunicipalCents: money.taxMunicipalCents ?? null,
    taxSource: form.taxSource,
    categoryId: form.categoryId,
    payer: form.payer,
    notes: form.notes,
  };

  const validated = validatePurchaseInput(body);
  if (!validated.ok) {
    for (const [field, message] of Object.entries(validated.fields as FieldErrors)) {
      errors[field as keyof PurchaseFormState] ??= message;
    }
  }
  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, body };
}
