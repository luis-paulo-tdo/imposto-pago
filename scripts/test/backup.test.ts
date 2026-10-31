import { readdirSync, readFileSync } from "node:fs";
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
});
