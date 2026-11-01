import { parseArgs } from "node:util";
import { personNameKey, validatePersonName, validatePersonNames } from "@imposto-pago/shared";
import type { Db } from "./client.js";
import { seed, seedNeedsPeople, SeedInputError, type SeedSummary } from "./seed.js";

export interface SeedIo {
  /** Faz uma pergunta no terminal; `null` quando a entrada acabou (sem terminal). */
  ask(question: string): Promise<string | null>;
  print(message: string): void;
}

const USAGE = 'Uso: node dist/db/seed-cli.js [--pessoa "Nome 1" --pessoa "Nome 2"]';

/** Lê `--pessoa` (repetível). Devolve `undefined` quando nenhum nome foi passado. */
export function parseSeedArgs(argv: readonly string[]): string[] | undefined {
  try {
    const { values } = parseArgs({
      args: [...argv],
      options: { pessoa: { type: "string", multiple: true } },
      strict: true,
      allowPositionals: false,
    });
    return values.pessoa;
  } catch {
    throw new SeedInputError(`Argumento não reconhecido. ${USAGE}`);
  }
}

async function askNames(io: SeedIo): Promise<string[]> {
  const names: string[] = [];
  for (const ordinal of ["1ª", "2ª"]) {
    for (;;) {
      const raw = await io.ask(`Nome da ${ordinal} pessoa: `);
      if (raw === null) {
        throw new SeedInputError(`Entrada encerrada antes dos nomes. ${USAGE}`);
      }
      const result = validatePersonName(raw);
      if (!result.ok) {
        io.print(result.error);
        continue;
      }
      if (names.some((n) => personNameKey(n) === personNameKey(result.value))) {
        io.print("Os nomes precisam ser diferentes entre si.");
        continue;
      }
      names.push(result.value);
      break;
    }
  }
  return names;
}

function describe(summary: SeedSummary): string[] {
  const lines = [summary.householdCreated ? "Casa criada." : "Casa já existia."];
  if (summary.peopleCreated.length > 0) {
    lines.push(`Pessoas cadastradas: ${summary.peopleCreated.join(", ")}.`);
  } else {
    lines.push(
      `Pessoas já cadastradas: ${summary.peopleExisting.join(", ")} (nada foi alterado).`,
    );
  }
  lines.push(
    `Categorias: ${summary.categoriesCreated} criadas, ${summary.categoriesExisting} já existiam.`,
  );
  return lines;
}

/**
 * Executa o cadastro inicial pela linha de comando (spec 001, CA-001-04).
 * Devolve o código de saída: 0 em sucesso, 1 em erro (mensagem em pt-BR).
 */
export async function runSeed(db: Db, argv: readonly string[], io: SeedIo): Promise<number> {
  try {
    let names = parseSeedArgs(argv);
    if (names) {
      const result = validatePersonNames(names);
      if (!result.ok) {
        throw new SeedInputError(result.error);
      }
      names = result.value;
    } else if (await seedNeedsPeople(db)) {
      io.print("Cadastro inicial: informe os nomes das duas pessoas da casa.");
      names = await askNames(io);
    }
    const summary = await seed(db, names);
    for (const line of describe(summary)) {
      io.print(line);
    }
    return 0;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    io.print(`Erro: ${message}`);
    return 1;
  }
}
