import { describe, expect, it } from "vitest";
import { formatDateBR, isIsoDate, monthRange, todayInSaoPaulo } from "../src/index.js";

describe("todayInSaoPaulo", () => {
  it("CA-002-01: data padrão é o dia em São Paulo, não em UTC", () => {
    // 02/11/2026 às 01:30 UTC ainda é 01/11/2026 às 22:30 em São Paulo (UTC−3).
    expect(todayInSaoPaulo(new Date("2026-11-02T01:30:00Z"))).toBe("2026-11-01");
    expect(todayInSaoPaulo(new Date("2026-11-02T03:00:00Z"))).toBe("2026-11-02");
    expect(todayInSaoPaulo(new Date("2026-12-31T23:59:00Z"))).toBe("2026-12-31");
  });
});

describe("isIsoDate", () => {
  it("aceita só datas que existem", () => {
    expect(isIsoDate("2026-11-02")).toBe(true);
    expect(isIsoDate("2028-02-29")).toBe(true);
    expect(isIsoDate("2026-02-29")).toBe(false);
    expect(isIsoDate("2026-13-01")).toBe(false);
    expect(isIsoDate("02/11/2026")).toBe(false);
    expect(isIsoDate("2026-1-2")).toBe(false);
  });
});

describe("formatDateBR", () => {
  it("mostra dd/mm/aaaa", () => {
    expect(formatDateBR("2026-11-02")).toBe("02/11/2026");
    expect(() => formatDateBR("2026-02-30")).toThrow();
  });
});

describe("monthRange", () => {
  it("CA-002-08: período padrão do filtro é o mês da data", () => {
    expect(monthRange("2026-11-02")).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(monthRange("2026-02-10")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(monthRange("2028-02-10")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
    expect(monthRange("2026-12-31")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
  });
});
