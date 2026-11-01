import { z } from "zod";
import type { Person } from "./people.js";

/**
 * "Quem pagou" (spec 001, R5/R6): uma pessoa da casa ou a casa em conjunto
 * (conta compartilhada). "Casa (conjunto)" é uma opção própria: nunca é uma
 * pessoa e não divide valores entre as pessoas.
 */
export const JOINT_PAYER = "joint";
export const JOINT_PAYER_LABEL = "Casa (conjunto)";

/** Valor de "quem pagou" trafegado na API: `"joint"` ou o id (uuid) de uma pessoa. */
export const payerSchema = z.union([z.literal(JOINT_PAYER), z.uuid()]);

export type Payer = z.infer<typeof payerSchema>;

export interface PayerOption {
  value: Payer;
  label: string;
}

const byName = new Intl.Collator("pt-BR", { sensitivity: "base" });

/**
 * Opções do campo "quem pagou": pessoas em ordem alfabética e, por último,
 * "Casa (conjunto)". O padrão é a pessoa atual (H3); sem pessoa atual
 * reconhecida, o padrão é a primeira pessoa da lista.
 */
export function payerOptions(
  people: readonly Person[],
  currentPersonId: string | null,
): { options: PayerOption[]; defaultValue: Payer } {
  const sorted = [...people].sort((a, b) => byName.compare(a.name, b.name));
  const options: PayerOption[] = [
    ...sorted.map((p) => ({ value: p.id, label: p.name })),
    { value: JOINT_PAYER, label: JOINT_PAYER_LABEL },
  ];
  const current = sorted.find((p) => p.id === currentPersonId);
  const defaultValue: Payer = current?.id ?? sorted[0]?.id ?? JOINT_PAYER;
  return { options, defaultValue };
}
