import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { GlobalSetupContext } from "vitest/node";
import { composeArgs } from "./compose-args.js";

const projectName = "imposto-pago-ops-test";

// Sobe um projeto Compose isolado (só o `postgres`, com volume próprio) e um `.env` de teste.
// Nunca toca o projeto nem o volume reais; tudo é removido ao final.
export default function setup({ provide }: GlobalSetupContext): () => void {
  const workDir = mkdtempSync(join(tmpdir(), "imposto-pago-ops-"));
  const backupDir = join(workDir, "backups");
  const envFile = join(workDir, ".env");
  const dbUser = "ops_test";
  const dbName = "ops_test";
  writeFileSync(
    envFile,
    [
      `POSTGRES_DB=${dbName}`,
      `POSTGRES_USER=${dbUser}`,
      "POSTGRES_PASSWORD=ops-test-senha",
      `DATABASE_URL=postgres://${dbUser}:ops-test-senha@postgres:5432/${dbName}`,
      `BACKUP_DIR=${backupDir}`,
      "BACKUP_KEEP_DAYS=30",
      "",
    ].join("\n"),
  );

  const compose = (args: string[]) => {
    const res = spawnSync("docker", composeArgs(envFile, projectName, args), { encoding: "utf8" });
    if (res.status !== 0) throw new Error(`docker compose ${args.join(" ")} falhou: ${res.stderr}`);
  };

  compose(["up", "-d", "--wait", "postgres"]);
  provide("ops", { envFile, backupDir, projectName, dbUser, dbName });

  return () => {
    compose(["down", "-v"]);
    rmSync(workDir, { recursive: true, force: true });
  };
}

declare module "vitest" {
  export interface ProvidedContext {
    ops: {
      envFile: string;
      backupDir: string;
      projectName: string;
      dbUser: string;
      dbName: string;
    };
  }
}
