import { expect, test, type Page } from "@playwright/test";
import { mockApi, presetPerson, USUARIO_A, type FakeApi } from "./fixtures";

async function setup(page: Page): Promise<FakeApi> {
  await presetPerson(page, USUARIO_A.id);
  const api = await mockApi(page);
  api.add({ merchantName: "Mercado X", totalCents: 10000, taxTotalCents: 3145 });
  api.add({ merchantName: "Farmácia Y", totalCents: 5000, taxTotalCents: 500 });
  await page.goto("/compras");
  return api;
}

const item = (page: Page, name: string) =>
  page.getByTestId("purchase-item").filter({ hasText: name });

test.describe("editar e excluir compra", () => {
  test("CA-002-09: editar o valor reflete na lista e nos totais", async ({ page }) => {
    const api = await setup(page);
    await expect(page.getByTestId("summary-total")).toHaveText("R$ 150,00");

    await item(page, "Mercado X").click();
    await expect(page.getByRole("heading", { name: "Editar compra" })).toBeVisible();
    await expect(page.getByLabel("Valor total pago (R$)")).toHaveValue("100,00");
    await expect(page.getByLabel("Tributos (R$)")).toHaveValue("31,45");

    await page.getByLabel("Valor total pago (R$)").fill("120,00");
    await page.getByRole("button", { name: "Salvar" }).click();

    await expect(page).toHaveURL(/\/compras$/);
    await expect(item(page, "Mercado X").getByTestId("total")).toHaveText("R$ 120,00");
    await expect(item(page, "Mercado X").getByTestId("net")).toHaveText("R$ 88,55");
    await expect(page.getByTestId("summary-total")).toHaveText("R$ 170,00");
    expect(api.active().find((p) => p.merchantName === "Mercado X")!.totalCents).toBe(12000);
  });

  test("CA-002-09: edição com esferas mostra a soma somente leitura", async ({ page }) => {
    await presetPerson(page, USUARIO_A.id);
    const api = await mockApi(page);
    const p = api.add({
      taxTotalCents: 2800,
      taxFederalCents: 1000,
      taxStateCents: 1800,
    });
    await page.goto(`/compras/${p.id}`);

    await expect(page.getByLabel("Tributos (R$)")).toHaveValue("28,00");
    await expect(page.getByLabel("Tributos (R$)")).toHaveAttribute("readonly", "");
  });

  test("CA-002-10: excluir pede confirmação; cancelar não exclui; confirmar tira da lista e dos totais", async ({
    page,
  }) => {
    const api = await setup(page);
    await item(page, "Mercado X").click();

    await page.getByRole("button", { name: "Excluir compra" }).click();
    const dialog = page.getByRole("dialog", { name: "Excluir esta compra?" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Cancelar" }).click();
    await expect(dialog).toBeHidden();
    expect(api.active()).toHaveLength(2);

    await page.getByRole("button", { name: "Excluir compra" }).click();
    await dialog.getByRole("button", { name: "Excluir" }).click();

    await expect(page).toHaveURL(/\/compras$/);
    await expect(page.getByTestId("purchase-item")).toHaveCount(1);
    await expect(item(page, "Mercado X")).toHaveCount(0);
    await expect(page.getByTestId("summary-total")).toHaveText("R$ 50,00");
    // Exclusão lógica: continua no "banco", só marcada.
    expect(api.purchases).toHaveLength(2);
    expect(api.purchases.find((p) => p.merchantName === "Mercado X")!.deleted).toBe(true);
  });

  test("abrir uma compra excluída mostra 'Compra não encontrada'", async ({ page }) => {
    await presetPerson(page, USUARIO_A.id);
    const api = await mockApi(page);
    const p = api.add();
    api.purchases[0]!.deleted = true;

    await page.goto(`/compras/${p.id}`);

    await expect(page.getByRole("heading", { name: "Compra não encontrada" })).toBeVisible();
  });
});
