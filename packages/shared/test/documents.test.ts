import { describe, expect, it } from "vitest";
import {
  isValidAccessKey,
  isValidCnpj,
  normalizeAccessKey,
  normalizeCnpj,
} from "../src/index.js";

describe("CNPJ", () => {
  it("normaliza pontuação e caixa", () => {
    expect(normalizeCnpj("12.abc.345/01de-35")).toBe("12ABC34501DE35");
    expect(normalizeCnpj(" 11.222.333/0001-81 ")).toBe("11222333000181");
  });

  it("CA-002-07: aceita CNPJ numérico válido, com e sem pontuação", () => {
    expect(isValidCnpj("11.222.333/0001-81")).toBe(true);
    expect(isValidCnpj("11222333000181")).toBe(true);
  });

  it("CA-002-07: recusa CNPJ numérico com DV errado, tamanho errado ou repetido", () => {
    expect(isValidCnpj("11.222.333/0001-82")).toBe(false);
    expect(isValidCnpj("1122233300018")).toBe(false);
    expect(isValidCnpj("00000000000000")).toBe(false);
    expect(isValidCnpj("11111111111111")).toBe(false);
    expect(isValidCnpj("")).toBe(false);
  });

  it("CA-002-14: aceita o CNPJ alfanumérico 12.ABC.345/01DE-35 (também em minúsculas)", () => {
    // DV conferido à mão: A=17, B=18, C=19, D=20, E=21 (ASCII − 48) → 3 e 5.
    expect(isValidCnpj("12.ABC.345/01DE-35")).toBe(true);
    expect(isValidCnpj("12abc34501de35")).toBe(true);
  });

  it("CA-002-14: recusa 12.ABC.345/01DE-36 e letras nos dígitos verificadores", () => {
    expect(isValidCnpj("12.ABC.345/01DE-36")).toBe(false);
    expect(isValidCnpj("12ABC34501DE3A")).toBe(false);
    expect(isValidCnpj("12ABC34501D!35")).toBe(false);
  });
});

describe("chave de acesso", () => {
  // Exemplo do Manual de Integração da NF-e (chave numérica).
  const MANUAL = "52060433009911002506550120000007800267301615";

  it("CA-002-06: aceita a chave de exemplo do manual, com ou sem espaços", () => {
    expect(isValidAccessKey(MANUAL)).toBe(true);
    expect(isValidAccessKey("5206 0433 0099 1100 2506 5501 2000 0007 8002 6730 1615")).toBe(true);
    expect(normalizeAccessKey("5206 0433")).toBe("52060433");
  });

  it("CA-002-06: recusa 44 dígitos com DV inválido", () => {
    expect(isValidAccessKey(MANUAL.slice(0, 43) + "6")).toBe(false);
  });

  it("CA-002-06: recusa tamanho errado e letras fora da posição do CNPJ", () => {
    expect(isValidAccessKey(MANUAL.slice(0, 43))).toBe(false);
    expect(isValidAccessKey(MANUAL + "1")).toBe(false);
    expect(isValidAccessKey("A" + MANUAL.slice(1))).toBe(false);
    expect(isValidAccessKey(MANUAL.slice(0, 30) + "A" + MANUAL.slice(31))).toBe(false);
  });

  it("CA-002-14: aceita chave com CNPJ alfanumérico quando o DV (ASCII − 48) confere", () => {
    // Mesma chave do manual com o CNPJ trocado por 12ABC34501DE35. DV calculado à mão:
    // soma ponderada (pesos 2..9 da direita, A=17…E=21) = 889; 889 % 11 = 9; DV = 11 − 9 = 2.
    const base = "520604" + "12ABC34501DE35" + MANUAL.slice(20, 43);
    expect(isValidAccessKey(base + "2")).toBe(true);
    expect(isValidAccessKey(base.toLowerCase() + "2")).toBe(true);
    expect(isValidAccessKey(base + "1")).toBe(false);
  });
});
