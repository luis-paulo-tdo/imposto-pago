import { describe, expect, it } from "vitest";
import {
  categoryInputSchema,
  categoryInUseMessage,
  categoryNameKey,
  categoryNameSchema,
  DUPLICATE_CATEGORY,
  FIXED_CATEGORY_MESSAGE,
  isFixedCategory,
} from "../src/categories.js";

describe("categoryNameSchema", () => {
  it("CA-005-01: normaliza espaços para comparar nomes sem diferenciar maiúsculas", () => {
    expect(categoryNameSchema.parse("  Pet   shop ")).toBe("Pet shop");
    expect(categoryNameKey("mercado")).toBe(categoryNameKey(" Mercado "));
    expect(DUPLICATE_CATEGORY).toBe("Categoria já existe");
  });

  it("recusa nome vazio ou com mais de 40 caracteres", () => {
    expect(categoryNameSchema.safeParse("   ").error?.issues[0]?.message).toBe(
      "Informe o nome da categoria.",
    );
    expect(categoryNameSchema.safeParse("x".repeat(41)).error?.issues[0]?.message).toBe(
      "Use no máximo 40 caracteres.",
    );
    expect(categoryNameSchema.safeParse("x".repeat(40)).success).toBe(true);
  });

  it("categoryInputSchema exige o nome", () => {
    expect(categoryInputSchema.safeParse({}).success).toBe(false);
    expect(categoryInputSchema.parse({ name: "Pet" })).toEqual({ name: "Pet" });
  });
});

describe("mensagens das categorias", () => {
  it("CA-005-02: categoria em uso diz quantas compras, no singular e no plural", () => {
    expect(categoryInUseMessage(2)).toBe("Categoria em uso em 2 compras");
    expect(categoryInUseMessage(1)).toBe("Categoria em uso em 1 compra");
  });

  it("CA-005-06: reconhece a categoria fixa Outros", () => {
    expect(isFixedCategory("Outros")).toBe(true);
    expect(isFixedCategory(" outros ")).toBe(true);
    expect(isFixedCategory("Outros gastos")).toBe(false);
    expect(FIXED_CATEGORY_MESSAGE).toBe("A categoria Outros não pode ser alterada");
  });
});
