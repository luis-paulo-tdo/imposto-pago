import { describe, expect, it } from "vitest";
import {
  DEFAULT_CATEGORIES,
  personSchema,
  validatePersonName,
  validatePersonNames,
} from "../src/index.js";

describe("validatePersonName", () => {
  it("tira espaços das pontas", () => {
    expect(validatePersonName("  Usuário A  ")).toEqual({ ok: true, value: "Usuário A" });
  });

  it("recusa nome em branco", () => {
    const result = validatePersonName("   ");
    expect(result.ok).toBe(false);
  });

  it("aceita 40 caracteres e recusa 41", () => {
    expect(validatePersonName("a".repeat(40)).ok).toBe(true);
    const result = validatePersonName("a".repeat(41));
    expect(result).toEqual({ ok: false, error: "O nome pode ter no máximo 40 caracteres." });
  });
});

describe("validatePersonNames (seed)", () => {
  it("CA-001-04: aceita dois nomes válidos e diferentes, normalizados", () => {
    expect(validatePersonNames([" Usuário A", "Usuário B "])).toEqual({
      ok: true,
      value: ["Usuário A", "Usuário B"],
    });
  });

  it("CA-001-04: recusa nomes iguais sem diferenciar maiúsculas", () => {
    expect(validatePersonNames(["Usuário A", "usuário a"])).toEqual({
      ok: false,
      error: "Os nomes precisam ser diferentes entre si.",
    });
  });

  it("CA-001-04: exige exatamente dois nomes", () => {
    expect(validatePersonNames(["Usuário A"]).ok).toBe(false);
    expect(validatePersonNames(["A", "B", "C"]).ok).toBe(false);
  });

  it("CA-001-04: recusa a dupla se um dos nomes for inválido", () => {
    expect(validatePersonNames(["Usuário A", " "]).ok).toBe(false);
  });
});

describe("personSchema", () => {
  it("aceita o formato devolvido pela API", () => {
    const person = { id: "6f1c1f0e-8b7a-4c3d-9e2f-1a2b3c4d5e6f", name: "Usuário A" };
    expect(personSchema.parse(person)).toEqual(person);
  });

  it("recusa id que não é uuid", () => {
    expect(personSchema.safeParse({ id: "1", name: "Usuário A" }).success).toBe(false);
  });
});

describe("DEFAULT_CATEGORIES", () => {
  it("tem as 8 categorias padrão, sem repetição", () => {
    expect(DEFAULT_CATEGORIES).toHaveLength(8);
    expect(new Set(DEFAULT_CATEGORIES).size).toBe(8);
  });
});
