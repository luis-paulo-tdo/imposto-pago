import { describe, expect, it } from "vitest";
import {
  normalizeTaxes,
  purchaseAmounts,
  summarizePurchases,
  validatePurchaseInput,
  type PurchaseInputRaw,
} from "../src/index.js";

const CATEGORY = "6f1c1f0e-8b7a-4c3d-9e2f-1a2b3c4d5e6f";

function input(overrides: Partial<PurchaseInputRaw> = {}): PurchaseInputRaw {
  return {
    purchaseDate: "2026-11-02",
    merchantName: "Mercado X",
    merchantCnpj: null,
    documentType: "nfce",
    accessKey: null,
    totalCents: 10000,
    taxTotalCents: 3145,
    taxFederalCents: null,
    taxStateCents: null,
    taxMunicipalCents: null,
    taxSource: "nota",
    categoryId: CATEGORY,
    payer: "joint",
    notes: null,
    ...overrides,
  };
}

describe("normalizeTaxes", () => {
  const base = {
    taxTotalCents: null,
    taxFederalCents: null,
    taxStateCents: null,
    taxMunicipalCents: null,
    taxSource: "nota" as const,
  };

  it("CA-002-02: federal 10,00 + estadual 18,00 + municipal vazio = 28,00; municipal continua nulo", () => {
    const r = normalizeTaxes({
      ...base,
      taxTotalCents: 9999,
      taxFederalCents: 1000,
      taxStateCents: 1800,
    });
    expect(r.taxTotalCents).toBe(2800);
    expect(r.taxMunicipalCents).toBeNull();
    expect(r.taxSource).toBe("nota");
  });

  it("só o total informado: esferas ficam vazias", () => {
    const r = normalizeTaxes({ ...base, taxTotalCents: 3145 });
    expect(r).toEqual({ ...base, taxTotalCents: 3145 });
  });

  it("CA-002-04: sem tributo, fica nulo e a origem vira 'não sei'", () => {
    const r = normalizeTaxes({ ...base, taxSource: "nota" });
    expect(r.taxTotalCents).toBeNull();
    expect(r.taxSource).toBe("desconhecido");
  });

  it("CA-002-04: R$ 0,00 digitado continua zero (não é 'não informado')", () => {
    const r = normalizeTaxes({ ...base, taxTotalCents: 0 });
    expect(r.taxTotalCents).toBe(0);
    expect(r.taxSource).toBe("nota");
  });
});

describe("validatePurchaseInput", () => {
  it("CA-002-01: aceita a compra do exemplo", () => {
    const r = validatePurchaseInput(input());
    expect(r.ok).toBe(true);
  });

  it("CA-002-03: tributos maiores que o total → mensagem exata", () => {
    const r = validatePurchaseInput(input({ totalCents: 5000, taxTotalCents: 6000 }));
    expect(r).toEqual({
      ok: false,
      fields: { taxTotalCents: "Tributos não podem ser maiores que o valor da compra" },
    });
  });

  it("CA-002-03: vale também quando o total vem da soma das esferas", () => {
    const r = validatePurchaseInput(
      input({ totalCents: 5000, taxTotalCents: null, taxFederalCents: 3000, taxStateCents: 3000 }),
    );
    expect(r.ok).toBe(false);
  });

  it("CA-002-04: tributo vazio é aceito como não informado", () => {
    const r = validatePurchaseInput(input({ taxTotalCents: null }));
    expect(r.ok && r.value.taxTotalCents).toBeNull();
    expect(r.ok && r.value.taxSource).toBe("desconhecido");
  });

  it("CA-002-06 / CA-002-07: mensagens de chave e CNPJ inválidos", () => {
    const r = validatePurchaseInput(
      input({ merchantCnpj: "11.222.333/0001-82", accessKey: "1".repeat(44) }),
    );
    expect(r).toEqual({
      ok: false,
      fields: { merchantCnpj: "CNPJ inválido", accessKey: "Chave de acesso inválida" },
    });
  });

  it("CA-002-14: CNPJ alfanumérico é aceito e gravado sem pontuação, em maiúsculas", () => {
    const r = validatePurchaseInput(input({ merchantCnpj: "12.abc.345/01de-35" }));
    expect(r.ok && r.value.merchantCnpj).toBe("12ABC34501DE35");
  });

  it("CA-002-15: CNPJ e chave vazios são aceitos como nulos", () => {
    const r = validatePurchaseInput(input({ merchantCnpj: "  ", accessKey: "" }));
    expect(r.ok && r.value.merchantCnpj).toBeNull();
    expect(r.ok && r.value.accessKey).toBeNull();
  });

  it("recusa estabelecimento vazio, valor zero e data inexistente", () => {
    const r = validatePurchaseInput(
      input({ merchantName: "  ", totalCents: 0, purchaseDate: "2026-02-30" }),
    );
    expect(r).toEqual({
      ok: false,
      fields: {
        merchantName: "Informe o estabelecimento.",
        totalCents: "O valor da compra deve ser maior que zero.",
        purchaseDate: "Data inválida.",
      },
    });
  });

  it("valores com centavos quebrados são recusados", () => {
    expect(validatePurchaseInput(input({ totalCents: 100.5 })).ok).toBe(false);
  });
});

describe("purchaseAmounts", () => {
  it("CA-002-13: total 100,00 e tributos 31,45 → sem imposto 68,55 e 31,45%", () => {
    expect(purchaseAmounts(10000, 3145)).toEqual({
      totalCents: 10000,
      taxCents: 3145,
      netCents: 6855,
      taxPercent: 31.45,
    });
  });

  it("CA-002-13: tributo não informado → sem valor sem imposto e sem %", () => {
    expect(purchaseAmounts(8000, null)).toEqual({
      totalCents: 8000,
      taxCents: null,
      netCents: null,
      taxPercent: null,
    });
  });

  it("arredonda a % para duas casas", () => {
    expect(purchaseAmounts(300, 100).taxPercent).toBe(33.33);
    expect(purchaseAmounts(300, 200).taxPercent).toBe(66.67);
  });
});

describe("summarizePurchases", () => {
  it("CA-002-09: soma totais e impostos; % só sobre compras com tributo informado", () => {
    const s = summarizePurchases([
      { totalCents: 10000, taxTotalCents: 3145 },
      { totalCents: 8000, taxTotalCents: null },
      { totalCents: 5000, taxTotalCents: 0 },
    ]);
    expect(s).toEqual({
      count: 3,
      totalCents: 23000,
      taxCents: 3145,
      taxedTotalCents: 15000,
      taxPercent: 20.97,
      untaxedCount: 1,
    });
  });

  it("lista vazia ou só sem tributo: % nulo", () => {
    expect(summarizePurchases([]).taxPercent).toBeNull();
    expect(summarizePurchases([{ totalCents: 100, taxTotalCents: null }]).taxPercent).toBeNull();
  });
});
