import { monthRange, todayInSaoPaulo } from "@imposto-pago/shared";
import { expect, test, type Page } from "@playwright/test";
import { categoriaId, mockApi, presetPerson, USUARIO_A, USUARIO_B, type FakeApi } from "./fixtures";

/** Um dia do mês anterior ao atual (fica fora do filtro padrão). */
function lastMonthDay(): string {
  const { from } = monthRange(todayInSaoPaulo());
  const d = new Date(`${from}T12:00:00Z`);
  d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
}

async function openList(page: Page, prepare: (api: FakeApi) => void): Promise<FakeApi> {
  await presetPerson(page, USUARIO_A.id);
  const api = await mockApi(page);
  prepare(api);
  await page.goto("/compras");
  return api;
}

test.describe("lista de compras", () => {
  test("CA-002-13: mostra sem imposto, imposto (%) e total; não informado aparece como tal", async ({
    page,
  }) => {
    await openList(page, (api) => {
      api.add({ merchantName: "Mercado X", totalCents: 10000, taxTotalCents: 3145 });
      api.add({
        merchantName: "Feira",
        totalCents: 8000,
        taxTotalCents: null,
        taxSource: "desconhecido",
      });
    });

    const items = page.getByTestId("purchase-item");
    await expect(items).toHaveCount(2);
    const mercado = items.filter({ hasText: "Mercado X" });
    await expect(mercado.getByTestId("net")).toHaveText("R$ 68,55");
    await expect(mercado.getByTestId("tax")).toHaveText("R$ 31,45 (31,45%)");
    await expect(mercado.getByTestId("total")).toHaveText("R$ 100,00");

    const feira = items.filter({ hasText: "Feira" });
    await expect(feira.getByTestId("net")).toHaveText("—");
    await expect(feira.getByTestId("tax")).toHaveText("não informado");
    await expect(feira.getByTestId("total")).toHaveText("R$ 80,00");

    await expect(page.getByTestId("summary-total")).toHaveText("R$ 180,00");
    await expect(page.getByTestId("summary-tax")).toHaveText("R$ 31,45 (31,45%)");
    await expect(page.getByTestId("summary-untaxed")).toHaveText("1 compra sem tributo informado");
  });

  test("CA-002-08: abre no mês atual e filtra por pessoa, Casa (conjunto), categoria e busca", async ({
    page,
  }) => {
    await openList(page, (api) => {
      api.add({ merchantName: "Mês passado", purchaseDate: lastMonthDay() });
      api.add({ merchantName: "Mercado X", payer: USUARIO_A.id });
      api.add({
        merchantName: "Farmácia Y",
        payer: USUARIO_B.id,
        categoryId: categoriaId("Farmácia"),
        categoryName: "Farmácia",
      });
      api.add({ merchantName: "Posto Z", payer: "joint", notes: "perto do mercado" });
    });
    const names = page.getByTestId("purchase-item").locator("span.truncate");

    await expect(names).toHaveText(["Posto Z", "Farmácia Y", "Mercado X"]);

    await page.getByLabel("Quem pagou").selectOption({ label: "Casa (conjunto)" });
    await expect(names).toHaveText(["Posto Z"]);
    await expect(page.getByTestId("purchase-item")).toContainText("Casa (conjunto)");

    await page.getByLabel("Quem pagou").selectOption({ label: "Todos" });
    await page.getByLabel("Categoria").selectOption({ label: "Farmácia" });
    await expect(names).toHaveText(["Farmácia Y"]);

    await page.getByLabel("Categoria").selectOption({ label: "Todas" });
    await page.getByLabel("Buscar").fill("mercado");
    await expect(names).toHaveText(["Posto Z", "Mercado X"]);

    await page.getByLabel("Buscar").fill("");
    await page.getByLabel("De", { exact: true }).fill(lastMonthDay());
    await expect(names).toHaveText(["Posto Z", "Farmácia Y", "Mercado X", "Mês passado"]);
  });

  test("filtros ficam na URL: voltar da compra mantém o filtro", async ({ page }) => {
    await openList(page, (api) => {
      api.add({ merchantName: "Mercado X" });
      api.add({ merchantName: "Farmácia Y" });
    });
    await page.getByLabel("Buscar").fill("farm");
    await page.getByTestId("purchase-item").first().click();
    await expect(page).toHaveURL(/\/compras\/[0-9a-f-]+$/);

    await page.goBack();

    await expect(page.getByLabel("Buscar")).toHaveValue("farm");
    await expect(page.getByTestId("purchase-item")).toHaveCount(1);
  });

  test("lista vazia avisa", async ({ page }) => {
    await openList(page, () => {});
    await expect(page.getByText("Nenhuma compra com esses filtros.")).toBeVisible();
  });

  test("CA-002-11 / CA-002-13: em 360 px os três valores cabem sem rolagem horizontal", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openList(page, (api) => {
      api.add({
        merchantName: "Supermercado com um nome bem comprido mesmo",
        totalCents: 1234567,
        taxTotalCents: 345678,
      });
    });
    await expect(page.getByTestId("purchase-item")).toHaveCount(1);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
});
