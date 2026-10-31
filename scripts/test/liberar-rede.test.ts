import { describe, expect, it } from "vitest";
import { runPowerShell, runScript } from "./helpers.js";

// A criação da regra exige administrador e altera o firewall real: é verificada manualmente
// (roteiro da T6). Aqui só se garante que, sem administrador, nada é alterado.
const isAdmin =
  runPowerShell(
    "([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)",
  ).stdout.trim() === "True";

describe("liberar-rede.ps1", () => {
  it.skipIf(isAdmin)("CA-006-07: sem administrador, não mexe no firewall e explica o que fazer", () => {
    const before = runPowerShell("@(Get-NetFirewallRule -Name 'ImpostoPago-*' -ErrorAction SilentlyContinue).Count").stdout.trim();

    const res = runScript("liberar-rede.ps1", [], undefined, { project: false });
    expect(res.code).toBe(1);
    expect(res.stdout).toContain("precisa ser executado como administrador");

    const after = runPowerShell("@(Get-NetFirewallRule -Name 'ImpostoPago-*' -ErrorAction SilentlyContinue).Count").stdout.trim();
    expect(after).toBe(before);
  });
});
