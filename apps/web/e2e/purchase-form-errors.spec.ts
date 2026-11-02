import { expect, test, type Page } from "@playwright/test";
import { mockApi, presetPerson, USUARIO_A, type FakeApi } from "./fixtures";

const KEY = "52060433009911002506550120000007800267301615";

async function openForm(page: Page): Promise<FakeApi> {
  await presetPerson(page, USUARIO_A.id);
  const api = await mockApi(page);
  await page.goto("/compras/nova");
  await page.getByLabel("Valor total pago (R$)").fill("100,00");
  await page.getByLabel("Tributos (R$)").fill("31,45");
  await page.getByLabel("Estabelecimento", { exact: true }).fill("Mercado X");
  await page.getByLabel("Categoria").selectOption({ label: "Mercado" });
  await page.getByText("Mais detalhes").click();
  return api;
}

test.describe("erros no formulário de compra", () => {
  test("CA-002-05: chave já lançada bloqueia o salvamento e mostra link para a compra existente", async ({
    page,
  }) => {
    const api = await openForm(page);
    const existing = api.add({ accessKey: KEY, merchantName: "Mercado X" });
    await page.getByLabel("Chave de acesso (44 caracteres)").fill(KEY);

    await page.getByRole("button", { name: "Salvar" }).click();

    await expect(page.getByText("Já existe uma compra com esta chave de acesso.")).toBeVisible();
    await expect(page.getByText("Esta chave de acesso já foi lançada.")).toBeVisible();
    await expect(page).toHaveURL(/\/compras\/nova$/);
    expect(api.active()).toHaveLength(1);

    await page.getByRole("link", { name: "Ver compra existente" }).click();
    await expect(page).toHaveURL(new RegExp(`/compras/${existing.id}$`));
  });

  test("CA-002-06: chave com DV inválido mostra 'Chave de acesso inválida'", async ({ page }) => {
    const api = await openForm(page);
    await page.getByLabel("Chave de acesso (44 caracteres)").fill(KEY.slice(0, 43) + "6");

    await page.getByRole("button", { name: "Salvar" }).click();

    await expect(page.getByText("Chave de acesso inválida")).toBeVisible();
    expect(api.active()).toHaveLength(0);
  });

  test("CA-002-07: CNPJ inválido mostra 'CNPJ inválido'", async ({ page }) => {
    const api = await openForm(page);
    await page.getByLabel("CNPJ do estabelecimento").fill("11.222.333/0001-82");

    await page.getByRole("button", { name: "Salvar" }).click();

    await expect(page.getByText("CNPJ inválido")).toBeVisible();
    expect(api.active()).toHaveLength(0);
  });

  test("CA-002-14: CNPJ alfanumérico em minúsculas é aceito", async ({ page }) => {
    const api = await openForm(page);
    await page.getByLabel("CNPJ do estabelecimento").fill("12.abc.345/01de-35");

    await page.getByRole("button", { name: "Salvar" }).click();

    await expect(page).toHaveURL(/\/compras$/);
    expect(api.active()[0]!.merchantCnpj).toBe("12ABC34501DE35");
  });

  test("erro de campo vindo da API aparece no campo, e 'Mais detalhes' abre sozinho", async ({ page }) => {
    await openForm(page);
    await page.getByText("Mais detalhes").click(); // fecha
    await page.route("**/api/purchases", (route) =>
      route.request().method() === "POST"
        ? route.fulfill({ status: 400, json: { error: "validation", fields: { notes: "Use no máximo 1000 caracteres." } } })
        : route.fallback(),
    );

    await page.getByRole("button", { name: "Salvar" }).click();

    await expect(page.getByText("Use no máximo 1000 caracteres.")).toBeVisible();
  });

  test("falha inesperada da API mostra mensagem geral", async ({ page }) => {
    await openForm(page);
    await page.route("**/api/purchases", (route) =>
      route.request().method() === "POST" ? route.fulfill({ status: 500, json: {} }) : route.fallback(),
    );

    await page.getByRole("button", { name: "Salvar" }).click();

    await expect(page.getByText("Não foi possível salvar. Tente de novo.")).toBeVisible();
  });
});
