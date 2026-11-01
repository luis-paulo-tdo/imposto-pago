import { describe, expect, it } from "vitest";
import {
  JOINT_PAYER,
  JOINT_PAYER_LABEL,
  payerOptions,
  payerSchema,
  type Person,
} from "../src/index.js";

const A: Person = { id: "6f1c1f0e-8b7a-4c3d-9e2f-1a2b3c4d5e6f", name: "Usuário A" };
const B: Person = { id: "0d9e8f7a-6b5c-4d3e-8f1a-2b3c4d5e6f70", name: "Usuário B" };

describe("payerOptions", () => {
  it("CA-001-06: vem com a pessoa atual e oferece a outra pessoa e Casa (conjunto)", () => {
    const { options, defaultValue } = payerOptions([B, A], A.id);
    expect(defaultValue).toBe(A.id);
    expect(options).toEqual([
      { value: A.id, label: "Usuário A" },
      { value: B.id, label: "Usuário B" },
      { value: JOINT_PAYER, label: "Casa (conjunto)" },
    ]);
  });

  it("CA-001-06: com Usuário B atual, o padrão é Usuário B", () => {
    expect(payerOptions([A, B], B.id).defaultValue).toBe(B.id);
  });

  it("ordena as pessoas sem diferenciar maiúsculas e acentos", () => {
    const people: Person[] = [
      { id: A.id, name: "zé" },
      { id: B.id, name: "Ágata" },
    ];
    expect(payerOptions(people, null).options.map((o) => o.label)).toEqual([
      "Ágata",
      "zé",
      JOINT_PAYER_LABEL,
    ]);
  });

  it("sem pessoa atual reconhecida, o padrão é a primeira pessoa", () => {
    expect(payerOptions([B, A], "inexistente").defaultValue).toBe(A.id);
  });
});

describe("payerSchema", () => {
  it("aceita joint e uuid de pessoa", () => {
    expect(payerSchema.parse("joint")).toBe("joint");
    expect(payerSchema.parse(A.id)).toBe(A.id);
  });

  it("recusa qualquer outro valor", () => {
    expect(payerSchema.safeParse("casa").success).toBe(false);
    expect(payerSchema.safeParse("").success).toBe(false);
  });
});
