import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { inject } from "vitest";
import { composeArgs, projectRoot } from "./compose-args.js";

export const scriptsDir = resolve(import.meta.dirname, "..");

export interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}

function run(command: string, args: string[], input?: string): RunResult {
  const res = spawnSync(command, args, { cwd: projectRoot, encoding: "utf8", input });
  if (res.error) throw res.error;
  return { code: res.status ?? -1, stdout: res.stdout, stderr: res.stderr };
}

/**
 * Executa um script de `scripts\` no Windows PowerShell, sempre com o `.env` de teste.
 * `project: false` para scripts que não falam com o Compose (não aceitam `-ProjectName`).
 */
export function runScript(
  name: string,
  args: string[] = [],
  input?: string,
  { project = true }: { project?: boolean } = {},
): RunResult {
  const ctx = inject("ops");
  return run(
    "powershell",
    [
      "-NoProfile",
      "-ExecutionPolicy",
      "Bypass",
      "-File",
      resolve(scriptsDir, name),
      "-EnvFile",
      ctx.envFile,
      ...(project ? ["-ProjectName", ctx.projectName] : []),
      ...args,
    ],
    input,
  );
}

/** Executa um trecho de PowerShell com o `_comum.ps1` já carregado. */
export function runPowerShell(command: string): RunResult {
  const common = resolve(scriptsDir, "_comum.ps1");
  return run("powershell", [
    "-NoProfile",
    "-ExecutionPolicy",
    "Bypass",
    "-Command",
    `. '${common}'; ${command}`,
  ]);
}

/** `docker compose` no projeto isolado de teste. */
export function compose(args: string[]): RunResult {
  const ctx = inject("ops");
  return run("docker", composeArgs(ctx.envFile, ctx.projectName, args));
}

/** Roda SQL no Postgres de teste e devolve a saída sem formatação (`psql -tA`). */
export function sql(statement: string): string {
  const ctx = inject("ops");
  const res = compose([
    "exec",
    "-T",
    "postgres",
    "psql",
    "-v",
    "ON_ERROR_STOP=1",
    "-U",
    ctx.dbUser,
    "-d",
    ctx.dbName,
    "-tAc",
    statement,
  ]);
  if (res.code !== 0) throw new Error(`psql falhou: ${res.stderr}`);
  return res.stdout.trim();
}
