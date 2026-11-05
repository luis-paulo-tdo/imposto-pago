import { expect, test, type Page } from "@playwright/test";
import { mockApi, presetPerson, USUARIO_A, type FakeApi } from "./fixtures";

async function setup(page: Page): Promise<FakeApi> {
  await presetPerson(page, USUARIO_A.id);
  const api = await mockApi(page);
  api.addTax({
    taxType: "ipva",
    sphere: "estadual",
    paymentDocument: "dae",
    description: "IPVA carro",
    referencePeriod: "2026-09-01",
    principalCents: 100000,
    fineCents: 2000,
    interestCents: 500,
  });
  api.addTax({
    taxType: "iptu",
    sphere: "municipal",
    paymentDocument: "carne",
    description: "IPTU casa",
    principalCents: 50000,
  });
  await page.goto("/tributos");
  return api;
}

const item = (page: Page, name: string) =>
  page.getByTestId("direct-tax-item").filter({ hasText: name });

test.describe("editar e excluir tributo", () => {
  test("CA-003-07: editar o valor reflete na lista e nos totais", async ({ page }) => {
    const api = await setup(page);
    await expect(page.getByTestId("summary-total")).toHaveText("R$ 1.525,00");

    await item(page, "IPVA carro").click();
    await expect(page.getByRole("heading", { name: "Editar tributo" })).toBeVisible();
    await expect(page.getByLabel("Valor principal (R$)")).toHaveValue("1.000,00");
    await expect(page.getByLabel("Multa (R$)")).toHaveValue("20,00");
    await expect(page.getByLabel("Competência")).toHaveValue("09/2026");
    await expect(page.getByTestId("direct-tax-total")).toHaveText("R$ 1.025,00");

    await page.getByLabel("Valor principal (R$)").fill("1.200,00");
    await page.getByLabel("Multa (R$)").fill("");
    await page.getByRole("button", { name: "Salvar" }).click();

    await expect(page).toHaveURL(/\/tributos$/);
    await expect(item(page, "IPVA carro").getByTestId("total")).toHaveText("R$ 1.205,00");
    await expect(page.getByTestId("summary-total")).toHaveText("R$ 1.705,00");
    expect(api.activeTaxes().find((t) => t.description === "IPVA carro")).toMatchObject({
      principalCents: 120000,
      fineCents: 0,
      totalCents: 120500,
    });
  });

  test("abrir a edição não reaplica as sugestões do tipo", async ({ page }) => {
    await presetPerson(page, USUARIO_A.id);
    const api = await mockApi(page);
    const t = api.addTax({ taxType: "ipva", sphere: "federal", paymentDocument: "boleto" });
    await page.goto(`/tributos/${t.id}`);

    await expect(page.getByLabel("Tipo de tributo")).toHaveValue("ipva");
    await expect(page.getByLabel("Esfera")).toHaveValue("federal");
    await expect(page.getByLabel("Forma de pagamento")).toHaveValue("boleto");
  });

  test("CA-003-07: excluir pede confirmação; cancelar não exclui; confirmar tira da lista e dos totais", async ({
    page,
  }) => {
    const api = await setup(page);
    await item(page, "IPVA carro").click();

    await page.getByRole("button", { name: "Excluir tributo" }).click();
    const dialog = page.getByRole("dialog", { name: "Excluir este tributo?" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Cancelar" }).click();
    await expect(dialog).toBeHidden();
    expect(api.activeTaxes()).toHaveLength(2);

    await page.getByRole("button", { name: "Excluir tributo" }).click();
    await dialog.getByRole("button", { name: "Excluir" }).click();

    await expect(page).toHaveURL(/\/tributos$/);
    await expect(page.getByTestId("direct-tax-item")).toHaveCount(1);
    await expect(item(page, "IPVA carro")).toHaveCount(0);
    await expect(page.getByTestId("summary-total")).toHaveText("R$ 500,00");
    // Exclusão lógica: continua no "banco", só marcada.
    expect(api.directTaxes).toHaveLength(2);
    expect(api.directTaxes.find((t) => t.description === "IPVA carro")!.deleted).toBe(true);
  });

  test("abrir um tributo excluído mostra 'Tributo não encontrado'", async ({ page }) => {
    await presetPerson(page, USUARIO_A.id);
    const api = await mockApi(page);
    const t = api.addTax();
    api.directTaxes[0]!.deleted = true;
    await page.goto(`/tributos/${t.id}`);

    await expect(page.getByRole("heading", { name: "Tributo não encontrado" })).toBeVisible();
    await page.getByRole("link", { name: "Voltar para os tributos" }).click();
    await expect(page).toHaveURL(/\/tributos$/);
  });
});
