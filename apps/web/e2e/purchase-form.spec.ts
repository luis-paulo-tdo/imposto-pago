import { expect, test, type Page } from "@playwright/test";
import { categoriaId, mockApi, presetPerson, USUARIO_A, USUARIO_B, type FakeApi } from "./fixtures";

async function openForm(page: Page): Promise<FakeApi> {
  await presetPerson(page, USUARIO_A.id);
  const api = await mockApi(page);
  await page.goto("/compras/nova");
  await expect(page.getByRole("heading", { name: "Nova compra" })).toBeVisible();
  return api;
}

async function fillBasics(page: Page, total: string, tax: string) {
  await page.getByLabel("Valor total pago (R$)").fill(total);
  await page.getByLabel("Tributos (R$)").fill(tax);
  await page.getByLabel("Estabelecimento", { exact: true }).fill("Mercado X");
  await page.getByLabel("Categoria").selectOption({ label: "Mercado" });
}

test.describe("formulário de nova compra", () => {
  test("CA-002-01 / CA-002-15: salva a compra do exemplo (sem CNPJ e sem chave) e volta para a lista", async ({
    page,
  }) => {
    const api = await openForm(page);
    await fillBasics(page, "100,00", "31,45");

    await page.getByRole("button", { name: "Salvar" }).click();

    await expect(page).toHaveURL(/\/compras$/);
    expect(api.active()).toHaveLength(1);
    expect(api.active()[0]).toMatchObject({
      merchantName: "Mercado X",
      totalCents: 10000,
      taxTotalCents: 3145,
      categoryId: categoriaId("Mercado"),
      payer: USUARIO_A.id,
      createdByUserId: USUARIO_A.id,
      merchantCnpj: null,
      accessKey: null,
    });
  });

  test("CA-002-12: quem pagou vem com a pessoa atual e oferece a outra pessoa e Casa (conjunto)", async ({
    page,
  }) => {
    await openForm(page);
    const payer = page.getByLabel("Quem pagou");

    await expect(payer).toHaveValue(USUARIO_A.id);
    await expect(payer.locator("option")).toHaveText(["Usuário A", "Usuário B", "Casa (conjunto)"]);
    await payer.selectOption({ label: "Usuário B" });
    await expect(payer).toHaveValue(USUARIO_B.id);
  });

  test("CA-002-02: federal 10,00 e estadual 18,00 viram tributos 28,00, somente leitura", async ({
    page,
  }) => {
    const api = await openForm(page);
    await fillBasics(page, "100,00", "");
    await page.getByText("Mais detalhes").click();
    await page.getByLabel("Federal").fill("10,00");
    await page.getByLabel("Estadual").fill("18,00");

    const tax = page.getByLabel("Tributos (R$)");
    await expect(tax).toHaveValue("28,00");
    await expect(tax).toHaveAttribute("readonly", "");

    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page).toHaveURL(/\/compras$/);
    expect(api.active()[0]).toMatchObject({
      taxTotalCents: 2800,
      taxFederalCents: 1000,
      taxStateCents: 1800,
      taxMunicipalCents: null,
    });
  });

  test("CA-002-03: tributos maiores que o total mostram o erro e não salvam", async ({ page }) => {
    const api = await openForm(page);
    await fillBasics(page, "50,00", "60,00");

    await page.getByRole("button", { name: "Salvar" }).click();

    await expect(
      page.getByText("Tributos não podem ser maiores que o valor da compra"),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/compras\/nova$/);
    expect(api.active()).toHaveLength(0);
  });

  test("CA-002-04: tributo vazio é salvo como nulo, com origem 'não sei'", async ({ page }) => {
    const api = await openForm(page);
    await fillBasics(page, "80,00", "");

    await expect(page.getByLabel("Tributos (R$)")).toHaveAttribute("placeholder", "0,00");
    await expect(page.getByLabel("Estabelecimento", { exact: true })).toHaveAttribute(
      "placeholder",
      "Ex: Assaí Imbuí",
    );
    await page.getByText("Mais detalhes").click();
    await expect(page.getByLabel("Origem do valor de tributos")).toBeDisabled();
    await expect(page.getByLabel("Origem do valor de tributos")).toHaveValue("desconhecido");

    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page).toHaveURL(/\/compras$/);
    expect(api.active()[0]).toMatchObject({ taxTotalCents: null, taxSource: "desconhecido" });
  });

  test("valor em formato inválido e campos obrigatórios vazios mostram erro no campo", async ({
    page,
  }) => {
    await openForm(page);
    await page.getByLabel("Valor total pago (R$)").fill("1,234.56");

    await page.getByRole("button", { name: "Salvar" }).click();

    await expect(page.getByText("Valor inválido")).toBeVisible();
    await expect(page.getByText("Informe o estabelecimento.")).toBeVisible();
    await expect(page.getByText("Escolha a categoria.")).toBeVisible();
  });

  test("CA-002-11: em 360 px cabe sem rolagem horizontal e os valores abrem o teclado numérico", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openForm(page);
    await page.getByText("Mais detalhes").click();

    for (const label of ["Valor total pago (R$)", "Tributos (R$)", "Federal", "Estadual", "Municipal"]) {
      await expect(page.getByLabel(label)).toHaveAttribute("inputmode", "decimal");
    }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });

  test("a data já vem preenchida com hoje e o estabelecimento sugere nomes usados", async ({ page }) => {
    await presetPerson(page, USUARIO_A.id);
    const api = await mockApi(page);
    api.add({ merchantName: "Farmácia Y" });
    await page.goto("/compras/nova");

    await expect(page.getByLabel("Data")).toHaveValue(/^\d{4}-\d{2}-\d{2}$/);
    await expect(page.locator("datalist option")).toHaveCount(1);
    await expect(page.locator("datalist option")).toHaveAttribute("value", "Farmácia Y");
  });
});
