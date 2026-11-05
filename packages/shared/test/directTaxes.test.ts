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
  directTaxTotal,
  INVALID_MONTH_YEAR,
  MAX_CENTS,
  summarizeDirectTaxes,
  validateDirectTaxInput,
  type DirectTaxInputRaw,
  type DirectTaxType,
} from "../src/index.js";

function input(overrides: Partial<DirectTaxInputRaw> = {}): DirectTaxInputRaw {
  return {
    taxType: "ipva",
    sphere: "estadual",
    paymentDocument: "dae",
    revenueCode: null,
    referencePeriod: null,
    paymentDate: "2026-10-15",
    principalCents: 100000,
    fineCents: 2000,
    interestCents: 500,
    description: "IPVA carro — 2ª parcela",
    payer: "joint",
    notes: null,
    ...overrides,
  };
}

function fieldsOf(raw: unknown) {
  const result = validateDirectTaxInput(raw);
  if (result.ok) {
    throw new Error("esperava erro");
  }
  return result.fields;
}

function valueOf(raw: unknown) {
  const result = validateDirectTaxInput(raw);
  if (!result.ok) {
    throw new Error(JSON.stringify(result.fields));
  }
  return result.value;
}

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

describe("directTaxTotal", () => {
  it("CA-003-02: principal R$ 1.000,00 + multa R$ 20,00 + juros R$ 5,00 = R$ 1.025,00", () => {
    expect(directTaxTotal({ principalCents: 100000, fineCents: 2000, interestCents: 500 })).toBe(102500);
  });

  it("vazio conta como 0", () => {
    expect(directTaxTotal({ principalCents: 100000, fineCents: null, interestCents: null })).toBe(100000);
    expect(directTaxTotal({ principalCents: null, fineCents: null, interestCents: null })).toBe(0);
  });
});

describe("validateDirectTaxInput", () => {
  it("aceita um lançamento completo", () => {
    const value = valueOf(input({ referencePeriod: "2026-09-01", revenueCode: " 0211 " }));
    expect(value.principalCents).toBe(100000);
    expect(value.fineCents).toBe(2000);
    expect(value.interestCents).toBe(500);
    expect(value.referencePeriod).toBe("2026-09-01");
    expect(value.revenueCode).toBe("0211");
  });

  it("CA-003-03: multa e juros vazios ou ausentes viram R$ 0,00", () => {
    expect(valueOf(input({ fineCents: null, interestCents: null }))).toMatchObject({
      fineCents: 0,
      interestCents: 0,
    });
    const { fineCents: _f, interestCents: _i, ...semMultaJuros } = input();
    expect(valueOf(semMultaJuros)).toMatchObject({ fineCents: 0, interestCents: 0 });
  });

  it("R3: total enviado no corpo é descartado (nunca digitado)", () => {
    const value = valueOf({ ...input(), totalCents: 1 });
    expect("totalCents" in value).toBe(false);
  });

  it("R2: aceita esfera diferente da sugerida", () => {
    expect(valueOf(input({ taxType: "ipva", sphere: "federal" })).sphere).toBe("federal");
  });

  it("principal precisa ser maior que zero; multa e juros não podem ser negativos", () => {
    expect(fieldsOf(input({ principalCents: 0 })).principalCents).toBe(
      "O valor principal deve ser maior que zero.",
    );
    expect(fieldsOf(input({ fineCents: -1 })).fineCents).toBe("Valor inválido");
    expect(fieldsOf(input({ interestCents: 1.5 })).interestCents).toBe("Valor inválido");
  });

  it("R1 do plano: soma acima do limite do banco é recusada", () => {
    expect(
      fieldsOf(input({ principalCents: MAX_CENTS, fineCents: 1, interestCents: 0 })).principalCents,
    ).toBe("Valor muito alto");
  });

  it("competência só no primeiro dia do mês; data de pagamento precisa existir", () => {
    expect(fieldsOf(input({ referencePeriod: "2026-09-15" })).referencePeriod).toBe(INVALID_MONTH_YEAR);
    expect(fieldsOf(input({ paymentDate: "2026-02-30" })).paymentDate).toBe("Data inválida.");
  });

  it("tipo, esfera e forma obrigatórios, com mensagens em pt-BR", () => {
    const fields = fieldsOf({ ...input(), taxType: "x", sphere: null, paymentDocument: undefined });
    expect(fields.taxType).toBe("Escolha o tipo de tributo.");
    expect(fields.sphere).toBe("Escolha a esfera.");
    expect(fields.paymentDocument).toBe("Escolha a forma de pagamento.");
  });

  it("limita código de receita, descrição e observações; vazio vira nulo", () => {
    expect(fieldsOf(input({ revenueCode: "1".repeat(21) })).revenueCode).toBe(
      "Use no máximo 20 caracteres.",
    );
    expect(fieldsOf(input({ description: "x".repeat(201) })).description).toBe(
      "Use no máximo 200 caracteres.",
    );
    expect(fieldsOf(input({ notes: "x".repeat(1001) })).notes).toBe("Use no máximo 1000 caracteres.");
    expect(valueOf(input({ description: "   ", notes: "" }))).toMatchObject({
      description: null,
      notes: null,
    });
  });
});

describe("summarizeDirectTaxes", () => {
  it("CA-003-07: soma principal, multa + juros e total", () => {
    expect(
      summarizeDirectTaxes([
        { principalCents: 100000, fineCents: 2000, interestCents: 500 },
        { principalCents: 30000, fineCents: 0, interestCents: 0 },
      ]),
    ).toEqual({ count: 2, principalCents: 130000, fineInterestCents: 2500, totalCents: 132500 });
    expect(summarizeDirectTaxes([])).toEqual({
      count: 0,
      principalCents: 0,
      fineInterestCents: 0,
      totalCents: 0,
    });
  });
});
