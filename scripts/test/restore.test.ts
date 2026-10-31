import { readdirSync } from "node:fs";
import { beforeEach, describe, expect, inject, it } from "vitest";
import { runScript, sql } from "./helpers.js";

function backup(): string {
  const res = runScript("backup.ps1");
  expect(res.code, res.stdout + res.stderr).toBe(0);
  return res.stdout.match(/Backup criado: (.+\.dump)/)![1]!.trim();
}

describe("restore.ps1", () => {
  beforeEach(() => {
    sql("drop table if exists ops_marker, ops_extra; create table ops_marker (v text); insert into ops_marker values ('original')");
  });

  it("CA-006-05: com confirmação, os dados voltam exatamente ao estado do backup", () => {
    const { backupDir } = inject("ops");
    const file = backup();

    sql("update ops_marker set v = 'alterado'; create table ops_extra (id int)");

    const res = runScript("restore.ps1", [file, "-Confirmar"]);
    expect(res.code, res.stdout + res.stderr).toBe(0);
    expect(res.stdout).toContain("Restauração concluída");

    expect(sql("select v from ops_marker")).toBe("original");
    // Tabela criada depois do backup também some: o banco volta ao estado exato do arquivo.
    expect(sql("select count(*) from pg_tables where tablename = 'ops_extra'")).toBe("0");
    // Antes de sobrescrever, o estado atual foi salvo.
    expect(readdirSync(backupDir).some((n) => n.startsWith("antes-de-restaurar_"))).toBe(true);
  });

  it("CA-006-05: sem digitar RESTAURAR, cancela e não altera nada", () => {
    const file = backup();
    sql("update ops_marker set v = 'alterado'");

    const res = runScript("restore.ps1", [file], "sim\n");
    expect(res.code, res.stdout + res.stderr).toBe(0);
    expect(res.stdout).toContain("Restauração cancelada. Nada foi alterado.");
    expect(sql("select v from ops_marker")).toBe("alterado");
  });

  it("CA-006-05: arquivo inexistente gera erro sem tocar no banco", () => {
    const res = runScript("restore.ps1", ["C:\\nao-existe\\backup.dump", "-Confirmar"]);
    expect(res.code).toBe(1);
    expect(res.stdout).toContain("Arquivo de backup não encontrado");
    expect(sql("select v from ops_marker")).toBe("original");
  });
});
