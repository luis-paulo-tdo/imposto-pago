import { expect, test } from "@playwright/test";
import { mockApi, presetPerson, USUARIO_A } from "./fixtures";

test.describe("navegação", () => {
  test.beforeEach(async ({ page }) => {
    await presetPerson(page, USUARIO_A.id);
    await mockApi(page);
  });

  test("CA-002-01: do início dá para ir à lista e ao formulário de nova compra", async ({ page }) => {
    await page.goto("/");

    await page.getByRole("link", { name: "Ver compras" }).click();
    await expect(page).toHaveURL(/\/compras$/);
    await expect(page.getByRole("heading", { name: "Compras" })).toBeVisible();

    await page.getByRole("link", { name: "Nova compra" }).click();
    await expect(page).toHaveURL(/\/compras\/nova$/);
    await expect(page.getByRole("heading", { name: "Nova compra" })).toBeVisible();

    await page.getByRole("link", { name: "Início" }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  for (const width of [360, 1280]) {
    test(`CA-002-11: em ${width} px, "Nova compra" e o botão da pessoa têm o mesmo tamanho e alinham à direita`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/compras");
      const person = await page.getByRole("button", { name: /Trocar de pessoa/ }).boundingBox();
      const nova = await page
        .getByRole("navigation", { name: "Navegação principal" })
        .getByRole("link", { name: "Nova compra" })
        .boundingBox();
      expect(person && nova).toBeTruthy();
      expect(nova!.width).toBeCloseTo(person!.width, 0);
      expect(nova!.height).toBeCloseTo(person!.height, 0);
      expect(nova!.x + nova!.width).toBeCloseTo(person!.x + person!.width, 0);
    });
  }

  test("abrir um endereço direto (link salvo) funciona e rota desconhecida volta ao início", async ({
    page,
  }) => {
    await page.goto("/compras/nova");
    await expect(page.getByRole("heading", { name: "Nova compra" })).toBeVisible();

    await page.goto("/qualquer-coisa");
    await expect(page).toHaveURL(/\/$/);
  });

  test("cabeçalho com navegação cabe em 360 px", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto("/compras");
    await expect(page.getByRole("link", { name: "Nova compra" })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
});
