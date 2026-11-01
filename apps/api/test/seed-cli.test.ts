import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import type pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import { createDb, type Db } from "../src/db/client.js";
import { parseSeedArgs, runSeed, type SeedIo } from "../src/db/seed-run.js";
import { resetDomain } from "./helpers.js";

const apiRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Terminal simulado: responde as perguntas em ordem e guarda o que foi impresso. */
function fakeIo(answers: (string | null)[]): SeedIo & { output: string[]; asked: number } {
  const queue = [...answers];
  const io = {
    output: [] as string[],
    asked: 0,
    async ask() {
      io.asked++;
      return queue.length > 0 ? (queue.shift() ?? null) : null;
    },
    print(message: string) {
      io.output.push(message);
    },
  };
  return io;
}

async function peopleNames(db: Db): Promise<string[]> {
  const result = await db.execute(sql`select name from users order by name`);
  return result.rows.map((r) => (r as { name: string }).name);
}

describe("seed pela linha de comando", () => {
  let pool: pg.Pool;
  let db: Db;

  beforeAll(() => {
    ({ pool, db } = createDb(inject("databaseUrl")));
  });

  beforeEach(async () => {
    await resetDomain(db);
  });

  afterAll(async () => {
    await pool.end();
  });

  it("lê --pessoa repetido e recusa argumento desconhecido", () => {
    expect(parseSeedArgs(["--pessoa", "Usuário A", "--pessoa=Usuário B"])).toEqual([
      "Usuário A",
      "Usuário B",
    ]);
    expect(parseSeedArgs([])).toBeUndefined();
    expect(() => parseSeedArgs(["--nome", "X"])).toThrow("Argumento não reconhecido");
  });

  it("CA-001-04: pergunta os nomes e repete a pergunta quando o nome é inválido", async () => {
    const io = fakeIo(["   ", "Usuário A", "usuário a", "Usuário B"]);

    const code = await runSeed(db, [], io);

    expect(code).toBe(0);
    expect(io.asked).toBe(4);
    expect(io.output).toContain("O nome não pode ficar em branco.");
    expect(io.output).toContain("Os nomes precisam ser diferentes entre si.");
    expect(io.output).toContain("Pessoas cadastradas: Usuário A, Usuário B.");
    expect(await peopleNames(db)).toEqual(["Usuário A", "Usuário B"]);
  });

  it("CA-001-04: rodar de novo não pergunta nada e não duplica", async () => {
    await runSeed(db, ["--pessoa", "Usuário A", "--pessoa", "Usuário B"], fakeIo([]));
    const io = fakeIo([]);

    const code = await runSeed(db, [], io);

    expect(code).toBe(0);
    expect(io.asked).toBe(0);
    expect(io.output).toContain(
      "Pessoas já cadastradas: Usuário A, Usuário B (nada foi alterado).",
    );
    expect(io.output).toContain("Categorias: 0 criadas, 8 já existiam.");
    expect(await peopleNames(db)).toEqual(["Usuário A", "Usuário B"]);
  });

  it("CA-001-04: entrada encerrada sem nomes → erro e nada gravado", async () => {
    const io = fakeIo([null]);

    const code = await runSeed(db, [], io);

    expect(code).toBe(1);
    expect(io.output.at(-1)).toMatch(/^Erro: Entrada encerrada/);
    expect(await peopleNames(db)).toEqual([]);
  });

  it("CA-001-04: --pessoa inválido → erro em pt-BR e saída 1", async () => {
    const io = fakeIo([]);

    const code = await runSeed(db, ["--pessoa", "Usuário A"], io);

    expect(code).toBe(1);
    expect(io.output).toEqual(["Erro: Informe exatamente 2 nomes."]);
  });

  it("CA-001-04: o executável real cadastra com --pessoa", () => {
    const res = spawnSync(
      process.execPath,
      ["--import", "tsx", "src/db/seed-cli.ts", "--pessoa", "Usuário A", "--pessoa", "Usuário B"],
      {
        cwd: apiRoot,
        env: { ...process.env, DATABASE_URL: inject("databaseUrl") },
        encoding: "utf8",
        input: "",
        timeout: 60_000,
      },
    );

    expect(res.stderr).toBe("");
    expect(res.status).toBe(0);
    expect(res.stdout).toContain("Casa criada.");
    expect(res.stdout).toContain("Pessoas cadastradas: Usuário A, Usuário B.");
    expect(res.stdout).toContain("Categorias: 8 criadas, 0 já existiam.");
  });
});
