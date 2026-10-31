import { mkdirSync, readdirSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, inject, it } from "vitest";
import { runScript } from "./helpers.js";

describe("backup.ps1", () => {
  it("CA-006-04: cria um arquivo de backup datado na pasta de backup", () => {
    const { backupDir } = inject("ops");
    const res = runScript("backup.ps1");
    expect(res.code, res.stdout + res.stderr).toBe(0);

    const match = res.stdout.match(/Backup criado: (.+\.dump)/);
    expect(match).not.toBeNull();
    const file = match![1]!.trim();
    expect(file.startsWith(backupDir)).toBe(true);

    const name = file.slice(backupDir.length + 1);
    expect(name).toMatch(/^imposto-pago_\d{4}-\d{2}-\d{2}_\d{6}\.dump$/);
    expect(readdirSync(backupDir)).toContain(name);
    // Formato custom do pg_dump começa com a assinatura "PGDMP".
    expect(readFileSync(join(backupDir, name)).subarray(0, 5).toString("latin1")).toBe("PGDMP");
  });

  it("CA-006-04: remove só os backups com mais de 30 dias e preserva os demais arquivos", () => {
    const { backupDir } = inject("ops");
    mkdirSync(backupDir, { recursive: true });
    const day = 24 * 60 * 60 * 1000;
    const files: Record<string, number> = {
      "imposto-pago_2026-01-01_120000.dump": 31, // antigo → removido
      "antes-de-restaurar_2026-01-01_120000.dump": 31, // antigo → removido
      "imposto-pago_2026-01-03_120000.dump": 29, // recente → fica
      "outro-arquivo.dump": 31, // não é deste app → fica
    };
    for (const [name, ageDays] of Object.entries(files)) {
      const path = join(backupDir, name);
      writeFileSync(path, "x");
      const when = new Date(Date.now() - ageDays * day);
      utimesSync(path, when, when);
    }

    const res = runScript("backup.ps1");
    expect(res.code, res.stdout + res.stderr).toBe(0);
    expect(res.stdout).toContain("Backups com mais de 30 dias removidos: 2");

    const left = readdirSync(backupDir);
    expect(left).not.toContain("imposto-pago_2026-01-01_120000.dump");
    expect(left).not.toContain("antes-de-restaurar_2026-01-01_120000.dump");
    expect(left).toContain("imposto-pago_2026-01-03_120000.dump");
    expect(left).toContain("outro-arquivo.dump");
  });
});
