import { describe, expect, it } from "vitest";
import {
  csvFileName,
  csvMoney,
  directTaxesCsv,
  purchasesCsv,
  toCsv,
} from "../src/csv.js";
import type { DirectTax } from "../src/directTaxes.js";
import type { Purchase } from "../src/purchases.js";

const PERSON_A = "11111111-1111-4111-8111-111111111111";
const PEOPLE = new Map([[PERSON_A, "Usuário A"]]);

function purchase(overrides: Partial<Purchase> = {}): Purchase {
  return {
    id: "22222222-2222-4222-8222-222222222222",
    purchaseDate: "2026-10-15",
    merchantName: "Padaria São João",
    merchantCnpj: "12345678000195",
    documentType: "nfce",
    accessKey: null,
    totalCents: 123456,
    taxTotalCents: 30000,
    taxFederalCents: 10000,
    taxStateCents: 20000,
    taxMunicipalCents: null,
    taxSource: "nota",
    categoryId: "33333333-3333-4333-8333-333333333333",
    categoryName: "Mercado",
    payer: PERSON_A,
    createdByUserId: PERSON_A,
    notes: null,
    createdAt: "2026-10-15T12:00:00.000Z",
    updatedAt: "2026-10-15T12:00:00.000Z",
    ...overrides,
  };
}

function ipva(overrides: Partial<DirectTax> = {}): DirectTax {
  return {
    id: "44444444-4444-4444-8444-444444444444",
    taxType: "ipva",
    sphere: "estadual",
    paymentDocument: "boleto",
    revenueCode: null,
    referencePeriod: "2026-01-01",
    paymentDate: "2026-02-10",
    principalCents: 100000,
    fineCents: 2000,
    interestCents: 500,
    totalCents: 102500,
    description: "Carro",
    payer: "joint",
    createdByUserId: PERSON_A,
    notes: null,
    createdAt: "2026-02-10T12:00:00.000Z",
    updatedAt: "2026-02-10T12:00:00.000Z",
    ...overrides,
  };
}

function lines(csv: string): string[] {
  return csv.slice(1).split("\r\n").slice(0, -1);
}

describe("toCsv", () => {
  it("CA-005-03: começa com BOM, separa com ; e termina cada linha com \r\n", () => {
    const csv = toCsv(["A", "B"], [["1", "2"]]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.slice(1)).toBe("A;B\r\n1;2\r\n");
  });

  it("põe aspas quando o texto tem ;, aspas, quebra de linha ou começa com espaço", () => {
    const csv = toCsv(["X"], [["a;b"], ['diz "oi"'], ["linha 1\nlinha 2"], [" recuado"], [null], [""]]);
    expect(lines(csv)).toEqual(["X", '"a;b"', '"diz ""oi"""', '"linha 1\nlinha 2"', '" recuado"', "", ""]);
  });

  it("neutraliza texto que o Excel leria como fórmula", () => {
    expect(lines(toCsv(["X"], [["=SOMA(A1)"], ["+1"], ["-2"], ["@x"]])).slice(1)).toEqual([
      "'=SOMA(A1)",
      "'+1",
      "'-2",
      "'@x",
    ]);
  });
});

describe("csvMoney", () => {
  it("CA-005-03: centavos no formato do Excel em pt-BR, sem R$", () => {
    expect(csvMoney(123456)).toBe("1.234,56");
    expect(csvMoney(5)).toBe("0,05");
    expect(csvMoney(0)).toBe("0,00");
  });

  it("nulo vira célula vazia, nunca zero (P5)", () => {
    expect(csvMoney(null)).toBeNull();
  });
});

describe("purchasesCsv", () => {
  it("CA-005-03: cabeçalho em português, acentos, datas dd/mm/aaaa e valores 1.234,56", () => {
    const csv = purchasesCsv([purchase()], PEOPLE);
    expect(lines(csv)).toEqual([
      "Data;Estabelecimento;CNPJ;Documento;Chave de acesso;Categoria;Quem pagou;Valor total;" +
        "Tributos (total);Tributo federal;Tributo estadual;Tributo municipal;Sem imposto;" +
        "Origem do tributo;Observações",
      "15/10/2026;Padaria São João;12345678000195;NFC-e;;Mercado;Usuário A;1.234,56;" +
        "300,00;100,00;200,00;;934,56;Informado na nota;",
    ]);
  });

  it("CA-005-03: compra sem tributo informado deixa tributos e sem imposto vazios", () => {
    const csv = purchasesCsv(
      [
        purchase({
          taxTotalCents: null,
          taxFederalCents: null,
          taxStateCents: null,
          taxMunicipalCents: null,
          taxSource: "desconhecido",
          payer: "joint",
          documentType: "recibo",
          merchantCnpj: null,
          notes: "feira; pagou em dinheiro",
        }),
      ],
      PEOPLE,
    );
    expect(lines(csv)[1]).toBe(
      '15/10/2026;Padaria São João;;Recibo;;Mercado;Casa (conjunto);1.234,56;;;;;;Não sei;"feira; pagou em dinheiro"',
    );
  });

  it("mantém a ordem recebida e lista vazia gera só o cabeçalho", () => {
    const csv = purchasesCsv(
      [purchase({ merchantName: "B" }), purchase({ merchantName: "A" })],
      PEOPLE,
    );
    expect(lines(csv).slice(1).map((l) => l.split(";")[1])).toEqual(["B", "A"]);
    expect(lines(purchasesCsv([], PEOPLE))).toHaveLength(1);
  });
});

describe("directTaxesCsv", () => {
  it("CA-005-04: IPVA com principal, multa, juros e total", () => {
    const csv = directTaxesCsv([ipva()], PEOPLE);
    expect(lines(csv)).toEqual([
      "Data de pagamento;Tipo;Esfera;Forma de pagamento;Código da receita;Competência;Descrição;" +
        "Quem pagou;Principal;Multa;Juros;Total;Observações",
      "10/02/2026;IPVA;Estadual;Boleto;;01/2026;Carro;Casa (conjunto);1.000,00;20,00;5,00;1.025,00;",
    ]);
  });

  it("sem competência deixa a célula vazia e mostra a pessoa pelo nome", () => {
    const csv = directTaxesCsv([ipva({ referencePeriod: null, payer: PERSON_A })], PEOPLE);
    expect(lines(csv)[1]?.split(";").slice(5, 8)).toEqual(["", "Carro", "Usuário A"]);
  });
});

describe("csvFileName", () => {
  it("usa o período no nome do arquivo", () => {
    expect(csvFileName("compras", "2026-10-01", "2026-10-31")).toBe(
      "compras_2026-10-01_a_2026-10-31.csv",
    );
    expect(csvFileName("tributos")).toBe("tributos.csv");
  });
});
