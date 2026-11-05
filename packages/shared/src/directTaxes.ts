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
