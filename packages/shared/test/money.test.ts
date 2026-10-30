import { describe, expect, it } from "vitest";
import { formatBRL } from "../src/index.js";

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
