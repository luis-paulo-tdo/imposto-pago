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
