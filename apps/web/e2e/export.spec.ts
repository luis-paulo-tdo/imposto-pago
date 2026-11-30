import { expect, test, type Page } from "@playwright/test";
import { categoriaId, mockApi, presetPerson, USUARIO_A } from "./fixtures";

/**
 * Lê o arquivo que o link "Exportar CSV" baixa. O Chromium cancela downloads respondidos pelo
 * `page.route` (limitação do Playwright), então confere o link (`download` + endereço com os
 * filtros) e busca o mesmo endereço; o download de verdade é conferido no roteiro manual (T10).
 */
async function download(page: Page): Promise<{ name: string; text: string }> {
  const link = page.getByRole("link", { name: "Exportar CSV" });
  await expect(link).toHaveAttribute("download", "");
  const href = (await link.getAttribute("href"))!;
  const result = await page.evaluate(async (url) => {
    const res = await fetch(url);
    // `text()` tira o BOM; os bytes mostram se ele veio.
    const bytes = new Uint8Array(await res.arrayBuffer());
    return {
      disposition: res.headers.get("content-disposition") ?? "",
      text: new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes),
    };
  }, href);
  const name = /filename="([^"]+)"/.exec(result.disposition)?.[1] ?? "";
  return { name, text: result.text };
}

test.describe("exportação CSV", () => {
  test("CA-005-03: compras de outubro/2026 baixam com BOM, acentos e 1.234,56, com os filtros da tela", async ({
    page,
  }) => {
    await presetPerson(page, USUARIO_A.id);
    const api = await mockApi(page);
    api.add({
      purchaseDate: "2026-10-15",
      merchantName: "Padaria São João",
      totalCents: 123456,
      taxTotalCents: 30000,
      categoryId: categoriaId("Mercado"),
      categoryName: "Mercado",
    });
    api.add({ purchaseDate: "2026-10-20", merchantName: "Farmácia Boa", categoryId: categoriaId("Farmácia") });
    api.add({ purchaseDate: "2026-09-30", merchantName: "Fora do período" });

    await page.goto("/compras?from=2026-10-01&to=2026-10-31");
    await expect(page.getByRole("link", { name: "Exportar CSV" })).toHaveAttribute(
      "href",
      "/api/export/purchases.csv?from=2026-10-01&to=2026-10-31",
    );
    await page.getByLabel("Categoria").selectOption({ label: "Mercado" });
    await expect(page.getByRole("listitem")).toHaveCount(1);

    const { name, text } = await download(page);

    expect(name).toBe("compras_2026-10-01_a_2026-10-31.csv");
    expect(text.charCodeAt(0)).toBe(0xfeff);
    const lines = text.slice(1).split("\r\n");
    expect(lines[0]).toMatch(/^Data;Estabelecimento;CNPJ;/);
    expect(lines[1]).toContain("15/10/2026;Padaria São João;");
    expect(lines[1]).toContain(";1.234,56;300,00;");
    expect(text).not.toContain("Farmácia Boa");
    expect(text).not.toContain("Fora do período");
  });

  test("CA-005-04: tributos filtrados por IPVA baixam só os IPVA, com principal, multa, juros e total", async ({
    page,
  }) => {
    await presetPerson(page, USUARIO_A.id);
    const api = await mockApi(page);
    api.addTax({ paymentDate: "2026-10-15", principalCents: 100000, fineCents: 2000, interestCents: 500 });
    api.addTax({
      paymentDate: "2026-10-16",
      taxType: "iptu",
      sphere: "municipal",
      paymentDocument: "dam",
      description: "IPTU casa",
    });

    await page.goto("/tributos?from=2026-10-01&to=2026-10-31&type=ipva");
    await expect(page.getByRole("listitem")).toHaveCount(1);

    const { name, text } = await download(page);

    expect(name).toBe("tributos_2026-10-01_a_2026-10-31.csv");
    const lines = text.slice(1).split("\r\n").filter(Boolean);
    expect(lines[0]).toContain("Principal;Multa;Juros;Total");
    expect(lines.slice(1)).toEqual([
      "15/10/2026;IPVA;Estadual;DAE;;;;Usuário A;1.000,00;20,00;5,00;1.025,00;",
    ]);
  });

  test("lista vazia deixa Exportar CSV desabilitado", async ({ page }) => {
    await presetPerson(page, USUARIO_A.id);
    await mockApi(page);
    await page.goto("/compras?from=2026-10-01&to=2026-10-31");
    await expect(page.getByText("Nenhuma compra com esses filtros.")).toBeVisible();

    const link = page.getByRole("link", { name: "Exportar CSV" });
    await expect(link).toHaveAttribute("aria-disabled", "true");
    await expect(link).not.toHaveAttribute("href");
  });

  test("em 360 px os botões do topo cabem sem rolagem lateral", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await presetPerson(page, USUARIO_A.id);
    const api = await mockApi(page);
    api.addTax();
    for (const url of ["/compras", "/tributos"]) {
      await page.goto(url);
      await expect(page.getByRole("link", { name: "Exportar CSV" })).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);
    }
  });
});
