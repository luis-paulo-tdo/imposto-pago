import { describe, expect, it } from "vitest";
import {
  formatDateBR,
  formatMonthLong,
  formatMonthShort,
  formatMonthYear,
  INVALID_MONTH_YEAR,
  isIsoDate,
  isMonthStart,
  monthRange,
  monthsInRange,
  parseMonthYear,
  PERIOD_PRESET_LABELS,
  PERIOD_PRESETS,
  periodPreset,
  todayInSaoPaulo,
} from "../src/index.js";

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

describe("parseMonthYear / formatMonthYear (competência)", () => {
  it("CA-003-05: competência 09/2026 vira o primeiro dia do mês", () => {
    expect(parseMonthYear("09/2026")).toEqual({ ok: true, value: "2026-09-01" });
    expect(parseMonthYear("9/2026")).toEqual({ ok: true, value: "2026-09-01" });
    expect(parseMonthYear(" 12/2025 ")).toEqual({ ok: true, value: "2025-12-01" });
  });

  it("recusa mês fora de 1–12, ano com 2 dígitos e texto solto", () => {
    for (const raw of ["00/2026", "13/2026", "09/26", "2026-09", "set/2026", "", "09/2026/01"]) {
      expect(parseMonthYear(raw)).toEqual({ ok: false, error: INVALID_MONTH_YEAR });
    }
  });

  it("mostra mm/aaaa e só aceita o primeiro dia do mês", () => {
    expect(formatMonthYear("2026-09-01")).toBe("09/2026");
    expect(isMonthStart("2026-09-01")).toBe(true);
    expect(isMonthStart("2026-09-15")).toBe(false);
    expect(isMonthStart("2026-13-01")).toBe(false);
    expect(() => formatMonthYear("2026-09-15")).toThrow();
  });
});

describe("periodPreset (spec 004, R4)", () => {
  it("este mês e mês anterior", () => {
    expect(periodPreset("este_mes", "2026-11-14")).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(periodPreset("mes_anterior", "2026-11-14")).toEqual({ from: "2026-10-01", to: "2026-10-31" });
    expect(periodPreset("mes_anterior", "2026-03-31")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
  });

  it("mês anterior a janeiro é dezembro do ano anterior", () => {
    expect(periodPreset("mes_anterior", "2027-01-05")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
  });

  it("este ano e ano anterior", () => {
    expect(periodPreset("este_ano", "2026-11-14")).toEqual({ from: "2026-01-01", to: "2026-12-31" });
    expect(periodPreset("ano_anterior", "2027-01-05")).toEqual({ from: "2026-01-01", to: "2026-12-31" });
  });

  it("todos os períodos prontos têm rótulo em português", () => {
    expect(PERIOD_PRESETS.map((p) => PERIOD_PRESET_LABELS[p])).toEqual([
      "Este mês",
      "Mês anterior",
      "Este ano",
      "Ano anterior",
    ]);
  });
});

describe("monthsInRange", () => {
  it("CA-004-05: este ano vai de janeiro até o mês atual", () => {
    expect(monthsInRange("2026-01-01", "2026-12-31", "2026-11-14")).toEqual([
      "2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06",
      "2026-07", "2026-08", "2026-09", "2026-10", "2026-11",
    ]);
  });

  it("período passado inteiro, atravessando a virada do ano", () => {
    expect(monthsInRange("2025-11-15", "2026-02-10", "2026-11-14")).toEqual([
      "2025-11", "2025-12", "2026-01", "2026-02",
    ]);
  });

  it("um mês só; e vazio se o período começa no futuro", () => {
    expect(monthsInRange("2026-10-01", "2026-10-31", "2026-11-14")).toEqual(["2026-10"]);
    expect(monthsInRange("2027-01-01", "2027-12-31", "2026-11-14")).toEqual([]);
  });
});

describe("formatMonthShort / formatMonthLong", () => {
  it("rótulos do gráfico", () => {
    expect(formatMonthShort("2026-10")).toBe("out/2026");
    expect(formatMonthShort("2027-01")).toBe("jan/2027");
    expect(formatMonthLong("2026-03")).toBe("março/2026");
    expect(() => formatMonthShort("2026-13")).toThrow();
  });
});
