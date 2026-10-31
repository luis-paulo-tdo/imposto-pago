import { describe, expect, inject, it } from "vitest";
import { runPowerShell, sql } from "./helpers.js";

describe("_comum.ps1", () => {
  it("lê o .env de teste e enxerga o postgres isolado", () => {
    const { envFile, projectName, dbName } = inject("ops");
    const res = runPowerShell(
      `$c = Get-OpsContext -EnvFile '${envFile}' -ProjectName '${projectName}'; ` +
        `Get-EnvValue -Context $c -Key POSTGRES_DB; ` +
        `Get-EnvValue -Context $c -Key BACKUP_KEEP_DAYS; ` +
        `Test-ServiceRunning -Context $c -Service postgres`,
    );
    expect(res.code).toBe(0);
    expect(res.stdout.trim().split(/\r?\n/)).toEqual([dbName, "30", "True"]);
    expect(sql("select 1")).toBe("1");
  });

  it("falha com mensagem em pt-BR quando falta uma variável obrigatória", () => {
    const { envFile } = inject("ops");
    const res = runPowerShell(
      `$c = Get-OpsContext -EnvFile '${envFile}'; Get-EnvValue -Context $c -Key NAO_EXISTE`,
    );
    expect(res.code).toBe(1);
    expect(res.stdout).toContain("A variável NAO_EXISTE não está definida");
  });
});
