import { expect, test, type Page } from "@playwright/test";
import { categoriaId, mockApi, presetPerson, USUARIO_A, type FakeApi } from "./fixtures";

async function openCategories(page: Page, prepare?: (api: FakeApi) => void): Promise<FakeApi> {
  await presetPerson(page, USUARIO_A.id);
  const api = await mockApi(page);
  prepare?.(api);
  await page.goto("/categorias");
  await expect(page.getByRole("heading", { name: "Categorias" })).toBeVisible();
  return api;
}

const row = (page: Page, name: string) =>
  page.getByTestId("category").filter({ has: page.getByText(name, { exact: true }) });

test.describe("tela de categorias", () => {
  test("R8: abre pelo link da lista de Compras e pelo menu da pessoa", async ({ page }) => {
    await presetPerson(page, USUARIO_A.id);
    await mockApi(page);
    await page.goto("/compras");
    await page.getByRole("link", { name: "Categorias" }).click();
    await expect(page).toHaveURL(/\/categorias$/);

    await page.goto("/");
    await page.getByRole("button", { name: /Pessoa atual/ }).click();
    await page.getByRole("menuitem", { name: "Categorias" }).click();
    await expect(page.getByRole("heading", { name: "Categorias" })).toBeVisible();
  });

  test("CA-005-01: criar \"mercado\" com \"Mercado\" existente mostra Categoria já existe", async ({
    page,
  }) => {
    const api = await openCategories(page);

    await page.getByLabel("Nova categoria").fill("mercado");
    await page.getByRole("button", { name: "Adicionar" }).click();

    await expect(page.getByRole("alert")).toHaveText("Categoria já existe");
    expect(api.categories.filter((c) => c.name.toLowerCase() === "mercado")).toHaveLength(1);

    await page.getByLabel("Nova categoria").fill("Pet");
    await page.getByRole("button", { name: "Adicionar" }).click();
    await expect(row(page, "Pet")).toContainText("0 compras");
    await expect(page.getByLabel("Nova categoria")).toHaveValue("");
  });

  test("CA-005-02: categoria com 2 compras fica \"em uso\" e não tem Apagar", async ({ page }) => {
    await openCategories(page, (api) => {
      api.add({ categoryId: categoriaId("Restaurante") });
      api.add({ categoryId: categoriaId("Restaurante") });
    });

    await expect(row(page, "Restaurante")).toContainText("2 compras · em uso");
    await expect(page.getByRole("button", { name: "Apagar Restaurante" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Renomear Restaurante" })).toBeVisible();
  });

  test("CA-005-02: se a categoria passou a ter compra, a recusa da API aparece na linha", async ({
    page,
  }) => {
    const api = await openCategories(page);
    await page.getByRole("button", { name: "Apagar Vestuário" }).click();
    // Outra pessoa lança uma compra em Vestuário enquanto a confirmação está aberta.
    api.add({ categoryId: categoriaId("Vestuário") });
    await page.getByRole("dialog").getByRole("button", { name: "Apagar" }).click();

    await expect(row(page, "Vestuário")).toContainText("Categoria em uso em 1 compra");
    expect(api.categories.some((c) => c.name === "Vestuário")).toBe(true);
  });

  test("CA-005-05: apagar Vestuário com confirmação tira da tela e do formulário; o nome volta a valer", async ({
    page,
  }) => {
    const api = await openCategories(page);

    await page.getByRole("button", { name: "Apagar Vestuário" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Apagar a categoria Vestuário?");
    await dialog.getByRole("button", { name: "Cancelar" }).click();
    await expect(row(page, "Vestuário")).toHaveCount(1);

    await page.getByRole("button", { name: "Apagar Vestuário" }).click();
    await dialog.getByRole("button", { name: "Apagar" }).click();
    await expect(row(page, "Vestuário")).toHaveCount(0);
    expect(api.categories.some((c) => c.name === "Vestuário")).toBe(false);

    await page.goto("/compras/nova");
    const select = page.getByLabel("Categoria");
    await expect(select.locator("option", { hasText: "Mercado" })).toHaveCount(1);
    await expect(select.locator("option", { hasText: "Vestuário" })).toHaveCount(0);

    await page.goto("/categorias");
    await page.getByLabel("Nova categoria").fill("Vestuário");
    await page.getByRole("button", { name: "Adicionar" }).click();
    await expect(row(page, "Vestuário")).toHaveCount(1);
  });

  test("CA-005-06: Outros aparece como fixa, sem Renomear nem Apagar", async ({ page }) => {
    await openCategories(page);

    await expect(row(page, "Outros")).toContainText("fixa");
    await expect(row(page, "Outros").getByRole("button")).toHaveCount(0);
  });

  test("CA-005-07: renomear Mercado para Supermercado aparece na lista de compras", async ({ page }) => {
    await openCategories(page, (api) => {
      api.add({ categoryId: categoriaId("Mercado"), totalCents: 15000, merchantName: "Loja X" });
    });

    await page.getByRole("button", { name: "Renomear Mercado" }).click();
    await page.getByLabel("Novo nome de Mercado").fill("Farmácia");
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByRole("alert")).toHaveText("Categoria já existe");

    await page.getByLabel("Novo nome de Mercado").fill("Supermercado");
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(row(page, "Supermercado")).toContainText("1 compra");

    await page.goto("/compras");
    await expect(page.getByRole("listitem").filter({ hasText: "Loja X" })).toContainText("Supermercado");
  });

  test("em 360 px a tela não tem rolagem lateral", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openCategories(page);
    await page.getByRole("button", { name: "Renomear Contas de consumo" }).click();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });
});
