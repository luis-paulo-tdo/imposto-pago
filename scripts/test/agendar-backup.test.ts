import { existsSync, readdirSync } from "node:fs";
import { afterAll, describe, expect, inject, it } from "vitest";
import { runPowerShell, runScript } from "./helpers.js";

// Tarefa só de teste, apontando para o projeto isolado; a tarefa real (ImpostoPago-Backup) não é tocada.
const taskName = "ImpostoPago-Backup-Teste";

function taskInfo(): string[] {
  const res = runPowerShell(
    `$t = Get-ScheduledTask -TaskName '${taskName}' -ErrorAction SilentlyContinue; ` +
      `if ($t) { @($t).Count; $t.Triggers[0].StartBoundary.Substring(11, 5); $t.Settings.StartWhenAvailable; $t.Actions[0].Arguments } else { 0 }`,
  );
  return res.stdout.trim().split(/\r?\n/);
}

function countBackups(dir: string): number {
  return existsSync(dir) ? readdirSync(dir).filter((n) => n.startsWith("imposto-pago_")).length : 0;
}

describe("agendar-backup.ps1", () => {
  afterAll(() => {
    runPowerShell(`Unregister-ScheduledTask -TaskName '${taskName}' -Confirm:$false -ErrorAction SilentlyContinue`);
  });

  it("CA-006-04: agenda o backup diário às 18:00, recuperando execuções perdidas, sem duplicar", () => {
    for (let i = 0; i < 2; i++) {
      const res = runScript("agendar-backup.ps1", ["-TaskName", taskName]);
      expect(res.code, res.stdout + res.stderr).toBe(0);
      expect(res.stdout).toContain("todo dia às 18:00");
    }
    const [count, time, startWhenAvailable, args] = taskInfo();
    expect(count).toBe("1");
    expect(time).toBe("18:00");
    expect(startWhenAvailable).toBe("True");
    expect(args).toContain("backup.ps1");
  });

  it("CA-006-04: a tarefa agendada gera um backup ao ser executada", async () => {
    const { backupDir } = inject("ops");
    const before = countBackups(backupDir);
    // Garante que o próximo arquivo não colide com um gerado no mesmo segundo por outro teste.
    await new Promise((r) => setTimeout(r, 1100));

    const res = runPowerShell(`Start-ScheduledTask -TaskName '${taskName}'`);
    expect(res.code, res.stderr).toBe(0);

    const deadline = Date.now() + 60_000;
    while (countBackups(backupDir) === before && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 1000));
    }
    expect(countBackups(backupDir)).toBe(before + 1);
  });

  it("recusa horário em formato inválido", () => {
    const res = runScript("agendar-backup.ps1", ["-TaskName", taskName, "-Horario", "25h"]);
    expect(res.code).toBe(1);
    expect(res.stdout).toContain("Horário inválido");
  });
});
