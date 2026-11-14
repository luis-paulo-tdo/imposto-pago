import { describe, expect, it } from "vitest";
import {
  formatBRL,
  formatBRLInput,
  formatPercent,
  parseBRL,
  parseOptionalBRL,
} from "../src/index.js";

describe("formatBRL", () => {
  it("formata centavos como moeda brasileira", () => {
    expect(formatBRL(3145)).toBe("R$ 31,45");
    expect(formatBRL(0)).toBe("R$ 0,00");
    expect(formatBRL(100000)).toBe("R$ 1.000,00");
    expect(formatBRL(5)).toBe("R$ 0,05");
  });

  it("rejeita valores que não sejam centavos inteiros", () => {
    expect(() => formatBRL(31.45)).toThrow();
  });
});

describe("parseBRL", () => {
  it.each([
    ["1234", 123400],
    ["1234,5", 123450],
    ["1.234,56", 123456],
    ["100,00", 10000],
    ["31,45", 3145],
    ["0,05", 5],
    ["0", 0],
    ["R$ 1.000,00", 100000],
    ["  12,3 ", 1230],
    ["1.234.567,89", 123456789],
  ])("CA-002-01: lê %s como %i centavos", (raw, cents) => {
    expect(parseBRL(raw)).toEqual({ ok: true, value: cents });
  });

  it.each(["1,234.56", "12.5", "1,234", "12,345", "-10,00", "abc", "", "1.23,45", "1..000"])(
    "recusa %s sem adivinhar",
    (raw) => {
      expect(parseBRL(raw)).toEqual({ ok: false, error: "Valor inválido" });
    },
  );

  it("recusa valor que não cabe no banco", () => {
    expect(parseBRL("21.474.836,48")).toEqual({ ok: false, error: "Valor muito alto" });
    expect(parseBRL("21.474.836,47")).toEqual({ ok: true, value: 2_147_483_647 });
  });
});

describe("parseOptionalBRL", () => {
  it("campo vazio é nulo (não informado), não zero", () => {
    expect(parseOptionalBRL("  ")).toEqual({ ok: true, value: null });
    expect(parseOptionalBRL("0,00")).toEqual({ ok: true, value: 0 });
  });
});

describe("formatBRLInput", () => {
  it("volta ao formato digitável", () => {
    expect(formatBRLInput(123456)).toBe("1.234,56");
    expect(formatBRLInput(3145)).toBe("31,45");
    expect(parseBRL(formatBRLInput(987654321))).toEqual({ ok: true, value: 987654321 });
  });
});

describe("formatPercent", () => {
  it("CA-002-13: mostra a porcentagem com duas casas", () => {
    expect(formatPercent(31.45)).toBe("31,45%");
    expect(formatPercent(0)).toBe("0,00%");
    expect(formatPercent(100)).toBe("100,00%");
  });

  it("CA-004-02 / CA-004-09: com 1 casa, como no painel", () => {
    expect(formatPercent(30, 1)).toBe("30,0%");
    expect(formatPercent(87.7, 1)).toBe("87,7%");
    expect(formatPercent(31.45)).toBe("31,45%");
  });
});
