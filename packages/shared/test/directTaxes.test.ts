import { describe, expect, it } from "vitest";
import {
  DIRECT_TAX_TYPES,
  DIRECT_TAX_TYPE_LABELS,
  PAYMENT_DOCUMENT_LABELS,
  PAYMENT_DOCUMENTS,
  suggestedPaymentDocument,
  suggestedSphere,
  TAX_SPHERE_LABELS,
  TAX_SPHERES,
  type DirectTaxType,
} from "../src/index.js";

describe("rótulos", () => {
  it("todo tipo, esfera e forma tem rótulo em pt-BR", () => {
    expect(Object.keys(DIRECT_TAX_TYPE_LABELS)).toEqual([...DIRECT_TAX_TYPES]);
    expect(Object.keys(TAX_SPHERE_LABELS)).toEqual([...TAX_SPHERES]);
    expect(Object.keys(PAYMENT_DOCUMENT_LABELS)).toEqual([...PAYMENT_DOCUMENTS]);
  });
});

describe("suggestedSphere", () => {
  it("CA-003-01: IPVA sugere a esfera estadual", () => {
    expect(suggestedSphere("ipva")).toBe("estadual");
  });

  it("segue a tabela do modelo de dados para todos os tipos", () => {
    const expected: Record<DirectTaxType, string | null> = {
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
      das: "federal",
      ipva: "estadual",
      itcmd: "estadual",
      iptu: "municipal",
      itbi: "municipal",
      iss: "municipal",
      taxas_licenciamento: null,
      outro: null,
    };
    for (const type of DIRECT_TAX_TYPES) {
      expect(suggestedSphere(type), type).toBe(expected[type]);
    }
  });

  it("R7 / D-06: DAS é federal", () => {
    expect(suggestedSphere("das")).toBe("federal");
  });
});

describe("suggestedPaymentDocument", () => {
  it("CA-003-04: IRRF (e INSS) sugerem a forma retido na fonte", () => {
    expect(suggestedPaymentDocument("irrf")).toBe("retido_na_fonte");
    expect(suggestedPaymentDocument("inss")).toBe("retido_na_fonte");
  });

  it("demais tipos não têm forma sugerida", () => {
    for (const type of DIRECT_TAX_TYPES.filter((t) => t !== "irrf" && t !== "inss")) {
      expect(suggestedPaymentDocument(type), type).toBeNull();
    }
  });
});
